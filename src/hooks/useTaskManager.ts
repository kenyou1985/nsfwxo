import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  runTask,
  getTaskStatus,
  getTaskResults,
  extractImagesFromZip,
  extractImagesFromZipAsDataUrls,
  packImagesAsZip,
  extractImagesFromLocalZip,
  WORKFLOW,
} from '../services/runninghub';
import { submitDaotaiImage, pollDaotaiTask } from '../services/daotai';
import { getDefaultWorkflow } from '../services/modelDefaultsService';
import { getEffectiveRhApiTier } from '../services/storage';
import { cacheImages, getOrFetchTaskImages } from '../services/imageCacheService';
import { fetchImageAsDataUrl } from '../services/runninghub';
import type {
  QueuedTask,
  TaskStatus,
  NodeInfo,
  DaotaiImgConfig,
} from '../types';

const POLL_INTERVAL = 10000;
export const MAX_TASKS = 100;
// 前端默认不限并发（企业级不排队）；消费级 API 由 SUBMIT_CONCURRENCY 收到 5。
export const MAX_CONCURRENT = 100;
export const CONSUMER_CONCURRENCY = 5;
export const TASK_PERSIST_KEY = 'ai_task_persist';

/**
 * 当前允许同时在途的提交数。
 * 消费级 API 账号只有 5 路并发，超出的任务平台会直接返回 421 TASK_QUEUE_MAXED。
 * 因此在提交侧就按 5 路排队（排队 ≠ 失败），而不是一次性全部打出去再收一堆失败。
 */
function submitConcurrency(): number {
  try {
    return getEffectiveRhApiTier() === 'consumer' ? CONSUMER_CONCURRENCY : MAX_CONCURRENT;
  } catch {
    return MAX_CONCURRENT;
  }
}

// Returns true if the ComfyUI error is a kernel-size mismatch, which can be
// worked around by reducing batch_size to 1 on SDXL-based workflows.
function isKernelSizeError(failedReason: Record<string, unknown>): boolean {
  const msg = (failedReason.exception_message as string | undefined) || '';
  return msg.includes('Kernel size') && msg.includes('input size');
}

// Finds the batch_size node in the list and updates its value to "1".
// Returns a new array; the original is not mutated.
function forceBatchSizeOne(nodes: NodeInfo[]): NodeInfo[] {
  return nodes.map((n) =>
    n.description === '数量' ? { ...n, fieldValue: '1' } : n
  );
}

// Persisted task entry (without ephemeral fields)
export interface PersistedTaskEntry {
  id: string;
  taskId: string | null;
  prompt: string;
  workflowType: 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video';
  workflowIdOverride?: string;
  nodeInfoList: NodeInfo[];
  resultId?: string; // UI result identifier for matching restored tasks to UI state
  timestamp: number;
  zipUrl?: string | null; // Persisted for recovery after page refresh
  storyboardInfo?: { historyId: string; panelIdx: number }; // Storyboard panel association
  /** UI module that produced this task — used for history-page source tag. */
  source?: 'expand' | 'random' | 'smart-storyboard' | 'storyboard' | 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video';
  /** Storyboard / random theme title — also displayed on history cards. */
  themeTitle?: string;
  /** 1-based panel number for storyboard tasks. */
  panelNumber?: number;
  /** 导演台 (daotai) 图片任务专用：与 QueuedTask 同步持久化 */
  daotaiConfig?: DaotaiImgConfig;
}

export function loadPersistedTasks(): PersistedTaskEntry[] {
  try {
    const raw = localStorage.getItem(TASK_PERSIST_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as PersistedTaskEntry[];
  } catch {
    return [];
  }
}

function savePersistedTasks(tasks: PersistedTaskEntry[]): void {
  try {
    localStorage.setItem(TASK_PERSIST_KEY, JSON.stringify(tasks));
  } catch {}
}

function persistTask(entry: PersistedTaskEntry): void {
  const tasks = loadPersistedTasks();
  const idx = tasks.findIndex((t) => t.id === entry.id);
  if (idx >= 0) {
    // Merge: keep existing zipUrl if not provided in new entry
    const existing = tasks[idx];
    tasks[idx] = {
      ...existing,
      ...entry,
      zipUrl: entry.zipUrl !== undefined ? entry.zipUrl : existing.zipUrl,
    };
  } else {
    tasks.push(entry);
  }
  if (tasks.length > 100) tasks.splice(0, tasks.length - 100);
  savePersistedTasks(tasks);
}

export function unpersistTask(id: string): void {
  const tasks = loadPersistedTasks().filter((t) => t.id !== id);
  savePersistedTasks(tasks);
}

export function clearPersistedTasks(): void {
  try { localStorage.removeItem(TASK_PERSIST_KEY); } catch {}
}

interface TaskManagerOptions {
  apiKey: string | null;
  onError?: (taskId: string, message: string) => void;
  onTaskComplete?: (task: QueuedTask, elapsed: number) => void;
  onTaskStatusChange?: (taskId: string, status: TaskStatus) => void;
  /** Called when task images are fully extracted (data URLs available). */
  onTaskImagesReady?: (taskId: string, images: string[], storyboardInfo?: { historyId: string; panelIdx: number }, zipUrl?: string) => void;
}

export interface TaskManagerReturn {
  tasks: QueuedTask[];
  isFull: boolean;
  addTask: (
    workflowType: 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video',
    nodeInfoList: NodeInfo[],
    prompt: string,
    workflowIdOverride?: string,
    resultId?: string,
    storyboardInfo?: { historyId: string; panelIdx: number },
    source?: 'expand' | 'random' | 'smart-storyboard' | 'storyboard' | 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video',
    themeTitle?: string,
    panelNumber?: number,
    daotaiConfig?: DaotaiImgConfig
  ) => Promise<string>;
  /** 导演台图片任务专用：走 nsfwxo 后端 /api/daotai/image，绕过 RunningHub。
   *  任务会被加入全局任务列表 + 持久化 + 轮询显示在 TaskList 里。 */
  addDaotaiImgTask: (
    config: DaotaiImgConfig,
    prompt: string,
  ) => Promise<string>;
  addTaskWithNodeList: (
    workflowType: 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video',
    nodeInfoList: NodeInfo[],
    prompt: string,
    workflowIdOverride?: string,
    resultId?: string,
    storyboardInfo?: { historyId: string; panelIdx: number },
    source?: 'expand' | 'random' | 'smart-storyboard' | 'storyboard' | 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video',
    themeTitle?: string,
    panelNumber?: number
  ) => Promise<string>;
  cancelTask: (id: string) => void;
  clearCompleted: () => void;
  regenerateTask: (id: string) => void;
  restoreTasks: (entries: PersistedTaskEntry[]) => void;
}

function mapTaskStatus(status: string): TaskStatus {
  switch (status) {
    case 'SUCCESS':
    case 'FINISHED':
      return 'FINISHED';
    case 'FAILED':
    case 'FAIL':
      return 'FAILED';
    case 'RUNNING':
    case 'PROCESSING':
      return 'RUNNING';
    case 'QUEUEING':
    case 'QUEUED':
    case 'PENDING':
      return 'QUEUEING';
    default:
      return 'QUEUEING';
  }
}

export function useTaskManager({
  apiKey,
  onError,
  onTaskComplete,
  onTaskStatusChange,
  onTaskImagesReady,
}: TaskManagerOptions): TaskManagerReturn {
  const [tasks, setTasks] = useState<QueuedTask[]>([]);

  // All refs are always created (no conditional hooks)
  const apiKeyRef = useRef(apiKey);
  const pollingRef = useRef<Record<string, boolean>>({});
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onErrorRef = useRef(onError);
  const onTaskCompleteRef = useRef(onTaskComplete);
  const onTaskStatusChangeRef = useRef(onTaskStatusChange);
  const onTaskImagesReadyRef = useRef(onTaskImagesReady);
  const imagesExtractedRef = useRef<Record<string, boolean>>({});
  const restoringRef = useRef<Record<string, boolean>>({});
  // Queue of task IDs waiting for a free concurrency slot.
  // Tasks in this queue are already shown in `tasks` with status QUEUEING,
  // but have no taskId yet (not yet submitted to RunningHub).
  const pendingQueueRef = useRef<string[]>([]);

  // All effects are always called (no conditional hooks)
  useEffect(() => { apiKeyRef.current = apiKey; }, [apiKey]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  useEffect(() => { onTaskCompleteRef.current = onTaskComplete; }, [onTaskComplete]);
  useEffect(() => { onTaskStatusChangeRef.current = onTaskStatusChange; }, [onTaskStatusChange]);
  useEffect(() => { onTaskImagesReadyRef.current = onTaskImagesReady; }, [onTaskImagesReady]);

  // 1. Timer effect - update elapsed time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.status === 'QUEUEING' || t.status === 'RUNNING') {
            return { ...t, elapsedSeconds: Math.floor((Date.now() - t.startTime) / 1000) };
          }
          return t;
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 2. Helper: extract images for a finished task, update state, and call callbacks
  const extractFinishedTaskImages = useCallback(async (
    task: QueuedTask,
    currentApiKey: string,
    taskId: string
  ): Promise<{ updatedTask: QueuedTask }> => {
    let zipUrl: string | null = task.zipUrl;
    let directImageUrls: string[] = task.images.length > 0 ? task.images : [];
    let coins = task.coins;
    let elapsed = task.elapsedSeconds;

    try {
      const resultsResponse = await getTaskResults(currentApiKey, taskId);
      console.log(`[extractFinishedTaskImages] taskId=${taskId} resultsResponse=`, JSON.stringify(resultsResponse));
      if (resultsResponse.results && resultsResponse.results.length > 0) {
        console.log(`[extractFinishedTaskImages] results count=${resultsResponse.results.length}, types=${resultsResponse.results.map(r => r.outputType).join(',')}`);
        const zipResult = resultsResponse.results.find((r) => r.outputType === 'zip');
        if (zipResult?.url) {
          console.log(`[extractFinishedTaskImages] found zip result: ${zipResult.url}`);
          zipUrl = zipResult.url;
        } else {
          console.log(`[extractFinishedTaskImages] no zip result found, checking direct image URLs...`);
          const imageResults = resultsResponse.results.filter((r) =>
            r.outputType === 'png' || r.outputType === 'webp' || r.outputType === 'jpg' || r.outputType === 'jpeg' ||
            r.fileType === 'png' || r.fileType === 'webp' || r.fileType === 'jpg' || r.fileType === 'jpeg' ||
            r.url?.match(/\.(png|webp|jpg|jpeg)(\?|$)/i)
          );
          if (imageResults.length > 0) {
            console.log(`[extractFinishedTaskImages] found ${imageResults.length} direct image URLs`);
            directImageUrls = await Promise.all(
              imageResults.map((r) => r.url).filter(Boolean).map(async (u) => {
                if (!/^https?:/i.test(u)) return u as string;
                try {
                  const resp = await fetch('/api/daotai/cache-image?url=' + encodeURIComponent(u as string));
                  const j = await resp.json();
                  return (j && j.url) ? String(j.url) : (u as string);
                } catch {
                  return u as string;
                }
              }),
            ) as string[];
          }
        }
      }
      if (resultsResponse.usage?.consumeCoins) {
        coins = resultsResponse.usage.consumeCoins;
      }
      if (resultsResponse.usage?.taskCostTime) {
        elapsed = parseInt(resultsResponse.usage.taskCostTime, 10);
      }
    } catch (err) {
      console.error(`[extractFinishedTaskImages] getTaskResults failed:`, err);
    }

    console.log(`[extractFinishedTaskImages] after processing: zipUrl=${zipUrl}, directImageUrls.length=${directImageUrls.length}`);

    if (zipUrl) {
      try {
        console.log(`[extractFinishedTaskImages] extracting zip from: ${zipUrl}`);
        const dataUrls = await extractImagesFromZipAsDataUrls(zipUrl);
        console.log(`[extractFinishedTaskImages] extracted ${dataUrls.length} images from zip`);
        const finalImages = dataUrls;
        await cacheImages(zipUrl, dataUrls);
        console.log(`[extractFinishedTaskImages] cached ${dataUrls.length} images`);
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id ? { ...t, status: 'FINISHED', images: finalImages, zipUrl, coins, elapsedSeconds: elapsed } : t
          )
        );
        const updatedTask: QueuedTask = { ...task, status: 'FINISHED', zipUrl, coins, elapsedSeconds: elapsed, images: finalImages };
        onTaskCompleteRef.current?.(updatedTask, elapsed);
        onTaskImagesReadyRef.current?.(task.id, finalImages, task.storyboardInfo ?? undefined, task.zipUrl ?? undefined);
        return { updatedTask };
      } catch (err) {
        console.error('[extractFinishedTaskImages] Failed to extract images:', err);
        console.warn('[extractFinishedTaskImages] Falling back to extractImagesFromZip...');
        // These will be displayed as <img src="blob:..."> and are usually
        // recoverable on the next refresh once the CDN settles down.
        const blobUrls = await extractImagesFromZip(zipUrl).catch(() => []);
        const finalImages = await getOrFetchTaskImages(zipUrl, blobUrls);
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id ? { ...t, status: 'FINISHED', images: finalImages, zipUrl, coins, elapsedSeconds: elapsed } : t
          )
        );
        const updatedTask: QueuedTask = { ...task, status: 'FINISHED', zipUrl, coins, elapsedSeconds: elapsed, images: finalImages };
        onTaskCompleteRef.current?.(updatedTask, elapsed);
        onTaskImagesReadyRef.current?.(task.id, finalImages, task.storyboardInfo ?? undefined, task.zipUrl ?? undefined);
        return { updatedTask };
      }
    } else if (directImageUrls.length > 0) {
      // Some workflows (notably the img2img workflow 2083569010550423553)
      // return direct image URLs (png/jpg) instead of a zip. Those URLs
      // expire on the RunningHub CDN, so we must convert them to data URLs
      // and pack them into a local zip stored in IndexedDB — otherwise the
      // history page can never display them after the page is refreshed.
      // We use `packed:<taskId>` as the zipUrl so the rest of the history
      // pipeline can treat img2img exactly like a zip-returning workflow.
      console.log(`[extractFinishedTaskImages] directImageUrls branch: ${directImageUrls.length} URLs`);
      const dataUrls: string[] = [];
      for (const url of directImageUrls) {
        if (url.startsWith('data:')) {
          dataUrls.push(url);
        } else {
          const dataUrl = await fetchImageAsDataUrl(url);
          if (dataUrl) dataUrls.push(dataUrl);
        }
      }
      console.log(`[extractFinishedTaskImages] converted ${dataUrls.length} data URLs`);
      let finalImages = dataUrls;

      // If fetchImageAsDataUrl failed for every URL (CORS, network, etc.),
      // fall back to storing the direct CDN URLs as-is. They expire after
      // 24h but at least the task will leave the "generating" state and
      // be visible during the current session.
      if (finalImages.length === 0 && directImageUrls.length > 0) {
        console.warn('[extractFinishedTaskImages] No data URLs produced; falling back to direct CDN URLs (24h expiry)');
        finalImages = directImageUrls;
      }

      // Per the user's request: when the workflow returns png/jpg/webp URLs
      // directly (no zip), use the first URL itself as the zipUrl so the
      // history page can recognize it as a direct image URL and skip the
      // zip-extraction step. We also cache the data URL into the cache
      // layer keyed by that same URL so subsequent loads still work after
      // the CDN expires (24h).
      //
      // The img2img workflow 2083569010550423553 always returns direct
      // jpg/png URLs; using `packed:<taskId>` here forced every history
      // load to re-download and re-pack the same blob, which is what made
      // the history page come up empty.
      //
      // Multi-image fix: when the workflow returns >1 direct image URLs
      // (img2img with count>1, batch_size>1, etc.), we MUST pack all
      // images into a local zip stored in IndexedDB. Using only the first
      // URL as zipUrl and caching only dataUrls[0] would make history
      // display a single image even though the workflow generated N.
      // txt2img has always used the multi-image packed path; img2img must
      // behave the same way for parity.
      let packedKey = '';
      if (finalImages.length > 0) {
        const firstUrl = directImageUrls[0];
        const isMultiImage = finalImages.length > 1;
        if (!isMultiImage && firstUrl && /\.(png|jpg|jpeg|webp|gif)(\?|$)/i.test(firstUrl)) {
          // Single-image direct URL — use it as the history zipUrl.
          packedKey = firstUrl;
          if (dataUrls[0]) {
            // Cache the data URL so a page reload after CDN expiry still works.
            void cacheImages(firstUrl, [dataUrls[0]]);
          }
        }
        if (!packedKey) {
          // Multi-image case (count > 1) or no zip-able URL — keep the
          // old "pack into IndexedDB zip" path.
          try {
            packedKey = await packImagesAsZip(task.id, finalImages);
            console.log(`[extractFinishedTaskImages] packedKey=${packedKey}`);
          } catch (err) {
            console.warn('[extractFinishedTaskImages] packImagesAsZip failed:', err);
          }
          if (!packedKey) {
            packedKey = `direct:${task.id}`;
            await cacheImages(packedKey, finalImages);
          }
        }
      }
      zipUrl = packedKey || null;
      console.log(`[extractFinishedTaskImages] directImageUrls branch: zipUrl=${zipUrl}, finalImages=${finalImages.length}`);

      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, status: 'FINISHED', images: finalImages, zipUrl, coins, elapsedSeconds: elapsed } : t
        )
      );
      const updatedTask: QueuedTask = { ...task, status: 'FINISHED', zipUrl, coins, elapsedSeconds: elapsed, images: finalImages };
      onTaskCompleteRef.current?.(updatedTask, elapsed);
      onTaskImagesReadyRef.current?.(task.id, finalImages, task.storyboardInfo ?? undefined, task.zipUrl ?? undefined);
      return { updatedTask };
    } else {
      console.warn('[extractFinishedTaskImages] No zipUrl or direct image URLs for finished task');
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, status: 'FINISHED', zipUrl, coins, elapsedSeconds: elapsed } : t
        )
      );
      const updatedTask: QueuedTask = { ...task, status: 'FINISHED', zipUrl, coins, elapsedSeconds: elapsed };
      onTaskCompleteRef.current?.(updatedTask, elapsed);
      return { updatedTask };
    }
  }, []);

  // 3. Poll a single task
  const pollTask = useCallback(async (_task: QueuedTask) => {
    let task = _task;
    const currentApiKey = apiKeyRef.current;
    if (!currentApiKey || !task.taskId) return;

    if (pollingRef.current[task.id]) return;
    pollingRef.current[task.id] = true;

    try {
      // ── 导演台 (daotai) 任务走专用轮询通道 ────────────────────────────
      // 与 RunningHub 不同：后端直接返回 images[] 列表，无需 zip 解压
      if (task.workflowType === 'daotai-img' || task.workflowType === 'daotai-video') {
        try {
          const data = await pollDaotaiTask(currentApiKey, task.taskId);
          // 对齐 RunningHub 后台任务 ID：后端返回平台真实任务 ID 时替换内部 job.id，
          // 之后展示、历史、找回都用与后台一致的 ID。
          if (data.taskId && data.taskId !== task.taskId) {
            const _ptid = data.taskId;
            setTasks((prev) =>
              prev.map((t) => (t.id === task.id ? { ...t, taskId: _ptid } : t))
            );
            persistTask({ id: task.id, taskId: _ptid, prompt: task.prompt, workflowType: task.workflowType,
              workflowIdOverride: task.workflowIdOverride, nodeInfoList: task.nodeInfoList, timestamp: Date.now(),
              zipUrl: task.zipUrl, storyboardInfo: task.storyboardInfo, source: task.source,
              themeTitle: task.themeTitle, panelNumber: task.panelNumber, daotaiConfig: task.daotaiConfig });
            task = { ...task, taskId: _ptid };
          }
          if (data.status === 'PROCESSING') {
            setTasks((prev) =>
              prev.map((t) => (t.id === task.id ? { ...t, status: 'RUNNING' } : t))
            );
            onTaskStatusChangeRef.current?.(task.id, 'RUNNING');
            return;
          }
          if (data.status === 'SUCCESS') {
            // 重要：daotai 后端直接给出 images/thumbs 完整 URL 列表，
            // 把它们全量塞进 QueuedTask.images，TaskList 的缩略图条 + 大图预览
            // 都能直接复用现有渲染。
            const images = data.images || data.thumbs || data.output?.images || [];
            const isVideo = task.workflowType === 'daotai-video';
            const videoUrl = data.video_url || data.final_url || data.url || data.output?.video_url || data.output?.final_url || '';
            if (!isVideo && images.length === 0) {
              // 后端报成功但图片还没落盘（WS 落盘与状态之间有时间差）：
              // 不能当成“已完成但没图”直接丢掉，否则刷新/断线后这次结果永久丢失。
              // 保持 RUNNING，下一轮继续按 taskId 查询，直到本地目录出现图片。
              setTasks((prev) =>
                prev.map((t) => (t.id === task.id ? { ...t, status: 'RUNNING' } : t))
              );
              onTaskStatusChangeRef.current?.(task.id, 'RUNNING');
              return;
            }
            const finishedImages = isVideo
              ? (videoUrl ? [videoUrl] : images)
              : images;
            unpersistTask(task.id);
            inFlightRef.current.delete(task.id);
            drainPendingQueueRef.current();
            setTasks((prev) =>
              prev.map((t) =>
                t.id === task.id
                  ? {
                      ...t,
                      status: 'FINISHED',
                      images: finishedImages,
                      error: null,
                    }
                  : t
              )
            );
            onTaskStatusChangeRef.current?.(task.id, 'FINISHED');
            // 关键：导演台图片任务必须把 images 注册回 FinishedTaskImagesContext，
            // 否则九宫格逐格生成永远收不到图片，页面一直停在“生成中”。
            if (!isVideo && images.length > 0) {
              onTaskImagesReadyRef.current?.(task.id, images, task.storyboardInfo ?? undefined, task.zipUrl ?? undefined);
            }
            const updatedTask: QueuedTask = {
              ...task,
              status: 'FINISHED',
              images: finishedImages,
            };
            onTaskCompleteRef.current?.(updatedTask, task.elapsedSeconds);
            return;
          }
          // FAILED
          const errMsg = data.message || '导演台任务失败';
          unpersistTask(task.id);
          inFlightRef.current.delete(task.id);
          drainPendingQueueRef.current();
          setTasks((prev) =>
            prev.map((t) =>
              t.id === task.id ? { ...t, status: 'FAILED' as TaskStatus, error: errMsg } : t
            )
          );
          tasksRef.current = tasksRef.current.map((t) =>
            t.id === task.id ? { ...t, status: 'FAILED' as TaskStatus, error: errMsg } : t
          );
          onErrorRef.current?.(task.id, errMsg);
          return;
        } catch (err) {
          console.warn('[pollTask] daotai poll error:', err);
          // 网络抖动：保留 RUNNING，下一轮继续轮询
          return;
        } finally {
          delete pollingRef.current[task.id];
        }
      }

      const statusResponse = await getTaskStatus(currentApiKey, task.taskId);
      const newStatus = mapTaskStatus(statusResponse.status);

      if (newStatus !== 'FINISHED' && newStatus !== 'FAILED') {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id ? { ...t, status: newStatus } : t
          )
        );
        onTaskStatusChangeRef.current?.(task.id, newStatus);
        delete pollingRef.current[task.id];
        return;
      }

      let zipUrl = task.zipUrl;
      let directImageUrls: string[] = task.images.length > 0 ? task.images : [];
      let coins = task.coins;
      let elapsed = task.elapsedSeconds;

      if (newStatus === 'FINISHED') {
        try {
          const resultsResponse = await getTaskResults(currentApiKey, task.taskId);
          if (resultsResponse.results && resultsResponse.results.length > 0) {
            const zipResult = resultsResponse.results.find((r) => r.outputType === 'zip');
            if (zipResult?.url) {
              zipUrl = zipResult.url;
            } else {
              const imageResults = resultsResponse.results.filter((r) =>
              r.outputType === 'png' || r.outputType === 'webp' || r.outputType === 'jpg' || r.outputType === 'jpeg' ||
              r.fileType === 'png' || r.fileType === 'webp' || r.fileType === 'jpg' || r.fileType === 'jpeg' ||
              r.url?.match(/\.(png|webp|jpg|jpeg)(\?|$)/i)
            );
            if (imageResults.length > 0) {
              directImageUrls = imageResults.map((r) => r.url).filter(Boolean) as string[];
            }
            }
          }
          if (resultsResponse.usage?.consumeCoins) {
            coins = resultsResponse.usage.consumeCoins;
          }
          if (resultsResponse.usage?.taskCostTime) {
            elapsed = parseInt(resultsResponse.usage.taskCostTime, 10);
          }
        } catch {
          // If results fetch fails, use what we have
        }
      }

      if (newStatus === 'FAILED') {
        let errorMsg = '任务失败';
        let failedReason: Record<string, unknown> = {};
        try {
          const resultsResponse = await getTaskResults(currentApiKey, task.taskId);
          if (resultsResponse.errorMessage) {
            errorMsg = resultsResponse.errorMessage;
          }
          failedReason = resultsResponse.failedReason || {};
        } catch { /* ignore */ }

        // Detect kernel-size error on SDXL models — retry once with batch_size=1
        const KERNEL_ERROR_RETRIES = 1;
        const kernelRetryKey = `kernel_retry_${task.id}`;
        const priorRetries = parseInt(sessionStorage.getItem(kernelRetryKey) || '0', 10);

        if (isKernelSizeError(failedReason) && priorRetries < KERNEL_ERROR_RETRIES) {
          console.warn(`[pollTask] Kernel-size error on task ${task.id}, retrying with batch_size=1 (attempt ${priorRetries + 1}/${KERNEL_ERROR_RETRIES})`);
          sessionStorage.setItem(kernelRetryKey, String(priorRetries + 1));
          unpersistTask(task.id);
          setTasks((prev) =>
            prev.map((t) =>
              t.id === task.id
                ? { ...t, status: 'QUEUING' as TaskStatus, taskId: null, error: null, nodeInfoList: forceBatchSizeOne(t.nodeInfoList) }
                : t
            )
          );
          // Also update the synchronous tasksRef so drainPendingQueue reads the new nodeInfoList
          tasksRef.current = tasksRef.current.map((t) =>
            t.id === task.id
              ? { ...t, status: 'QUEUING' as TaskStatus, taskId: null, error: null, nodeInfoList: forceBatchSizeOne(t.nodeInfoList) }
              : t
          );
          // Re-submit through the normal queue drain
          pendingQueueRef.current = pendingQueueRef.current.filter((qid) => qid !== task.id);
          pendingQueueRef.current = [task.id, ...pendingQueueRef.current];
          drainPendingQueueRef.current();
          delete pollingRef.current[task.id];
          return;
        }

        sessionStorage.removeItem(kernelRetryKey);
        unpersistTask(task.id);
        inFlightRef.current.delete(task.id);
        drainPendingQueueRef.current();
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id ? { ...t, status: 'FAILED' as TaskStatus, error: errorMsg } : t
          )
        );
        // Mirror to the synchronous ref so the polling interval effect
        // (which filters by status === 'QUEUEING' || 'RUNNING') stops
        // picking this task up. Without this, the task kept showing up
        // as RUNNING and was polled indefinitely — wasting API quota on
        // a known-failed task.
        tasksRef.current = tasksRef.current.map((t) =>
          t.id === task.id ? { ...t, status: 'FAILED' as TaskStatus, error: errorMsg } : t
        );
        onErrorRef.current?.(task.id, errorMsg);
        delete pollingRef.current[task.id];
        return;
      }

      // newStatus === 'FINISHED'
      unpersistTask(task.id);
      inFlightRef.current.delete(task.id);
      drainPendingQueueRef.current();

      // Skip extraction if another path is already handling this task
      // (restoreTasks sets restoringRef, submitTask sets imagesExtractedRef)
      if (restoringRef.current[task.id] || imagesExtractedRef.current[task.id]) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id ? { ...t, status: 'FINISHED' as TaskStatus, zipUrl, coins, elapsedSeconds: elapsed } : t
          )
        );
        delete pollingRef.current[task.id];
        return;
      }

      pollingRef.current[task.id] = true; // Re-set lock so extractFinishedTaskImages doesn't conflict with next poll cycle
      imagesExtractedRef.current[task.id] = true;

      extractFinishedTaskImages(
        { ...task, zipUrl, coins, elapsedSeconds: elapsed, images: directImageUrls },
        currentApiKey,
        task.taskId
      ).finally(() => {
        delete pollingRef.current[task.id];
      });
    } catch (err) {
      console.warn('Poll error for task', task.id, err);
      delete pollingRef.current[task.id];
    }
  }, [extractFinishedTaskImages]);

  // 4. Polling interval effect — depends on pollTask
  // 性能优化：当页面被切到后台（标签页不可见）或窗口最小化时，
  // 不再 10s 轮询一次 — 浏览器标签页的 setInterval 在后台会被节流到
  // 1 分钟以上，且用户也看不到状态变化。visibilitychange 触发时立即恢复
  // 轮询并立刻 poll 一次，避免任务完成通知延迟。
  useEffect(() => {
    let isVisible = typeof document === 'undefined' ? true : document.visibilityState === 'visible';

    const tick = () => {
      setTasks((currentTasks) => {
        const activeTasks = currentTasks.filter(
          (t) => (t.status === 'QUEUEING' || t.status === 'RUNNING') && t.taskId
        );
        activeTasks.forEach((t) => pollTask(t));
        return currentTasks;
      });
    };

    const start = () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(tick, POLL_INTERVAL);
    };

    const stop = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    const onVisibilityChange = () => {
      const nextVisible = document.visibilityState === 'visible';
      if (nextVisible === isVisible) return;
      isVisible = nextVisible;
      if (nextVisible) {
        // 切回前台：立刻 poll 一次（不等到下一个 10s 周期）+ 启动定时器
        tick();
        start();
      } else {
        // 切到后台：暂停定时器，节省 API 配额
        stop();
      }
    };

    if (isVisible) start();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [pollTask]);

  // Mirror of the latest tasks list, used by drainPendingQueue and addTask
  // to read state synchronously without relying on a stale closure or async
  // useEffect-driven ref sync. The ref is updated on every tasks change.
  const tasksRef = useRef<QueuedTask[]>([]);
  // Synchronous tracker of task IDs that have been submitted to RunningHub
  // and have not yet reached a terminal state (FINISHED/FAILED). Updated
  // immediately on submit and on completion, so the concurrency gate
  // always sees the correct in-flight count regardless of React batching.
  const inFlightRef = useRef<Set<string>>(new Set());
  // Per-task retry attempt count for server-side 421 backoff.
  const retryAttemptRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  // Use a ref to break the circular dependency between drainPendingQueue
  // (called by submitTask) and submitTask (called by drainPendingQueue).
  const drainPendingQueueRef = useRef<() => void>(() => {});

  // Internal: actually submit a task (already in `tasks` list) to RunningHub.
  // Used by both addTask (when slot is free) and drainPendingQueue.
  const submitTask = useCallback(
    (task: QueuedTask, attempt = 0) => {
      const currentApiKey = apiKeyRef.current;
      if (!currentApiKey) return;

      const { id, workflowType, nodeInfoList, prompt, storyboardInfo } = task;
      const workflowIdOverride = (task as QueuedTask & { workflowIdOverride?: string }).workflowIdOverride;
      const taskSource = task.source;

      // ── 导演台 (daotai) 任务走 nsfwxo 后端专用通道，不调用 RunningHub ─────
      if (workflowType === 'daotai-img' && task.daotaiConfig) {
        inFlightRef.current.add(id);
        // promptOverride：界面/历史仍用 task.prompt 原文，模型实际收到的是清洗后的版本（MOSS）。
        const modelPrompt = task.daotaiConfig.promptOverride || prompt;
        submitDaotaiImage(currentApiKey, modelPrompt, task.daotaiConfig)
          .then((resp) => {
            const taskId = resp.taskId;
            setTasks((prev) =>
              prev.map((t) =>
                t.id === id
                  ? { ...t, taskId, status: 'RUNNING', zipUrl: null, images: [], coins: null, elapsedSeconds: 0 }
                  : t
              )
            );
            // 持久化：保证刷新页面后能 auto-resume
            persistTask({
              id,
              taskId,
              prompt,
              workflowType,
              nodeInfoList: nodeInfoList || [],
              timestamp: Date.now(),
              zipUrl: null,
              storyboardInfo,
              source: taskSource,
              daotaiConfig: task.daotaiConfig,
            });
            onTaskStatusChangeRef.current?.(id, 'RUNNING');
          })
          .catch((err) => {
            inFlightRef.current.delete(id);
            const msg = err instanceof Error ? err.message : '提交失败';
            // 平台队列已满 / 限流：这是排队，不是失败。放回队列等空位，
            // 保持“排队中”状态，避免批量生图时一片红色失败。
            const isQueueFull = /队列|421|429|QUEUE_MAXED|rate/i.test(msg);
            if (isQueueFull) {
              const nextAttempt = attempt + 1;
              const backoff = Math.min(15000, 2000 * Math.pow(1.5, Math.min(attempt, 6)));
              console.warn(`[useTaskManager] daotai 任务 ${id} 队列已满，${backoff}ms 后排队重试 (第${nextAttempt}次): ${msg}`);
              setTasks((prev) =>
                prev.map((t) => (t.id === id ? { ...t, status: 'QUEUEING' as TaskStatus } : t))
              );
              setTimeout(() => {
                pendingQueueRef.current = [id, ...pendingQueueRef.current.filter((qid) => qid !== id)];
                retryAttemptRef.current.set(id, nextAttempt);
                drainPendingQueueRef.current();
              }, backoff);
              return;
            }
            unpersistTask(id);
            setTasks((prev) =>
              prev.map((t) => (t.id === id ? { ...t, status: 'FAILED' as TaskStatus, error: msg } : t))
            );
            tasksRef.current = tasksRef.current.map((t) =>
              t.id === id ? { ...t, status: 'FAILED' as TaskStatus, error: msg } : t
            );
            onErrorRef.current?.(id, msg);
            drainPendingQueueRef.current();
          });
        return;
      }

      const resolvedWorkflowId = workflowIdOverride
        || (workflowType === 'txt2img' ? getDefaultWorkflow()
          : workflowType === 'img2img' ? WORKFLOW.IMAGE_TO_IMAGE
          : workflowType === 'multi-ref-img2img' ? WORKFLOW.MULTI_REF_IMG2IMG
          : WORKFLOW.IMAGE_TO_VIDEO);

      // Mark in-flight synchronously so concurrent addTask/drain calls see it.
      inFlightRef.current.add(id);

      runTask(currentApiKey, resolvedWorkflowId, nodeInfoList)
        .then((data) => {
          const taskId = data.taskId || '';

          // Server-side queue limit (HTTP 200 with errorCode 421). The task
          // never made it to RunningHub, so put it back at the head of the
          // pending queue and retry after a backoff delay.
          //
          // 消费级 API 只有 5 路并发，批量生图时超出的任务必然排到 421。
          // 这是“排队”，不是“失败”：一直放回队列等待，绝不标记 FAILED
          // （之前重试 8 次后判失败，用户看到的就是大量红色失败）。
          if (!taskId && data.errorCode === '421') {
            inFlightRef.current.delete(id);
            const nextAttempt = attempt + 1;
            const backoff = Math.min(15000, 2000 * Math.pow(1.5, Math.min(attempt, 6)));
            console.warn(`[useTaskManager] Task ${id} 平台队列已满(421)，${backoff}ms 后排队重试 (第${nextAttempt}次)`);
            setTimeout(() => {
              // Re-insert at the head so it gets the next slot. Pass the
              // incremented attempt count so the next submitTask call also
              // has the updated retry count for its own backoff calculation.
              pendingQueueRef.current = [id, ...pendingQueueRef.current.filter((qid) => qid !== id)];
              // Stash the next attempt count on a per-id ref so we can pass it through.
              retryAttemptRef.current.set(id, nextAttempt);
              drainPendingQueueRef.current();
            }, backoff);
            return;
          }

          if (!taskId) {
            inFlightRef.current.delete(id);
            unpersistTask(id);
            setTasks((prev) =>
              prev.map((t) =>
                t.id === id ? { ...t, status: 'FAILED' as TaskStatus, error: data.errorMessage || '未获取到 taskId' } : t
              )
            );
            onErrorRef.current?.(id, data.errorMessage || '未获取到 taskId');
            drainPendingQueueRef.current();
            return;
          }

          const initialZipUrl = data.results?.find((r) => r.outputType === 'zip')?.url || null;
          let initialDirectImages: string[] = [];
          if (!initialZipUrl && data.results && data.results.length > 0) {
            const pngResults = data.results.filter((r) =>
              r.outputType === 'png' || r.outputType === 'webp' || r.outputType === 'jpg' || r.outputType === 'jpeg' ||
              r.fileType === 'png' || r.fileType === 'webp' || r.fileType === 'jpg' || r.fileType === 'jpeg' ||
              r.url?.match(/\.(png|webp|jpg|jpeg)(\?|$)/i)
            );
            if (pngResults.length > 0) {
              initialDirectImages = pngResults.map((r) => r.url).filter(Boolean) as string[];
            }
          }
          const initialStatus = mapTaskStatus(data.status);
          const initialCoins = data.usage?.consumeCoins || null;
          const initialElapsed = data.usage?.taskCostTime ? parseInt(data.usage.taskCostTime, 10) : 0;

          setTasks((prev) =>
            prev.map((t) =>
              t.id === id ? { ...t, taskId, zipUrl: initialZipUrl, status: 'QUEUEING', coins: initialCoins, elapsedSeconds: initialElapsed, images: initialDirectImages } : t
            )
          );
          persistTask({ id, taskId, prompt, workflowType, workflowIdOverride, nodeInfoList, resultId: undefined, timestamp: Date.now(), zipUrl: initialZipUrl, storyboardInfo, source: taskSource });
          onTaskStatusChangeRef.current?.(id, initialStatus);
          // Successfully submitted; clear any pending retry counter.
          retryAttemptRef.current.delete(id);

          if (initialStatus === 'FINISHED') {
            pollingRef.current[id] = true;
            // Mark as extracted so pollTask skips duplicate extraction
            imagesExtractedRef.current[id] = true;
            const taskToExtract: QueuedTask = { ...task, taskId, zipUrl: initialZipUrl, coins: initialCoins, elapsedSeconds: initialElapsed, images: initialDirectImages };
            extractFinishedTaskImages(taskToExtract, currentApiKey, taskId)
              .then(({ updatedTask }) => {
                unpersistTask(updatedTask.id);
                delete pollingRef.current[updatedTask.id];
                inFlightRef.current.delete(id);
                drainPendingQueueRef.current();
              })
              .catch(() => {
                delete pollingRef.current[id];
                inFlightRef.current.delete(id);
                drainPendingQueueRef.current();
              });
          } else if (initialStatus === 'FAILED') {
            unpersistTask(id);
            const errorMsg = data.errorMessage || '任务失败';
            setTasks((prev) => prev.map((t) => t.id === id ? { ...t, error: errorMsg } : t));
            onErrorRef.current?.(id, errorMsg);
            inFlightRef.current.delete(id);
            retryAttemptRef.current.delete(id);
            drainPendingQueueRef.current();
          } else {
            // Task submitted successfully and is RUNNING/QUEUED server-side.
            // Keep it in the in-flight set; the polling loop will detect
            // completion and remove it.
            inFlightRef.current.add(id);
          }
        })
        .catch((err) => {
          inFlightRef.current.delete(id);
          retryAttemptRef.current.delete(id);
          unpersistTask(id);
          setTasks((prev) =>
            prev.map((t) =>
              t.id === id ? { ...t, status: 'FAILED' as TaskStatus, error: err instanceof Error ? err.message : '提交失败' } : t
            )
          );
          onErrorRef.current?.(id, err instanceof Error ? err.message : '提交失败');
          drainPendingQueueRef.current();
        });
    },
    [extractFinishedTaskImages]
  );

  // Pull the next pending task and submit it if a concurrency slot is free.
  // Defined after submitTask so we can capture it in closure; the function
  // body is exposed via drainPendingQueueRef so submitTask can call back into it.
  const drainPendingQueue = useCallback(() => {
    while (pendingQueueRef.current.length > 0 && inFlightRef.current.size < submitConcurrency()) {
      const nextId = pendingQueueRef.current.shift();
      if (!nextId) break;
      if (inFlightRef.current.has(nextId)) continue;
      const taskToSubmit = tasksRef.current.find((t) => t.id === nextId && !t.taskId);
      if (!taskToSubmit) {
        // Task was cancelled while pending; skip it.
        continue;
      }
      const attempt = retryAttemptRef.current.get(nextId) ?? 0;
      submitTask(taskToSubmit, attempt);
    }
  }, [submitTask]);

  useEffect(() => {
    drainPendingQueueRef.current = drainPendingQueue;
  }, [drainPendingQueue]);

  const addTask = useCallback(
    async (
      workflowType: 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video',
      nodeInfoList: NodeInfo[],
      prompt: string,
      workflowIdOverride?: string,
      resultId?: string,
      storyboardInfo?: { historyId: string; panelIdx: number },
      source?: 'expand' | 'random' | 'smart-storyboard' | 'storyboard' | 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video',
      themeTitle?: string,
      panelNumber?: number,
      daotaiConfig?: DaotaiImgConfig,
    ): Promise<string> => {
      const currentApiKey = apiKeyRef.current;
      if (!currentApiKey) throw new Error('API Key not configured');

      const id = `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newTask: QueuedTask = {
        id,
        taskId: null,
        workflowType,
        workflowIdOverride,
        status: 'QUEUEING',
        prompt,
        zipUrl: null,
        images: [],
        error: null,
        startTime: Date.now(),
        elapsedSeconds: 0,
        coins: null,
        nodeInfoList,
        storyboardInfo,
        source,
        themeTitle,
        panelNumber,
        daotaiConfig,
      };

      setTasks((prev) => {
        if (prev.length >= MAX_TASKS) return prev;
        return [...prev, newTask];
      });

      persistTask({ id, taskId: null, prompt, workflowType, workflowIdOverride, nodeInfoList, resultId, timestamp: Date.now(), storyboardInfo: newTask.storyboardInfo, source, themeTitle, panelNumber, daotaiConfig });

      // Concurrency gate based on synchronous in-flight tracker.
      if (inFlightRef.current.size >= submitConcurrency()) {
        pendingQueueRef.current.push(id);
        return id;
      }

      submitTask(newTask);
      return id;
    },
    [submitTask]
  );

  // 导演台图片任务专用入口：构造 QueuedTask 后复用 addTask 的持久化/并发门控。
  // 与通用 addTask 的区别：daotaiConfig 字段直接放任务里，submitTask 会检测
  // workflowType === 'daotai-img' 自动路由到 /api/daotai/image。
  const addDaotaiImgTask = useCallback(
    async (config: DaotaiImgConfig, prompt: string): Promise<string> => {
      // nodeInfoList 必填但 daotai-img 不用它（后端只看 daotaiConfig），
      // 传一个标记节点方便后续排查任务来源
      const fakeNodeList: NodeInfo[] = [
        { nodeId: 'daotai-img', fieldName: 'model', fieldValue: config.model, description: 'daotai-img' },
      ];
      return addTask('daotai-img', fakeNodeList, prompt, undefined, undefined, undefined, 'daotai-img', undefined, undefined, config);
    },
    [addTask]
  );

  const cancelTask = useCallback((id: string) => {
    delete pollingRef.current[id];
    delete restoringRef.current[id];
    inFlightRef.current.delete(id);
    retryAttemptRef.current.delete(id);
    // If the task is still waiting in the pending queue, remove it from there
    // (no submission was ever made, so no slot is freed — but next drain
    // call will simply skip the missing id).
    pendingQueueRef.current = pendingQueueRef.current.filter((qid) => qid !== id);
    unpersistTask(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const regenerateTask = useCallback((id: string) => {
    setTasks((prev) => {
      const task = prev.find((t) => t.id === id);
      if (!task || task.status === 'QUEUEING' || task.status === 'RUNNING') return prev;
      if (prev.length >= MAX_TASKS) return prev;

      const newId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newTask: QueuedTask = {
        ...task,
        id: newId,
        taskId: null,
        status: 'QUEUEING',
        zipUrl: null,
        images: [],
        error: null,
        startTime: Date.now(),
        elapsedSeconds: 0,
        coins: null,
      };

      const currentApiKey = apiKeyRef.current;
      if (currentApiKey) {
        // 导演台 (daotai) 任务的重新生成：复用原 daotaiConfig 直接调后端
        if (task.workflowType === 'daotai-img' && task.daotaiConfig) {
          submitDaotaiImage(currentApiKey, task.daotaiConfig.promptOverride || task.prompt, task.daotaiConfig)
            .then((resp) => {
              const taskId = resp.taskId;
              setTasks((current) =>
                current.map((t) =>
                  t.id === newId ? { ...t, taskId, status: 'RUNNING' } : t
                )
              );
              persistTask({
                id: newId,
                taskId,
                prompt: task.prompt,
                workflowType: 'daotai-img',
                nodeInfoList: task.nodeInfoList,
                timestamp: Date.now(),
                zipUrl: null,
                storyboardInfo: task.storyboardInfo,
                source: task.source,
                daotaiConfig: task.daotaiConfig,
              });
              onTaskStatusChangeRef.current?.(newId, 'RUNNING');
            })
            .catch((err) => {
              const msg = err instanceof Error ? err.message : '提交失败';
              setTasks((current) =>
                current.map((t) =>
                  t.id === newId ? { ...t, status: 'FAILED' as TaskStatus, error: msg } : t
                )
              );
              onErrorRef.current?.(newId, msg);
            });
          return [...prev, newTask];
        }

        const resolvedWorkflowId = task.workflowIdOverride
          || (task.workflowType === 'txt2img' ? getDefaultWorkflow()
            : task.workflowType === 'img2img' ? WORKFLOW.IMAGE_TO_IMAGE
            : WORKFLOW.IMAGE_TO_VIDEO);
        runTask(currentApiKey, resolvedWorkflowId, task.nodeInfoList)
          .then((data) => {
            const taskId = data.taskId || '';
            const initialStatus = mapTaskStatus(data.status);
            const initialCoins = data.usage?.consumeCoins || null;
            const initialZipUrl = data.results?.find((r) => r.outputType === 'zip')?.url || null;
            let initialDirectImages: string[] = [];
            if (!initialZipUrl && data.results && data.results.length > 0) {
              const pngResults = data.results.filter((r) =>
                r.outputType === 'png' || r.outputType === 'webp' || r.outputType === 'jpg' || r.outputType === 'jpeg' ||
                r.fileType === 'png' || r.fileType === 'webp' || r.fileType === 'jpg' || r.fileType === 'jpeg' ||
                r.url?.match(/\.(png|webp|jpg|jpeg)(\?|$)/i)
              );
              if (pngResults.length > 0) {
                initialDirectImages = pngResults.map((r) => r.url).filter(Boolean) as string[];
              }
            }
            const initialElapsed = data.usage?.taskCostTime ? parseInt(data.usage.taskCostTime, 10) : 0;

            // Set QUEUEING initially so polling skips it while we extract images
            setTasks((current) =>
              current.map((t) =>
                t.id === newId ? { ...t, taskId, status: 'QUEUEING', coins: initialCoins, zipUrl: initialZipUrl, elapsedSeconds: initialElapsed, images: initialDirectImages } : t
              )
            );
            onTaskStatusChangeRef.current?.(newId, initialStatus);

            if (initialStatus === 'FINISHED') {
              pollingRef.current[newId] = true;
              // Mark as extracted so pollTask skips duplicate extraction
              imagesExtractedRef.current[newId] = true;
              const taskToExtract: QueuedTask = { ...newTask, taskId, zipUrl: initialZipUrl, coins: initialCoins, elapsedSeconds: initialElapsed, images: initialDirectImages };
              extractFinishedTaskImages(taskToExtract, currentApiKey, taskId)
                .then(({ updatedTask }) => {
                  unpersistTask(updatedTask.id);
                  delete pollingRef.current[updatedTask.id];
                })
                .catch(() => {
                  delete pollingRef.current[newId];
                });
            } else if (initialStatus === 'FAILED') {
              const errorMsg = data.errorMessage || '任务失败';
              setTasks((current) => current.map((t) => t.id === newId ? { ...t, error: errorMsg } : t));
              onErrorRef.current?.(newId, errorMsg);
            }
          }).catch((err) => {
            setTasks((current) =>
              current.map((t) =>
                t.id === newId ? { ...t, status: 'FAILED' as TaskStatus, error: err instanceof Error ? err.message : '提交失败' } : t
              )
            );
            onErrorRef.current?.(newId, err instanceof Error ? err.message : '提交失败');
          });
      }

      return [...prev, newTask];
    });
  }, [extractFinishedTaskImages]);

  const clearCompleted = useCallback(() => {
    setTasks((prev) =>
      prev.filter((t) => t.status !== 'FINISHED' && t.status !== 'FAILED')
    );
  }, []);

  const restoreTasks = useCallback(
    (entries: PersistedTaskEntry[]) => {
      if (entries.length === 0) return;
      const validEntries = entries.filter((e) => e.taskId);
      if (validEntries.length === 0) return;

      // Pre-fetch status for all tasks in parallel to determine which are already finished
      const currentApiKey = apiKeyRef.current;
      const statusPromises = validEntries.map(async (e) => {
        try {
          // 导演台 (daotai) 任务走专用轮询通道，返回的 status 字段名也不同
          if (e.workflowType === 'daotai-img' || e.workflowType === 'daotai-video') {
            const resp = await pollDaotaiTask(currentApiKey ?? '', e.taskId!);
            return {
              entry: e,
              status: resp.status === 'SUCCESS' ? 'SUCCESS' : resp.status === 'FAILED' ? 'FAILED' : 'RUNNING',
              results: null as Awaited<ReturnType<typeof getTaskResults>> | null,
              daotaiData: resp,
            };
          }
          const statusResponse = await getTaskStatus(currentApiKey ?? '', e.taskId!);
          return { entry: e, status: statusResponse.status, results: null as Awaited<ReturnType<typeof getTaskResults>> | null };
        } catch {
          return { entry: e, status: 'UNKNOWN', results: null };
        }
      });

      Promise.all(statusPromises).then(async (statusResults) => {
        const currentApiKey = apiKeyRef.current;
        if (!currentApiKey) return;

        console.log('[restoreTasks] Status results:', statusResults.map(r => ({ id: r.entry.id, status: r.status })));
        const restoredTasks: QueuedTask[] = [];
        const immediatePollTasks: QueuedTask[] = [];

        for (const { entry, status } of statusResults) {
          const task: QueuedTask = {
            id: entry.id,
            taskId: entry.taskId!,
            workflowType: entry.workflowType,
            status: 'RUNNING' as const,
            prompt: entry.prompt,
            zipUrl: entry.zipUrl !== undefined ? entry.zipUrl : null, // Restore persisted zipUrl
            images: [],
            error: null,
            startTime: Date.now(),
            elapsedSeconds: 0,
            coins: null,
            nodeInfoList: entry.nodeInfoList,
            workflowIdOverride: entry.workflowIdOverride,
            storyboardInfo: entry.storyboardInfo,
            source: entry.source,
            daotaiConfig: entry.daotaiConfig,
          };

          // 导演台任务：状态映射特殊处理（daotai 返回 SUCCESS/FAILED/PROCESSING）
          const mappedStatus: TaskStatus =
            status === 'SUCCESS' || status === 'FINISHED' ? 'FINISHED'
            : status === 'FAILED' ? 'FAILED'
            : status === 'RUNNING' || status === 'PROCESSING' || status === 'QUEUEING' || status === 'QUEUED' || status === 'PENDING' ? mapTaskStatus(status)
            : 'RUNNING';
          console.log('[restoreTasks] Processing task:', task.id, 'status from API:', status, 'mapped:', mappedStatus, 'zipUrl:', task.zipUrl);

          if (mappedStatus === 'FINISHED') {
            // 导演台任务：直接写入 images，跳过 extractFinishedTaskImages
            if (task.workflowType === 'daotai-img' || task.workflowType === 'daotai-video') {
              const data = statusResults.find(r => r.entry.id === task.id) as { daotaiData?: { images?: string[]; thumbs?: string[]; video_url?: string; final_url?: string; url?: string; output?: { images?: string[]; video_url?: string; final_url?: string } } } | undefined;
              const images = data?.daotaiData?.images || data?.daotaiData?.thumbs || data?.daotaiData?.output?.images || [];
              const videoUrl = data?.daotaiData?.video_url || data?.daotaiData?.final_url || data?.daotaiData?.url || data?.daotaiData?.output?.video_url || data?.daotaiData?.output?.final_url || '';
              task.status = 'FINISHED';
              task.images = task.workflowType === 'daotai-video' && videoUrl ? [videoUrl] : images;
              if (task.workflowType === 'daotai-img' && images.length === 0) {
                // 后端刚报 SUCCESS 但图片还没落盘：保持运行中继续轮询，不要当成已完成丢弃。
                task.status = 'RUNNING';
                restoredTasks.push(task);
                immediatePollTasks.push(task);
                inFlightRef.current.add(task.id);
                continue;
              }
              unpersistTask(task.id);
              restoredTasks.push(task);
              // 刷新后找回：任务在后台已完成，但页面刷新丢了结果。
              // 必须把 images 重新注册回 FinishedTaskImagesContext，并补存历史，
              // 否则九宫格/线性分镜永远收不到这批图片。
              if (task.workflowType === 'daotai-img' && images.length > 0) {
                onTaskImagesReadyRef.current?.(task.id, images, task.storyboardInfo ?? undefined, task.zipUrl ?? undefined);
              }
              onTaskCompleteRef.current?.(task, task.elapsedSeconds || 0);
              continue;
            }
            // Set QUEUEING initially — polling interval will skip it while we extract images
            task.status = 'QUEUEING';
            restoredTasks.push(task);

            // Block pollTask from running during our async extraction (double safety)
            pollingRef.current[task.id] = true;
            restoringRef.current[task.id] = true;

            // Extract images without waiting for the polling loop
            if (!imagesExtractedRef.current[task.id]) {
              imagesExtractedRef.current[task.id] = true;
              extractFinishedTaskImages(task, currentApiKey, entry.taskId!)
                .then(({ updatedTask }) => {
                  unpersistTask(updatedTask.id);
                  delete pollingRef.current[updatedTask.id];
                  delete restoringRef.current[updatedTask.id];
                })
                .catch(() => {
                  delete pollingRef.current[task.id];
                  delete restoringRef.current[task.id];
                });
            } else {
              delete pollingRef.current[task.id];
              delete restoringRef.current[task.id];
            }
          } else if (mappedStatus === 'FAILED') {
            // Task failed - mark as failed
            task.status = 'FAILED';
            restoredTasks.push(task);
            unpersistTask(task.id);
          } else {
            // Task is still running/queuing server-side — track it in the
            // in-flight set so the concurrency gate accounts for it.
            task.status = mappedStatus;
            restoredTasks.push(task);
            immediatePollTasks.push(task);
            inFlightRef.current.add(task.id);
          }
        }

        if (restoredTasks.length === 0) return;

        setTasks((prev) => {
          const filtered = prev.filter((t) => !validEntries.some((e) => e.id === t.id));
          return [...filtered, ...restoredTasks];
        });

        // For tasks that are still running, poll immediately and then let the polling loop handle them
        for (const t of immediatePollTasks) {
          pollingRef.current[t.id] = true;
          pollTask(t).finally(() => {
            // Don't delete pollingRef.current[t.id] here - let the polling loop manage it
          });
        }
      });
    },
    [pollTask, extractFinishedTaskImages]
  );

  return {
    tasks,
    isFull: tasks.length >= MAX_TASKS,
    addTask,
    addTaskWithNodeList: addTask,
    addDaotaiImgTask,
    cancelTask,
    clearCompleted,
    regenerateTask,
    restoreTasks,
  };
}
