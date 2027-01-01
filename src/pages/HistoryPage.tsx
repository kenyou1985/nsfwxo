import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Trash2, Image as ImageIcon, Clock, X, RotateCcw, Loader2, Video, Heart, Download, AlertTriangle, HardDrive, Bookmark, Layers, Check, Circle, Palette, Copy } from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce';
import { getRecords, deleteRecord, deleteRecords, clearAllHistory, type HistoryRecord } from '../services/historyService';
import { loadCachedOrExtractedImages, getCachedImages, cacheImages } from '../services/imageCacheService';
import { extractImagesFromZipAsDataUrls, extractImagesFromLocalZip, deleteLocalZip, fetchImageAsDataUrl } from '../services/runninghub';
import { getFavorites, getFavoritesAsync, addFavorite, removeFavorite, clearFavorites, type FavoriteItem } from '../services/storage';
import { getStorageStats, getLocalStorageStats, getUnifiedCacheStats } from '../services/storageQuota';
import { LightboxViewer } from '../components/LightboxViewer';
import { AspectAwareImage } from '../components/AspectAwareImage';
import {
  getRecords as getGpt2Records,
  deleteRecord as deleteGpt2Record,
  clearAllRecords as clearGpt2Records,
  toggleFavorite as toggleGpt2Favorite,
  getCachedImageDataUrls,
  type GptImage2Record,
} from '../services/gptImage2HistoryService';

function formatDate(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 缩略图占位：卡片进入视口前只显示这个，不触发任何图片解码/缓存读取。 */
const MEDIA_PLACEHOLDER = (
  <div className="flex gap-2 overflow-x-auto pb-1">
    <div className="flex-shrink-0 w-16 h-16 rounded-lg bg-bg-elevated flex items-center justify-center">
      <ImageIcon size={16} className="text-text-tertiary/40" />
    </div>
  </div>
);

/**
 * 视口懒加载闸门（IntersectionObserver）：
 * 只有滚动到卡片附近（rootMargin 300px 内）才渲染 children 并回调 onVisible 去读取缓存图片；
 * 滚出可视范围后立刻卸载 children 并回调 onHidden，释放 data URL 字符串 + 图片解码内存。
 * 历史页最多 200 条记录、每条可能有十几张大图，全量加载会让 Chrome 直接触发
 * “因为使用了大量内存，此网页已重新载入”。
 */
function LazyGate({
  onVisible,
  onHidden,
  placeholder,
  children,
}: {
  onVisible?: () => void;
  onHidden?: () => void;
  placeholder?: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const cbRef = useRef({ onVisible, onHidden });
  cbRef.current = { onVisible, onHidden };

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.some((e) => e.isIntersecting);
        setVisible((prev) => (prev === hit ? prev : hit));
      },
      { root: null, rootMargin: '300px 0px', threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (visible) cbRef.current.onVisible?.();
    else cbRef.current.onHidden?.();
  }, [visible]);

  return <div ref={ref}>{visible ? children : placeholder ?? null}</div>;
}

/** Resolve which UI module produced this record, and how to render its badge.
 *  Returns null when the source should not be shown (record predates the
 *  source tagging and has no signal — fall back to the workflowType badge
 *  rendered next to this). */
function getSourceBadge(record: HistoryRecord): { label: string; className: string } | null {
  if (!record.source) return null;
  switch (record.source) {
    case 'expand':
      return { label: '智能扩写', className: 'bg-blue-500/20 text-blue-500' };
    case 'random':
      return { label: '随机抽卡', className: 'bg-pink-500/20 text-pink-500' };
    case 'smart-storyboard':
      return { label: '智能分镜', className: 'bg-purple-500/20 text-purple-500' };
    case 'storyboard':
      return { label: '剧情分镜', className: 'bg-indigo-500/20 text-indigo-500' };
    case 'daotai-img':
      return { label: '导演台 Krea2', className: 'bg-accent/20 text-accent' };
    default:
      return null;
  }
}

interface VideoHistoryRecord {
  id: string;
  prompt: string;
  images: string[];
  coins: string | null;
  taskId: string | null;
  createdAt: number;
  workflowId?: string;
  /** 本地落库任务目录；老记录没有该字段 */
  jobDir?: string;
  local?: boolean;
}

/** 检查 URL 是否是视频 */
function isVideoUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  if (lower.startsWith('data:video/')) return true;
  if (lower.startsWith('data:image/')) return false;
  return /\.(mp4|webm|mov|avi|mkv)(\?|#|$)/i.test(lower);
}

interface HistoryPageProps {
  onRegenerate?: (record: HistoryRecord) => void;
  onSuccess?: (msg: string) => void;
  onError?: (msg: string) => void;
  onNavigate?: (tab: 'txt2img' | 'img2img' | 'img2vid' | 'aiprompt' | 'history' | 'gptimg2') => void;
  /** Increment to force-refresh GPT Image 2 history records */
  refreshKey?: number;
}

export function HistoryPage({ onRegenerate, onSuccess, onError, onNavigate, refreshKey }: HistoryPageProps) {
  const [activeTab, setActiveTab] = useState<'image' | 'video' | 'favorites' | 'gpt-image-2'>('image');
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [videoRecords, setVideoRecords] = useState<VideoHistoryRecord[]>([]);
  const [videoTotal, setVideoTotal] = useState(0);
  const [videoFilter, setVideoFilter] = useState<'all' | 'long_video'>('all');
  // P3.4 批量选择状态：image tab 进入多选模式后，用户点击的记录 ID 会进入 selectionSet
  // 选择模式与正常浏览互斥 — 一个 tab 一个 selection 集合
  const [imageSelectionMode, setImageSelectionMode] = useState(false);
  const [imageSelection, setImageSelection] = useState<Set<string>>(new Set());
  const toggleImageSelected = useCallback((id: string) => {
    setImageSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const handleBatchDelete = useCallback(async () => {
    if (imageSelection.size === 0) return;
    const ids = Array.from(imageSelection);
    const removed = deleteRecords(ids);
    // 同步本地状态（不依赖 useEffect 异步刷新）
    setRecords((prev) => prev.filter((r) => !imageSelection.has(r.id)));
    setImageSelection(new Set());
    setImageSelectionMode(false);
    onSuccess?.(`已删除 ${removed} 条历史记录`);
  }, [imageSelection, onSuccess]);
  // P2.2 防抖：searchQuery 直接驱动 input（即时反馈），debouncedSearchQuery 驱动过滤
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 200);
  const filteredRecords = React.useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      if (r.prompt && r.prompt.toLowerCase().includes(q)) return true;
      if (r.themeTitle && r.themeTitle.toLowerCase().includes(q)) return true;
      if (r.name && r.name.toLowerCase().includes(q)) return true;
      return false;
    });
  }, [records, debouncedSearchQuery]);
  const filteredVideoRecords = React.useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    if (!q) return videoRecords;
    return videoRecords.filter((r) => {
      if (r.prompt && r.prompt.toLowerCase().includes(q)) return true;
      return false;
    });
  }, [videoRecords, debouncedSearchQuery]);

  const handleSelectAllVisible = useCallback(() => {
    setImageSelection(new Set(filteredRecords.map((r) => r.id)));
  }, [filteredRecords]);
  const exitSelectionMode = useCallback(() => {
    setImageSelectionMode(false);
    setImageSelection(new Set());
  }, []);

  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [loadedImages, setLoadedImages] = useState<Record<string, string[]>>({});
  const loadedImagesRef = useRef<Record<string, string[]>>({});
  const [loadingKeys, setLoadingKeys] = useState<Set<string>>(new Set());
  const loadingKeysRef = useRef<Set<string>>(new Set());
  /** 当前需要图片解码内存的记录：视口附近的卡片（以及灯箱正在查看的那条） */
  const visibleIdsRef = useRef<Set<string>>(new Set());
  /** 灯箱钉住的记录（即使卡片滚出视口也要保留它的图片数据） */
  const pinnedIdsRef = useRef<Set<string>>(new Set());
  /** GPT Image 2 卡片的加载去重 */
  const gpt2LoadingRef = useRef<Set<string>>(new Set());

  const [lightboxRecordIndex, setLightboxRecordIndex] = useState<number | null>(null);
  const [lightboxImageIndex, setLightboxImageIndex] = useState<number>(0);
  const [lightboxFavoriteIndex, setLightboxFavoriteIndex] = useState<number | null>(null);
  // 每条历史记录"生视频"按钮使用的图片索引（默认 0 = 第一张）。
  const [selectedImg2vidIndex, setSelectedImg2vidIndex] = useState<Record<string, number>>({});
  // 每条历史记录"编辑图片"使用的图片索引
  const [selectedImg2EditIndex, setSelectedImg2EditIndex] = useState<Record<string, number>>({});

  // ── GPT Image 2 ────────────────────────────────────────────────────────
  const [gpt2Records, setGpt2Records] = useState<GptImage2Record[]>([]);
  const [gpt2LightboxIdx, setGpt2LightboxIdx] = useState<number | null>(null);
  const [gpt2LightboxImgIdx, setGpt2LightboxImgIdx] = useState<number>(0);
  // GPT Image 2 缓存图片（keyed by record.id）
  const [gpt2CachedImages, setGpt2CachedImages] = useState<Record<string, string[]>>({});
  // GPT Image 2 图生视频选中的图片索引（keyed by record.id）
  const [selectedGpt2Img2vidIdx, setSelectedGpt2Img2vidIdx] = useState<Record<string, number>>({});
  // GPT Image 2 编辑图片选中的图片索引（keyed by record.id）
  const [selectedGpt2EditIdx, setSelectedGpt2EditIdx] = useState<Record<string, number>>({});
  /** 灯箱当前查看记录 id（切条时释放上一条） */
  const lightboxRecordIdRef = useRef<string | null>(null);
  const lightboxGpt2IdRef = useRef<string | null>(null);
  const recordsRef = useRef<HistoryRecord[]>([]);
  const gpt2RecordsRef = useRef<GptImage2Record[]>([]);
  recordsRef.current = records;
  gpt2RecordsRef.current = gpt2Records;

  const [storageStats, setStorageStats] = useState<{
    localStorageMB: number; cacheMB: number; itemCount: number;
  } | null>(null);

  // Load storage stats — always active since the bar is visible for all tabs
  useEffect(() => {
    getStorageStats().then((stats) => {
      const MB = 1024 * 1024;
      setStorageStats({
        localStorageMB: Math.round(stats.localStorageBytes / MB * 10) / 10,
        cacheMB: Math.round(stats.cacheBytes / MB * 10) / 10,
        itemCount: Math.round((stats.localStorageBytes + stats.cacheBytes) / MB),
      });
    });
  }, []);

  const loadImagesForRecord = useCallback(async (record: HistoryRecord) => {
    // 导演台 (daotai) 任务的 images 已经在 record.images 里（直接 URL 数组，路径如
    // `/api/daotai/image/media/xxx/yyy.png`），不需要走 zip/cache 流程。
    // 让 getRecordImages 的 fallback 逻辑直接返回 record.images。
    if (record.workflowType === 'daotai-img' || record.workflowType === 'daotai-video') {
      return;
    }
    if (!record.zipUrl) return;
    // Don't retry records we've already finished — either successfully or
    // unsuccessfully. Re-trying a 404 zip URL every render floods the console.
    if (loadedImagesRef.current[record.id] !== undefined) return;
    if (loadingKeysRef.current.has(record.id)) return;

    loadingKeysRef.current.add(record.id);
    setLoadingKeys((prev) => new Set(prev).add(record.id));
    loadedImagesRef.current[record.id] = [];
    setLoadedImages((prev) => ({ ...prev, [record.id]: [] }));

    try {
      // `packed:<taskId>` keys are produced by useTaskManager for img2img tasks
      // whose workflow returns direct image URLs instead of a zip. The images
      // are packed into a local zip Blob stored in IndexedDB, so we read from
      // there. Falls back to the generic cache if the local zip is missing.
      //
      // Legacy `direct:<taskId>` keys (from older app versions) only have a
      // localStorage cache entry — once evicted the images are gone. We still
      // try the cache for backward compatibility.
      console.log(`[loadImagesForRecord] record.id=${record.id} zipUrl=${record.zipUrl}`);
      let dataUrls: string[];
      if (record.zipUrl.startsWith('packed:') || record.zipUrl.startsWith('direct:')) {
        const cached = (await getCachedImages(record.zipUrl, 10)).filter(Boolean);
        console.log(`[loadImagesForRecord] cache hit: ${cached.length} images for ${record.zipUrl}`);
        if (cached.length > 0) {
          dataUrls = cached;
        } else if (record.zipUrl.startsWith('packed:')) {
          console.log(`[loadImagesForRecord] trying extractImagesFromLocalZip for ${record.zipUrl}`);
          dataUrls = await extractImagesFromLocalZip(record.zipUrl);
          console.log(`[loadImagesForRecord] extractImagesFromLocalZip returned ${dataUrls.length} images`);
          if (dataUrls.length > 0) {
            void loadCachedOrExtractedImages(record.zipUrl, async () => dataUrls);
          }
        } else {
          dataUrls = [];
        }
      } else if (/\.(png|jpg|jpeg|webp|gif)(\?|$)/i.test(record.zipUrl)) {
        // Direct CDN image URL (e.g. RunningHub returning png/jpg/webp for
        // img2img workflow 2083569010550423553). Use as-is; skip the zip
        // extraction step. The URL expires after 24h, but we cache the data
        // URL into localStorage on first render so subsequent reloads still
        // work after expiry.
        console.log(`[loadImagesForRecord] direct image URL: ${record.zipUrl}`);
        dataUrls = [record.zipUrl];
        void fetchImageAsDataUrl(record.zipUrl).then((dataUrl) => {
          if (dataUrl && record.zipUrl) {
            void cacheImages(record.zipUrl, [dataUrl]);
          }
        });
      } else {
        dataUrls = await loadCachedOrExtractedImages(record.zipUrl, () => extractImagesFromZipAsDataUrls(record.zipUrl ?? ''));
      }
      // 加载完成时卡片可能已滚出视口：此时不写入 state，避免几百张图全堆在内存里
      if (visibleIdsRef.current.has(record.id) || pinnedIdsRef.current.has(record.id)) {
        loadedImagesRef.current[record.id] = dataUrls;
        setLoadedImages((prev) => ({ ...prev, [record.id]: dataUrls }));
      } else {
        delete loadedImagesRef.current[record.id];
      }
    } catch (err) {
      // Don't re-attempt this record on later renders. The zip URL may be
      // permanently gone (e.g. RunningHub evicted the file), and we'd
      // otherwise re-fetch and re-log the 404 on every render.
      delete loadedImagesRef.current[record.id];
      if (visibleIdsRef.current.has(record.id) || pinnedIdsRef.current.has(record.id)) {
        setLoadedImages((prev) => ({ ...prev, [record.id]: [] }));
      }
    } finally {
      loadingKeysRef.current.delete(record.id);
      setLoadingKeys((prev) => {
        const next = new Set(prev);
        next.delete(record.id);
        return next;
      });
    }
  }, []); // Intentionally empty deps — refs track current state without re-creating this callback

  /** 卡片滚出视口：丢弃该记录的 data URL 字符串，释放 base64 + 图片解码内存 */
  const releaseRecordImages = useCallback((id: string) => {
    visibleIdsRef.current.delete(id);
    // 灯箱还钉着这条记录时不释放，否则大图会变空白
    if (pinnedIdsRef.current.has(id)) return;
    delete loadedImagesRef.current[id];
    setLoadedImages((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  /** 卡片进入视口附近：才去读缓存/解压该记录的图片 */
  const activateRecord = useCallback((record: HistoryRecord) => {
    visibleIdsRef.current.add(record.id);
    loadImagesForRecord(record);
  }, [loadImagesForRecord]);

  /** GPT Image 2：同样只在卡片进入视口附近时才读缓存图 */
  const loadGpt2RecordImages = useCallback(async (record: GptImage2Record) => {
    if (gpt2LoadingRef.current.has(record.id)) return;
    gpt2LoadingRef.current.add(record.id);
    try {
      const imgs = await getCachedImageDataUrls(record.id, record.n);
      if (visibleIdsRef.current.has(record.id) || pinnedIdsRef.current.has(record.id)) {
        setGpt2CachedImages((prev) => ({ ...prev, [record.id]: imgs }));
      }
    } catch {
      /* ignore */
    } finally {
      gpt2LoadingRef.current.delete(record.id);
    }
  }, []);

  const releaseGpt2RecordImages = useCallback((id: string) => {
    visibleIdsRef.current.delete(id);
    if (pinnedIdsRef.current.has(id)) return;
    setGpt2CachedImages((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const loadVideoHistory = useCallback(async () => {
    // 本地模式：视频历史直接来自后端落库文件（不依赖浏览器缓存，换浏览器也还在）
    try {
      const res = await fetch('/api/daotai/history/videos?limit=2000');
      if (res.ok) {
        const data = await res.json();
        if (data && data.local && Array.isArray(data.records)) {
          setVideoRecords(data.records);
          setVideoTotal(Number(data.total) || data.records.length);
          return;
        }
      }
    } catch {
      // 后端不可用时回退到浏览器里保存的历史
    }
    try {
      const videoRecs = JSON.parse(localStorage.getItem('nsfwxo_video_history') || '[]');
      setVideoRecords(videoRecs);
      setVideoTotal(videoRecs.length);
    } catch {
      setVideoRecords([]);
      setVideoTotal(0);
    }
  }, []);

  useEffect(() => {
    // ⚠️ 这里只加载轻量元数据（文字记录），绝不在挂载时批量读图片缓存：
    // 历史最多 200 条、每条可能有十几张 base64 大图，全量解码会触发浏览器
    // “因为使用了大量内存，此网页已重新载入”。图片改为卡片滚到视口附近时
    // 由 LazyGate 按需触发（activateRecord / loadGpt2RecordImages）。
    setRecords(getRecords());
    loadVideoHistory();
    getFavoritesAsync().then(setFavorites).catch(() => {});
    setGpt2Records(getGpt2Records());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  // 只刷新轻量元数据，不碰图片缓存；仍在视口里的卡片由 LazyGate 保持加载状态
  const refreshRecords = useCallback(() => {
    setRecords(getRecords());
    loadVideoHistory();
    setGpt2Records(getGpt2Records());
  }, []);

  const handleDelete = useCallback((id: string) => {
    const rec = records.find((r) => r.id === id);
    deleteRecord(id);
    if (rec?.zipUrl?.startsWith('packed:')) {
      void deleteLocalZip(rec.zipUrl);
    }
    if (pinnedIdsRef.current.has(id)) {
      pinnedIdsRef.current.delete(id);
    }
    delete loadedImagesRef.current[id];
    setLoadedImages((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    refreshRecords();
  }, [refreshRecords, records]);

  const handleDeleteGpt2 = useCallback((id: string) => {
    deleteGpt2Record(id);
    refreshRecords();
  }, [refreshRecords]);

  const handleCopyPrompt = useCallback(async (prompt: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      onSuccess?.('提示词已复制');
      return;
    } catch {}
    // HTTP/权限受限时 navigator.clipboard 会失败，用 textarea 兜底
    try {
      const ta = document.createElement('textarea');
      ta.value = prompt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) onSuccess?.('提示词已复制');
      else onError?.('复制失败，请手动选择文本复制');
    } catch {
      onError?.('复制失败，请手动选择文本复制');
    }
  }, [onSuccess, onError]);

  const handleRegenerateGpt2 = useCallback((record: GptImage2Record) => {
    if (!onNavigate) {
      onError?.('当前页面无法重新生成');
      return;
    }
    if (!record.prompt?.trim()) {
      onError?.('该记录没有提示词，无法重新生成');
      return;
    }
    try {
      sessionStorage.setItem('gpt2_regenerate', JSON.stringify({
        prompt: record.prompt,
        style: record.style,
        size: record.size,
        quality: record.quality,
        n: record.n,
        mode: record.mode,
      }));
    } catch (err) {
      console.error('[HistoryPage] failed to set sessionStorage for gpt2 regenerate', err);
      onError?.('保存参数失败');
      return;
    }
    onNavigate('gptimg2');
  }, [onNavigate, onError]);

  // GPT Image 2 → 长视频 v2
  const handleGpt2LongVideoV2 = useCallback((record: GptImage2Record, imgIndex: number) => {
    if (!onNavigate) {
      onError?.('当前页面无法跳转到图生视频');
      return;
    }
    const cached = gpt2CachedImages[record.id];
    const url = cached?.[imgIndex];
    if (!url) {
      onError?.('图片尚未加载完成');
      return;
    }
    try {
      sessionStorage.setItem('history_img2vid', JSON.stringify({ imageUrl: url, targetModel: 'minimaxlongv2' }));
    } catch (err) {
      console.error('[HistoryPage] failed to set sessionStorage', err);
      onError?.('保存图片失败');
      return;
    }
    onNavigate('img2vid');
  }, [onNavigate, onError, gpt2CachedImages]);

  // GPT Image 2 → 导演台 H3 det16
  const handleGpt2DaotaiH3 = useCallback((record: GptImage2Record, imgIndex: number) => {
    if (!onNavigate) { onError?.('当前页面无法跳转到图生视频'); return; }
    const url = gpt2CachedImages[record.id]?.[imgIndex];
    if (!url) { onError?.('图片尚未加载完成'); return; }
    try {
      sessionStorage.setItem('history_img2vid', JSON.stringify({ imageUrl: url, targetModel: 'minimaxh3' }));
    } catch { onError?.('保存图片失败'); return; }
    onNavigate('img2vid');
  }, [onNavigate, onError, gpt2CachedImages]);

  const handleGpt2Edit = useCallback((record: GptImage2Record, imgIndex: number) => {
    if (!onNavigate) {
      onError?.('当前页面无法跳转到图生图');
      return;
    }
    const cached = gpt2CachedImages[record.id];
    const url = cached?.[imgIndex];
    if (!url) {
      onError?.('图片尚未加载完成');
      return;
    }
    try {
      sessionStorage.setItem('history_img2edit', JSON.stringify({ imageUrl: url }));
    } catch (err) {
      console.error('[HistoryPage] failed to set sessionStorage for img2edit', err);
      onError?.('保存图片失败');
      return;
    }
    onNavigate('img2img');
  }, [onNavigate, onError, gpt2CachedImages]);

  const handleImg2Edit = useCallback((record: HistoryRecord, imgIndex: number) => {
    if (!onNavigate) {
      onError?.('当前页面无法跳转到图生图');
      return;
    }
    const images = getRecordImages(record);
    const url = images[imgIndex];
    if (!url) {
      onError?.('图片尚未加载完成');
      return;
    }
    try {
      sessionStorage.setItem('history_img2edit', JSON.stringify({ imageUrl: url }));
    } catch (err) {
      console.error('[HistoryPage] failed to set sessionStorage for img2edit', err);
      onError?.('保存图片失败');
      return;
    }
    onNavigate('img2img');
  }, [onNavigate, onError]);

  const handleClearGpt2 = useCallback(() => {
    if (confirm('确定清除 GPT Image 2 全部历史记录？')) {
      clearGpt2Records();
      refreshRecords();
    }
  }, [refreshRecords]);

  const handleDeleteVideo = useCallback(async (id: string) => {
    const target = videoRecords.find((r) => r.id === id);
    const jobDir = target?.jobDir || (id.startsWith('local-video:') ? id.slice('local-video:'.length) : '');
    if (jobDir) {
      try {
        const res = await fetch(`/api/daotai/history/videos/${encodeURIComponent(jobDir)}`, { method: 'DELETE' });
        if (!res.ok) {
          onError?.('删除失败：本地视频文件未能删除');
          return;
        }
      } catch {
        onError?.('删除失败：无法连接本地后端');
        return;
      }
    }
    try {
      const videoRecs = JSON.parse(localStorage.getItem('nsfwxo_video_history') || '[]');
      const filtered = videoRecs.filter((r: VideoHistoryRecord) => (
        r.id !== id && !(jobDir && String((r as VideoHistoryRecord & { images?: string[] }).images?.[0] || '').includes(encodeURIComponent(jobDir)))
      ));
      localStorage.setItem('nsfwxo_video_history', JSON.stringify(filtered));
    } catch {
      // ignore
    }
    if (jobDir) {
      setVideoRecords((prev) => prev.filter((r) => r.id !== id && r.jobDir !== jobDir));
      setVideoTotal((prev) => Math.max(0, prev - 1));
    } else {
      try {
        const videoRecs = JSON.parse(localStorage.getItem('nsfwxo_video_history') || '[]');
        setVideoRecords(videoRecs);
        setVideoTotal(videoRecs.length);
      } catch {
        setVideoRecords([]);
        setVideoTotal(0);
      }
    }
  }, [videoRecords, onError]);

  const handleClearAll = useCallback(async () => {
    if (confirm('确定清除所有历史记录？')) {
      // Drop any local-zip blobs stored in IndexedDB for history records
      records.forEach((r) => {
        if (r.zipUrl?.startsWith('packed:')) {
          void deleteLocalZip(r.zipUrl);
        }
      });
      clearAllHistory();
      setRecords([]);
      setLoadedImages({});
      setLoadingKeys(new Set());
      loadingKeysRef.current.clear();
      localStorage.removeItem('nsfwxo_video_history');
      setVideoRecords([]);
      setVideoTotal(0);
      try {
        await fetch('/api/daotai/history/videos', { method: 'DELETE' });
      } catch {
        // 本地文件清理失败时仍保留后端可用扫描结果，下次刷新会重新出现
      }
    }
  }, [records]);

  /** 灯箱查看某条记录时钉住它的图片数据，避免卡片滚出视口被释放 */
  const pinRecord = (rec: HistoryRecord | undefined) => {
    if (!rec) return;
    pinnedIdsRef.current.add(rec.id);
    visibleIdsRef.current.add(rec.id);
    if (rec.workflowType !== 'daotai-img' && rec.workflowType !== 'daotai-video' && rec.zipUrl) {
      loadImagesForRecord(rec);
    }
  };

  const unpinRecord = (id: string | null | undefined) => {
    if (!id) return;
    pinnedIdsRef.current.delete(id);
    if (!visibleIdsRef.current.has(id)) {
      releaseRecordImages(id);
      releaseGpt2RecordImages(id);
    }
  };

  const openLightbox = (recordIndex: number, imageIndex: number) => {
    pinRecord(filteredRecords[recordIndex] || records[recordIndex]);
    if (filteredRecords[recordIndex] && records[recordIndex]?.id !== filteredRecords[recordIndex]?.id) {
      const idxInAll = records.findIndex((r) => r.id === filteredRecords[recordIndex].id);
      setLightboxRecordIndex(idxInAll >= 0 ? idxInAll : recordIndex);
      setLightboxImageIndex(imageIndex);
      return;
    }
    setLightboxRecordIndex(recordIndex);
    setLightboxImageIndex(imageIndex);
  };

  const closeLightbox = () => {
    // 关闭灯箱：释放最后钉住的那条记录（如果它不在视口里）
    const pinned = Array.from(pinnedIdsRef.current);
    pinnedIdsRef.current.clear();
    for (const id of pinned) {
      if (!visibleIdsRef.current.has(id)) {
        releaseRecordImages(id);
        releaseGpt2RecordImages(id);
      }
    }
    setLightboxRecordIndex(null);
    setLightboxImageIndex(0);
    setLightboxFavoriteIndex(null);
    setGpt2LightboxIdx(null);
    lightboxRecordIdRef.current = null;
    lightboxGpt2IdRef.current = null;
  };

  // 灯箱切条（上一张/下一张、键盘/按钮）时：钉住新记录、释放旧记录
  useEffect(() => {
    if (lightboxRecordIndex === null || activeTab !== 'image') return;
    const rec = records[lightboxRecordIndex];
    const prevId = lightboxRecordIdRef.current;
    if (rec && prevId !== rec.id) {
      pinRecord(rec);
      lightboxRecordIdRef.current = rec.id;
      if (prevId) unpinRecord(prevId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightboxRecordIndex, activeTab]);

  // GPT Image 2 灯箱切条时同理
  useEffect(() => {
    if (gpt2LightboxIdx === null || activeTab !== 'gpt-image-2') return;
    const rec = gpt2Records[gpt2LightboxIdx];
    const prevId = lightboxGpt2IdRef.current;
    if (rec && prevId !== rec.id) {
      pinnedIdsRef.current.add(rec.id);
      visibleIdsRef.current.add(rec.id);
      void loadGpt2RecordImages(rec);
      lightboxGpt2IdRef.current = rec.id;
      if (prevId) unpinRecord(prevId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gpt2LightboxIdx, activeTab]);

  const getRecordImages = (record: HistoryRecord): string[] => {
    const loaded = loadedImages[record.id];
    if (loaded && loaded.length > 0) return loaded;
    // Fallback to images stored directly in the record (data URLs already extracted)
    return record.images || [];
  };

  // 图片历史 → 导演台 H3 det16
  const handleGenerateDaotaiH3FromImage = useCallback((imageUrl: string) => {
    if (!onNavigate) { onError?.('当前页面无法跳转到图生视频'); return; }
    try {
      sessionStorage.setItem('history_img2vid', JSON.stringify({ imageUrl, targetModel: 'minimaxh3' }));
    } catch { onError?.('保存图片失败'); return; }
    onNavigate('img2vid');
  }, [onNavigate, onError]);

  // 图片历史 → 长视频 v2：把图片存到 sessionStorage，跳到图生视频页面。
  const handleGenerateLongVideoV2FromImage = useCallback((imageUrl: string) => {
    if (!onNavigate) {
      onError?.('当前页面无法跳转到图生视频');
      return;
    }
    try {
      sessionStorage.setItem('history_img2vid', JSON.stringify({ imageUrl, targetModel: 'minimaxlongv2' }));
    } catch (err) {
      console.error('[HistoryPage] failed to set sessionStorage', err);
      onError?.('保存图片失败：' + (err instanceof Error ? err.message : '未知错误'));
      return;
    }
    onNavigate('img2vid');
  }, [onNavigate, onError]);

  const handleDownload = (url: string, isVideo = false) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = isVideo ? `video-${Date.now()}.mp4` : `generated-${Date.now()}.png`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  };

  const handleRegenerate = (record: HistoryRecord) => {
    onRegenerate?.(record);
  };

  // ── 视频收藏 ─────────────────────────────────────────────────────────────────
  const handleVideoToggleFavorite = (record: VideoHistoryRecord) => {
    const videoUrl = record.images[0] || '';
    const existing = favorites.find(
      (f) => f.isVideo && f.imageRef === videoUrl
    );
    if (existing) {
      removeFavorite(existing.id);
      getFavoritesAsync().then(setFavorites).catch(() => {});
      onSuccess?.('已取消收藏');
    } else {
      const added = addFavorite({
        imageUrl: videoUrl,
        prompt: record.prompt,
        source: 'history',
        r18: false,
        isVideo: true,
        workflowId: record.workflowId,
      });
      if (!added) {
        onError?.('收藏失败，请重试');
        return;
      }
      getFavoritesAsync().then(setFavorites).catch(() => {});
      onSuccess?.('已收藏');
    }
  };

  // ── 视频再次生成 ─────────────────────────────────────────────────────────────
  const handleVideoRegenerate = (record: VideoHistoryRecord) => {
    try {
      sessionStorage.setItem('nsfwxo_video_regenerate', JSON.stringify(record));
      onNavigate?.('img2vid');
    } catch {
      onError?.('再次生成失败，请重试');
    }
  };

  // Toggle favorited state for an image. The caller is responsible for
  // identifying the right favorite — most callers don't have an id yet
  // (they only have a generated image URL), so we look up by both
  // imageRef and imageUrl to catch legacy data and current hashes.
  // Pass `favoriteId` when the caller already has the id (the favorites
  // tab passes it directly so we never misidentify a favorite).
  const handleToggleFavorite = (imageUrl: string, prompt?: string, favoriteId?: string) => {
    const existing = favoriteId
      ? favorites.find((f) => f.id === favoriteId)
      : favorites.find((f) => f.imageRef === imageUrl || f.imageUrl === imageUrl);
    if (existing) {
      removeFavorite(existing.id);
      getFavoritesAsync().then(setFavorites).catch(() => {});
      onSuccess?.('已取消收藏');
    } else {
      const added = addFavorite({ imageUrl, prompt, source: 'history', r18: false });
      if (!added) {
        onError?.('收藏失败，请重试');
        return;
      }
      getFavoritesAsync().then(setFavorites).catch(() => {});
      onSuccess?.('已收藏');
    }
  };

  const handleClearFavorites = () => {
    if (confirm('确定清除所有收藏？')) {
      clearFavorites();
      setFavorites([]);
    }
  };

  // Delete a single favorite by id. Used by the per-card X button so users
  // can clear bad/expired entries without going through the bulk clear.
  const handleDeleteFavorite = (id: string) => {
    removeFavorite(id);
    getFavoritesAsync().then(setFavorites).catch(() => {});
    // Close the lightbox if the deleted favorite was open.
    if (lightboxFavoriteIndex !== null && favorites[lightboxFavoriteIndex]?.id === id) {
      closeLightbox();
    }
    onSuccess?.('已删除收藏');
  };

  // Use imageRef for lookup since addFavorite stores the URL in imageRef field
  const isFav = (url: string) => favorites.some((f) => f.imageRef === url);
  const isVideoFav = (url: string) => favorites.some((f) => f.isVideo && f.imageRef === url);

  // Image history
  const currentImages = lightboxRecordIndex !== null && activeTab === 'image'
    ? getRecordImages(records[lightboxRecordIndex])
    : [];
  const currentUrl = currentImages[lightboxImageIndex] || '';

  const globalIndex = lightboxRecordIndex !== null && activeTab === 'image'
    ? records.slice(0, lightboxRecordIndex).reduce(
        (sum, r) => sum + getRecordImages(r).length, 0
      ) + lightboxImageIndex + 1
    : 0;

  const globalTotal = activeTab === 'image'
    ? records.reduce((sum, r) => sum + getRecordImages(r).length, 0)
    : videoRecords.reduce((sum, r) => sum + (r.images?.length || 0), 0);

  const hasAnyRecords = records.length > 0 || videoRecords.length > 0 || gpt2Records.length > 0;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Tab switcher */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-bg-elevated rounded-lg p-1">
          <button
            onClick={() => setActiveTab('image')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeTab === 'image'
                ? 'bg-primary text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <ImageIcon size={14} />
            图片历史 ({records.length})
          </button>
          <button
            onClick={() => setActiveTab('video')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeTab === 'video'
                ? 'bg-primary text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Video size={14} />
            视频历史 ({activeTab === 'video' ? (videoTotal || videoRecords.length) : videoRecords.length})
          </button>
          <button
            onClick={() => setActiveTab('favorites')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeTab === 'favorites'
                ? 'bg-primary text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Heart size={14} />
            收藏 ({favorites.length})
          </button>
          <button
            onClick={() => setActiveTab('gpt-image-2')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeTab === 'gpt-image-2'
                ? 'bg-primary text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <ImageIcon size={14} />
            GPT Image 2 ({gpt2Records.length})
          </button>
        </div>
        {hasAnyRecords && (
          <button
            onClick={handleClearAll}
            className="text-xs text-red-400 hover:text-red-300 transition-colors"
          >
            清除全部
          </button>
        )}
      </div>

      {/* Storage stats bar — always visible in history page */}
      {storageStats && (
        <div className="mb-2 rounded-lg px-3 py-2 text-xs flex items-center gap-3 bg-gray-50 border border-gray-200 text-text-secondary">
          <HardDrive size={12} className="flex-shrink-0" />
          <span>本地存储</span>
          <span className="font-medium whitespace-nowrap">
            {storageStats.localStorageMB} MB
          </span>
          <span className="text-gray-300">|</span>
          <span>图片缓存</span>
          <span className="font-medium whitespace-nowrap">
            {storageStats.cacheMB} MB
          </span>
        </div>
      )}

      {/* Empty state */}
      {!hasAnyRecords && (
        <div className="flex flex-col items-center justify-center py-20 text-text-secondary">
          <ImageIcon size={48} className="mb-4 opacity-30" />
          <p className="text-sm">暂无历史记录</p>
        </div>
      )}

      {/* P3.3 历史搜索输入框 — image/video 两个 tab 共用 */}
      {hasAnyRecords && (activeTab === 'image' || activeTab === 'video') && (
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activeTab === 'image' ? '🔍 搜索图片历史（提示词/主题/名称）' : '🔍 搜索视频历史（提示词/名称）'}
            className="w-full bg-bg-elevated border border-border rounded-xl pl-3 pr-9 py-2 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors"
            aria-label="搜索历史记录"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full hover:bg-bg-hover transition-colors text-text-secondary"
              aria-label="清空搜索"
              title="清空"
            >
              <X size={14} />
            </button>
          )}
          {searchQuery && (activeTab === 'image' ? records.length : videoRecords.length) > 0 && (
            <p className="mt-1 text-[10px] text-text-tertiary">
              {(activeTab === 'image' ? filteredRecords : filteredVideoRecords).length}
              {' / '}
              {(activeTab === 'image' ? records : videoRecords).length} 条匹配
            </p>
          )}
        </div>
      )}

      {/* 搜索无结果空状态 */}
      {searchQuery && (
        (activeTab === 'image' && records.length > 0 && filteredRecords.length === 0) ||
        (activeTab === 'video' && videoRecords.length > 0 && filteredVideoRecords.length === 0)
      ) && (
        <div className="flex flex-col items-center justify-center py-12 text-text-secondary">
          <p className="text-sm">未找到匹配 "{searchQuery}" 的历史记录</p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-3 px-3 py-1.5 rounded-lg bg-bg-elevated border border-border text-xs text-text-secondary hover:bg-bg-hover transition-colors"
          >
            清空搜索
          </button>
        </div>
      )}

      {/* P3.4 批量操作工具栏 — 仅在 image tab 显示 */}
      {activeTab === 'image' && filteredRecords.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          {!imageSelectionMode ? (
            <button
              type="button"
              onClick={() => setImageSelectionMode(true)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-bg-elevated border border-border text-[11px] text-text-secondary hover:bg-bg-hover transition-colors"
            >
              <Check size={12} />
              批量操作
            </button>
          ) : (
            <>
              <span className="text-[11px] text-text-secondary">
                已选 {imageSelection.size} / {filteredRecords.length}
              </span>
              <button
                type="button"
                onClick={handleSelectAllVisible}
                className="px-2.5 py-1.5 rounded-lg bg-bg-elevated border border-border text-[11px] text-text-secondary hover:bg-bg-hover transition-colors"
              >
                全选当前
              </button>
              <button
                type="button"
                onClick={handleBatchDelete}
                disabled={imageSelection.size === 0}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                  imageSelection.size === 0
                    ? 'bg-bg-elevated text-text-tertiary cursor-not-allowed'
                    : 'bg-red-500/10 text-red-500 hover:bg-red-500/20'
                }`}
              >
                <Trash2 size={12} />
                删除选中
              </button>
              <button
                type="button"
                onClick={exitSelectionMode}
                className="px-2.5 py-1.5 rounded-lg bg-bg-elevated border border-border text-[11px] text-text-secondary hover:bg-bg-hover transition-colors"
              >
                取消
              </button>
            </>
          )}
        </div>
      )}

      {/* Image history */}
      {activeTab === 'image' && filteredRecords.length > 0 && (
        <div className="space-y-3">
          {filteredRecords.map((record, recordIndex) => {
            const images = getRecordImages(record);
            const isLoading = loadingKeys.has(record.id);
            const sourceBadge = getSourceBadge(record);
            // Theme/panel annotation — only meaningful for sources that have
            // a thematic context (storyboard, smart-storyboard, random).
            // `expand` records have no theme and should not show this.
            const hasThemeContext = record.source === 'storyboard'
              || record.source === 'smart-storyboard'
              || record.source === 'random';
            const showThemeBadge = hasThemeContext && !!record.themeTitle;
            const showPanelBadge = (record.source === 'storyboard' || record.source === 'smart-storyboard') && record.panelNumber !== undefined;
            return (
              <div
                key={record.id}
                className="rounded-xl bg-bg-surface border border-border p-4"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="min-w-0 flex-1">
                    {/* Theme / source heading — primary identifier is the
                        themeTitle when available. source is a secondary
                        tag so users can distinguish random / storyboard
                        / smart-storyboard at a glance. Per the user's
                        feedback, the historical cards were showing only
                        "随机抽卡" / "剧情分镜" with no visible theme
                        context — putting the theme name in a prominent
                        bold line makes it the dominant identifier. */}
                    {showThemeBadge && (
                      <h3
                        className="text-sm font-semibold text-text-primary truncate mb-1"
                        title={record.themeTitle}
                      >
                        {record.themeTitle}
                        {showPanelBadge && record.panelNumber !== undefined && (
                          <span className="ml-2 text-xs font-normal text-text-tertiary">· 第 {record.panelNumber} 镜</span>
                        )}
                      </h3>
                    )}
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {sourceBadge && (
                        <span className={`text-xs px-2 py-0.5 rounded-full text-[10px] font-medium ${sourceBadge.className}`}>
                          {sourceBadge.label}
                        </span>
                      )}
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[10px]">
                        {record.workflowType === 'txt2img' ? '文生图'
                          : record.workflowType === 'daotai-img' ? '导演台生图'
                          : record.workflowType === 'daotai-video' ? '导演台视频'
                          : record.workflowType === 'img2vid' ? '图生视频'
                          : '图生图'}
                      </span>
                      {showThemeBadge && !showPanelBadge && (
                        <span
                          className="inline-flex items-center gap-1 max-w-[200px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-500 text-[10px] font-medium border border-purple-500/20"
                          title={`主题：${record.themeTitle}`}
                        >
                          <Layers size={10} className="flex-shrink-0" />
                          <span className="truncate">主题：{record.themeTitle}</span>
                        </span>
                      )}
                      {showPanelBadge && (
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-500 text-[10px] font-medium border border-indigo-500/20"
                          title={`第 ${record.panelNumber} 镜`}
                        >
                          第 {record.panelNumber} 镜
                        </span>
                      )}
                      <span className="text-xs text-text-secondary flex items-center gap-1">
                        <Clock size={11} />
                        {formatDate(record.createdAt)}
                      </span>
                    </div>
                    {record.prompt && (
                      <p className="text-sm text-text-primary line-clamp-2 mt-1">
                        {record.prompt}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => handleRegenerate(record)}
                      className="w-7 h-7 rounded-lg hover:bg-primary/20 flex items-center justify-center text-text-secondary hover:text-primary transition-colors"
                      title="重新生成"
                    >
                      <RotateCcw size={14} />
                    </button>
                    {record.prompt?.trim() && (
                      <button
                        onClick={() => handleCopyPrompt(record.prompt!)}
                        className="w-7 h-7 rounded-lg hover:bg-blue-500/20 flex items-center justify-center text-text-secondary hover:text-blue-400 transition-colors"
                        title="复制提示词"
                      >
                        <Copy size={14} />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(record.id)}
                      className="w-7 h-7 rounded-lg hover:bg-red-500/20 flex items-center justify-center text-text-secondary hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {record.images.length === 0 && !record.zipUrl && record.workflowType !== 'daotai-img' && record.workflowType !== 'daotai-video' && images.length === 0 && !isLoading ? null : (
                <LazyGate
                  onVisible={() => activateRecord(record)}
                  onHidden={() => releaseRecordImages(record.id)}
                  placeholder={
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      <div className="flex-shrink-0 w-16 h-16 rounded-lg bg-bg-elevated flex items-center justify-center">
                        <ImageIcon size={16} className="text-text-tertiary/40" />
                      </div>
                    </div>
                  }
                >
                {isLoading && images.length === 0 ? (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    <div className="flex-shrink-0 w-16 h-16 rounded-lg bg-bg-elevated flex items-center justify-center">
                      <Loader2 size={16} className="text-text-secondary animate-spin" />
                    </div>
                  </div>
                ) : images.length > 0 ? (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {images.map((url, imgIndex) => {
                      const selectedVidIdx = selectedImg2vidIndex[record.id] ?? 0;
                      const selectedEditIdx = selectedImg2EditIndex[record.id] ?? 0;
                      const isVidSelected = selectedVidIdx === imgIndex;
                      const isEditSelected = selectedEditIdx === imgIndex;
                      return (
                      <div
                        key={imgIndex}
                        className={`relative flex-shrink-0 rounded-lg overflow-hidden bg-bg-elevated cursor-pointer group ${isVidSelected || isEditSelected ? 'ring-2 ring-purple-500' : ''}`}
                        onClick={() => {
                          if (images.length > 1) {
                            setSelectedImg2vidIndex(prev => ({ ...prev, [record.id]: imgIndex }));
                            setSelectedImg2EditIndex(prev => ({ ...prev, [record.id]: imgIndex }));
                          }
                          openLightbox(recordIndex, imgIndex);
                        }}
                        title={images.length === 1 ? '点击查看大图' : `已选第 ${imgIndex + 1} 张`}
                      >
                        <AspectAwareImage
                          src={url}
                          alt={`图片 ${imgIndex + 1}`}
                          maxHeight={64}
                          objectFit="cover"
                          className="group-hover:scale-105 transition-transform"
                        />
                        {/* 收藏：右上 */}
                        <button
                          onClick={(e) => { e.stopPropagation(); handleToggleFavorite(url, record.prompt); }}
                          className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/50 flex items-center justify-center transition-opacity hover:bg-black/70"
                          style={{ opacity: isFav(url) ? 1 : undefined }}
                        >
                          <Heart size={11} className={isFav(url) ? 'fill-red-500 text-red-500' : 'text-white opacity-0 group-hover:opacity-100 transition-opacity'} />
                        </button>
                        {/* 编辑选中指示器：左上 */}
                        {images.length > 1 && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setSelectedImg2EditIndex(prev => ({ ...prev, [record.id]: imgIndex })); }}
                            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                              isEditSelected
                                ? 'bg-blue-500 text-white shadow-md'
                                : 'bg-black/40 text-white opacity-0 group-hover:opacity-100 hover:bg-black/60'
                            }`}
                            title={isEditSelected ? '已选为编辑图片' : '选为编辑图片'}
                            aria-label={isEditSelected ? '已选为编辑图片' : '选为编辑图片'}
                          >
                            <Palette size={11} />
                          </button>
                        )}
                        {/* 生视频选中指示器：左下 */}
                        {images.length > 1 && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setSelectedImg2vidIndex(prev => ({ ...prev, [record.id]: imgIndex })); }}
                            className={`absolute bottom-0.5 left-0.5 w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                              isVidSelected
                                ? 'bg-purple-500 text-white shadow-md'
                                : 'bg-black/40 text-white opacity-0 group-hover:opacity-100 hover:bg-black/60'
                            }`}
                            title={isVidSelected ? '已选为生视频图片' : '选为生视频图片'}
                            aria-label={isVidSelected ? '已选为生视频图片' : '选为生视频图片'}
                          >
                            {isVidSelected ? <Check size={11} /> : <Circle size={11} />}
                          </button>
                        )}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center pointer-events-none">
                          <ImageIcon size={14} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                      );
                    })}
                  </div>
                ) : null}
                </LazyGate>
                )}

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50">
                  <span className="text-xs text-text-secondary">
                    {images.length > 0 ? `${images.length} 张图片` : '暂无图片'}
                    {record.coins && ` · ${record.coins} RH币`}
                  </span>
                  {images.length > 0 && onNavigate && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          const idx = selectedImg2EditIndex[record.id] ?? 0;
                          handleImg2Edit(record, idx);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-blue-500 text-white hover:bg-blue-600 transition-all"
                        title={`使用第 ${(selectedImg2EditIndex[record.id] ?? 0) + 1} 张图片编辑`}
                      >
                        <Palette size={11} />编辑
                      </button>
                      <button
                        onClick={() => {
                          const selectedIdx = selectedImg2vidIndex[record.id] ?? 0;
                          const url = images[selectedIdx] ?? images[0];
                          handleGenerateLongVideoV2FromImage(url);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:opacity-90 transition-all"
                        title={`使用第 ${(selectedImg2vidIndex[record.id] ?? 0) + 1} 张图片生长视频 V2`}
                      >
                        <Video size={11} />长视频 V2
                      </button>
                      <button
                        onClick={() => {
                          const selectedIdx = selectedImg2vidIndex[record.id] ?? 0;
                          const url = images[selectedIdx] ?? images[0];
                          handleGenerateDaotaiH3FromImage(url);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90 transition-all"
                        title={`使用第 ${(selectedImg2vidIndex[record.id] ?? 0) + 1} 张图片走导演台 H3 det16`}
                      >
                        <Video size={11} />导演台 H3
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video history */}
      {activeTab === 'video' && filteredVideoRecords.length > 0 && (
        <div className="space-y-3">
          {/* 工作流筛选器（MiniMax 长视频 V2 统一列表） */}
          <div className="flex items-center gap-2 flex-wrap">
            {([
              { key: 'all', label: '全部' },
              { key: 'long_video', label: '长视频' },
            ] as const).map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setVideoFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  videoFilter === key
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white shadow-sm'
                    : 'bg-bg-elevated text-text-secondary hover:text-text-primary border border-border'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {filteredVideoRecords
            .filter((r) => {
              if (videoFilter === 'all') return true;
              if (videoFilter === 'long_video') {
                // MiniMax 长视频 V2（含旧 MiniMax 长视频）统一显示
                const LONG_VIDEO_IDS = [
                  '2092046754606030850', // 长视频 V2
                  '2091369701523136514', // MiniMax 长视频
                ];
                return LONG_VIDEO_IDS.includes(r.workflowId ?? '');
              }
              return true;
            })
            .map((record) => {
            const firstIsVideo = isVideoUrl(record.images[0] || '');
            return (
              <div
                key={record.id}
                className="rounded-xl bg-bg-surface border border-border p-4"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-500 text-[10px]">
                        图生视频
                      </span>
                      <span className="text-xs text-text-secondary flex items-center gap-1">
                        <Clock size={11} />
                        {formatDate(record.createdAt)}
                      </span>
                    </div>
                    {record.prompt && (
                      <p className="text-sm text-text-primary line-clamp-2 mt-1">
                        {record.prompt}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {record.prompt?.trim() && (
                      <button
                        onClick={() => handleCopyPrompt(record.prompt!)}
                        className="w-7 h-7 rounded-lg hover:bg-blue-500/20 flex items-center justify-center text-text-secondary hover:text-blue-400 transition-colors"
                        title="复制提示词"
                      >
                        <Copy size={14} />
                      </button>
                    )}
                    <button
                      onClick={() => handleVideoRegenerate(record)}
                      className="w-7 h-7 rounded-lg hover:bg-green-500/20 flex items-center justify-center text-text-secondary hover:text-green-400 transition-colors"
                      title="再次生成"
                    >
                      <RotateCcw size={14} />
                    </button>
                    <button
                      onClick={() => handleVideoToggleFavorite(record)}
                      className="w-7 h-7 rounded-lg hover:bg-pink-500/20 flex items-center justify-center transition-colors"
                      style={{ color: isVideoFav(record.images[0] || '') ? '#ec4899' : undefined }}
                      title={isVideoFav(record.images[0] || '') ? '取消收藏' : '收藏视频'}
                    >
                      <Heart size={14} />
                    </button>
                    <button
                      onClick={() => handleDeleteVideo(record.id)}
                      className="w-7 h-7 rounded-lg hover:bg-red-500/20 flex items-center justify-center text-text-secondary hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Media preview — video player or image */}
                {record.images && record.images.length > 0 && (
                  <LazyGate
                    placeholder={
                      <div className="mb-3 w-full h-40 rounded-lg bg-bg-elevated flex items-center justify-center">
                        <ImageIcon size={18} className="text-text-tertiary/40" />
                      </div>
                    }
                  >
                  <div className="mb-3">
                    {firstIsVideo ? (
                      <video
                        src={record.images[0]}
                        controls
                        preload="none"
                        poster=""
                        className="w-full max-h-80 rounded-lg bg-black"
                      />
                    ) : (
                      <div className="flex justify-center">
                        <AspectAwareImage
                          src={record.images[0]}
                          alt="Generated"
                          maxHeight={240}
                          objectFit="contain"
                          className="rounded-lg"
                        />
                      </div>
                    )}
                    {!firstIsVideo && record.images.length > 1 && (
                      <div className="flex gap-1.5 mt-1.5 overflow-x-auto">
                        {record.images.slice(1, 5).map((url, imgIndex) => (
                          <AspectAwareImage
                            key={imgIndex}
                            src={url}
                            alt={`预览 ${imgIndex + 2}`}
                            maxHeight={56}
                            objectFit="cover"
                            className="rounded-lg flex-shrink-0"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  </LazyGate>
                )}

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50">
                  <span className="text-xs text-text-secondary">
                    {record.images.length} {firstIsVideo ? '个视频' : '张图片'}
                    {record.coins && ` · ${record.coins} RH币`}
                  </span>
                  {record.images[0] && (
                    <a
                      href={record.images[0]}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:text-primary/80 transition-colors flex items-center gap-1"
                    >
                      {firstIsVideo ? <Video size={12} /> : <ImageIcon size={12} />}
                      {firstIsVideo ? '下载视频' : '下载图片'}
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Favorites tab */}
      {activeTab === 'favorites' && (
        <div className="space-y-4">
          {/* 视频收藏 */}
          {favorites.filter((f) => f.isVideo).length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm text-text-secondary">视频收藏</span>
              </div>
              <div className="space-y-2">
                {favorites
                  .filter((f) => f.isVideo)
                  .map((item) => (
                    <div key={item.id} className="rounded-xl bg-bg-surface border border-border p-3">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0 flex-1">
                          {item.prompt && (
                            <p className="text-sm text-text-primary line-clamp-2">{item.prompt}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => {
                              // 从收藏还原 VideoHistoryRecord 并再次生成
                              const record: VideoHistoryRecord = {
                                id: item.id,
                                prompt: item.prompt || '',
                                images: [item.imageRef || item.imageUrl || ''],
                                coins: null,
                                taskId: null,
                                createdAt: item.timestamp,
                                workflowId: item.workflowId,
                              };
                              handleVideoRegenerate(record);
                            }}
                            className="w-7 h-7 rounded-lg hover:bg-green-500/20 flex items-center justify-center text-text-secondary hover:text-green-400 transition-colors"
                            title="再次生成"
                          >
                            <RotateCcw size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteFavorite(item.id)}
                            className="w-7 h-7 rounded-lg hover:bg-red-500/20 flex items-center justify-center text-text-secondary hover:text-red-400 transition-colors"
                            title="删除收藏"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      {/* 视频预览 */}
                      {(item.imageUrl || item.imageRef) && (
                        <LazyGate
                          placeholder={
                            <div className="w-full h-28 rounded-lg bg-bg-elevated flex items-center justify-center">
                              <Video size={18} className="text-text-tertiary/40" />
                            </div>
                          }
                        >
                        <video
                          src={item.imageUrl || item.imageRef || ''}
                          controls
                          preload="none"
                          className="w-full max-h-48 rounded-lg bg-black"
                        />
                        </LazyGate>
                      )}
                    </div>
                  ))}
              </div>
            </>
          )}

          {/* 图片收藏 */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-text-secondary">
              图片收藏 {favorites.filter((f) => !f.isVideo).length > 0 && `(${favorites.filter((f) => !f.isVideo).length})`}
            </span>
            {favorites.filter((f) => !f.isVideo).length > 0 && (
              <button
                onClick={handleClearFavorites}
                className="text-xs text-red-400 hover:text-red-300 transition-colors flex items-center gap-1"
              >
                <Trash2 size={12} />
                清空全部
              </button>
            )}
          </div>

          {favorites.filter((f) => !f.isVideo).length === 0 && !favorites.some((f) => f.isVideo) ? (
            <div className="flex flex-col items-center justify-center py-20 text-text-secondary">
              <Heart size={48} className="mb-4 opacity-30" />
              <p className="text-sm">暂无收藏</p>
              <p className="text-xs text-text-tertiary mt-1">在历史记录中点击红心按钮添加收藏</p>
            </div>
          ) : favorites.filter((f) => !f.isVideo).length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-text-tertiary">
              <p className="text-sm">暂无图片收藏</p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {favorites
                .filter((f) => !f.isVideo)
                .map((item) => (
                  <div
                    key={item.id}
                    className="relative rounded-lg overflow-hidden bg-bg-elevated group cursor-pointer"
                    onClick={() => item.imageUrl && setLightboxFavoriteIndex(item.id === favorites[0]?.id ? 0 : favorites.findIndex((f) => f.id === item.id))}
                  >
                    {item.imageUrl ? (
                      <LazyGate
                        placeholder={
                          <div className="w-[80px] h-[120px] bg-bg-elevated flex items-center justify-center">
                            <ImageIcon size={20} className="text-text-tertiary/40" />
                          </div>
                        }
                      >
                        <AspectAwareImage
                          src={item.imageUrl}
                          alt="收藏"
                          maxHeight={120}
                          objectFit="cover"
                          className="group-hover:scale-105 transition-transform"
                        />
                      </LazyGate>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-text-tertiary bg-bg-elevated" style={{ width: 80, height: 120 }}>
                        <ImageIcon size={20} className="opacity-40" />
                        <span className="text-[9px] mt-1 opacity-60">图片已失效</span>
                      </div>
                    )}
                    <div className="absolute top-1 right-1 flex items-center gap-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleToggleFavorite(item.imageUrl ?? "", item.prompt, item.id); }}
                        className="w-7 h-7 rounded-full bg-black/50 flex items-center justify-center hover:bg-black/70 transition-colors"
                        title="取消收藏"
                      >
                        <Heart size={14} className="fill-red-500 text-red-500" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteFavorite(item.id); }}
                        className="w-7 h-7 rounded-full bg-black/50 flex items-center justify-center hover:bg-black/70 transition-colors text-white"
                        title="删除收藏"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                      {item.prompt && (
                        <p className="text-[10px] text-white/80 line-clamp-1">{item.prompt}</p>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Lightbox for images */}
      {activeTab === 'image' && lightboxRecordIndex !== null && currentUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/95"
          onClick={closeLightbox}
        >
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 z-10" onClick={(e) => e.stopPropagation()}>
            <span className="text-sm text-text-secondary">
              {globalIndex} / {globalTotal}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => { e.stopPropagation(); handleToggleFavorite(currentUrl, records[lightboxRecordIndex]?.prompt); }}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
              >
                <Heart size={18} className={isFav(currentUrl) ? 'fill-red-500 text-red-500' : 'text-white'} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleDownload(currentUrl); }}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
              >
                <Download size={18} />
              </button>
              <button
                onClick={closeLightbox}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <img
            src={currentUrl}
            alt="Preview"
            className="absolute inset-0 w-full h-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />

          {(lightboxRecordIndex > 0 || lightboxImageIndex > 0) && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (lightboxImageIndex > 0) {
                  setLightboxImageIndex(lightboxImageIndex - 1);
                } else if (lightboxRecordIndex > 0) {
                  pinRecord(records[lightboxRecordIndex - 1]);
                  setLightboxRecordIndex(lightboxRecordIndex - 1);
                  const prevImages = getRecordImages(records[lightboxRecordIndex - 1]);
                  setLightboxImageIndex(prevImages.length - 1);
                }
              }}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-black/40 flex items-center justify-center text-white hover:bg-black/60 transition-colors text-2xl z-10"
            >
              ‹
            </button>
          )}
          {globalIndex < globalTotal && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                const currentImagesList = getRecordImages(records[lightboxRecordIndex]);
                if (lightboxImageIndex < currentImagesList.length - 1) {
                  setLightboxImageIndex(lightboxImageIndex + 1);
                } else if (lightboxRecordIndex < records.length - 1) {
                  pinRecord(records[lightboxRecordIndex + 1]);
                  setLightboxRecordIndex(lightboxRecordIndex + 1);
                  setLightboxImageIndex(0);
                }
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-black/40 flex items-center justify-center text-white hover:bg-black/60 transition-colors text-2xl z-10"
            >
              ›
            </button>
          )}
        </div>
      )}

      {/* Lightbox for favorites */}
      {activeTab === 'favorites' && lightboxFavoriteIndex !== null && favorites[lightboxFavoriteIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/95"
          onClick={closeLightbox}
        >
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 z-10" onClick={(e) => e.stopPropagation()}>
            <span className="text-sm text-text-secondary">
              {lightboxFavoriteIndex + 1} / {favorites.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => { e.stopPropagation(); handleToggleFavorite(favorites[lightboxFavoriteIndex].imageUrl ?? ""); }}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
              >
                <Heart size={18} className={isFav(favorites[lightboxFavoriteIndex].imageUrl ?? "") ? 'fill-red-500 text-red-500' : 'text-white'} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleDownload(favorites[lightboxFavoriteIndex].imageUrl ?? ""); }}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
              >
                <Download size={18} />
              </button>
              <button
                onClick={closeLightbox}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <img
            src={favorites[lightboxFavoriteIndex].imageUrl}
            alt="Preview"
            className="absolute inset-0 w-full h-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />

          {lightboxFavoriteIndex > 0 && (
            <button
              onClick={(e) => { e.stopPropagation(); setLightboxFavoriteIndex(lightboxFavoriteIndex - 1); }}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-black/40 flex items-center justify-center text-white hover:bg-black/60 transition-colors text-2xl z-10"
            >
              ‹
            </button>
          )}
          {lightboxFavoriteIndex < favorites.length - 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); setLightboxFavoriteIndex(lightboxFavoriteIndex + 1); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-black/40 flex items-center justify-center text-white hover:bg-black/60 transition-colors text-2xl z-10"
            >
              ›
            </button>
          )}
        </div>
      )}

      {/* ── GPT Image 2 历史 ── */}
      {activeTab === 'gpt-image-2' && (
        <div className="space-y-3">
          <div className="flex items-center justify-end">
            {gpt2Records.length > 0 && (
              <button
                onClick={handleClearGpt2}
                className="text-xs text-red-400 hover:text-red-300 transition-colors"
              >
                清除全部
              </button>
            )}
          </div>

          {gpt2Records.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-text-secondary">
              <ImageIcon size={48} className="mb-4 opacity-30" />
              <p className="text-sm">暂无 GPT Image 2 历史记录</p>
            </div>
          ) : (
            <div className="space-y-3">
              {gpt2Records.map((record) => {
                const cached = gpt2CachedImages[record.id] || [];
                const images = cached.filter(Boolean);
                return (
                  <div
                    key={record.id}
                    className="rounded-xl bg-bg-surface border border-border p-4"
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[10px]">
                            GPT Image 2
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 text-[10px]">
                            {record.mode === 'edit' ? '图片编辑' : '文生图'}
                          </span>
                          {record.style && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-500 text-[10px]">
                              {record.style}
                            </span>
                          )}
                          <span className="text-xs text-text-secondary flex items-center gap-1">
                            <Clock size={11} />
                            {formatDate(record.createdAt)}
                          </span>
                        </div>
                        {record.prompt && (
                          <p className="text-sm text-text-primary line-clamp-2 mt-1">
                            {record.prompt}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {record.prompt?.trim() && onNavigate && (
                          <button
                            onClick={() => handleRegenerateGpt2(record)}
                            className="w-7 h-7 rounded-lg hover:bg-primary/20 flex items-center justify-center text-text-secondary hover:text-primary transition-colors"
                            title="重新生成"
                          >
                            <RotateCcw size={14} />
                          </button>
                        )}
                        {record.prompt?.trim() && (
                          <button
                            onClick={() => handleCopyPrompt(record.prompt!)}
                            className="w-7 h-7 rounded-lg hover:bg-blue-500/20 flex items-center justify-center text-text-secondary hover:text-blue-400 transition-colors"
                            title="复制提示词"
                          >
                            <Copy size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteGpt2(record.id)}
                          className="w-7 h-7 rounded-lg hover:bg-red-500/20 flex items-center justify-center text-text-secondary hover:text-red-400 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <LazyGate
                      onVisible={() => loadGpt2RecordImages(record)}
                      onHidden={() => releaseGpt2RecordImages(record.id)}
                      placeholder={
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          <div className="flex-shrink-0 w-16 h-16 rounded-lg bg-bg-elevated flex items-center justify-center">
                            <ImageIcon size={16} className="text-text-tertiary/40" />
                          </div>
                        </div>
                      }
                    >
                    {images.length > 0 ? (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {images.map((url, imgIndex) => {
                          const selectedVidIdx = selectedGpt2Img2vidIdx[record.id] ?? 0;
                          const selectedEditIdx = selectedGpt2EditIdx[record.id] ?? 0;
                          const isVidSelected = selectedVidIdx === imgIndex;
                          const isEditSelected = selectedEditIdx === imgIndex;
                          return (
                          <div
                            key={imgIndex}
                            className={`relative flex-shrink-0 rounded-lg overflow-hidden bg-bg-elevated cursor-pointer group transition-all ${
                              images.length > 1
                                ? `hover:ring-2 hover:ring-blue-400 ${isVidSelected || isEditSelected ? 'ring-2 ring-purple-500' : ''}`
                                : 'hover:ring-2 hover:ring-primary'
                            }`}
                            onClick={() => {
                              if (images.length > 1) {
                                setSelectedGpt2Img2vidIdx(prev => ({ ...prev, [record.id]: imgIndex }));
                                setSelectedGpt2EditIdx(prev => ({ ...prev, [record.id]: imgIndex }));
                              }
                              setGpt2LightboxIdx(gpt2Records.findIndex((r) => r.id === record.id));
                              setGpt2LightboxImgIdx(imgIndex);
                              pinnedIdsRef.current.add(record.id);
                              visibleIdsRef.current.add(record.id);
                              if (!gpt2CachedImages[record.id]) void loadGpt2RecordImages(record);
                            }}
                          >
                            <AspectAwareImage
                              src={url}
                              alt={`图片 ${imgIndex + 1}`}
                              maxHeight={120}
                              objectFit="cover"
                              className="group-hover:scale-105 transition-transform"
                            />
                            {/* 编辑选中指示器 — 左上角 */}
                            {images.length > 1 && (
                              <div
                                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                                  isEditSelected
                                    ? 'bg-blue-500 text-white shadow-md'
                                    : 'bg-black/40 text-white opacity-0 group-hover:opacity-100 hover:bg-black/60'
                                }`}
                                onClick={(e) => { e.stopPropagation(); setSelectedGpt2EditIdx(prev => ({ ...prev, [record.id]: imgIndex })); }}
                                title={isEditSelected ? '已选为编辑图片' : '选为编辑图片'}
                              >
                                <Palette size={11} />
                              </div>
                            )}
                            {/* 生视频选中指示器 — 左下角 */}
                            {images.length > 1 && (
                              <div
                                className={`absolute bottom-0.5 left-0.5 w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                                  isVidSelected
                                    ? 'bg-purple-500 text-white shadow-md'
                                    : 'bg-black/40 text-white opacity-0 group-hover:opacity-100 hover:bg-black/60'
                                }`}
                                onClick={(e) => { e.stopPropagation(); setSelectedGpt2Img2vidIdx(prev => ({ ...prev, [record.id]: imgIndex })); }}
                                title={isVidSelected ? '已选为生视频图片' : '选为生视频图片'}
                              >
                                {isVidSelected ? <Check size={11} /> : <Circle size={11} />}
                              </div>
                            )}
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                              <ImageIcon size={18} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                          </div>
                        );
                        })}
                      </div>
                    ) : (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        <div className="flex-shrink-0 w-16 h-16 rounded-lg bg-bg-elevated flex items-center justify-center">
                          <Loader2 size={16} className="text-text-secondary animate-spin" />
                        </div>
                      </div>
                    )}
                    </LazyGate>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-text-secondary">
                        {images.length > 0 ? `${images.length} 张图片 · ${record.quality} · ${record.size}` : '暂无图片'}
                      </span>
                      {images.length > 0 && onNavigate && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleGpt2Edit(record, selectedGpt2EditIdx[record.id] ?? 0)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-blue-500 text-white hover:bg-blue-600 transition-all"
                            title={`使用第 ${(selectedGpt2EditIdx[record.id] ?? 0) + 1} 张图片编辑`}
                          >
                            <Palette size={11} />编辑
                          </button>
                          <button
                            onClick={() => handleGpt2LongVideoV2(record, selectedGpt2Img2vidIdx[record.id] ?? 0)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:opacity-90 transition-all"
                            title={`使用第 ${(selectedGpt2Img2vidIdx[record.id] ?? 0) + 1} 张图片生长视频 V2`}
                          >
                            <Video size={11} />长视频 V2
                          </button>
                          <button
                            onClick={() => handleGpt2DaotaiH3(record, selectedGpt2Img2vidIdx[record.id] ?? 0)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90 transition-all"
                            title={`使用第 ${(selectedGpt2Img2vidIdx[record.id] ?? 0) + 1} 张图片走导演台 H3 det16`}
                          >
                            <Video size={11} />导演台 H3
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── GPT Image 2 Lightbox ── */}
      {activeTab === 'gpt-image-2' && gpt2LightboxIdx !== null && (
        <LightboxViewer
          images={(() => {
            const rec = gpt2Records[gpt2LightboxIdx];
            if (!rec) return [];
            return (gpt2CachedImages[rec.id] || []).filter(Boolean);
          })()}
          currentIndex={gpt2LightboxImgIdx}
          onClose={() => setGpt2LightboxIdx(null)}
          onPrev={() => {
            if (gpt2LightboxImgIdx > 0) {
              setGpt2LightboxImgIdx((i) => i - 1);
            } else if (gpt2LightboxIdx > 0) {
              const prevRec = gpt2Records[gpt2LightboxIdx - 1];
              const prevImages = (gpt2CachedImages[prevRec.id] || []).filter(Boolean);
              setGpt2LightboxIdx((i) => (i ?? 0) - 1);
              setGpt2LightboxImgIdx(prevImages.length - 1);
            }
          }}
          onNext={() => {
            const rec = gpt2Records[gpt2LightboxIdx];
            const images = (gpt2CachedImages[rec?.id ?? ''] || []).filter(Boolean);
            if (gpt2LightboxImgIdx < images.length - 1) {
              setGpt2LightboxImgIdx((i) => i + 1);
            } else if (gpt2LightboxIdx !== null && gpt2LightboxIdx < gpt2Records.length - 1) {
              setGpt2LightboxIdx((i) => (i ?? 0) + 1);
              setGpt2LightboxImgIdx(0);
            }
          }}
          onToggleFavorite={(url) => {
            const rec = gpt2Records[gpt2LightboxIdx];
            toggleGpt2Favorite(url, rec?.prompt);
            getFavoritesAsync().then(setFavorites).catch(() => {});
          }}
          onDownload={(url) => {
            const link = document.createElement('a');
            link.href = url;
            link.download = `gpt-image-2-${Date.now()}.png`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.click();
          }}
          isFavorite={(url) => favorites.some((f) => f.imageUrl === url)}
          globalIndex={(() => {
            let idx = 0;
            for (let i = 0; i < gpt2LightboxIdx; i++) {
              idx += (gpt2CachedImages[gpt2Records[i].id] || []).filter(Boolean).length;
            }
            return idx + gpt2LightboxImgIdx + 1;
          })()}
          globalTotal={gpt2Records.reduce((sum, r) => sum + (gpt2CachedImages[r.id] || []).filter(Boolean).length, 0)}
        />
      )}
    </div>
  );
}
