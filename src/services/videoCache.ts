const CACHE = 'nsfwxo-video-cache-v1';
// 视频缓存硬封顶：旧实现无上限累积 Cache Storage，批量出片后可达数百 MB，
// 是移动端「使用大量内存、页面已重新载入」的直接诱因之一。
const MAX_VIDEO_CACHE_ENTRIES = 10;
const MAX_VIDEO_CACHE_MB = 200;
const MAX_MB = MAX_VIDEO_CACHE_MB * 1024 * 1024;

let _trimPromise: Promise<void> | null = null;

async function trimVideoCache(): Promise<void> {
  if (_trimPromise) return _trimPromise;
  _trimPromise = (async () => {
    try {
      const cache = await caches.open(CACHE);
      const keys = await cache.keys();
      if (keys.length <= MAX_VIDEO_CACHE_ENTRIES) return;
      // Cache.keys() 按写入顺序返回，最旧的在前 —— 从最旧开始删，直到双封顶内。
      let remaining = keys.length;
      for (const key of keys) {
        if (remaining <= MAX_VIDEO_CACHE_ENTRIES) break;
        await cache.delete(key);
        remaining--;
      }
    } catch {}
  })().finally(() => { _trimPromise = null; });
  return _trimPromise;
}

export async function cacheVideo(url: string): Promise<void> {
  if (!url || url.startsWith('blob:') || url.startsWith('data:')) return;
  try {
    const cache = await caches.open(CACHE);
    if (await cache.match(url)) return;
    const resp = await fetch(url, { mode: 'cors' });
    if (!resp.ok) return;
    const len = Number(resp.headers.get('content-length') || 0);
    if (len > MAX_MB) return; // 单个超大视频不进缓存
    await cache.put(url, resp.clone());
    void trimVideoCache();
  } catch {}
}

export async function getCachedVideoUrl(url: string): Promise<string> {
  if (!url) return '';
  try {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(url);
    if (hit) return URL.createObjectURL(await hit.blob());
  } catch {}
  return url;
}

/** 只预取最近生成的最多 2 个视频，避免任务列表一挂载就把全部历史视频下载进缓存。 */
export async function prefetchVideos(urls: string[]): Promise<void> {
  const list = urls.filter(Boolean).slice(-2);
  await Promise.allSettled(list.map(cacheVideo));
}

/** 释放全部视频缓存（供内存看门狗在压力过高时调用）。 */
export async function clearVideoCache(): Promise<void> {
  try { await caches.delete(CACHE); } catch {}
}
