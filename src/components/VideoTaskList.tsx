import React, { useState, useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react';
import { X, Download, Clock, Coins, CheckCircle, XCircle, Loader2, ZoomIn, ChevronDown, ChevronUp } from 'lucide-react';
import type { NodeInfo } from '../types';
import { runTask, getTaskStatus, getTaskResults, extractImagesFromZipAsDataUrls } from '../services/runninghub';
import { getBackendUrl, getEffectiveRhApiTier } from '../services/storage';
import {
  getExternalVideoTasks,
  loadExternalVideoTasks,
  removeExternalVideoTask,
  syncExternalVideoTasks,
  type ExternalVideoTask,
} from '../services/videoTaskBridge';
import { persistVideoTasksToIDB, loadVideoTasksFromIDB } from '../services/videoTaskStorage';
import { cacheVideo, prefetchVideos } from '../services/videoCache';
import { CachedVideo } from './CachedVideo';
import { TaskLogPanel } from './TaskLogPanel';
import { addPoseVideo, getActivePoseForPrompt } from '../services/poseVideoStore';
import { addThemeVideo, getActiveThemeForPrompt } from '../services/themeVideoStore';

interface VideoTask {
  id: string;
  taskId: string | null;
  status: 'QUEUEING' | 'RUNNING' | 'FINISHED' | 'FAILED';
  prompt: string;
  /** 智能扩写结果卡的唯一 ID：用于把视频任务绑定到具体卡片，避免多条相同提示词共用“生成中” */
  sourceCardId?: string;
  imagePreview: string;
  images: string[];
  coins: string | null;
  elapsedSeconds: number;
  error: string | null;
  startTime: number;
  nodeInfoList: NodeInfo[];
  workflowId?: string;
  /** official = 官方 RunningHub 任务；daotai = 本地导演台（/api/daotai）任务 */
  engine?: 'official' | 'daotai';
  /** 与 RunningHub 后台一致的全部平台任务 ID（多段/多路任务会有多个） */
  platformTaskIds?: string[];
  /** 平台侧最近一次已知状态（供日志面板/恢复使用） */
  platformStatus?: string;
  /** 本次任务对应的视频姿势预设（提交时捕获，完成后回写姿势库视频预览） */
  poseId?: string;
  poseName?: string;
  poseDuration?: '15s' | '60s';
  /** 本次任务对应的主题预设库条目（提交时捕获，完成后回写主题库视频预览） */
  themeId?: string;
  themeTitle?: string;
  /** 导演台多段任务的每一段视频（按段序号排序；最终合成成片仍放在 images[0]） */
  segmentVideos?: string[];
  /** 是否已从后台同步过分段视频（旧任务补全后避免每次刷新重复请求） */
  segmentsSynced?: boolean;
  /** 运行中的分段进度（每段状态+已完成段的URL），用于单段完成即预览 */
  segmentProgress?: { index: number; status: string; url: string | null; file?: string; error?: string | null }[];
  /** 分段总数（运行中占位用） */
  segmentTotal?: number;
}

// ─── localStorage 配额保护 ─────────────────────────────────────────────────────
// localStorage 默认上限 ~5MB；保留在内存里的大对象（例如从 ZIP 解出的 data:image/jpeg;base64,...，
// 单帧常常 1~3 MB，几张合起来轻松破限额）一旦序列化进去就会触发 QuotaExceededError。
// 这里把"重的字段"集中处理：data URL 一律剥掉，只保留 CDN/直链/小文本。
type StrippedVideoTask = Omit<VideoTask, 'images' | 'imagePreview'> & {
  imagePreview: string;
  images: string[];
};

function stripHeavyMedia(task: VideoTask): StrippedVideoTask {
  return {
    ...task,
    // images[] 里 data: URL 直接丢掉（恢复出来时失去的图不影响任务元数据，
    // 用户可以从历史记录或重新查询时再拉）
    images: task.images.filter((u) => !!u && !u.startsWith('data:')),
    // imagePreview 是上传时给的缩略图 (blob: URL)，刷新后必然失效，留空即可
    imagePreview: '',
  };
}

const VIDEO_TASK_TTL_MS = 24 * 60 * 60 * 1000;

function isRestorableVideoTask(t: VideoTask): boolean {
  if (!t || !t.id) return false;
  if (t.status === 'FAILED') return false;
  if (t.status === 'FINISHED') return t.startTime > Date.now() - VIDEO_TASK_TTL_MS;
  return true;
}

/** 同一个任务在 localStorage/IndexedDB 可能有不同阶段的快照，保留进度更完整的一份。 */
function videoTaskFreshness(t: VideoTask): number {
  const statusRank = t.status === 'FINISHED' || t.status === 'FAILED'
    ? 2
    : t.status === 'RUNNING' ? 1 : 0;
  const mediaCount = (t.images?.length || 0) * 10
    + (t.segmentVideos?.length || 0) * 10
    + (t.segmentProgress?.length || 0);
  return statusRank * 1_000_000 + mediaCount * 10_000 + Math.min(9999, t.elapsedSeconds || 0);
}

function mergeVideoTaskLists(primary: VideoTask[], secondary: VideoTask[]): VideoTask[] {
  const map = new Map<string, VideoTask>();
  for (const list of [primary, secondary]) {
    for (const t of list) {
      if (!t?.id) continue;
      const prev = map.get(t.id);
      if (!prev || videoTaskFreshness(t) >= videoTaskFreshness(prev)) map.set(t.id, t);
    }
  }
  return [...map.values()].sort((a, b) => b.startTime - a.startTime);
}

function isQuotaError(e: unknown): boolean {
  return /quota/i.test(e instanceof Error ? e.message : String(e))
    || (e instanceof DOMException && e.name === 'QuotaExceededError');
}

/**
 * localStorage 仅作为同步恢复镜像：配额不足时绝不能删除任务 key。
 * 真正的任务数据保存在 IndexedDB 中。
 */
function writeVideoTaskLocalMirror(tasks: StrippedVideoTask[]): boolean {
  for (const cap of [30, 10, 5]) {
    try {
      localStorage.setItem('nsfwxo_video_tasks_v4', JSON.stringify({
        v: 2,
        tasks: tasks.slice(0, cap),
      }));
      return true;
    } catch (e) {
      if (!isQuotaError(e)) return false;
    }
  }
  return false;
}

/**
 * 把数组按限额逐级降级写入 localStorage；任何一次成功立刻返回。
 * 失败的极端情况下退化为"清空 key"，避免抛错影响主流程。
 */
function tryPersistWithFallback(
  storageKey: string,
  buildPayload: (cap: number) => unknown,
  caps: number[],
  onSuccess: (label: string) => void,
): void {
  let lastError: unknown = null;
  for (const cap of caps) {
    try {
      const payload = buildPayload(cap);
      const json = JSON.stringify(payload);
      localStorage.setItem(storageKey, json);
      onSuccess(`cap=${cap}, ${(json.length / 1024).toFixed(1)} KB`);
      return;
    } catch (e) {
      lastError = e;
      const msg = e instanceof Error ? e.message : String(e);
      // QuotaExceededError 是 storage 满了，其他错误应当抛上去给上层 try/catch
      if (!/quota/i.test(msg) && !(e instanceof DOMException && e.name === 'QuotaExceededError')) {
        // 非配额错误直接吞掉，避免页面崩溃；记录日志供排查
        console.warn(`[VideoTaskList] persist ${storageKey} failed at cap=${cap}:`, e);
        return;
      }
      console.warn(`[VideoTaskList] persist ${storageKey} cap=${cap} exceeded quota, retrying smaller:`, e);
    }
  }
  // 所有 cap 都装不下 → 清空以避免下一次刷新继续炸
  console.warn(`[VideoTaskList] persist ${storageKey} all caps failed, clearing. lastError:`, lastError);
  try { localStorage.removeItem(storageKey); } catch { /* ignore */ }
}

interface VideoTaskListProps {
  apiKey: string;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
  maxTasks?: number;
  workflowId?: string;  // 默认工作流 ID，可被外部覆盖
  onTaskComplete?: (result: VideoTaskCompleteResult) => void; // 任务完成时回调，暴露完整结果
  /** 任务列表变化时同步给父组件（用于驱动页面内对应的卡片/主按钮状态） */
  onTasksChange?: (tasks: VideoTask[]) => void;
}

export interface VideoTaskListHandle {
  submitTask: (prompt: string, imagePath: string, imagePreview: string, nodeInfoList: NodeInfo[], workflowId?: string) => void;
  /** 提交本地导演台（det16）任务：走 /api/daotai/video，轮询 /api/daotai/query */
  submitDaotaiTask: (prompt: string, body: Record<string, unknown>, preview?: string, sourceCardId?: string) => Promise<string | null>;
}

interface VideoTaskCompleteResult {
  task: VideoTask;
  results: {
    url: string;
    nodeId: string;
    outputType: string;
    text: string | null;
  }[];
}

/** 检查 data URL 或普通 URL 是否是视频 */
function isVideoUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  if (lower.startsWith('data:video/')) return true;
  if (lower.startsWith('data:image/')) return false;
  // 通过文件扩展名判断
  return /\.(mp4|webm|mov|avi|mkv)(\?|#|$)/i.test(lower);
}

/** 检查 data URL 或普通 URL 是否是图片 */
function isImageUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  if (lower.startsWith('data:image/')) return true;
  if (lower.startsWith('data:video/')) return false;
  return /\.(png|jpg|jpeg|webp|gif)(\?|#|$)/i.test(lower);
}

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

function getStatusIcon(status: VideoTask['status']) {
  switch (status) {
    case 'QUEUEING':
      return <Loader2 size={14} className="text-yellow-500 animate-spin" />;
    case 'RUNNING':
      return <Loader2 size={14} className="text-blue-500 animate-spin" />;
    case 'FINISHED':
      return <CheckCircle size={14} className="text-green-600" />;
    case 'FAILED':
      return <XCircle size={14} className="text-red-500" />;
    default:
      return <Clock size={14} className="text-text-tertiary" />;
  }
}

function getStatusText(status: VideoTask['status']): string {
  switch (status) {
    case 'QUEUEING': return '排队中';
    case 'RUNNING': return '生成中';
    case 'FINISHED': return '已完成';
    case 'FAILED': return '失败';
    default: return '等待中';
  }
}

function getStatusColor(status: VideoTask['status']): string {
  switch (status) {
    case 'QUEUEING': return 'bg-yellow-500/20 border-yellow-500/30';
    case 'RUNNING': return 'bg-blue-500/20 border-blue-500/30';
    case 'FINISHED': return 'bg-green-500/20 border-green-500/30';
    case 'FAILED': return 'bg-red-500/20 border-red-500/30';
    default: return 'bg-bg-elevated border-border';
  }
}

const CN_SEG_ORDINALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六'];

/**
 * 修正后端旧格式的分段地址：/media/<run>/seg.mp4 少了 /api/daotai 前缀，
 * 浏览器请求会 404（表现为分段黑屏/无法预览，只有最终成片能播）。
 */
function normalizeMediaUrl(raw: string): string {
  const u = String(raw || '').trim();
  if (!u) return '';
  if (u.startsWith('/media/')) {
    return `${getBackendUrl().replace(/\/$/, '')}/api/daotai${u}`;
  }
  if (u.startsWith('/api/daotai/')) {
    return `${getBackendUrl().replace(/\/$/, '')}${u}`;
  }
  try {
    const parsed = new URL(u);
    if (parsed.pathname.startsWith('/media/')) {
      parsed.pathname = `/api/daotai${parsed.pathname}`;
      return parsed.toString();
    }
  } catch { /* 非 URL 字符串原样返回 */ }
  return u;
}

/** 解析导演台 /api/daotai/query 返回：最终成片 + 按段序号排序的各段视频 + 运行中分段进度。 */
function parseDaotaiVideoPayload(data: Record<string, unknown> | null | undefined): {
  finalUrl: string;
  segmentVideos: string[];
  segmentProgress: { index: number; status: string; url: string | null; file?: string; error?: string | null }[];
  segmentTotal: number;
} {
  const d = (data || {}) as Record<string, unknown>;
  const out = (d.output && typeof d.output === 'object' ? d.output : {}) as Record<string, unknown>;
  const rawSegments: unknown[] = Array.isArray(d.segments) ? d.segments : Array.isArray(out.segments) ? out.segments : [];
  const parsedAll = rawSegments.map((s, i) => {
    if (typeof s === 'string') {
      return { url: normalizeMediaUrl(s) || null, index: i + 1, file: '', status: 'done', error: null as string | null };
    }
    const o = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    const rawIdx = o.index;
    const index = typeof rawIdx === 'number'
      ? rawIdx
      : typeof rawIdx === 'string' && /^\d+$/.test(rawIdx) ? Number(rawIdx) : i + 1;
    const rawUrl = String(o.url || o.video_url || o.final_url || '');
    const url = rawUrl ? normalizeMediaUrl(rawUrl) : null;
    return {
      url: url || null,
      index,
      file: String(o.file || ''),
      status: String(o.status || (url ? 'done' : 'running')),
      error: o.error == null ? null : String(o.error),
    };
  });
  const segSort = (a: { index: number; file?: string }, b: { index: number; file?: string }) =>
    a.index - b.index || String(a.file || '').localeCompare(String(b.file || ''), undefined, { numeric: true });
  const parsed = parsedAll.filter((s) => !!s.url).sort(segSort);
  const segmentProgress = parsedAll.slice().sort(segSort);

  const rawVideos = Array.isArray(d.videos) ? d.videos : Array.isArray(out.videos) ? out.videos : [];
  const videoUrls = Array.from(new Set(
    rawVideos
      .filter((u): u is string => typeof u === 'string' && isVideoUrl(u))
      .map(normalizeMediaUrl),
  ));
  let segmentVideos = Array.from(new Set(parsed.map((s) => s.url).filter((u): u is string => !!u)));
  if (segmentVideos.length === 0) segmentVideos = videoUrls;
  const explicitFinal = normalizeMediaUrl(String(d.video_url || d.final_url || d.url || out.video_url || out.final_url || ''));
  // 仅当后端明确给出独立成片地址时才从分段里剔除成片；否则 videoUrls 本身就全是分段。
  let finalUrl = explicitFinal;
  if (!finalUrl && segmentVideos.length === 0 && videoUrls.length === 1) finalUrl = videoUrls[0];
  if (segmentVideos.length > 1 && finalUrl) {
    const withoutFinal = segmentVideos.filter((u) => u !== finalUrl);
    if (withoutFinal.length > 0) segmentVideos = withoutFinal;
  }
  const declaredTotal = Number(d.segment_total);
  const segmentTotal = Number.isFinite(declaredTotal) && declaredTotal > 0 ? declaredTotal : parsedAll.length;
  return { finalUrl, segmentVideos, segmentProgress, segmentTotal };
}

/** 任务预览项：多段任务 = 第一段…第N段 + 合成成片；普通任务 = 原有结果项。 */
function buildTaskMediaItems(task: VideoTask): { url: string; label: string }[] {
  const finalMedia = task.images.find((u) => isVideoUrl(u)) || task.images[0] || '';
  const segmentVideos = (task.segmentVideos || []).filter(Boolean);
  const items: { url: string; label: string }[] = [];
  if (segmentVideos.length > 0) {
    segmentVideos.forEach((u, i) => items.push({ url: u, label: `第${CN_SEG_ORDINALS[i] || i + 1}段` }));
    if (finalMedia) items.push({ url: finalMedia, label: '合成成片' });
  } else {
    task.images.filter(Boolean).forEach((u, i) => {
      items.push({ url: u, label: task.images.length > 1 ? `结果 ${i + 1}` : isVideoUrl(u) ? '成片' : '图片' });
    });
  }
  return items;
}

/** 加载旧 localStorage 任务时顺带把历史遗留的 /media/ 分段地址补全为 /api/daotai/media/。 */
function normalizeTaskMedia(task: VideoTask): VideoTask {
  const nextSegs = (task.segmentVideos || []).map(normalizeMediaUrl);
  const nextImages = (task.images || []).map((u) => (isVideoUrl(u) ? normalizeMediaUrl(u) : u));
  const sameSegs = !task.segmentVideos || (nextSegs.length === task.segmentVideos.length && nextSegs.every((u, i) => u === task.segmentVideos![i]));
  const sameImages = nextImages.length === (task.images || []).length && nextImages.every((u, i) => u === task.images[i]);
  return sameSegs && sameImages ? task : { ...task, segmentVideos: nextSegs, images: nextImages };
}

interface VideoTaskCardProps {
  task: VideoTask;
  onCancel: () => void;
  onRegenerate: (task: VideoTask) => void;
  onSelectForRegenerate: (task: VideoTask) => void;
}

function VideoTaskCard({ task, onCancel, onRegenerate, onSelectForRegenerate }: VideoTaskCardProps) {
  const isActive = task.status === 'QUEUEING' || task.status === 'RUNNING';
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  // 右侧小窗展示媒体：有多段视频时显示「第一段…第N段 + 合成成片」，否则退回普通结果图/视频
  const segmentVideos = (task.segmentVideos || []).filter(Boolean);
  const mediaItems = buildTaskMediaItems(task);
  const doneSegmentCount = (task.segmentProgress || []).filter((s) => !!s.url).length;
  const isMerging = task.status === 'RUNNING' && !!task.segmentTotal
    && doneSegmentCount >= task.segmentTotal;

  const openPreview = (index: number) => {
    setPreviewIndex(index);
    setIsLightboxOpen(true);
  };
  const closePreview = () => {
    setIsLightboxOpen(false);
    setPreviewIndex(null);
  };

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!isLightboxOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (!mediaItems.length) return;
      if (e.key === 'ArrowRight') setPreviewIndex((i) => (i !== null ? (i + 1) % mediaItems.length : 0));
      else if (e.key === 'ArrowLeft') setPreviewIndex((i) => (i !== null ? (i - 1 + mediaItems.length) % mediaItems.length : 0));
      else if (e.key === 'Escape') closePreview();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isLightboxOpen, mediaItems.length]);

  return (
    <>
      <div className={`rounded-xl border p-4 transition-all ${getStatusColor(task.status)}`}>
        {/* Header */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            {getStatusIcon(task.status)}
            <span className="text-xs font-medium text-text-primary">
              {isMerging ? '合成中' : getStatusText(task.status)}
            </span>
            {task.status === 'RUNNING' && (
              <div className="flex-1 h-1 bg-blue-500/30 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 animate-pulse" style={{ width: '60%' }} />
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {isActive && (
              <span className="text-xs text-text-secondary flex items-center gap-1">
                <Clock size={12} />
                {formatElapsed(task.elapsedSeconds)}
              </span>
            )}
            {task.coins && (
              <span className="text-xs text-amber-400 flex items-center gap-1">
                <Coins size={12} />
                {task.coins}
              </span>
            )}
            <button
              onClick={onCancel}
              className="w-6 h-6 rounded-lg hover:bg-black/5 flex items-center justify-center transition-colors"
              title="取消任务"
            >
              <X size={12} className="text-text-tertiary" />
            </button>
          </div>
        </div>

        <TaskLogPanel taskId={task.taskId || null} active={isActive} />

        <div className="flex items-start gap-3">
          {/* 左侧：来源图、提示词与操作按钮 */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-2">
              {task.imagePreview && (
                <div className="relative flex-shrink-0 w-12 h-12 rounded-lg overflow-hidden bg-bg-elevated">
                  <img loading="lazy" decoding="async" src={task.imagePreview} alt="Source" className="w-full h-full object-cover" />
                </div>
              )}
              {task.prompt && (
                <p className="text-xs text-text-secondary line-clamp-2 flex-1">{task.prompt}</p>
              )}
            </div>

            {task.status === 'FINISHED' && (
              <div className="flex gap-2">
                {task.images[0] && (
                  <a
                    href={task.images[0]}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-bg-elevated hover:bg-black/5 text-text-primary text-xs font-medium transition-colors"
                  >
                    <Download size={13} />
                    {isVideoUrl(task.images[0]) ? '下载视频' : '下载图片'}
                  </a>
                )}
                <button
                  onClick={() => onSelectForRegenerate(task)}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-primary/20 hover:bg-primary/30 text-primary text-xs font-medium transition-colors"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 4v6h6M23 20v-6h-6" />
                    <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" />
                  </svg>
                  重新生成
                </button>
              </div>
            )}

            {/* Failed state */}
            {task.status === 'FAILED' && task.error && (
              <p className="text-xs text-red-400 mt-1">{task.error}</p>
            )}

            {task.status === 'QUEUEING' && (
              <p className="text-xs text-text-tertiary mt-1">等待 RunningHub 处理...</p>
            )}
          </div>

          {/* 右侧小窗：多段任务显示「第一段…第N段 + 合成成片」，点击放大播放 */}
          {(task.status === 'FINISHED' || segmentVideos.length > 0) && mediaItems.length > 0 && (
            <div className="shrink-0 w-[236px] rounded-lg border border-border/60 bg-black/20 p-1.5" data-testid="video-task-preview-window">
              <div className="flex items-center justify-between text-[10px] text-text-tertiary mb-1 px-0.5">
                <span>{task.status === 'RUNNING' ? '已完成分段' : '视频预览'}</span>
                <span>{task.status === 'RUNNING' ? `${segmentVideos.length}/${task.segmentTotal || segmentVideos.length}段` : (segmentVideos.length > 0 ? `${segmentVideos.length}段+成片` : `${mediaItems.length}`)}</span>
              </div>
              <div className={mediaItems.length > 1 ? 'grid grid-cols-5 gap-1' : 'flex justify-center'}>
                {mediaItems.map((item, idx) => {
                  const isVid = isVideoUrl(item.url);
                  const isFinal = segmentVideos.length > 0 && idx === mediaItems.length - 1;
                  return (
                    <button
                      key={`${idx}-${item.url.slice(0, 40)}`}
                      type="button"
                      onClick={() => openPreview(idx)}
                      title={`${item.label}（点击播放）`}
                      className={`group text-left ${mediaItems.length > 1 ? 'w-full' : 'w-[84px]'}`}
                    >
                      <div className={`relative w-full aspect-[3/4] rounded-md overflow-hidden bg-black border ${isFinal ? 'border-pink-400' : 'border-white/10'} group-hover:border-pink-400 transition-colors`}>
                        {isVid ? (
                          <video
                            src={item.url}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover pointer-events-none"
                            onLoadedMetadata={(e) => {
                              const v = e.currentTarget;
                              if (v.currentTime === 0 && v.duration > 0) {
                                try { v.currentTime = Math.min(0.01, v.duration); } catch { /* ignore */ }
                              }
                            }}
                          />
                        ) : (
                          <img loading="lazy" decoding="async" src={item.url} alt={item.label} className="w-full h-full object-cover" />
                        )}
                        <span className="absolute inset-0 flex items-center justify-center text-white/90 text-xs drop-shadow pointer-events-none">▶</span>
                      </div>
                      <span className={`block mt-0.5 text-center leading-tight whitespace-nowrap ${isFinal ? 'text-pink-400 font-semibold' : 'text-text-secondary font-medium'} ${mediaItems.length > 1 ? 'text-[10px]' : 'text-[11px]'}`}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox for images/videos */}
      {isLightboxOpen && previewIndex !== null && mediaItems[previewIndex] && (
        <div className="fixed inset-0 z-50 bg-black/95" onClick={closePreview}>
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between p-4 z-10" onClick={(e) => e.stopPropagation()}>
            <span className="text-sm text-text-secondary">{mediaItems[previewIndex].label} · {previewIndex + 1} / {mediaItems.length}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => { e.stopPropagation(); window.open(mediaItems[previewIndex].url, '_blank'); }}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
              >
                <Download size={18} />
              </button>
              <button
                onClick={closePreview}
                className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          </div>
          {isVideoUrl(mediaItems[previewIndex].url) ? (
            <video
              src={mediaItems[previewIndex].url}
              controls
              autoPlay
              playsInline
              className="absolute inset-0 w-full h-full object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <img
              src={mediaItems[previewIndex].url}
              alt="Full size"
              className="absolute inset-0 w-full h-full object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          )}
          {mediaItems.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); setPreviewIndex((i) => (i !== null ? (i - 1 + mediaItems.length) % mediaItems.length : 0)); }}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-black/40 flex items-center justify-center text-white hover:bg-black/60 transition-colors text-2xl z-10"
              >
                ‹
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setPreviewIndex((i) => (i !== null ? (i + 1) % mediaItems.length : 0)); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-black/40 flex items-center justify-center text-white hover:bg-black/60 transition-colors text-2xl z-10"
              >
                ›
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}

export const VideoTaskList = forwardRef<VideoTaskListHandle, VideoTaskListProps>(({ apiKey, onError, onSuccess, maxTasks = 10, workflowId: defaultWorkflowId, onTaskComplete, onTasksChange }, ref) => {
  // Restore ALL tasks from localStorage, including completed ones (within 24h).
  // Previously only QUEUEING/RUNNING tasks were restored, causing completed tasks
  // submitted from other pages (e.g. smart storyboard) to disappear on return.
  // 兼容两种持久化格式：
  //   - v2: { v: 2, tasks: VideoTask[] }
  //   - v1 (旧): 直接是 VideoTask[]
  const [tasks, setTasks] = useState<VideoTask[]>(() => {
    try {
      const saved = localStorage.getItem('nsfwxo_video_tasks_v4');
      if (!saved) return [];
      const raw = JSON.parse(saved);
      const parsed: VideoTask[] = Array.isArray(raw)
        ? (raw as VideoTask[])
        : (raw && Array.isArray(raw.tasks) ? (raw.tasks as VideoTask[]) : []);
      // 失败任务不在刷新后恢复；只保留运行中/排队中，以及最近 24 小时成功
      const filtered = parsed.filter(isRestorableVideoTask);
      const ONE_DAY = 24 * 60 * 60 * 1000;
      // 外部任务只恢复：运行中/排队中，或最近 24 小时成功的；失败任务不再回填
      const external = (getExternalVideoTasks() as unknown as VideoTask[]).filter(e =>
        e.status === 'RUNNING' || e.status === 'QUEUEING' ||
        (e.status === 'FINISHED' && e.startTime > Date.now() - ONE_DAY)
      );
      const merged = mergeVideoTaskLists(external, filtered);
      console.log(`[VideoTaskList] Restored ${merged.length} tasks (${external.length} external) from localStorage`);
      return merged.map(normalizeTaskMedia);
    } catch {
      // ignore
    }
    return [];
  });
  // localStorage 在 Safari / 历史数据很多时经常满额；IndexedDB 才是任务主存储。
  // 首次渲染先用同步镜像尽快显示，随后异步合并 IndexedDB 里的完整快照。
  const [storageHydrated, setStorageHydrated] = useState(false);
  const removedTaskIdsRef = useRef<Set<string>>(new Set());
  const localQuotaBlockedUntilRef = useRef(0);

  useEffect(() => {
    const handler = (e: Event) => {
      const task = (e as CustomEvent<ExternalVideoTask>).detail;
      if (!task?.id) return;
      // 用户已手动关闭（X）的任务：迟到的外部桥事件不得把它重新塞回列表
      if (removedTaskIdsRef.current.has(task.id)) return;
      const incoming = task as unknown as VideoTask;
      setTasks(prev => {
        const existing = prev.find(t => t.id === task.id);
        if (!existing) return [incoming, ...prev];
        // 外部发布者（智能扩写/随机抽卡/九宫格）可能只带最终成片；不能覆盖
        // 任务列表轮询已经拿到的分段、平台任务 ID 与进度。已完成/失败状态也不回退。
        const keepFinished = existing.status === 'FINISHED'
          && (incoming.status === 'RUNNING' || incoming.status === 'QUEUEING');
        const status = keepFinished ? existing.status : incoming.status;
        const segmentVideos = incoming.segmentVideos?.length
          ? incoming.segmentVideos : existing.segmentVideos;
        const merged: VideoTask = {
          ...existing,
          ...incoming,
          status,
          taskId: incoming.taskId || existing.taskId,
          engine: incoming.engine || existing.engine,
          images: incoming.images?.length ? incoming.images : existing.images,
          platformTaskIds: incoming.platformTaskIds?.length
            ? incoming.platformTaskIds : existing.platformTaskIds,
          segmentVideos,
          segmentProgress: incoming.segmentProgress?.length
            ? incoming.segmentProgress : existing.segmentProgress,
          segmentTotal: incoming.segmentTotal ?? existing.segmentTotal,
          segmentsSynced: incoming.segmentsSynced ?? existing.segmentsSynced
            ?? ((segmentVideos?.length || 0) > 0),
        };
        return [merged, ...prev.filter(t => t.id !== task.id)];
      });
    };
    window.addEventListener('nsfwxo:external-video-task', handler);
    return () => window.removeEventListener('nsfwxo:external-video-task', handler);
  }, []);

  // 异步恢复 IndexedDB 中的任务（以及外部任务桥的 IndexedDB 备份）。
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [idbTasks, idbExternal] = await Promise.all([
        loadVideoTasksFromIDB<VideoTask>(),
        loadExternalVideoTasks(),
      ]);
      if (cancelled) return;
      const validIdb = idbTasks
        .filter(isRestorableVideoTask)
        .filter(t => !removedTaskIdsRef.current.has(t.id))
        .map(normalizeTaskMedia);
      const validExternal = (idbExternal as unknown as VideoTask[])
        .filter(isRestorableVideoTask)
        .filter(t => !removedTaskIdsRef.current.has(t.id))
        .map(normalizeTaskMedia);
      const recovered = mergeVideoTaskLists(validIdb, validExternal);
      setTasks(prev => {
        const kept = prev.filter(t => !removedTaskIdsRef.current.has(t.id));
        const merged = mergeVideoTaskLists(kept, recovered);
        // 无新增时保持原数组引用，避免无意义的重渲染。
        const unchanged = merged.length === prev.length
          && merged.every((t, i) => t === prev[i]);
        return unchanged ? prev : merged;
      });
      setStorageHydrated(true);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const urls = tasks.flatMap(t => t.images.filter(isVideoUrl));
    if (urls.length) void prefetchVideos(urls);
  }, [tasks.length]);

  const [previewOpen, setPreviewOpen] = useState(false);

  const pollingRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const mountedRef = useRef(true);
  const onErrorRef = useRef(onError);
  const onSuccessRef = useRef(onSuccess);
  const onTasksChangeRef = useRef(onTasksChange);
  const imagesExtractedRef = useRef<Record<string, boolean>>(
    Object.fromEntries(tasks.filter((t) => t.status === 'FINISHED').map((t) => [t.id, true]))
  );
  // 已完成但缺媒体的恢复流程只启动一次，避免任务列表每次刷新 elapsed 时重复建轮询。
  const mediaRecoveryStartedRef = useRef<Set<string>>(new Set());
  const saveToHistoryRef = useRef<(task: VideoTask) => void>(() => {});

  useEffect(() => {
    onTasksChangeRef.current = onTasksChange;
  }, [onTasksChange]);

  useEffect(() => {
    onTasksChangeRef.current?.(tasks);
  }, [tasks]);

  // 切页/刷新时组件会卸载：清掉所有轮询定时器，避免旧实例继续轮询造成重复任务/重复提示；
  // 重新挂载后会从 localStorage 恢复任务并自动续跑轮询。
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      Object.values(pollingRef.current).forEach((timer) => clearTimeout(timer));
      pollingRef.current = {};
    };
  }, []);

  useEffect(() => {
    // 一次性丢弃旧版任务缓存，避免历史失败任务刷新后再次出现
    try {
      localStorage.removeItem('nsfwxo_video_tasks');
      localStorage.removeItem('nsfwxo_external_video_tasks');
      localStorage.removeItem('nsfwxo_video_tasks_v3');
      // 注意：nsfwxo_external_video_tasks_v3 仍是当前外部任务桥的 localStorage 镜像，不能删除。
    } catch {}
  }, []);

  useEffect(() => {
    // 必须以 IndexedDB 为主存储：localStorage 配额满时写失败不能删 key/丢任务。
    // 初次挂载在异步恢复完成前不写入，避免空状态覆盖 IndexedDB 中已有快照。
    if (!storageHydrated) return;
    const stripped = tasks.slice(0, 30).map(stripHeavyMedia);
    void persistVideoTasksToIDB(stripped).catch((err) => {
      console.warn('[VideoTaskList] IndexedDB persist failed:', err);
    });
    // localStorage 只做同步恢复镜像；配额满时进入冷却，不反复抛错也不删除旧值。
    if (Date.now() < localQuotaBlockedUntilRef.current) return;
    if (!writeVideoTaskLocalMirror(stripped)) {
      localQuotaBlockedUntilRef.current = Date.now() + 30000;
      console.warn('[VideoTaskList] localStorage task mirror quota exceeded; tasks kept in IndexedDB');
    }
  }, [tasks, storageHydrated]);

  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  useEffect(() => { onSuccessRef.current = onSuccess; }, [onSuccess]);

  // Save to history when task completes
  const saveToHistory = useCallback((task: VideoTask) => {
    try {
      const records = JSON.parse(localStorage.getItem('nsfwxo_video_history') || '[]');
      const record = {
        id: `${task.id}-${Date.now()}`,
        prompt: task.prompt,
        // 同样剥掉 data URL，避免历史记录持续放大触发 QuotaExceededError
        images: task.images.filter((u) => !!u && !u.startsWith('data:')),
        coins: task.coins,
        taskId: task.taskId,
        platformTaskIds: task.platformTaskIds || [],
        nodeInfoList: task.nodeInfoList,
        createdAt: Date.now(),
        workflowId: task.workflowId,
      };
      records.unshift(record);
      if (records.length > 50) records.splice(50);
      // 按 50 → 20 → 5 阶梯写入，仍失败则清掉历史记录
      tryPersistWithFallback(
        'nsfwxo_video_history',
        (cap) => records.slice(0, cap),
        [50, 20, 5],
        (label) => {
          console.debug(`[VideoTaskList] saveToHistory: kept ${Math.min(records.length, 50)} records (${label})`);
        },
      );
    } catch (e) {
      console.warn('Failed to save video to history:', e);
    }
  }, []);

  useEffect(() => {
    saveToHistoryRef.current = saveToHistory;
  }, [saveToHistory]);

  // Timer effect - update elapsed time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setTasks((prev) => {
        let changed = false;
        const next = prev.map((t) => {
          if (t.status === 'QUEUEING' || t.status === 'RUNNING') {
            changed = true;
            return { ...t, elapsedSeconds: Math.floor((Date.now() - t.startTime) / 1000) };
          }
          return t;
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const extractImagesForTask = useCallback(async (task: VideoTask) => {
    if (!task.taskId || imagesExtractedRef.current[task.id]) return;
    imagesExtractedRef.current[task.id] = true;
    // 导演台任务没有 RunningHub 结果接口：走本地 /api/daotai/query 找回已落盘的视频，
    // 否则刷新后“后台已成功但前端没收到”的任务永远显示为空。
    if (task.engine === 'daotai') {
      try {
        const resp = await fetch(`${getBackendUrl().replace(/\/$/, '')}/api/daotai/query`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ taskId: task.taskId }),
        });
        const data = await resp.json().catch(() => ({}));
        const { finalUrl, segmentVideos, segmentProgress, segmentTotal } = parseDaotaiVideoPayload(data);
        const url = finalUrl || segmentVideos[0] || '';
        const rawStatus = String((data as Record<string, unknown>).status || '').toUpperCase();
        const isSuccessPayload = ['SUCCESS', 'FINISHED', 'COMPLETED', 'DONE'].includes(rawStatus);
        if (isSuccessPayload && (url || segmentVideos.length > 0)) {
          setTasks((prev) => prev.map((t) => t.id === task.id ? {
            ...t,
            status: 'FINISHED',
            images: finalUrl ? [finalUrl] : segmentVideos,
            segmentVideos,
            segmentsSynced: true,
            segmentProgress,
            segmentTotal,
          } : t));
          if (url && task.poseId) {
            addPoseVideo({
              poseId: task.poseId,
              poseName: task.poseName,
              duration: task.poseDuration,
              url,
              taskId: task.taskId || undefined,
              sourceKey: `daotai-${task.taskId || task.id}`,
            });
          }
          if (url && task.themeId) {
            addThemeVideo({
              themeId: task.themeId,
              themeTitle: task.themeTitle,
              url,
              taskId: task.taskId || undefined,
              sourceKey: `daotai-${task.taskId || task.id}`,
            });
          }
          console.log(`[VideoTaskList] Restored daotai video for task ${task.id}`);
        } else {
          // 还没落盘/仍在生成：允许下一次继续尝试，并恢复轮询；已完成的段先展示。
          imagesExtractedRef.current[task.id] = false;
          const doneUrls = segmentProgress.filter((s) => !!s.url).map((s) => s.url as string);
          setTasks((prev) => prev.map((t) => t.id === task.id ? {
            ...t,
            status: 'RUNNING',
            segmentProgress,
            segmentTotal,
            segmentVideos: doneUrls.length > 0 ? doneUrls : t.segmentVideos,
          } : t));
        }
      } catch (err) {
        imagesExtractedRef.current[task.id] = false;
        console.warn('[VideoTaskList] daotai recover failed for task', task.id, err);
      }
      return;
    }
    try {
      const resp = await getTaskResults(apiKey, task.taskId);
      const results = resp.results;
      if (!results || results.length === 0) return;

      let images: string[] = [];
      const pngResults = results.filter((r) =>
        r.outputType === 'png' || r.fileType === 'png' || r.url?.endsWith('.png')
      );
      if (pngResults.length > 0) {
        images = pngResults.map((r) => r.url).filter(Boolean) as string[];
      }

      // Handle MP4 directly (video generation returns mp4 URL)
      if (images.length === 0) {
        const mp4Results = results.filter((r) =>
          r.outputType === 'mp4' || r.fileType === 'mp4' || r.url?.toLowerCase().endsWith('.mp4')
        );
        if (mp4Results.length > 0) {
          images = mp4Results.map((r) => r.url).filter(Boolean) as string[];
        }
      }

      if (images.length === 0) {
        const zipResult = results.find((r) =>
          r.outputType === 'zip' || r.fileType === 'zip' || r.url?.endsWith('.zip')
        );
        if (zipResult?.url) {
          images = await extractImagesFromZipAsDataUrls(zipResult.url);
        }
      }

      if (images.length > 0) {
        setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, images } : t));
        if (task.themeId) {
          const videoUrl = images.find((u) => isVideoUrl(u));
          if (videoUrl) {
            addThemeVideo({
              themeId: task.themeId,
              themeTitle: task.themeTitle,
              url: videoUrl,
              taskId: task.taskId || undefined,
              sourceKey: `official-${task.taskId || task.id}`,
            });
          }
        }
        console.log(`[VideoTaskList] Restored ${images.length} images for task ${task.id}`);
      }
    } catch (err) {
      console.warn('[VideoTaskList] Failed to extract images for task', task.id, err);
    }
  }, [apiKey]);

  // ── 导演台（det16）任务轮询：走本地 /api/daotai/query ──────────────────────
  const pollDaotaiTask = useCallback(async (_task: VideoTask) => {
    let task = _task;
    if (!apiKey || !task.taskId) return;
    if (pollingRef.current[task.id]) return;

    const poll = async () => {
      if (!mountedRef.current) return;
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 20000);
        let resp: Response;
        try {
          resp = await fetch(`${getBackendUrl().replace(/\/$/, '')}/api/daotai/query`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({ taskId: task.taskId }),
            signal: ctl.signal,
          });
        } finally {
          clearTimeout(timer);
        }
        const data = await resp.json();
        // 对齐 RunningHub 后台任务 ID：后端返回平台真实 ID 时替换内部 job.id。
        // 多段/多路任务会有多个平台任务 ID，全部累计保存（去重、保持顺序）。
        const platId = data.taskId || data.task_id;
        const incomingPids: string[] = Array.isArray(data.platform_task_ids)
          ? data.platform_task_ids.map((x: unknown) => String(x)).filter(Boolean)
          : [];
        const mergedPids = Array.from(new Set([...(task.platformTaskIds || []), ...incomingPids, ...(platId ? [String(platId)] : [])]));
        if ((platId && platId !== task.taskId) || mergedPids.length !== (task.platformTaskIds || []).length) {
          setTasks((prev) => prev.map((t) => (t.id === task.id
            ? { ...t, taskId: platId || t.taskId, platformTaskIds: mergedPids }
            : t)));
          task = { ...task, taskId: platId || task.taskId, platformTaskIds: mergedPids };
        }
        const { finalUrl, segmentVideos, segmentProgress, segmentTotal } = parseDaotaiVideoPayload(data);
        const pollStatus = String(data.status || '').toUpperCase();
        if (['SUCCESS', 'FINISHED', 'COMPLETED', 'DONE'].includes(pollStatus)) {
          delete pollingRef.current[task.id];
          const videoUrl = finalUrl || segmentVideos[0] || '';
          const updatedTask: VideoTask = {
            ...task,
            status: 'FINISHED',
            engine: 'daotai',
            platformTaskIds: mergedPids,
            images: finalUrl ? [finalUrl] : segmentVideos,
            segmentVideos,
            segmentsSynced: true,
            segmentProgress,
            segmentTotal,
            error: null,
          };
          setTasks((prev) => prev.map((t) => (t.id === task.id ? updatedTask : t)));
          // 写入历史记录，便于 HistoryPage 回溯
          saveToHistoryRef.current(updatedTask);
          if (videoUrl && task.poseId) {
            addPoseVideo({
              poseId: task.poseId,
              poseName: task.poseName,
              duration: task.poseDuration,
              url: videoUrl,
              taskId: task.taskId || undefined,
              sourceKey: `daotai-${task.taskId || task.id}`,
            });
          }
          if (videoUrl && task.themeId) {
            addThemeVideo({
              themeId: task.themeId,
              themeTitle: task.themeTitle,
              url: videoUrl,
              taskId: task.taskId || undefined,
              sourceKey: `daotai-${task.taskId || task.id}`,
            });
          }
          if (videoUrl) {
            onSuccessRef.current?.('视频生成完成');
            void cacheVideo(videoUrl);
            // 通知提示词卡片显示该条提示词对应的预览视频
            window.dispatchEvent(new CustomEvent('nsfwxo:daotai-finished', {
              detail: { prompt: task.prompt, videoUrl, taskId: task.taskId, images: updatedTask.images, segmentVideos },
            }));
          }
          onTaskComplete?.({ task: updatedTask, results: [] });
        } else if (['FAILED', 'FAIL', 'ERROR', 'CANCELLED'].includes(pollStatus)) {
          delete pollingRef.current[task.id];
          const msg = data.message || '生成失败';
          setTasks((prev) =>
            prev.map((t) => (t.id === task.id ? { ...t, status: 'FAILED', error: msg, platformTaskIds: mergedPids } : t)),
          );
          window.dispatchEvent(new CustomEvent('nsfwxo:daotai-failed', {
            detail: { prompt: task.prompt, error: msg },
          }));
          onErrorRef.current?.(msg);
        } else {
          // PROCESSING / QUEUEING → 把已完成的分段进度写回任务（单段完成即可预览），8 秒后继续
          const doneUrls = segmentProgress.filter((s) => !!s.url).map((s) => s.url as string);
          if (segmentProgress.length > 0 || segmentTotal > 0) {
            setTasks((prev) => prev.map((t) => t.id === task.id ? {
              ...t,
              status: 'RUNNING',
              engine: 'daotai',
              platformTaskIds: mergedPids,
              segmentProgress,
              segmentTotal,
              segmentVideos: doneUrls.length > 0 ? doneUrls : t.segmentVideos,
            } : t));
            task = {
              ...task,
              status: 'RUNNING',
              segmentProgress,
              segmentTotal,
              segmentVideos: doneUrls.length > 0 ? doneUrls : task.segmentVideos,
            };
          }
          if (!mountedRef.current) return;
          pollingRef.current[task.id] = setTimeout(poll, 8000);
        }
      } catch {
        if (!mountedRef.current) return;
        // 轮询瞬时失败不终止任务，下一轮继续
        pollingRef.current[task.id] = setTimeout(poll, 8000);
      }
    };

    if (!mountedRef.current) return;
    pollingRef.current[task.id] = setTimeout(poll, 5000);
  }, [apiKey, onTaskComplete]);

  const pollTask = useCallback(async (task: VideoTask) => {
    if (!apiKey || !task.taskId) return;
    if (pollingRef.current[task.id]) return;

    // 导演台任务走本地轮询链路
    if (task.engine === 'daotai') {
      return pollDaotaiTask(task);
    }

    const poll = async () => {
      try {
        const statusResp = await getTaskStatus(apiKey, task.taskId!);
        const newStatus =
          statusResp.status === 'SUCCESS' || statusResp.status === 'FINISHED'
            ? 'FINISHED'
            : statusResp.status === 'FAILED' || statusResp.status === 'FAIL'
            ? 'FAILED'
            : statusResp.status === 'RUNNING' || statusResp.status === 'PROCESSING'
            ? 'RUNNING'
            : 'QUEUEING';

        // Keep as RUNNING while extracting, to avoid flash of "no images" state
        const displayStatus = newStatus === 'FINISHED' && !imagesExtractedRef.current[task.id] ? 'RUNNING' : newStatus;
        setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: displayStatus } : t));

        // Log status transitions so a future 551/SaveStringKJ failure can be
        // correlated with the submission payload, prompt text, image nodes,
        // and upload responses (all already logged by runninghub.ts).
        if (newStatus === 'FINISHED' || newStatus === 'FAILED') {
          console.log(`[VideoTaskList] taskId=${task.taskId} status=${newStatus}`);
        }

        if (newStatus === 'FINISHED') {
          // Skip if already extracting
          if (imagesExtractedRef.current[task.id]) return;
          imagesExtractedRef.current[task.id] = true;

          const outputs = await getTaskResults(apiKey, task.taskId!);
          let images: string[] = [];
          let coins: string | null = null;

          if (outputs.results && outputs.results.length > 0) {
            coins = outputs.usage?.consumeCoins || null;

            // Handle PNG images directly
            const pngResults = outputs.results.filter((r) =>
              r.outputType === 'png' || r.fileType === 'png' || r.url?.endsWith('.png')
            );
            if (pngResults.length > 0) {
              images = pngResults.map((r) => r.url).filter(Boolean) as string[];
            }

            // Handle MP4 directly (video generation returns mp4 URL)
            if (images.length === 0) {
              const mp4Results = outputs.results.filter((r) =>
                r.outputType === 'mp4' || r.fileType === 'mp4' || r.url?.toLowerCase().endsWith('.mp4')
              );
              if (mp4Results.length > 0) {
                images = mp4Results.map((r) => r.url).filter(Boolean) as string[];
              }
            }

            // Handle ZIP files - extract images
            if (images.length === 0) {
              const zipResult = outputs.results.find((r) =>
                r.outputType === 'zip' || r.fileType === 'zip' || r.url?.endsWith('.zip')
              );
              if (zipResult?.url) {
                try {
                  images = await extractImagesFromZipAsDataUrls(zipResult.url);
                } catch (err) {
                  console.warn('[pollTask] Failed to extract ZIP images:', err);
                }
              }
            }
          }

          const updatedTask: VideoTask = {
            ...task,
            status: 'FINISHED',
            images,
            coins,
          };

          setTasks((prev) => prev.map((t) => t.id === task.id ? updatedTask : t));
          // Always save to history when task completes
          saveToHistoryRef.current(updatedTask);
          if (images.length > 0) {
            void Promise.all(images.filter(isVideoUrl).map(cacheVideo));
            onSuccessRef.current?.(`生成完成！${coins ? `消耗 ${coins} 币` : ''}`);
            const _videoUrl = images.find((u) => isVideoUrl(u));
            if (_videoUrl && task.poseId) {
              addPoseVideo({
                poseId: task.poseId,
                poseName: task.poseName,
                duration: task.poseDuration,
                url: _videoUrl,
                taskId: task.taskId || undefined,
                sourceKey: `official-${task.taskId || task.id}`,
              });
            }
            if (_videoUrl && task.themeId) {
              addThemeVideo({
                themeId: task.themeId,
                themeTitle: task.themeTitle,
                url: _videoUrl,
                taskId: task.taskId || undefined,
                sourceKey: `official-${task.taskId || task.id}`,
              });
            }
          }
          // Fire onTaskComplete callback with full results (for enhanced prompt, etc.)
          onTaskComplete?.({ task: updatedTask, results: outputs.results ?? [] });
        } else if (newStatus === 'FAILED') {
          // Pull the actual failure detail (failedReason) from getTaskResults so
          // the user can see *why* the workflow failed (e.g. node 551 / SaveStringKJ
          // rejecting a .zip filename). Without this we'd only ever show a
          // generic "任务失败" message regardless of the real cause.
          let detail = '';
          try {
            const failedOutputs = await getTaskResults(apiKey, task.taskId!);
            const fr = failedOutputs.failedReason as Record<string, unknown> | undefined;
            if (fr && Object.keys(fr).length > 0) {
              const nodeName = (fr.node_name as string) || '';
              const nodeId = (fr.node_id as string) || '';
              const excMsg = (fr.exception_message as string) || '';
              const errMsg = failedOutputs.errorMessage || '';
              detail = [errMsg, nodeName && `node ${nodeId || '?'} (${nodeName})`, excMsg]
                .filter(Boolean)
                .join(' — ');
            }
          } catch {
            // ignore — fall back to generic message below
          }
          const errorText = detail ? `任务失败：${detail}` : '任务失败';
          setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: 'FAILED', error: errorText } : t));
          onErrorRef.current?.(errorText);
        } else {
          pollingRef.current[task.id] = setTimeout(poll, 10000);
        }
      } catch {
        setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: 'FAILED', error: '查询失败' } : t));
      }
    };

    pollingRef.current[task.id] = setTimeout(poll, 5000);
  }, [apiKey]);

  // 恢复任务轮询/媒体：不只首次挂载时执行。
  // IndexedDB 异步合并、外部任务桥推送都可能在本组件挂载后才带来 RUNNING/FINISHED 任务；
  // 旧实现 deps=[] 只跑一次，导致这些任务永远停在“生成中”且没有预览。
  useEffect(() => {
    if (!storageHydrated) return;
    tasks.forEach((t) => {
      if ((t.status === 'QUEUEING' || t.status === 'RUNNING') && t.taskId) {
        if (!pollingRef.current[t.id]) {
          console.log('[VideoTaskList] Resuming poll for task:', t.id);
          pollTask(t);
        }
        return;
      }
      if (t.status !== 'FINISHED' || !t.taskId) return;
      const missingMedia = t.images.length === 0;
      const missingSegments = t.engine === 'daotai' && !t.segmentsSynced;
      if (!missingMedia && !missingSegments) return;
      if (mediaRecoveryStartedRef.current.has(t.id)) return;
      mediaRecoveryStartedRef.current.add(t.id);
      console.log('[VideoTaskList] Restoring media for completed task:', t.id);
      if (missingMedia) imagesExtractedRef.current[t.id] = false;
      if (t.engine === 'daotai') {
        if (missingMedia) {
          const timer = setInterval(() => {
            if (imagesExtractedRef.current[t.id]) { clearInterval(timer); return; }
            extractImagesForTask(t).catch(() => {});
          }, 30000);
          setTimeout(() => clearInterval(timer), 180000);
        }
        extractImagesForTask(t).catch(() => {});
      } else if (missingMedia) {
        extractImagesForTask(t).catch(() => {});
      }
    });
  }, [storageHydrated, tasks, pollTask, extractImagesForTask]);

  const handleSubmit = useCallback(async (
    prompt: string,
    imagePath: string,
    imagePreview: string,
    nodeInfoList: NodeInfo[],
    workflowId: string = defaultWorkflowId ?? '2018678819216953345' // 默认 Wan 2.2，可被 prop 覆盖
  ) => {
    if (tasks.length >= maxTasks) {
      onError('任务队列已满');
      return;
    }

    const id = `vt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newTask: VideoTask = {
      id,
      taskId: null,
      status: 'QUEUEING',
      prompt,
      imagePreview,
      images: [],
      coins: null,
      elapsedSeconds: 0,
      error: null,
      startTime: Date.now(),
      nodeInfoList,
      workflowId,
      engine: 'official',
    };
    // 姿势预设生成的提示词：提交时绑定姿势，完成后把视频挂回姿势库预览
    const _pose = getActivePoseForPrompt(prompt);
    if (_pose) {
      newTask.poseId = _pose.poseId;
      newTask.poseName = _pose.poseNameZh;
      newTask.poseDuration = _pose.duration;
    }
    const _theme = getActiveThemeForPrompt(prompt);
    if (_theme) {
      newTask.themeId = _theme.themeId;
      newTask.themeTitle = _theme.themeTitle;
    }

    setTasks((prev) => [newTask, ...prev].slice(0, maxTasks));
    console.log(`[VideoTaskList] handleSubmit: task ${id} added, QUEUEING. Calling runTask with workflow ${workflowId}...`);

    // Run task via VideoTaskList's own API (for normal img2vid page flow)
    try {
      const result = await runTask(apiKey, workflowId, nodeInfoList);
      console.log(`[VideoTaskList] handleSubmit: task ${id} got taskId=${result.taskId}, status=${result.status}`);
      if (!result.taskId) {
        // runTask returned a server-side rejection (e.g. errorCode 803
        // NODE_INFO_MISMATCH, or 421 concurrency limit). Mark the task as
        // failed so the user sees the real error message instead of having
        // it sit in "RUNNING" forever.
        const msg = result.errorMessage || result.errorCode
          ? `提交失败：${result.errorCode || ''} ${result.errorMessage}`.trim()
          : '提交失败，未返回 taskId';
        setTasks((prev) => prev.map((t) => t.id === id ? { ...t, status: 'FAILED', error: msg } : t));
        onError(msg);
        return;
      }
      const taskWithId = { ...newTask, taskId: result.taskId, status: 'RUNNING' as const };
      setTasks((prev) => prev.map((t) => t.id === id ? taskWithId : t));
      onSuccess('任务已提交');
      pollTask(taskWithId);
    } catch (err) {
      setTasks((prev) => prev.map((t) => t.id === id ? { ...t, status: 'FAILED', error: err instanceof Error ? err.message : '提交失败' } : t));
      onError(err instanceof Error ? err.message : '提交失败');
    }
  }, [apiKey, tasks.length, maxTasks, onError, onSuccess, pollTask]);

  // ── 导演台（det16）提交：走本地 /api/daotai/video ──────────────────────────
  const handleDaotaiSubmit = useCallback(async (
    prompt: string,
    body: Record<string, unknown>,
    preview = '',
    sourceCardId?: string,
  ): Promise<string | null> => {
    if (tasks.length >= maxTasks) {
      onError('任务队列已满');
      return null;
    }

    const id = `vtd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newTask: VideoTask = {
      id,
      taskId: null,
      status: 'QUEUEING',
      prompt,
      sourceCardId,
      imagePreview: preview,
      images: [],
      coins: null,
      elapsedSeconds: 0,
      error: null,
      startTime: Date.now(),
      nodeInfoList: [],
      workflowId: String(body.workflow_id || ''),
      engine: 'daotai',
    };
    // 姿势预设生成的提示词：提交时绑定姿势，完成后把视频挂回姿势库预览
    const _daotaiPose = getActivePoseForPrompt(prompt);
    if (_daotaiPose) {
      newTask.poseId = _daotaiPose.poseId;
      newTask.poseName = _daotaiPose.poseNameZh;
      newTask.poseDuration = _daotaiPose.duration;
    }
    const _daotaiTheme = getActiveThemeForPrompt(prompt);
    if (_daotaiTheme) {
      newTask.themeId = _daotaiTheme.themeId;
      newTask.themeTitle = _daotaiTheme.themeTitle;
    }

    setTasks((prev) => [newTask, ...prev].slice(0, maxTasks));
    console.log(`[VideoTaskList] handleDaotaiSubmit: task ${id} added, QUEUEING. body keys:`, Object.keys(body));

    try {
      // 有些调用方需要“卡片显示的提示词”和“真正提交给模型的提示词”不同
      // （例如智能扩写：结果卡里是原始 H3 文本，提交前才补上锚点 @名字）。
      // 没有 body.prompt 时保持原有行为，直接用 prompt。
      const submitPrompt = typeof body.prompt === 'string' && body.prompt
        ? body.prompt
        : prompt;
      const submitBody = {
        ...body,
        prompt: submitPrompt,
        workflow_id: body.workflow_id != null ? String(body.workflow_id) : body.workflow_id,
        api_tier: getEffectiveRhApiTier(apiKey),
      };
      const resp = await fetch(`${getBackendUrl().replace(/\/$/, '')}/api/daotai/video`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(submitBody),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      const taskId = data.taskId || data.task_id;
      if (!taskId) {
        throw new Error('提交成功但未返回 taskId');
      }
      const taskWithId: VideoTask = { ...newTask, taskId, status: 'RUNNING', engine: 'daotai' };
      window.dispatchEvent(new CustomEvent('nsfwxo:daotai-started', { detail: { prompt, taskId } }));
      setTasks((prev) => prev.map((t) => (t.id === id ? taskWithId : t)));
      onSuccess(`已提交到导演台 H3（det16）生成队列，任务 ${taskId}`);
      pollDaotaiTask(taskWithId);
      return id;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '提交失败';
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status: 'FAILED', error: msg } : t)));
      onError(msg);
      return null;
    }
  }, [apiKey, tasks.length, maxTasks, onError, onSuccess, pollDaotaiTask]);

  const cancelTask = useCallback((id: string) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    if (t.engine === 'daotai') {
      // 导演台任务取消：只通知后端停止等待剩余段，任务卡片保留并继续轮询，
      // 后端会用已完成分段尽快合成部分成片后返回 SUCCESS（或失败）。
      if (t.taskId) {
        fetch(`${getBackendUrl().replace(/\/$/, '')}/api/daotai/cancel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ taskId: t.taskId }),
        }).catch(() => {});
      }
      if (t.taskId && !pollingRef.current[id]) {
        void pollDaotaiTask(t);
      }
      return;
    }
    if (t.taskId) {
      fetch(`${getBackendUrl().replace(/\/$/, '')}/api/daotai/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: t.taskId }),
      }).catch(() => {});
    }
    if (pollingRef.current[id]) {
      clearTimeout(pollingRef.current[id]);
      delete pollingRef.current[id];
    }
    removedTaskIdsRef.current.add(id);
    removeExternalVideoTask(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, [tasks, pollDaotaiTask]);

  // 关闭终态（已完成/失败）任务：不再走后端取消，只从列表移除并清掉持久化镜像。
  // 之前 X 对 daotai 任务一律走 cancelTask，而 cancelTask 对已失败/已完成任务
  // 只发 cancel 并 return，卡片永远不会被移除（用户反馈“失败的任务点 X 关不掉”）。
  const dismissTask = useCallback((id: string) => {
    if (pollingRef.current[id]) {
      clearTimeout(pollingRef.current[id]);
      delete pollingRef.current[id];
    }
    removedTaskIdsRef.current.add(id);
    removeExternalVideoTask(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearCompleted = useCallback(() => {
    const active = tasks.filter((t) => t.status !== 'FINISHED' && t.status !== 'FAILED');
    for (const t of tasks) {
      if (t.status === 'FINISHED' || t.status === 'FAILED') removedTaskIdsRef.current.add(t.id);
    }
    setTasks(active);
    // 只保留运行中/排队中任务：外部任务桥的镜像和 IndexedDB 一起清理，防止刷新后又回来。
    const ext = getExternalVideoTasks().filter(t => t.status !== 'FINISHED' && t.status !== 'FAILED');
    syncExternalVideoTasks(ext);
    // 任务主存储（IndexedDB + localStorage）由持久化 effect 统一写回 active。
  }, [tasks]);

  useImperativeHandle(ref, () => ({
    submitTask: (prompt: string, imagePath: string, imagePreview: string, nodeInfoList: NodeInfo[], workflowId?: string) => {
      handleSubmit(prompt, imagePath, imagePreview, nodeInfoList, workflowId);
    },
    submitDaotaiTask: (prompt: string, body: Record<string, unknown>, preview?: string, sourceCardId?: string) => handleDaotaiSubmit(prompt, body, preview ?? '', sourceCardId),
  }), [handleSubmit, handleDaotaiSubmit]);

  // Use ref to always call the latest handleSubmit
  const handleSubmitWrapper = useCallback((...args: Parameters<typeof handleSubmit>) => {
    handleSubmit(...args);
  }, [handleSubmit]);

  // Poll for pending video tasks from other pages (same-tab via localStorage)
  useEffect(() => {
    const STORAGE_KEY = 'nsfwxo_video_task_submit';
    const BATCH_KEY = 'nsfwxo_video_task_batch';

    const processSubmitTask = () => {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        try {
          const parsed = JSON.parse(data);
          if (parsed.processed) return;
          if (parsed.nodeInfoList && parsed.prompt) {
            const imagePath = parsed.nodeInfoList.find((n: NodeInfo) => n.fieldName === 'image')?.fieldValue || '';
            handleSubmitWrapper(parsed.prompt, imagePath, parsed.imagePreview || '', parsed.nodeInfoList);
          }
          // Mark as processed
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...parsed, processed: true }));
        } catch { /* ignore */ }
      }
    };

    const processBatchTask = () => {
      const data = localStorage.getItem(BATCH_KEY);
      if (data) {
        try {
          const parsed = JSON.parse(data);
          if (parsed.processed) return;
          if (parsed.tasks && Array.isArray(parsed.tasks)) {
            parsed.tasks.forEach((task: { prompt: string; imagePreview: string; nodeInfoList: NodeInfo[] }) => {
              if (task.nodeInfoList && task.prompt) {
                const imagePath = task.nodeInfoList.find((n: NodeInfo) => n.fieldName === 'image')?.fieldValue || '';
                handleSubmitWrapper(task.prompt, imagePath, task.imagePreview || '', task.nodeInfoList);
              }
            });
          }
          // Mark as processed
          localStorage.setItem(BATCH_KEY, JSON.stringify({ ...parsed, processed: true }));
        } catch { /* ignore */ }
      }
    };

    // Initial check
    processSubmitTask();
    processBatchTask();

    // Poll every 500ms for new tasks (same-tab compatible)
    const pollInterval = setInterval(() => {
      processSubmitTask();
      processBatchTask();
    }, 500);

    return () => clearInterval(pollInterval);
  }, [handleSubmitWrapper]);

  const hasCompleted = tasks.some((t) => t.status === 'FINISHED' || t.status === 'FAILED');
  // 顶部视频预览：按任务展开为「第一段…第N段 + 合成成片」，每个可播放/可返回查看
  // 后台分段已完成（8/8）时即展示分段预览，不要求任务已经合成完成。
  const previewItems = tasks.flatMap((t) => (
    buildTaskMediaItems(t)
      .filter((item) => isVideoUrl(item.url))
      .map((item, idx) => ({ ...item, key: `${t.id}-${idx}-${item.url}` }))
  ));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-text-primary">
          任务列表 ({tasks.length}/{maxTasks})
        </h3>
        {hasCompleted && (
          <button
            onClick={clearCompleted}
            className="text-xs text-text-tertiary hover:text-text-primary transition-colors"
          >
            清除已完成
          </button>
        )}
      </div>

      <div className="rounded-xl border border-pink-200 bg-pink-50/40 p-2">
        <button
          type="button"
          onClick={() => setPreviewOpen(v => !v)}
          className="w-full flex items-center justify-between text-[11px] font-semibold text-pink-700"
        >
          <span>视频预览{previewItems.length === 0 ? '（暂无任务）' : `（${previewItems.length}）`}</span>
          {previewOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
        {previewOpen && (
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mt-2">
            {previewItems.length === 0 && (
              <div className="col-span-3 md:col-span-6 py-3 text-center text-[10px] text-pink-400">暂无视频任务</div>
            )}
            {previewItems.map((item) => {
              const isFinal = item.label === '合成成片' || item.label === '成片';
              return (
                <div key={item.key} className={`relative rounded-lg overflow-hidden border bg-black/90 aspect-[9/16] flex items-center justify-center ${isFinal ? 'border-pink-400' : 'border-pink-100'}`}>
                  <CachedVideo src={item.url} className="w-full h-full object-contain bg-black" />
                  <span className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[10px] font-medium leading-none ${isFinal ? 'bg-pink-500 text-white' : 'bg-black/70 text-white/90'}`}>
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
        {tasks.map((task) => (
          <VideoTaskCard
            key={task.id}
            task={task}
            onCancel={() => {
              if (task.status === 'FINISHED' || task.status === 'FAILED') dismissTask(task.id);
              else cancelTask(task.id);
            }}
            onRegenerate={() => {}}
            onSelectForRegenerate={() => {}}
          />
        ))}
      </div>
    </div>
  );
});

// Export for use in parent component
export type { VideoTask };
