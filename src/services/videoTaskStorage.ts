import { openDB, idbGet, idbPut } from './idb';

/**
 * 视频任务持久化主存储（IndexedDB）。
 *
 * localStorage 只有约 5MB 配额（Safari 按 UTF-16 计算更小），而本应用其他历史数据
 * 经常占满配额。以前 VideoTaskList 在 localStorage 写入失败时会删掉任务 key，
 * 导致切页重新挂载后任务列表被清空（后台其实已经生成成功）。
 * 所以视频任务改为 IndexedDB 主存储，localStorage 仅保留 best-effort 镜像。
 */
const DB_NAME = 'nsfwxo_video_tasks';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const RECORD_KEY = 'latest';

interface StoredVideoTaskRecord<T> {
  key: string;
  v: number;
  tasks: T[];
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;
/** 串行化写入，保证快速切页时后一次快照不会被前一次异步写入覆盖。 */
let writeChain: Promise<void> = Promise.resolve();

function getVideoTaskDB(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, (db) => {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export function persistVideoTasksToIDB<T>(tasks: T[]): Promise<void> {
  const snapshot = tasks.slice();
  writeChain = writeChain.catch(() => {}).then(async () => {
    const db = await getVideoTaskDB();
    const record: StoredVideoTaskRecord<T> = {
      key: RECORD_KEY,
      v: 2,
      tasks: snapshot,
      savedAt: Date.now(),
    };
    await idbPut(db, STORE_NAME, record);
  });
  return writeChain;
}

export async function loadVideoTasksFromIDB<T>(): Promise<T[]> {
  // 若上一页刚提交了任务并触发异步写入，本次挂载先等待写入完成再读取。
  await writeChain.catch(() => {});
  try {
    const db = await getVideoTaskDB();
    const record = await idbGet(db, STORE_NAME, RECORD_KEY) as StoredVideoTaskRecord<T> | undefined;
    return Array.isArray(record?.tasks) ? record.tasks : [];
  } catch (err) {
    console.warn('[VideoTaskStorage] IndexedDB load failed:', err);
    return [];
  }
}

/** 清空 IndexedDB 中的视频任务（供测试/维护使用，正常清空走 persist([])）。 */
export async function clearVideoTasksIDB(): Promise<void> {
  await persistVideoTasksToIDB([]);
}
