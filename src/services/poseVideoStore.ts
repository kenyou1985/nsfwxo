import { VIDEO_POSE_PRESETS } from '../data/presetPoses';

/**
 * 姿势库预设生成视频记录
 * - 用户选中某个视频姿势预设并提交生成后，任务在提交时记录 poseId / poseName；
 * - 任务完成时把产物 URL 写入本 store（localStorage 持久化）；
 * - 视频姿势预设面板读取本 store，在对应主题下直接展示小图标视频预览并支持播放/删除。
 */
export interface PoseVideoRecord {
  id: string;
  poseId: string;
  poseName: string;
  duration?: '15s' | '60s';
  url: string;
  taskId?: string;
  createdAt: number;
}

export interface ActivePoseSelection {
  poseId: string;
  poseNameZh: string;
  duration: '15s' | '60s';
}

export const POSE_VIDEOS_CHANGED_EVENT = 'nsfwxo:pose-videos-changed';

const STORAGE_KEY = 'nsfwxo_pose_videos_v1';
const MAX_RECORDS = 120;

let activePose: ActivePoseSelection | null = null;
let seededFromHistory = false;
let cache: PoseVideoRecord[] | null = null;

function isVideoLikeUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url) return false;
  const lower = url.toLowerCase();
  if (lower.startsWith('data:video/')) return true;
  if (lower.startsWith('data:image/')) return false;
  return /\.(mp4|webm|mov|avi|mkv)(\?|#|$)/i.test(lower);
}

function normalize(raw: unknown): PoseVideoRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: PoseVideoRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<PoseVideoRecord>;
    if (typeof r.id !== 'string' || typeof r.poseId !== 'string' || typeof r.url !== 'string' || !r.url) continue;
    out.push({
      id: r.id,
      poseId: r.poseId,
      poseName: typeof r.poseName === 'string' && r.poseName ? r.poseName : (VIDEO_POSE_PRESETS.find((p) => p.id === r.poseId)?.nameZh || r.poseId),
      duration: r.duration === '15s' || r.duration === '60s' ? r.duration : undefined,
      url: r.url,
      taskId: typeof r.taskId === 'string' ? r.taskId : undefined,
      createdAt: Number(r.createdAt) || Date.now(),
    });
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

function load(): PoseVideoRecord[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    cache = raw ? normalize(JSON.parse(raw)) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function emitChange(): void {
  try {
    window.dispatchEvent(new CustomEvent(POSE_VIDEOS_CHANGED_EVENT));
  } catch {}
}

function persist(list: PoseVideoRecord[], emit = true): void {
  cache = list;
  let payload = list;
  let ok = false;
  while (!ok) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      ok = true;
    } catch {
      if (payload.length <= 1) {
        try { localStorage.removeItem(STORAGE_KEY); } catch {}
        break;
      }
      payload = payload.slice(0, Math.max(1, Math.floor(payload.length / 2)));
    }
  }
  cache = payload;
  if (emit) emitChange();
}

/** 读取全部姿势视频记录（按生成时间倒序） */
export function getPoseVideos(): PoseVideoRecord[] {
  return [...load()];
}

/** 删除一条姿势视频记录 */
export function removePoseVideo(id: string): void {
  const list = load();
  const next = list.filter((v) => v.id !== id);
  if (next.length === list.length) return;
  persist(next);
}

/**
 * 提交任务时记录当前选中的姿势预设；VideoTaskList 提交/完成时读取。
 */
export function setActivePose(selection: ActivePoseSelection | null): void {
  activePose = selection;
}

/**
 * 根据本次提交的提示词匹配当前选中的姿势预设：
 * 只有提示词确实是由姿势预设生成的 H3 提示词且包含预设名称时才关联，避免误挂。
 */
export function getActivePoseForPrompt(prompt: string): ActivePoseSelection | null {
  if (!activePose || typeof prompt !== 'string') return null;
  if (!prompt.includes('[H3_POSE_V2]')) return null;
  if (!prompt.includes(activePose.poseNameZh)) return null;
  return activePose;
}

/**
 * 任务完成时调用：把生成视频挂到对应的姿势预设下。
 * sourceKey 保证同一任务重复回调不会重复入库。
 */
export function addPoseVideo(input: {
  poseId: string;
  poseName?: string;
  duration?: '15s' | '60s';
  url: string;
  taskId?: string;
  sourceKey?: string;
}): void {
  if (!input.poseId || !input.url) return;
  const list = load();
  const id = input.sourceKey
    ? `src-${input.sourceKey}`
    : `pv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  // 同一任务/同一 URL 不重复入库
  if (list.some((v) => v.id === id || (v.poseId === input.poseId && v.url === input.url))) return;
  const poseName = input.poseName || VIDEO_POSE_PRESETS.find((p) => p.id === input.poseId)?.nameZh || input.poseId;
  const record: PoseVideoRecord = {
    id,
    poseId: input.poseId,
    poseName,
    duration: input.duration,
    url: input.url,
    taskId: input.taskId,
    createdAt: Date.now(),
  };
  persist([record, ...list].slice(0, MAX_RECORDS));
}

/**
 * 历史回填：扫描已有视频历史记录，把之前由姿势预设生成的视频挂回对应主题下。
 * 只在页面首次调用时执行一次。
 */
export function seedPoseVideosFromHistory(): void {
  if (seededFromHistory) return;
  seededFromHistory = true;
  try {
    const raw = localStorage.getItem('nsfwxo_video_history');
    if (!raw) return;
    const records = JSON.parse(raw);
    if (!Array.isArray(records) || records.length === 0) return;
    const list = [...load()];
    let changed = false;
    for (const rec of records) {
      if (!rec || typeof rec !== 'object') continue;
      const r = rec as { id?: string; prompt?: string; images?: unknown[]; taskId?: string; createdAt?: number };
      if (typeof r.prompt !== 'string' || !r.prompt.includes('[H3_POSE_V2]')) continue;
      if (!Array.isArray(r.images)) continue;
      const url = r.images.find((u) => isVideoLikeUrl(u));
      if (!url) continue;
      const pose = VIDEO_POSE_PRESETS.find((p) => r.prompt!.includes(p.nameZh));
      if (!pose) continue;
      const id = `hist-${r.id || r.taskId || pose.id}`;
      if (list.some((v) => v.id === id)) continue;
      list.push({
        id,
        poseId: pose.id,
        poseName: pose.nameZh,
        duration: /60 秒|60-second|nine-shot/i.test(r.prompt) ? '60s' : '15s',
        url,
        taskId: r.taskId,
        createdAt: Number(r.createdAt) || Date.now(),
      });
      changed = true;
    }
    if (changed) {
      list.sort((a, b) => b.createdAt - a.createdAt);
      persist(list.slice(0, MAX_RECORDS), false);
    }
  } catch {}
}
