/**
 * 视频找回：任务在后台已经成功、但前端没收到结果时（刷新 / 断网 / ws 丢消息），
 * 按 taskId 重新扫描本地已落库的视频记录并轮询后端，直到拿到视频 URL。
 *
 * 数据来源（都按 taskId 匹配）：
 *   1. nsfwxo_video_history      — 线性分镜/九宫格写过的视频历史
 *   2. nsfwxo_video_tasks_v4      — VideoTaskList 持久化的任务（含 images）
 *   3. nsfwxo_panel_video_v1      — 线性分镜每格的手动视频任务
 *   4. /api/daotai/query         — 后端磁盘产物（run_dir 扫描兜底）
 */
import { pollDaotaiTask } from './daotai';

const isVideoUrl = (u: unknown): u is string =>
  typeof u === 'string' && (/\.(mp4|webm)(\?|$)/i.test(u) || u.startsWith('blob:'));

function firstVideo(images: unknown): string | undefined {
  if (!Array.isArray(images)) return undefined;
  return images.find(isVideoUrl) || (typeof images[0] === 'string' ? images[0] : undefined);
}

/** 只在本地已落库的数据里查找 taskId 对应的视频（不发请求）。 */
export function findLocalVideoForTask(taskId: string): string | undefined {
  if (!taskId) return undefined;
  try {
    const hist = JSON.parse(localStorage.getItem('nsfwxo_video_history') || '[]');
    if (Array.isArray(hist)) {
      for (const r of hist) {
        if (r && String(r.taskId) === String(taskId)) {
          const u = firstVideo(r.images);
          if (u) return u;
        }
      }
    }
  } catch {}
  try {
    const raw = JSON.parse(localStorage.getItem('nsfwxo_video_tasks_v4') || '{}');
    const list = Array.isArray(raw) ? raw : (raw?.tasks || []);
    for (const t of list) {
      if (t && String(t.taskId) === String(taskId)) {
        const u = firstVideo(t.images);
        if (u) return u;
      }
    }
  } catch {}
  try {
    const pv = JSON.parse(localStorage.getItem('nsfwxo_panel_video_v1') || '{}');
    const done = pv?.done || {};
    for (const rec of Object.values(done) as Array<string | { url?: string; taskId?: string }>) {
      if (typeof rec === 'string') continue;
      if (rec && String(rec.taskId) === String(taskId) && rec.url) return rec.url;
    }
    const pending = pv?.pending || {};
    const p = pending && Object.values(pending).find((x: any) => x && String(x.taskId) === String(taskId)) as any;
    if (p?.url) return p.url;
  } catch {}
  return undefined;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface RecoverOptions {
  /** 每次轮询间隔，默认 8 秒 */
  intervalMs?: number;
  /** 最多轮询次数；不传则一直重试直到拿到视频或 cancelled */
  maxAttempts?: number;
  /** 每轮回调（可显示进度/错误信息） */
  onProgress?: (info: { attempt: number; status?: string; message?: string }) => void;
  /** 返回 true 时停止 */
  isCancelled?: () => boolean;
}

/**
 * 持续找回某个 taskId 的视频：先查本地落库，再查后端，直到成功。
 * 网络错误 / 后端暂时 PROCESSING 都不会放弃。
 */
export async function recoverTaskVideo(
  apiKey: string,
  taskId: string,
  opts: RecoverOptions = {},
): Promise<string | null> {
  const intervalMs = opts.intervalMs ?? 8000;
  const maxAttempts = opts.maxAttempts ?? Infinity;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (opts.isCancelled?.()) return null;
    const local = findLocalVideoForTask(taskId);
    if (local) return local;
    let status: string | undefined;
    let message: string | undefined;
    try {
      const st = await pollDaotaiTask(apiKey, taskId);
      status = st.status;
      message = st.message;
      const url =
        st.video_url || st.final_url || st.url ||
        st.output?.video_url || st.output?.final_url ||
        (st.videos && st.videos[0]) ||
        (st.images || []).find(isVideoUrl);
      if (url) return url;
      // 后端可能刚重启：run_dir 还在，下一轮扫描就能拿到视频。
      // 只有“任务 ID 根本不存在 / Job 与磁盘目录都已丢失”时才放弃，
      // 其他失败状态继续重试（段视频可能稍后合并完成）。
      if (status === 'FAILED' && /unknown taskId|job lost|run_dir 也不在/.test(message || '')) {
        opts.onProgress?.({ attempt, status, message });
        return null;
      }
    } catch (err) {
      message = err instanceof Error ? err.message : String(err);
    }
    opts.onProgress?.({ attempt, status, message });
    if (attempt < maxAttempts) await sleep(intervalMs);
  }
  return null;
}
