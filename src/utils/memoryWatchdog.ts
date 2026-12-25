import { clearVideoCache } from '../services/videoCache';

/**
 * 内存看门狗：浏览器没有官方的"内存压力"回调，页面被系统回收（"因为使用了大量内存，
 * 此网页已重新载入"）前常常毫无征兆。这里周期性读取 JS heap（Chromium 系可用），
 * 超阈值时主动释放最占地方的可再生缓存（视频 Cache Storage），给页面续命。
 * 低端/移动设备阈值更低。无 performance.memory 时静默跳过（Safari/Firefox）。
 */
const LOW_END = typeof navigator !== 'undefined' && (((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4);
const HEAP_LIMIT_BYTES = LOW_END ? 200 * 1024 * 1024 : 400 * 1024 * 1024;
const CHECK_INTERVAL_MS = 30000;

let started = false;

export function startMemoryWatchdog(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const tick = async () => {
    try {
      const mem = (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
      if (!mem) return;
      const pressure = mem.usedJSHeapSize / Math.max(mem.jsHeapSizeLimit, 1);
      if (mem.usedJSHeapSize > HEAP_LIMIT_BYTES || pressure > 0.75) {
        console.warn(`[watchdog] JS heap ${(mem.usedJSHeapSize / 1048576).toFixed(0)}MB 超阈值，释放视频缓存`);
        await clearVideoCache();
      }
    } catch {}
  };
  window.setInterval(() => { void tick(); }, CHECK_INTERVAL_MS);
  // 切后台时顺带回收一次：移动端后台页最容易被系统杀掉，回来重载会丢任务现场。
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void tick();
  });
}
