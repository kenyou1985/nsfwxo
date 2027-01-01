import { openDB, idbGetAll, idbPut, idbDelete, idbClear } from './idb';

export type ExternalVideoTask = {
  id: string;
  taskId: string;
  status: 'QUEUEING' | 'RUNNING' | 'FINISHED' | 'FAILED';
  prompt: string;
  imagePreview: string;
  images: string[];
  coins: string | null;
  elapsedSeconds: number;
  error: string | null;
  startTime: number;
  nodeInfoList: never[];
  engine: 'daotai';
  workflowId?: string;
  segmentVideos?: string[];
  segmentProgress?: { url?: string; status?: string }[];
  segmentTotal?: number;
  platformTaskIds?: string[];
  segmentsSynced?: boolean;
};

const KEY = 'nsfwxo_external_video_tasks_v3';
const DB_NAME = 'nsfwxo_video_task_bridge';
const DB_VERSION = 1;
const STORE_NAME = 'tasks';

let bridgeDbPromise: Promise<IDBDatabase> | null = null;
let bridgeWriteChain: Promise<void> = Promise.resolve();
let memoryExternalTasks: ExternalVideoTask[] | null = null;

function getBridgeDB(): Promise<IDBDatabase> {
  if (!bridgeDbPromise) {
    bridgeDbPromise = openDB(DB_NAME, DB_VERSION, (db) => {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    }).catch((err) => {
      bridgeDbPromise = null;
      throw err;
    });
  }
  return bridgeDbPromise;
}

function readExternalLocal(): ExternalVideoTask[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw as ExternalVideoTask[] : [];
  } catch {
    return [];
  }
}

function writeExternalLocal(tasks: ExternalVideoTask[]): void {
  if (memoryExternalTasks === null) {
    memoryExternalTasks = tasks.slice();
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(tasks.slice(0, 30)));
  } catch {
    // localStorage 配额满时静默降级：外部任务仍由 IndexedDB 持久化。
  }
}

function externalRank(t: ExternalVideoTask): number {
  const statusRank = t.status === 'RUNNING' ? 1 : t.status === 'QUEUEING' ? 0 : 2;
  const media = (t.images?.length || 0) + (t.status === 'FINISHED' ? 1 : 0);
  return statusRank * 1000 + media * 10 + Math.min(9, Math.floor((t.elapsedSeconds || 0) / 1000));
}

function mergeExternal(a: ExternalVideoTask[], b: ExternalVideoTask[]): ExternalVideoTask[] {
  const map = new Map<string, ExternalVideoTask>();
  for (const t of [...b, ...a]) {
    if (!t?.id) continue;
    const prev = map.get(t.id);
    if (!prev || externalRank(t) >= externalRank(prev)) map.set(t.id, t);
  }
  return [...map.values()].sort((x, y) => y.startTime - x.startTime);
}

export function publishExternalVideoTask(task: ExternalVideoTask): void {
  const list = memoryExternalTasks ?? readExternalLocal();
  const next = [task, ...list.filter(t => t.id !== task.id)].slice(0, 30);
  memoryExternalTasks = next;
  writeExternalLocal(next);
  bridgeWriteChain = bridgeWriteChain.catch(() => {}).then(async () => {
    const db = await getBridgeDB();
    await idbPut(db, STORE_NAME, task);
  });
  void bridgeWriteChain.catch((err) => console.warn('[VideoTaskBridge] IndexedDB save failed:', err));
  window.dispatchEvent(new CustomEvent('nsfwxo:external-video-task', { detail: task }));
}

export function getExternalVideoTasks(): ExternalVideoTask[] {
  return memoryExternalTasks ?? readExternalLocal();
}

/** 合并 localStorage 镜像和 IndexedDB 主存储中的外部视频任务。 */
export async function loadExternalVideoTasks(): Promise<ExternalVideoTask[]> {
  await bridgeWriteChain.catch(() => {});
  const local = readExternalLocal();
  let persisted: ExternalVideoTask[] = [];
  try {
    const db = await getBridgeDB();
    persisted = await idbGetAll(db, STORE_NAME) as ExternalVideoTask[];
  } catch (err) {
    console.warn('[VideoTaskBridge] IndexedDB load failed:', err);
  }
  memoryExternalTasks = mergeExternal(local, persisted);
  return memoryExternalTasks;
}

export function syncExternalVideoTasks(tasks: ExternalVideoTask[]): void {
  const next = tasks.slice(0, 30);
  memoryExternalTasks = next;
  writeExternalLocal(next);
  bridgeWriteChain = bridgeWriteChain.catch(() => {}).then(async () => {
    const db = await getBridgeDB();
    await idbClear(db, STORE_NAME);
    for (const t of next) await idbPut(db, STORE_NAME, t);
  });
  void bridgeWriteChain.catch((err) => console.warn('[VideoTaskBridge] IndexedDB sync failed:', err));
}

export function removeExternalVideoTask(id: string): void {
  const list = (memoryExternalTasks ?? readExternalLocal()).filter(t => t.id !== id);
  memoryExternalTasks = list;
  writeExternalLocal(list);
  bridgeWriteChain = bridgeWriteChain.catch(() => {}).then(async () => {
    const db = await getBridgeDB();
    await idbDelete(db, STORE_NAME, id);
  });
  void bridgeWriteChain.catch((err) => console.warn('[VideoTaskBridge] IndexedDB delete failed:', err));
}
