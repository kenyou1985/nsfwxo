import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Loader2, Upload, X, Clapperboard, Layers, Image as ImageIcon, Copy, Trash2, Check, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { GirlfriendSelector } from './GirlfriendSelector';
import { PosePresetSelector } from './PosePresetSelector';
import { EroticCreationPanel, EroticImageRef, EroticDuration, EroticLevel, SupplementaryMode } from './EroticCreationPanel';
const ThemeLibraryPanel = React.lazy(() => import('./ThemeLibraryPanel'));

import { extractImageDna, ImageDnaResult } from '../services/promptApi';
import { compressDataUrlIfNeeded, compressImageFile, isHeicDataUrl } from '../utils/imagePreprocess';
import type { GirlfriendPreset } from '../data/girlfriendPresets';
import type { ThemeEntry } from '../data/themeLibrary';

// ─── 导演台 H3 (det16) — 生视频面板 ─────────────────────────────────────────
// 复用导演台工作流 2110330160000516098（det16 全局自动切分，自杀式免扣分）的
// 生视频能力。提交走 nsfwxo 后端 /api/daotai 同源代理（8765 停用也能独立运行），
// 任务挂载到页面顶部 VideoTaskList（localStorage 持久化，刷新后继续轮询），
// 产物为本地视频 URL。
import { getDefaultDaotaiWorkflow, daotaiWorkflowMeta } from '../utils/daotaiWorkflow';
import { H3PromptEditor } from './H3PromptEditor';
import { ShotDirectorPanel } from './ShotDirectorPanel';
import { setActiveTheme } from '../services/themeVideoStore';

interface DaotaiRefImage {
  path: string; // 本地 data URL（或历史任务遗留的引用）
  url: string;  // 本地 data URL：提交视频时随请求一起发给后端，由后端落盘并在任务线程上传
  id?: string;  // 稳定的图片标识（避免把巨大 data URL 当依赖 key）
}

interface DaotaiTaskListHandle {
  submitDaotaiTask: (prompt: string, body: Record<string, unknown>, preview?: string) => void;
}

interface DaotaiH3PanelProps {
  apiKey: string;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
  /** 页面顶部 VideoTaskList 的句柄：H3 任务挂载到全局任务列表，刷新后恢复轮询 */
  taskListRef?: React.RefObject<DaotaiTaskListHandle | null>;
  /** 从 GPT Image2 / 历史记录导入的图片，自动填入 ref_image_0 */
  initialImage?: { path: string; url?: string } | null;
  initialPrompt?: string;
  workflowId?: string;
  /** 切换生视频模型（仅 Pika 多段 / pika30s） */
  onWorkflowChange?: (workflowId: string) => void;
  /** 当前默认模型 id，用于显示「默认」标记 */
  defaultWorkflowId?: string;
  /** 设为默认模型 */
  onSetDefaultWorkflow?: (workflowId: string) => void;
}

export const PIKA_MODEL_OPTIONS = [
  { id: '2137036636148441089', label: 'Pika 多段 · 6参考 · 越狱+超分', short: 'Pika 多段 6 参考' },
  { id: '2137047039325614081', label: 'pika30s · 二采超分', short: 'pika30s' },
];

export const DURATION_OPTIONS = [
  { value: 13, label: '13 秒/段' },
  { value: 15, label: '15 秒/段' },
  { value: 20, label: '20 秒/段' },
  { value: 30, label: '30 秒/段' },
];

export const RESOLUTION_OPTIONS = [
  { value: 0.1, label: '0.1（快速探测）' },
  { value: 0.2, label: '0.2（默认）' },
  { value: 0.3, label: '0.3' },
  { value: 0.4, label: '0.4' },
  { value: 0.5, label: '0.5（720p）' },
  { value: 0.7, label: '0.7' },
  { value: 1.0, label: '1.0（1080p）' },
];

export const ASPECT_RATIO_OPTIONS = [
  { value: '9:16', label: '9:16 竖屏' },
  { value: '16:9', label: '16:9 横屏' },
  { value: '1:1', label: '1:1 方形' },
  { value: '4:3', label: '4:3' },
  { value: 'match', label: '跟随参考图' },
];

// MAX_REFS 由 workflowId 决定（det16=5 / Chain=6）


function sanitizeRefTags(text: string, refCount: number): string {
  let out = text;
  if (refCount >= 2) {
    // 双参考图：强制女=Picture1、男=Picture2，防止性别/参考槽互换生成双男
    out = out
      .replace(/<Subject\s+1>[^\n]{0,40}@Man/g, '<Subject 1> is @Woman')
      .replace(/(<Subject\s+2>[^\n]{0,60}?)<Picture\s+1>/gi, '$1<Picture 2>');
  } else {
    out = out
      .replace(/<Subject\s+2>\s*is\s*@Man\s*<Picture\s+2>/gi, '<Subject 2> is @Man (not in the reference image)')
      .replace(/\s*If\s*<Picture\s+2>\s*is not uploaded as a reference image,\s*generate him from this description\./gi, ' Generate him from this description.')
      .replace(/<Picture\s+2>/g, '<Subject 2>');
  }
  // 轮奸/双男主题：第三名男子也是 @Man。未上传 Picture 3 时不再让模型去找参考图，
  // 改为按文字描述生成；只有上传了第 3 张参考图才保留 <Picture 3>。
  if (refCount < 3 && /<Subject\s+3>\s*is\s*@Man\s*<Picture\s+3>/i.test(out)) {
    out = out
      .replace(/<Subject\s+3>\s*is\s*@Man\s*<Picture\s+3>/gi, '<Subject 3> is @Man (not in the reference image)')
      .replace(/\s*If\s*<Picture\s+3>\s*is not uploaded as a reference image,\s*generate him from this description\./gi, ' Generate him from this description.')
      .replace(/<Picture\s+3>/g, '<Subject 3>');
  }
  return out;
}

export function DaotaiH3Panel({ apiKey, onError, onSuccess, taskListRef, initialImage, initialPrompt, workflowId, onWorkflowChange, defaultWorkflowId, onSetDefaultWorkflow }: DaotaiH3PanelProps) {
  // 5 固定槽参考图（与导演台一致；槽位索引与数字人锚定对齐）
  const activeWorkflowId = workflowId || getDefaultDaotaiWorkflow();
  const wfMeta = daotaiWorkflowMeta(activeWorkflowId);
  const MAX_REFS = wfMeta.maxRefs;
  const [refs, setRefs] = useState<(DaotaiRefImage | null)[]>(Array(MAX_REFS).fill(null));
  useEffect(() => {
    if (activeWorkflowId === '2117221178451431425') {
      setDuration(30);
      setTargetSegs('2');
      setLoopRoutes(1);
    } else if (activeWorkflowId === '2137047039325614081') {
      // pika30s：干净画布 + 提交期注入，默认一段 30s、清晰度固定 0.2（默认）
      setDuration(30);
      setTargetSegs('1');
      setLoopRoutes(1);
      setResolution(0.2);
    } else if (activeWorkflowId === '2137036636148441089') {
      // Pika 单次最多 15s：默认 30s 按两段 15s 提交；用户可在目标段数改更多段
      setDuration(15);
      setTargetSegs('2');
      setLoopRoutes(2);
    } else {
      setDuration(15);
      setTargetSegs('4');
      setLoopRoutes(1);
    }
  }, [activeWorkflowId]);
  useEffect(() => {
    setRefs(prev => {
      const next = Array(MAX_REFS).fill(null) as (DaotaiRefImage | null)[];
      for (let i = 0; i < Math.min(prev.length, MAX_REFS); i++) next[i] = prev[i];
      return next;
    });
  }, [MAX_REFS]);
  useEffect(() => {
    if (!initialImage?.path) return;
    setRefs(prev => {
      const next = [...prev];
      next[0] = { path: initialImage.path, url: initialImage.url || initialImage.path };
      return next;
    });
  }, [initialImage?.path, initialImage?.url]);

  useEffect(() => {
    if (!initialPrompt) return;
    setPrompt(initialPrompt);
  }, [initialPrompt]);
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  const [promptCollapsed, setPromptCollapsed] = useState(true);
  // 主题预设库默认折叠且不挂载：ThemeLibraryPanel 依赖的 themeLibrary.ts +
  // themeTranslations.json 解包后有 17MB+，首屏自动加载会明显抬高内存。
  const [themePanelOpen, setThemePanelOpen] = useState(false);
  const [menuCollapsed, setMenuCollapsed] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [promptTabs, setPromptTabs] = useState<string[]>([]);
  const [activePromptTab, setActivePromptTab] = useState(0);
  const [duration, setDuration] = useState(15);
  const [shotsPerSeg, setShotsPerSeg] = useState(1);
  const [targetSegs, setTargetSegs] = useState('4');
  const [loopRoutes, setLoopRoutes] = useState(1);
  const [resolution, setResolution] = useState(0.5);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [submitting, setSubmitting] = useState(false);
  // ── 数字人锚定 ──────────────────────────────────────────────────────────
  const [selectedGirlfriends, setSelectedGirlfriends] = useState<(GirlfriendPreset | undefined)[]>([]);
  const [girlfriendUploading, setGirlfriendUploading] = useState(false);

  // ── 情色创作模式（复用 V2 面板组件：方向/时长/条数/Skill 触发/姿势道具场景补充）─
  const [eroticMode, setEroticMode] = useState(false);
  const [eroticLevel, setEroticLevel] = useState<EroticLevel>('normal');
  const [eroticDuration, setEroticDuration] = useState<EroticDuration>(60);
  const [eroticCount, setEroticCount] = useState(1);
  const [eroticSupplementary, setEroticSupplementary] = useState('');
  const [eroticSupplementaryMode, setEroticSupplementaryMode] = useState<SupplementaryMode>('unified');
  const [eroticSupplementaryItems, setEroticSupplementaryItems] = useState<string[]>([]);
  // DNA 提取状态
  const [imageDna, setImageDna] = useState<ImageDnaResult | null>(null);
  const [dnaLoading, setDnaLoading] = useState(false);
  const [dnaError, setDnaError] = useState<string | null>(null);

  // ── 参考图上传（按槽位） ────────────────────────────────────────────────
  const handleUpload = useCallback(
    async (file: File, slotIdx: number) => {
      if (refs[slotIdx]) {
        onError(`第 ${slotIdx + 1} 个槽位已有图片，请先移除`);
        return;
      }
      setUploadingSlot(slotIdx);
      try {
        // 延迟上传：这里只做本地压缩 + 转 data URL 预览，不再提前上传 RunningHub。
        // 真正的上传发生在点击「提交 / 生成视频」提交任务时，由后端随任务一起上传。
        const compressed = await compressImageFile(file);
        const dataUrl: string = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('图片读取失败'));
          reader.readAsDataURL(compressed);
        });
        setRefs((prev) => {
          const next = [...prev];
          next[slotIdx] = { path: dataUrl, url: dataUrl, id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` };
          return next;
        });
        onSuccess(`参考图已添加（${slotIdx + 1}/${MAX_REFS}），提交视频时一起上传`);
      } catch (err) {
        onError(`参考图添加失败: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setUploadingSlot(null);
      }
    },
    [refs, onError, onSuccess],
  );

  const removeRef = useCallback((idx: number) => {
    setRefs((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
    // 同步清空该槽位的数字人锚定
    setSelectedGirlfriends((prev) => {
      if (idx >= prev.length || !prev[idx]) return prev;
      const next = [...prev];
      next[idx] = undefined;
      return next;
    });
  }, []);

  // ── 数字人锚定（选预设 → 读取头像为本地 data URL → 填入空槽，提交时才上传） ──
  const handleGirlfriendSelect = useCallback(async (gf: GirlfriendPreset) => {
    const gfKey = gf.isCustom ? `custom_${gf.id}` : gf.id;
    const existingIdx = selectedGirlfriends.findIndex(
      (g) => g && (g.isCustom ? `custom_${g.id}` : g.id) === gfKey,
    );

    if (existingIdx >= 0) {
      setSelectedGirlfriends((prev) => {
        const next = [...prev];
        next[existingIdx] = undefined;
        return next;
      });
      setRefs((prev) => {
        const next = [...prev];
        next[existingIdx] = null;
        return next;
      });
      onSuccess(`已取消锚定「${gf.nameZh || gf.name}」（参考图 ${existingIdx + 1} 已清空）`);
      return;
    }

    const emptyIdx = refs.findIndex((r) => !r);
    if (emptyIdx < 0) {
      onError(`参考图已满（${MAX_REFS}/${MAX_REFS}），请先移除一张图片后再添加新的数字人`);
      return;
    }

    const slotIdx = emptyIdx;
    setSelectedGirlfriends((prev) => {
      const next = [...prev];
      while (next.length <= slotIdx) next.push(undefined);
      next[slotIdx] = gf;
      return next;
    });
    setGirlfriendUploading(true);
    try {
      let dataUrl = gf.portraitUrl;
      if (!dataUrl.startsWith('data:')) {
        const res = await fetch(gf.portraitUrl);
        if (!res.ok) throw new Error(`下载头像失败: HTTP ${res.status}`);
        const blob = await res.blob();
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('图片读取失败'));
          reader.readAsDataURL(blob);
        });
      }
      dataUrl = await compressDataUrlIfNeeded(dataUrl);
      if (isHeicDataUrl(dataUrl)) throw new Error('检测到 HEIC/HEIF 格式图片，请转换为 JPEG 后重新上传');
      setRefs((prev) => {
        const next = [...prev];
        next[slotIdx] = { path: dataUrl, url: dataUrl, id: `gf_${gf.id}_${Date.now()}` };
        return next;
      });
      onSuccess(`已锚定「${gf.nameZh || gf.name}」到参考图 ${slotIdx + 1}（提交视频时一起上传）`);
    } catch (err) {
      // 回滚选择状态，避免“已选但无图”
      setSelectedGirlfriends((prev) => {
        const next = [...prev];
        if (slotIdx < next.length) next[slotIdx] = undefined;
        return next;
      });
      const msg = err instanceof Error ? err.message : '头像加载失败';
      onError(`锚定「${gf.nameZh || gf.name}」失败: ${msg}`);
    } finally {
      setGirlfriendUploading(false);
    }
  }, [refs, selectedGirlfriends, onSuccess, onError]);

  // ── 姿势预设：追加到提示词 ───────────────────────────────────────────────
  const handlePoseSelect = useCallback((posePrompt: string, poseName: string) => {
    // 姿势预设是完整 H3 六段式提示词：直接替换，不再拼接旧内容
    setPrompt(posePrompt);
    setPromptCollapsed(false);
    onSuccess(`已应用姿势: ${poseName}`);
    setTimeout(() => {
      document.getElementById('h3-video-prompt')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  }, [onSuccess]);

  const handleCopyPrompt = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      onSuccess('提示词已复制');
      return;
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = prompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      onSuccess('提示词已复制');
    } catch { onError('复制失败'); }
  }, [prompt, onSuccess, onError]);

  // ── 图片 DNA 自动提取（情色创作模式开启 + 已上传图片时） ────────────────
  const refsKey = refs.map((r) => (r ? (r.id || r.path.slice(0, 64)) : '')).join(',');
  useEffect(() => {
    if (!eroticMode) return;
    const uploaded = refs.filter((r): r is DaotaiRefImage => !!r);
    if (uploaded.length === 0) return;

    let cancelled = false;
    const doExtract = async () => {
      setDnaLoading(true);
      setDnaError(null);
      setImageDna(null);
      try {
        // 逐张提取 DNA（最多 6 张），再合并；第二张起也会参与服装/场景/动作提取
        const toDataUrl = async (url: string) => {
          let dataUrl = url;
          if (dataUrl.startsWith('blob:') || dataUrl.startsWith('http')) {
            try {
              const resp = await fetch(dataUrl);
              const blob = await resp.blob();
              dataUrl = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result as string);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
              });
            } catch { /* use original */ }
          }
          dataUrl = await compressDataUrlIfNeeded(dataUrl);
          if (isHeicDataUrl(dataUrl)) throw new Error('检测到 HEIC/HEIF 格式图片，请转换为 JPEG 后重新上传');
          return dataUrl;
        };
        const results = await Promise.allSettled(
          uploaded.slice(0, 6).map(async (r) => extractImageDna(await toDataUrl(r.url)))
        );
        const ok = results.filter((x): x is PromiseFulfilledResult<ImageDnaResult> => x.status === 'fulfilled').map((x) => x.value);
        if (!ok.length) {
          const firstErr = results.find((x) => x.status === 'rejected') as PromiseRejectedResult | undefined;
          throw (firstErr?.reason || new Error('DNA 提取失败'));
        }
        const merged: ImageDnaResult = { ...ok[0] };
        const extra = ok.slice(1);
        if (extra.length) {
          const descriptions = [merged.character_description, ...extra.map((x) => x.character_description)].filter(Boolean);
          merged.character_description = [...new Set(descriptions)].join(' | ');
          const clothes = [merged.clothing_list, ...extra.map((x) => x.clothing_list)].flat().filter(Boolean);
          const seen = new Set<string>();
          merged.clothing_list = clothes.filter((c) => { const k = `${c.name}|${c.color}|${c.type}`; if (seen.has(k)) return false; seen.add(k); return true; });
          const actions = [merged.action_prediction, ...extra.map((x) => x.action_prediction)].filter(Boolean);
          merged.action_prediction = [...new Set(actions)].join('；');
          if (!merged.scene_description) merged.scene_description = extra.find((x) => x.scene_description)?.scene_description || '';
        }
        if (cancelled) return;
        setImageDna(merged);
      } catch (err) {
        if (cancelled) return;
        setDnaError(err instanceof Error ? err.message : 'DNA 提取失败');
      } finally {
        if (!cancelled) setDnaLoading(false);
      }
    };

    doExtract();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eroticMode, refsKey]);

  // ── 服装参考图插入（DNA 面板回调：插到槽位 1） ───────────────────────────
  const handleInsertClothingAsReference = useCallback(async (dataUrl: string, clothingName: string) => {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const mime = blob.type || 'image/png';
      const ext = mime.split('/')[1] || 'png';
      const safeName = clothingName.replace(/[^\w一-龥]+/g, '_').slice(0, 32) || 'clothing';
      const file = new File([blob], `${safeName}_${Date.now()}.${ext}`, { type: mime });
      await handleUpload(file, 0);
      if (eroticMode) setEroticMode(false);
      setImageDna(null);
      setDnaError(null);
      onSuccess(`已替换参考图为「${clothingName}」`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未知错误';
      onError(`插入参考图失败: ${msg}`);
    }
  }, [handleUpload, eroticMode, onError, onSuccess]);

  // ── 资产生成/上传成功：自动填入参考图槽（首个空槽，不触发 DNA 重提取） ──
  const handleInsertAssetAsReference = useCallback(async (dataUrl: string, assetName: string) => {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const mime = blob.type || 'image/png';
      const ext = mime.split('/')[1] || 'png';
      const safeName = (assetName || 'asset').replace(/[^\w一-龥]+/g, '_').slice(0, 32) || 'asset';
      const file = new File([blob], `${safeName}_${Date.now()}.${ext}`, { type: mime });
      // 填入第一个空槽，避免覆盖用户已上传的参考图
      const firstEmpty = refs.findIndex(r => !r);
      const slot = firstEmpty >= 0 ? firstEmpty : 0;
      await handleUpload(file, slot);
      // 插入资产参考图时自动关闭情色创作模式（避免 useEffect 再次触发 DNA 提取）
      if (eroticMode) setEroticMode(false);
      setImageDna(null);
      setDnaError(null);
      onSuccess(`资产「${assetName}」已自动填入参考图 ${slot + 1}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未知错误';
      onError(`资产参考图填入失败: ${msg}`);
    }
  }, [refs, handleUpload, eroticMode, onError, onSuccess]);

  // ── 提交（det16）：挂载到顶部 VideoTaskList，由全局任务列表轮询 ──────────
  const runSubmit = useCallback(
    async (
      trimmedPrompt: string,
      refList: DaotaiRefImage[],
      themeDuration?: 15 | 30 | 60 | 120 | 180,
    ) => {
      // 主题预设库的 15/30/60/120/180 秒是成片总时长；提交时换算成每路目标段数，
      // 避免 120/180 秒提示词仍被 det16 默认 4 段（60 秒）压扁。
      const _isForcedV5 = trimmedPrompt.includes('[H3_COMPACT_V5]');
      const _isForcedV3 = trimmedPrompt.includes('[H3_COMPACT_V3]') || trimmedPrompt.includes('[H3_COMPACT_V4]');
      const _isChainWorkflow = activeWorkflowId === '2117221178451431425';
      const _isPikaWorkflow = (activeWorkflowId === '2137036636148441089' || activeWorkflowId === '2137047039325614081');
      const _isForcedPaced = _isForcedV5 && (_isChainWorkflow || _isPikaWorkflow);
      const _paceMatch = trimmedPrompt.match(/\[H3_PACE:(chain30|pika15)_(\d+)\]/);
      const _paceShots = Number(_paceMatch?.[2] || 0);
      const _effectiveThemeDuration: 15 | 30 | 60 | 120 | 180 | undefined = themeDuration
        ?? (_paceMatch
          ? (_paceMatch[1] === 'chain30'
            ? 120
            : (_paceShots === 12 || _paceShots === 14 || _paceShots === 15)
              ? 60
              : _paceShots >= 30 ? 180 : 120)
          : undefined);
      const _themeSegDuration = daotaiWorkflowMeta(activeWorkflowId).segDuration || 15;
      const _themeSegs = _isForcedV5
        ? (_isChainWorkflow
            ? 4
            : _isPikaWorkflow
              ? Math.max(1, Math.min(16, Math.round((_effectiveThemeDuration || 120) / 15)))
              : Math.max(2, Math.min(16, Math.ceil((_effectiveThemeDuration || 120) / _themeSegDuration))))
        : _isForcedV3
        ? 4
        : _effectiveThemeDuration
        ? Math.max(
            activeWorkflowId === '2110330160000516098' ? 2 : 1,
            Math.min(16, Math.ceil(_effectiveThemeDuration / _themeSegDuration)),
          )
        : null;
      const segs = _themeSegs !== null ? String(_themeSegs) : targetSegs.trim();
      if (segs && (Number(segs) < 1 || Number(segs) > 16)) {
        onError('目标段数需在 1-16 之间');
        return;
      }
      if (!taskListRef?.current?.submitDaotaiTask) {
        onError('任务列表尚未就绪，请稍后重试');
        return;
      }
      setSubmitting(true);
      try {
        // 智能分段：每段分镜数 = ceil(总镜数 / 目标段数)；手动 >1 时尊重手动值。
        const _shotCount = (trimmedPrompt.match(/\[Shot\s+\d+\]/g) || []).length;
        const _segs = Math.max(1, Number(segs) || 4);
        const _autoPerSeg = Math.max(1, Math.ceil(_shotCount / _segs));
        const _perSeg = _effectiveThemeDuration
          ? _autoPerSeg
          : (shotsPerSeg > 1 ? shotsPerSeg : _autoPerSeg);
        const _segsNum = Math.max(1, Math.min(16, Number(segs) || 4));
        // Pika：并发路数（loop_routes）始终自动匹配目标段数，N 段即 N 路并发，无需手动设置。
        const _loopRoutes = _isPikaWorkflow
          ? _segsNum
          : (_isForcedV5
            ? (_isForcedPaced ? 2 : 1)
            : (_isForcedV3 ? 2 : (themeDuration ? 1 : loopRoutes)));
        const body: Record<string, unknown> = {
          prompt: trimmedPrompt,
          media: refList.map((r) => ({ type: 'reference_image', url: r.url })),
          workflow_id: activeWorkflowId,
          duration,
          resolution,
          aspect_ratio: aspectRatio,
          shots_per_seg: _perSeg,
          loop_routes: _loopRoutes,
          instance: 'plus',
        };
        if (segs) body.target_segs = Number(segs);

        // 第一张参考图作为任务卡片缩略图预览
        const preview = refList[0]?.url ?? '';
        taskListRef.current.submitDaotaiTask(trimmedPrompt, body, preview);
      } finally {
        setSubmitting(false);
      }
    },
    [activeWorkflowId, targetSegs, duration, resolution, aspectRatio, shotsPerSeg, loopRoutes, taskListRef, onError],
  );

  const handleSubmit = useCallback(() => {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      onError('请填写视频提示词（支持 H3 格式，含 [Shot N] 分镜标记）');
      return;
    }
    const refList = refs.filter((r): r is DaotaiRefImage => !!r);
    if (refList.length === 0) {
      onError('请至少上传一张参考图');
      return;
    }
    if (submitting) return;
    runSubmit(sanitizeRefTags(trimmedPrompt, refList.length), refList);
  }, [prompt, refs, submitting, runSubmit, onError]);

  // 创作面板「一键生成」：提示词组装完成 → 写入当前提示词并直接提交
  const handlePanelGenerate = useCallback(
    (promptText: string) => {
      setPrompt(promptText);
      const refList = refs.filter((r): r is DaotaiRefImage => !!r);
      if (refList.length === 0) {
        onError('请至少上传一张参考图');
        return;
      }
      if (submitting) return;
      runSubmit(sanitizeRefTags(promptText, refList.length), refList);
    },
    [refs, submitting, runSubmit, onError],
  );

  // ── 主题库（470 个预设主题）批量生成：依次提交 det16 ─────────────────────
  const handleThemeGenerate = useCallback(
    async (themes: ThemeEntry[], themeDuration: 15 | 30 | 60 | 120 | 180) => {
      const refList = refs.filter((r): r is DaotaiRefImage => !!r);
      if (refList.length === 0) {
        onError('请至少上传一张参考图');
        return;
      }
      if (submitting) return;
      // 主题库支持 15/30/60/120/180s：提示词采用对应镜头数，提交时也按当前工作流
      // 的每段时长换算 target_segs（det16 每段 15s，15s 档受两段拼接口限制最低 30s）。
      const d: 15 | 30 | 60 | 120 | 180 = themeDuration;
      for (let i = 0; i < themes.length; i++) {
        const promptText = (await import('../data/themeLibrary')).主题转视频提示词(themes[i], d, activeWorkflowId);
        setActiveTheme({ themeId: themes[i].id, themeTitle: themes[i].title, prompt: promptText });
        onSuccess(`主题「${themes[i].title}」开始生成（${i + 1}/${themes.length}）`);
        await runSubmit(promptText, refList, d);
        // det16 任务逐个提交，避免同一时刻并发过多
        if (i < themes.length - 1) await new Promise((r) => setTimeout(r, 600));
      }
    },
    [refs, submitting, runSubmit, onError, onSuccess, activeWorkflowId],
  );

  const uploadedCount = refs.filter(Boolean).length;
  const _pikaAutoRoutes = (activeWorkflowId === '2137036636148441089' || activeWorkflowId === '2137047039325614081');
  const _autoLoopRoutes = _pikaAutoRoutes
    ? Math.max(1, Math.min(16, Number(targetSegs) || 1))
    : loopRoutes;

  return (
    <div className="space-y-4">
      {/* 固定显示菜单：模型（仅 Pika 多段 / pika30s）+ 单列生成参数 + 生成视频 */}
      <div className="sticky top-[104px] lg:top-[101px] z-30 rounded-2xl border border-fuchsia-200/80 bg-white/95 backdrop-blur-md shadow-lg shadow-fuchsia-500/5">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-border">
          <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5 shrink-0">
            <SlidersHorizontal size={14} className="text-primary" />
            生视频设置
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {PIKA_MODEL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onWorkflowChange?.(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] border transition-all ${
                  activeWorkflowId === opt.id
                    ? 'border-fuchsia-500 bg-fuchsia-500/10 text-fuchsia-600 font-medium'
                    : 'border-border bg-bg-elevated text-text-secondary hover:text-text-primary'
                }`}
              >
                {opt.label}
                {defaultWorkflowId === opt.id && <span className="ml-1 text-[9px] text-fuchsia-500">默认</span>}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSetDefaultWorkflow?.(activeWorkflowId)}
              className="px-2 py-1 rounded-lg text-[11px] border border-amber-400 text-amber-600 hover:bg-amber-500/10"
            >
              ★ 设为默认
            </button>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMenuCollapsed((v) => !v)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-text-secondary hover:text-text-primary"
              title={menuCollapsed ? '展开生成参数' : '收起生成参数'}
            >
              {menuCollapsed ? '展开参数' : '收起参数'}
              <ChevronDown size={13} className={`transition-transform ${menuCollapsed ? '' : 'rotate-180'}`} />
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || !prompt.trim() || uploadedCount === 0}
              className={`flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
                submitting
                  ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                  : 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90 shadow-sm'
              } disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              {submitting ? (
                <><Loader2 size={13} className="animate-spin" /> 提交中...</>
              ) : (
                <><Clapperboard size={13} /> 生成视频（{wfMeta.short === 'Pika' ? 'Pika 多段 6 参考' : wfMeta.short === 'pika30s' ? 'pika30s' : wfMeta.label}）</>
              )}
            </button>
          </div>
        </div>
        {!menuCollapsed && (
          <div className="px-3 py-2 space-y-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                <span className="shrink-0">每段时长</span>
                <select
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50"
                >
                  {DURATION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                <span className="shrink-0">清晰度</span>
                <select
                  value={resolution}
                  disabled={activeWorkflowId === '2137047039325614081'}
                  title={activeWorkflowId === '2137047039325614081' ? 'pika30s 固定清晰度 0.2（默认）' : undefined}
                  onChange={(e) => setResolution(Number(e.target.value))}
                  className="h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50 disabled:opacity-60"
                >
                  {RESOLUTION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                <span className="shrink-0">画幅比例</span>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50"
                >
                  {ASPECT_RATIO_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                <span className="shrink-0">每段分镜数</span>
                <select
                  value={shotsPerSeg}
                  onChange={(e) => setShotsPerSeg(Number(e.target.value))}
                  className="h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>{n} 个分镜/段</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                <span className="shrink-0">目标段数</span>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={targetSegs}
                  onChange={(e) => {
                    const v = e.target.value;
                    setTargetSegs(v);
                    if (activeWorkflowId === '2137036636148441089' || activeWorkflowId === '2137047039325614081') {
                      setLoopRoutes(Math.max(1, Math.min(16, Number(v) || 1)));
                    }
                  }}
                  placeholder="1-16"
                  className="w-[64px] h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary placeholder-slate-500 focus:outline-none focus:border-primary/50"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                <span className="shrink-0">并发路数</span>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={_autoLoopRoutes}
                  readOnly={_pikaAutoRoutes}
                  title={_pikaAutoRoutes ? 'Pika 并发路数自动匹配目标段数，无需手动设置' : undefined}
                  className={`w-[64px] h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50 ${_pikaAutoRoutes ? 'opacity-70 cursor-not-allowed' : ''}`}
                />
              </label>
            </div>
            {(!prompt.trim() || uploadedCount === 0) && !submitting && (
              <p className="text-[10px] text-text-tertiary">
                {!prompt.trim() ? '先展开下方「视频提示词」填写内容' : ''}
                {!prompt.trim() && uploadedCount === 0 ? ' · ' : ''}
                {uploadedCount === 0 ? '并上传至少 1 张参考图后即可生成' : ''}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 数字人锚定 */}
      <GirlfriendSelector
        selectedIds={selectedGirlfriends
          .filter(Boolean)
          .map((g) => (g!.isCustom ? `custom_${g!.id}` : g!.id))}
        onSelect={handleGirlfriendSelect}
        disabled={submitting || girlfriendUploading}
      />

      {/* 参考图上传（6 槽，桌面端一行横向排开） */}
      <div className="rounded-xl bg-bg-surface border border-border p-4 w-full max-w-[calc(100vw-3rem)] min-w-0 overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-text-primary flex items-center gap-2">
            <ImageIcon size={16} className="text-primary" />
            参考图（上限 {MAX_REFS} 张）
          </h3>
          <span className="text-[10px] text-text-tertiary">
            已选 {uploadedCount}/{MAX_REFS}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-2 w-full min-w-0" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' }}>
          {Array.from({ length: MAX_REFS }).map((_, idx) => {
            const r = refs[idx];
            return r ? (
              <div key={idx} className="relative aspect-square w-full min-w-0 rounded-xl overflow-hidden border border-border bg-bg-elevated group">
                <img src={r.url} alt={`参考图${idx + 1}`} className="w-full h-full object-cover" />
                <button
                  onClick={() => removeRef(idx)}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  title="移除"
                >
                  <X size={11} />
                </button>
                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px]">
                  {idx + 1}
                </span>
              </div>
            ) : (
              <label
                key={idx}
                className={`relative aspect-square w-full min-w-0 rounded-xl border-2 border-dashed border-border flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                  uploadingSlot === idx ? 'opacity-60 pointer-events-none' : 'hover:border-primary/50'
                }`}
                title={`上传第 ${idx + 1} 张参考图`}
              >
                {uploadingSlot === idx ? (
                  <Loader2 size={16} className="animate-spin text-text-tertiary" />
                ) : (
                  <>
                    <Upload size={16} className="text-text-tertiary" />
                    <span className="text-[10px] text-text-tertiary">上传</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingSlot !== null}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload(file, idx);
                    e.target.value = '';
                  }}
                />
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-text-tertiary">
          参考图与数字人头像只在本地保存预览，不再提前上传服务器；点击「生成视频」提交任务时再一起上传。
        </p>
      </div>

      {/* 情色创作模式 + Skill 一键触发（复用 V2 面板组件） */}
      <EroticCreationPanel
        images={refs
          .filter((r): r is DaotaiRefImage => !!r)
          .map((r) => ({ path: r.path || r.url, preview: r.url }) as EroticImageRef)}
        prompt={prompt}
        disabled={submitting}
        eroticMode={eroticMode}
        setEroticMode={setEroticMode}
        eroticLevel={eroticLevel}
        setEroticLevel={setEroticLevel}
        duration={eroticDuration}
        setDuration={setEroticDuration}
        eroticCount={eroticCount}
        setEroticCount={setEroticCount}
        supplementary={eroticSupplementary}
        setSupplementary={setEroticSupplementary}
        supplementaryMode={eroticSupplementaryMode}
        setSupplementaryMode={setEroticSupplementaryMode}
        supplementaryItems={eroticSupplementaryItems}
        setSupplementaryItems={setEroticSupplementaryItems}
        imageDna={imageDna}
        dnaLoading={dnaLoading}
        dnaError={dnaError}
        onReExtract={() => { setImageDna(null); setDnaError(null); }}
        onInsertClothingAsReference={handleInsertClothingAsReference}
        onUsePrompt={(promptText: string) => { setPrompt(promptText); const _i = promptTabs.indexOf(promptText); if (_i >= 0) setActivePromptTab(_i); }}
        onPromptsChange={(list) => { setPromptTabs(list); setActivePromptTab(0); }}
        onGenerateVideo={handlePanelGenerate}
        onAssetToRef={handleInsertAssetAsReference}
        onSetPrompt={(p: string) => { setPrompt(p); }}
        onError={onError}
        onSuccess={onSuccess}
        panelName="DaotaiH3"
        durationLimitHint="每段时长请在顶部固定「生视频设置」菜单中调整"
      />

      {/* 姿势预设 */}
      <PosePresetSelector
        type="video"
        onSelect={handlePoseSelect}
        disabled={submitting}
        selectedGirlfriend={selectedGirlfriends[0] ?? null}
      />

      {/* 提示词（默认折叠） */}
      <div className="rounded-xl bg-bg-surface border border-border p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <button
            type="button"
            onClick={() => setPromptCollapsed((v) => !v)}
            className="flex items-center gap-2 text-left min-w-0"
            title={promptCollapsed ? '点击展开视频提示词' : '点击折叠视频提示词'}
          >
            <Clapperboard size={16} className="text-primary shrink-0" />
            <span className="text-sm font-medium text-text-primary shrink-0">视频提示词</span>
            <ChevronDown size={14} className={`text-text-tertiary transition-transform shrink-0 ${promptCollapsed ? '-rotate-90' : ''}`} />
            {promptCollapsed && (
              <span className="text-[10px] text-text-tertiary truncate">
                {prompt.trim()
                  ? `已填写 ${prompt.trim().length} 字 · ${(prompt.match(/\[Shot\s*\d+\]/gi) || []).length || 1} 镜 · 点击展开编辑`
                  : '未填写 · 点击展开编辑'}
              </span>
            )}
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden sm:inline text-[10px] text-text-tertiary">H3 格式 · 支持多分镜</span>
            <button onClick={handleCopyPrompt} className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-bg-elevated border border-border text-[9px] text-text-secondary hover:text-primary">
              <Copy size={9} />复制
            </button>
            <button onClick={() => { setPrompt(''); onSuccess('已清除提示词'); }} className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-bg-elevated border border-border text-[9px] text-red-400 hover:text-red-600">
              <Trash2 size={9} />清除
            </button>
          </div>
        </div>
        {promptCollapsed ? (
          <button
            type="button"
            onClick={() => setPromptCollapsed(false)}
            className={`w-full text-left rounded-lg border px-3 py-2 text-[11px] transition-colors ${
              prompt.trim()
                ? 'border-border bg-bg-elevated/60 text-text-secondary hover:border-primary/40'
                : 'border-dashed border-border bg-bg-elevated/40 text-text-tertiary hover:border-primary/40 hover:text-text-secondary'
            }`}
          >
            {prompt.trim() ? (
              <span className="line-clamp-2 break-all">
                {prompt.trim().slice(0, 180)}{prompt.trim().length > 180 ? '…' : ''}
              </span>
            ) : (
              '点击展开并填写视频提示词（H3 格式，支持多分镜）'
            )}
          </button>
        ) : (
        <div className="grid grid-cols-1 gap-4 items-stretch xl:grid-cols-[minmax(0,1fr)_minmax(370px,430px)]">
          <div className="min-w-0 flex flex-col h-[640px] max-h-[calc(100vh-7rem)]">
            {promptTabs.length > 1 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {promptTabs.map((t, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => { setActivePromptTab(i); setPrompt(t); }}
                    className={`px-2 py-0.5 rounded text-[10px] border ${activePromptTab === i ? 'bg-primary/20 border-primary/60 text-primary' : 'bg-bg-elevated border-border text-text-secondary hover:text-primary'}`}
                  >
                    提示词 {i + 1}
                  </button>
                ))}
              </div>
            )}
            <H3PromptEditor
              value={prompt}
              onChange={setPrompt}
              rows={16}
              fill
              refNames={refs.filter(Boolean).map((r, i) => (r as any).name || `参考图${i + 1}`)}
              refImages={refs.filter(Boolean).map((r, i) => ({ name: (r as any).name || `参考图${i + 1}`, url: (r as any).preview || (r as any).url || '' }))}
            />
            <p className="mt-2 text-[11px] text-text-tertiary">
              提示词中的 [Shot N] 分镜数量决定段内切分；无 [Shot N] 时会自动包裹为单个分镜。右侧「导演台 · Shot 分镜」可独立编辑台词、运镜和姿势。
            </p>
          </div>
          <ShotDirectorPanel
            prompt={prompt}
            onPromptChange={setPrompt}
            className="h-[640px] max-h-[calc(100vh-7rem)] xl:sticky xl:top-4"
          />
        </div>
        )}
      </div>

      {/* 主题库（470 个预设主题，复用 V2 面板组件） */}
      <div className="rounded-xl bg-bg-surface border border-border p-4 space-y-3">
        <button
          type="button"
          onClick={() => setThemePanelOpen((v) => !v)}
          className="w-full text-left text-sm font-medium text-text-primary flex items-center gap-2"
        >
          <Layers size={16} className="text-primary" />
          主题预设库
          <span className="text-[11px] font-normal text-text-tertiary">
            从主题生成 H3 提示词 → 应用填词 / 生成直接提交当前模型
          </span>
          <ChevronDown size={16} className={`ml-auto shrink-0 transition-transform ${themePanelOpen ? 'rotate-180' : ''}`} />
        </button>
        {themePanelOpen && (
        <React.Suspense fallback={<div className="text-xs text-text-tertiary py-2">主题库加载中…</div>}>
        <ThemeLibraryPanel
          workflowId={activeWorkflowId}
          on应用提示词={(p, d) => {
            setPrompt(p);
            setPromptCollapsed(false);
            if (p.includes('[H3_COMPACT_V5]')) {
              // V5 节奏档由工作流决定：Chain 30s 段 = 4 段（2 路×2 段）；Pika 15s 段 = 时长/15 段（2 路）；det16 不套用 2 路。
              if (activeWorkflowId === '2117221178451431425') {
                setTargetSegs('4');
                setLoopRoutes(2);
              } else if ((activeWorkflowId === '2137036636148441089' || activeWorkflowId === '2137047039325614081')) {
                const segSec = activeWorkflowId === '2137047039325614081' ? 30 : 15;
                const pikaSegs = Math.max(1, Math.min(16, Math.round((d || 120) / segSec)));
                setTargetSegs(String(pikaSegs));
                setLoopRoutes(pikaSegs);
              } else {
                const segSec = daotaiWorkflowMeta(activeWorkflowId).segDuration || 15;
                setTargetSegs(String(Math.max(2, Math.min(16, Math.ceil((d || 120) / segSec)))));
                setLoopRoutes(1);
              }
              setShotsPerSeg(1);
            } else if (p.includes('[H3_COMPACT_V3]') || p.includes('[H3_COMPACT_V4]')) {
              // 强制主题 V4：固定 22 镜 = 4 段 × 30s，必须用 4 段；2 路并行（每路 2 段）
              setTargetSegs('4');
              setLoopRoutes((activeWorkflowId === '2137036636148441089' || activeWorkflowId === '2137047039325614081') ? 4 : 2);
              setShotsPerSeg(1);
            } else if (d) {
              const segSec = daotaiWorkflowMeta(activeWorkflowId).segDuration || 15;
              const minSegs = activeWorkflowId === '2110330160000516098' ? 2 : 1;
              const nextSegs = Math.max(minSegs, Math.min(16, Math.ceil(d / segSec)));
              setTargetSegs(String(nextSegs));
              // Pika 并发路数自动 = 目标段数；其他工作流维持原默认。
              setLoopRoutes((activeWorkflowId === '2137036636148441089' || activeWorkflowId === '2137047039325614081') ? nextSegs : 1);
              setShotsPerSeg(1);
            }
          }}
          on批量生成={handleThemeGenerate}
          multiRefMode={false}
        />
        </React.Suspense>
        )}
      </div>
    </div>
  );
}
