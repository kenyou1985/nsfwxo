import {
  cacheStoryboardPanelImages,
  getCachedStoryboardPanelImages,
  getAllCachedPanelImages,
  deleteCachedStoryboardPanelImages,
  resolveImageRef,
  resolveImageRefAsync,
  clearUnifiedImageCache,
  getUnifiedStore,
  computeImageHash,
  hashString,
  storeImage,
  storeImageSync,
} from './imageCacheService';

// Re-export for backwards compatibility with code that imports from storage.ts
export {
  cacheStoryboardPanelImages,
  getCachedStoryboardPanelImages,
  getAllCachedPanelImages,
  deleteCachedStoryboardPanelImages,
};

// resolvePanelImages is defined locally below — it's a small wrapper around
// resolveImageRef that strips orphan hash refs and empty strings, then drops
// per-panel entries that have no usable images left.

const STORAGE_KEY = 'rh_api_key';
const RH_CONSUMER_KEY = 'rh_consumer_api_key';
const RH_API_TIER = 'rh_api_tier';
const YUNWU_KEY = 'yunwu_api_key';
const BACKEND_URL_KEY = 'prompt_backend_url';
const EXPAND_HISTORY_KEY = 'ai_prompt_expand_history';
const RANDOM_HISTORY_KEY = 'ai_prompt_random_history';
const STORYBOARD_HISTORY_KEY = 'ai_prompt_storyboard_history';
const EXPAND_SESSION_KEY = 'ai_prompt_expand_session';
const RANDOM_SESSION_KEY = 'ai_prompt_random_session';
const STORYBOARD_SESSION_KEY = 'ai_prompt_storyboard_session';

export function getApiKey(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setApiKey(key: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, key.trim());
  } catch {
    // storage full or unavailable
  }
}

export function clearApiKey(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export type RhApiTier = 'enterprise' | 'consumer';

export function getConsumerApiKey(): string | null {
  try { return localStorage.getItem(RH_CONSUMER_KEY); } catch { return null; }
}

export function setConsumerApiKey(key: string): void {
  try { localStorage.setItem(RH_CONSUMER_KEY, key.trim()); } catch { /* ignore */ }
}

export function clearConsumerApiKey(): void {
  try { localStorage.removeItem(RH_CONSUMER_KEY); } catch { /* ignore */ }
}

export function getRhApiTier(): RhApiTier {
  try { return localStorage.getItem(RH_API_TIER) === 'consumer' ? 'consumer' : 'enterprise'; }
  catch { return 'enterprise'; }
}

export function setRhApiTier(tier: RhApiTier): void {
  try { localStorage.setItem(RH_API_TIER, tier); } catch { /* ignore */ }
}

export function isConsumerApiKey(key?: string | null): boolean {
  const consumer = getConsumerApiKey();
  return !!key && !!consumer && key === consumer;
}

/** 以实际使用的 key 为准：即使 UI 停在 enterprise，只要 key 是消费级 key，也按消费级提交。 */
export function getEffectiveRhApiTier(key?: string | null): RhApiTier {
  return getRhApiTier() === 'consumer' || isConsumerApiKey(key) ? 'consumer' : 'enterprise';
}

export async function detectRhKeyTier(key: string): Promise<RhApiTier | 'unknown'> {
  const trimmed = (key || '').trim();
  if (!trimmed) return 'unknown';
  try {
    const resp = await fetch('https://www.runninghub.ai/uc/openapi/accountStatus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: trimmed }),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return 'unknown';
    const json: any = await resp.json();
    const apiType = String(json?.data?.apiType || '').toUpperCase();
    if (apiType === 'NORMAL') return 'consumer';
    if (apiType === 'SHARED' || apiType === 'ENTERPRISE') return 'enterprise';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export function getActiveApiKey(): string | null {
  return getRhApiTier() === 'consumer' ? getConsumerApiKey() : getApiKey();
}

export function maskApiKey(key: string): string {
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

// ─── OpenLux API Key ───────────────────────────────────────────────────────

export function getYunwuKey(): string | null {
  try {
    return localStorage.getItem(YUNWU_KEY);
  } catch {
    return null;
  }
}

export function setYunwuKey(key: string): void {
  try {
    localStorage.setItem(YUNWU_KEY, key.trim());
  } catch {
    // ignore
  }
}

export function clearYunwuKey(): void {
  try {
    localStorage.removeItem(YUNWU_KEY);
  } catch {
    // ignore
  }
}

export function maskYunwuKey(key: string): string {
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

// ─── Default Male Character Setting ─────────────────────────────────────────────────

export const MALE_CHARACTER_OPTIONS = [
  { id: 'black', label: '强壮黑人男性', labelEn: 'Strong Black Male', prompt: 'An athletic Black man with dark skin' },
  { id: 'white', label: '强壮白人男性', labelEn: 'Strong White Male', prompt: 'An athletic white man with fair skin' },
  { id: 'asian', label: '强壮亚洲男性', labelEn: 'Strong Asian Male', prompt: 'An athletic Asian man with tan skin' },
  { id: 'latino', label: '强壮拉丁裔男性', labelEn: 'Strong Latino Male', prompt: 'An athletic Latino man with olive skin' },
  { id: 'none', label: '不指定男性角色', labelEn: 'No Male Specified', prompt: '' },
] as const;

export type MaleCharacterId = typeof MALE_CHARACTER_OPTIONS[number]['id'];

export function getDefaultMaleCharacter(): MaleCharacterId {
  try {
    const stored = localStorage.getItem('default_male_character');
    if (stored && MALE_CHARACTER_OPTIONS.some((o) => o.id === stored)) {
      return stored as MaleCharacterId;
    }
  } catch {}
  return 'black'; // Default to black male for backwards compatibility
}

export function setDefaultMaleCharacter(id: MaleCharacterId): void {
  try {
    localStorage.setItem('default_male_character', id);
  } catch {}
}

export function getMaleCharacterPrompt(id: MaleCharacterId): string {
  const option = MALE_CHARACTER_OPTIONS.find((o) => o.id === id);
  return option?.prompt || '';
}

// ─── Backend URL ─────────────────────────────────────────────────────────────

const DEFAULT_BACKEND_URL = 'http://localhost:9000';
// 生产环境域名（移动端 H5 访问时优先匹配）
const PRODUCTION_BACKEND_HOSTS = ['.onrender.com', '.railway.app', '.fly.dev', '.vercel.app'];

export function getBackendUrl(): string {
  try {
    const stored = localStorage.getItem(BACKEND_URL_KEY);
    if (stored && stored.trim()) return stored;
  } catch {
    // localStorage 不可用时降级
  }

  // 移动端 H5 自动检测：如果当前页面不是 localhost，自动使用同源作为后端 URL
  try {
    if (typeof window !== 'undefined' && window.location) {
      const { hostname, protocol, port } = window.location;
      // 桌面开发时：localhost / 127.0.0.1 → 用默认 9000 端口
      const isLocal =
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '0.0.0.0' ||
        hostname.endsWith('.local');
      // 移动端 H5 / 生产域名 → 用同源（同源部署）
      if (!isLocal && (protocol === 'https:' || protocol === 'http:')) {
        const origin = window.location.origin;
        console.log(`[storage] auto-detected backend URL from window.location: ${origin}`);
        return origin;
      }
      // 同源但端口非 80/443 → 同源反代
      if (!isLocal && port && port !== '80' && port !== '443') {
        const origin = window.location.origin;
        return origin;
      }
    }
  } catch {
    // window 不可用时降级到默认
  }

  return DEFAULT_BACKEND_URL;
}

export function setBackendUrl(url: string): void {
  try {
    localStorage.setItem(BACKEND_URL_KEY, url.trim());
  } catch {
    // ignore
  }
}

export function clearBackendUrl(): void {
  try {
    localStorage.removeItem(BACKEND_URL_KEY);
  } catch {
    // ignore
  }
}

export function getDefaultBackendUrl(): string {
  return DEFAULT_BACKEND_URL;
}

// ─── AI Prompt History ────────────────────────────────────────────────────────

/** 智能扩写历史里每条提示词对应的视频生成状态（用于重新打开历史时恢复预览） */
export interface ExpandHistoryVideo {
  loading?: boolean;
  url?: string;
  urls?: string[];
  total?: number;
  done?: number;
  error?: string;
}

export interface ExpandHistoryItem {
  id: string;
  original: string;
  type: string;
  r18: boolean;
  prompts: string[];
  /** 与 prompts 对齐的结果卡 ID（用于重新绑定 VideoTaskList 里的任务） */
  cardIds?: string[];
  /** 与 prompts 对齐的视频预览状态（持久化最终成片/分段视频，历史打开即可恢复） */
  videos?: (ExpandHistoryVideo | null)[];
  /** 与 prompts 对齐、用户从预览中删除的视频 URL（避免轮询/重新打开后再次出现） */
  hiddenVideos?: (string[] | null)[];
  timestamp: number;
}

export interface RandomHistoryItem {
  id: string;
  type: string;
  r18: boolean;
  theme: string;
  results: {
    prompt: string;
    tags_used: Record<string, string[]>;
    theme_label: string;
    /** H3 视频提示词（如果有） */
    h3Prompt?: string;
    /** 生成的图片 URL 列表 */
    images?: string[];
    /** 生成的最终视频 URL */
    videoUrl?: string;
    /** 生成的分段视频 URL 列表 */
    videoUrls?: string[];
    /** 主任务 ID（优先显示 RunningHub 平台任务 ID，而不是内部 job.id） */
    videoTaskId?: string;
    /** 本次视频提交在 RunningHub 平台生成的全部任务 ID */
    videoTaskIds?: string[];
  }[];
  timestamp: number;
}

export interface StoryboardHistoryItem {
  id: string;
  plot: string;
  panel_count: number;
  r18: boolean;
  panels: { panel_number: number; scene_description: string; image_prompt: string }[];
  timestamp: number;
  panelImages?: Record<number, string[]>; // panelIdx -> cached data URL images (for direct storage)
  /** 轻量历史缩略图（压缩后的 data URL），仅用于历史列表预览 */
  previewImages?: string[];
  images?: string[]; // flat array of all images for easy display
  /**
   * zipUrl used to extract images — enables cache+zip fallback on restore.
   * Note: each panel may have its own zipUrl in modern code paths; check
   * panelZipUrls first, falling back to this legacy single-zipUrl field.
   */
  zipUrl?: string;
  /**
   * Per-panel zipUrl map. Each panel in a batch may be generated by a
   * separate RunningHub task with its own zipUrl, so a single zipUrl
   * field is not enough to restore the gallery. panelZipUrls[panelIdx]
   * is the authoritative zipUrl for that panel; readers must fall back
   * to `zipUrl` for entries written by older versions of the app.
   */
  panelZipUrls?: Record<number, string>;
  /** How many images were generated per panel — used to re-extract from zip on cache miss. */
  panelImageCounts?: Record<number, number>;
}

const MAX_HISTORY = 200;

let _idSeq = 0;
function genId(): string {
  // 单调递增序号 + 时间戳 + 随机串：多主题同一毫秒生成时也不会撞 id，
  // 避免两个主题的分镜图片缓存键（sb_panel_v2_<historyId>_<idx>）重叠。
  _idSeq = (_idSeq + 1) % 1296;
  return Date.now().toString(36) + _idSeq.toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6);
}

function loadHistory<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory<T>(key: string, items: T[]): void {
  let dataToSave: T[] = items.slice(0, MAX_HISTORY);

  // Strip data URLs from FavoriteItems to prevent localStorage quota overflow.
  if (key === FAVORITES_KEY) {
    dataToSave = (dataToSave as FavoriteItem[]).map((f) => {
      if (!f.imageUrl || !f.imageUrl.startsWith('data:')) return f as FavoriteItem;
      const imageRef = f.imageRef || hashString(f.imageUrl.slice(0, 2048));
      return { ...f, imageRef, imageUrl: '' } as FavoriteItem;
    }) as unknown as T[];
  }

  try {
    localStorage.setItem(key, JSON.stringify(dataToSave));
  } catch (err) {
    console.warn('[saveHistory] localStorage write failed, attempting cleanup:', err);
    // 先释放遗留的 base64 图片缓存（可再生的 img_cache_*），再考虑压缩历史
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('img_cache_')) continue;
        const raw = localStorage.getItem(k) || '';
        if (raw.includes('"dataUrl":"data:')) localStorage.removeItem(k);
      }
      localStorage.setItem(key, JSON.stringify(dataToSave));
      console.warn('[saveHistory] Freed legacy image cache and saved history');
      return;
    } catch {}
    try {
      freeStorageSpace();
    } catch {}
    try {
      // Aggressive truncation: keep only 20 most recent items
      const minimal = dataToSave.slice(0, 20);
      localStorage.setItem(key, JSON.stringify(minimal));
      console.warn(`[saveHistory] Saved with aggressive truncation to 20 items`);
    } catch (e2) {
      console.error('[saveHistory] localStorage fully unavailable:', e2);
    }
  }
}

function freeStorageSpace(): void {
  const MB = 1024 * 1024;

  // Always clean favorites first — it is the primary quota offender (contains legacy data: URLs)
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (raw) {
      const bytes = raw.length * 2;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.map((f: Record<string, unknown>) => {
          if (f.imageUrl && typeof f.imageUrl === 'string' && f.imageUrl.startsWith('data:')) {
            const imageRef = (f.imageRef as string) || hashString((f.imageUrl as string).slice(0, 2048));
            return { ...f, imageRef, imageUrl: '' };
          }
          return f;
        });
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(cleaned));
        console.warn(`[freeStorageSpace] Cleaned ${FAVORITES_KEY}, freed ~${Math.round(bytes / MB)}MB`);
      }
    }
  } catch {}

  // Clean oversized history keys
  const historyKeys = [
    'nsfwxo_expand_history', 'nsfwxo_random_history', 'nsfwxo_storyboard_history',
  ];
  for (const k of historyKeys) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const bytes = raw.length * 2;
      if (bytes > 50 * MB) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          // Keep latest 100 items, strip any large blob fields
          const trimmed = parsed.slice(0, 100).map((item: Record<string, unknown>) => {
            const cleaned = { ...item };
            if (cleaned.panels && Array.isArray(cleaned.panels)) {
              cleaned.panels = (cleaned.panels as Record<string, unknown>[]).slice(0, 5);
            }
            return cleaned;
          });
          localStorage.setItem(k, JSON.stringify(trimmed));
          console.warn(`[freeStorageSpace] Trimmed ${k}, freed ~${Math.round(bytes / MB)}MB`);
        }
      }
    } catch {}
  }
}

// Expand history
export function getExpandHistory(): ExpandHistoryItem[] {
  return loadHistory<ExpandHistoryItem>(EXPAND_HISTORY_KEY);
}

export function addExpandHistory(item: Omit<ExpandHistoryItem, 'id' | 'timestamp'>): string {
  const history = getExpandHistory();
  const id = genId();
  history.unshift({ ...item, id, timestamp: Date.now() });
  saveHistory(EXPAND_HISTORY_KEY, history);
  return id;
}

/** 更新某条扩写历史的字段（如 cardIds / videos）。不改变时间戳与排序。 */
export function updateExpandHistory(id: string, patch: Partial<Pick<ExpandHistoryItem, 'cardIds' | 'videos' | 'hiddenVideos'>>): void {
  const history = getExpandHistory();
  const index = history.findIndex((h) => h.id === id);
  if (index < 0) return;
  history[index] = { ...history[index], ...patch };
  saveHistory(EXPAND_HISTORY_KEY, history);
}

export function removeExpandHistory(id: string): void {
  const history = getExpandHistory().filter((h) => h.id !== id);
  saveHistory(EXPAND_HISTORY_KEY, history);
}

export function clearExpandHistory(): void {
  try { localStorage.removeItem(EXPAND_HISTORY_KEY); } catch {}
}

// Random history
export function getRandomHistory(): RandomHistoryItem[] {
  return loadHistory<RandomHistoryItem>(RANDOM_HISTORY_KEY);
}

export function addRandomHistory(item: Omit<RandomHistoryItem, 'id' | 'timestamp'>): string {
  const history = getRandomHistory();
  const id = genId();
  history.unshift({ ...item, id, timestamp: Date.now() });
  saveHistory(RANDOM_HISTORY_KEY, history);
  return id;
}

export function updateRandomHistoryResult(
  historyId: string,
  prompt: string,
  patch: Partial<Pick<RandomHistoryItem['results'][number], 'images' | 'h3Prompt' | 'videoUrl' | 'videoUrls' | 'videoTaskId' | 'videoTaskIds'>>,
): boolean {
  const history = getRandomHistory();
  const target = history.find((h) => h.id === historyId);
  if (!target) return false;
  let changed = false;
  const promptNorm = (prompt || '').trim();
  for (const r of target.results || []) {
    if ((r.prompt || '').trim() !== promptNorm) continue;
    for (const key of ['images', 'h3Prompt', 'videoUrl', 'videoUrls', 'videoTaskId', 'videoTaskIds'] as const) {
      const value = patch[key];
      if (value === undefined) continue;
      if (JSON.stringify((r as any)[key]) !== JSON.stringify(value)) {
        (r as any)[key] = value;
        changed = true;
      }
    }
  }
  if (changed) saveHistory(RANDOM_HISTORY_KEY, history);
  return changed;
}

export function updateRandomHistoryImages(prompt: string, images: string[]): void {
  const history = getRandomHistory();
  let changed = false;
  for (const h of history.slice(0, 5)) {
    for (const r of h.results || []) {
      if ((r.prompt || '').trim() === (prompt || '').trim() && images.length > 0) {
        r.images = images;
        changed = true;
      }
    }
  }
  if (changed) saveHistory(RANDOM_HISTORY_KEY, history);
}

export function removeRandomHistory(id: string): void {
  const history = getRandomHistory().filter((h) => h.id !== id);
  saveHistory(RANDOM_HISTORY_KEY, history);
}

export function clearRandomHistory(): void {
  try { localStorage.removeItem(RANDOM_HISTORY_KEY); } catch {}
}

// Storyboard history
export function getStoryboardHistory(): StoryboardHistoryItem[] {
  return loadHistory<StoryboardHistoryItem>(STORYBOARD_HISTORY_KEY);
}

export function addStoryboardHistory(item: Omit<StoryboardHistoryItem, 'id' | 'timestamp'>): string {
  const history = getStoryboardHistory();
  const id = genId();
  history.unshift({ ...item, id, timestamp: Date.now() });
  saveHistory(STORYBOARD_HISTORY_KEY, history);
  return id;
}

export function removeStoryboardHistory(id: string): void {
  const history = getStoryboardHistory().filter((h) => h.id !== id);
  saveHistory(STORYBOARD_HISTORY_KEY, history);
  deleteCachedStoryboardPanelImages(id);
}

export function updateStoryboardHistoryImages(
  id: string,
  panelImages: Record<number, string[]>,
  zipUrl?: string,
  panelImageCounts?: Record<number, number>
): void {
  const history = getStoryboardHistory();
  const index = history.findIndex((h) => h.id === id);
  if (index !== -1) {
    // Persist the FULL data: URLs back into panelImages (sanitized of
    // any orphan hash refs from older broken migrations) so the
    // storyboard can render thumbnails directly via <img src=...>
    // without depending on the unified image cache. The cache can be
    // evicted at any time (quota pressure, dev-tools clear, multi-tab
    // race conditions) — and historically the cache-miss path fell
    // through to a 404 zip download, leaving the user with broken
    // thumbnails. Storing data: URLs inline trades localStorage space
    // for resilience: the history list is bounded (30 entries via
    // migration trim) and each entry's per-panel image count is bounded
    // (4 by default for storyboards), so worst-case usage is
    // 30 entries × 4 imgs × ~600KB = ~70MB which is over the typical
    // 5-10MB localStorage quota. We rely on the migration's trim and
    // the per-panel cap below to keep this in check.
    const PER_PANEL_CAP = 4;
    const normalizedPanelImages: Record<number, string[]> = {};
    // Track which panel indices just received new images so we can map
    // the supplied zipUrl to those specific panels instead of clobbering
    // the zipUrl of unrelated panels. Each panel's images are produced
    // by a separate RunningHub task with its own zipUrl, so merging
    // zipUrls into a single field per entry was actively destroying the
    // cross-reference that the cache fallback depends on.
    const updatedPanelIdxs: number[] = [];
    for (const [panelIdx, imgs] of Object.entries(panelImages)) {
      const idx = Number(panelIdx);
      updatedPanelIdxs.push(idx);
      const limited = imgs.slice(0, PER_PANEL_CAP);
      const cleaned = limited.map((img) => {
        if (!img) return img;
        // Keep data:/blob:/http:/server-relative (/api/...) as-is — valid <img> sources.
        if (img.startsWith('data:') || img.startsWith('blob:') || img.startsWith('http') || img.startsWith('/')) return img;
        // Drop orphan hash refs from older broken migrations.
        return '';
      });
      normalizedPanelImages[idx] = cleaned;
    }

    // Merge the existing panelZipUrls map with the new zipUrl for the
    // panels that just received images. Existing entries for other
    // panels are preserved verbatim — we never drop a panel's zipUrl
    // here, only add or update.
    const existingPanelZipUrls = history[index].panelZipUrls || {};
    const mergedPanelZipUrls: Record<number, string> = { ...existingPanelZipUrls };
    if (zipUrl !== undefined) {
      for (const idx of updatedPanelIdxs) {
        mergedPanelZipUrls[idx] = zipUrl;
      }
    }

    // Preserve the legacy single zipUrl field for entries that already
    // had it set, otherwise default to the most recent zipUrl so
    // older code paths that only know about entry.zipUrl still work.
    const legacyZipUrl = zipUrl ?? history[index].zipUrl;

    history[index] = {
      ...history[index],
      // Merge with existing panelImages rather than overwriting, so a
      // newly-arrived task only updates its own panel — adjacent panels
      // that have already been written keep their data: URLs.
      panelImages: { ...(history[index].panelImages || {}), ...normalizedPanelImages },
      // Flatten for thumbnail preview. resolvePanelImages() and the
      // StoryboardPanelCard rendering path both filter out empty
      // strings, so this works regardless of whether some entries
      // are empty.
      images: Object.values({ ...(history[index].panelImages || {}), ...normalizedPanelImages }).flat().slice(0, 12),
      panelZipUrls: mergedPanelZipUrls,
      ...(legacyZipUrl !== undefined ? { zipUrl: legacyZipUrl } : {}),
      ...(panelImageCounts !== undefined ? { panelImageCounts } : {}),
    };
    saveHistory(STORYBOARD_HISTORY_KEY, history);
  }
}

/**
 * Resolve panel images from a history record, converting hash refs back to data URLs.
 * Uses the unified image cache for resolution. Returns an empty array on cache miss.
 */
export function updateStoryboardHistoryPreview(id: string, previews: string[]): void {
  const history = getStoryboardHistory();
  const index = history.findIndex((h) => h.id === id);
  if (index === -1) return;
  const existing = history[index].previewImages || [];
  const merged: string[] = [];
  for (const u of [...existing, ...previews]) {
    if (u && !merged.includes(u)) merged.push(u);
    if (merged.length >= 12) break;
  }
  history[index] = { ...history[index], previewImages: merged };
  saveHistory(STORYBOARD_HISTORY_KEY, history);
}


export function resolvePanelImages(panelImages: Record<number, string[]>): Record<number, string[]> {
  if (!panelImages) return {};
  const resolved: Record<number, string[]> = {};
  for (const [idx, refs] of Object.entries(panelImages)) {
    const images = refs.map((ref) => resolveImageRef(ref)).filter(Boolean);
    if (images.length > 0) resolved[Number(idx)] = images;
  }
  return resolved;
}

/** 异步版本：按需从 IndexedDB 解析 hash 引用，避免冷启动把全部图片载入内存。 */
export async function resolvePanelImagesAsync(panelImages: Record<number, string[]>): Promise<Record<number, string[]>> {
  if (!panelImages) return {};
  const resolved: Record<number, string[]> = {};
  for (const [idx, refs] of Object.entries(panelImages)) {
    const images: string[] = [];
    for (const ref of refs) {
      const url = await resolveImageRefAsync(ref);
      if (url) images.push(url);
    }
    if (images.length > 0) resolved[Number(idx)] = images;
  }
  return resolved;
}

export function clearStoryboardHistory(): void {
  try { localStorage.removeItem(STORYBOARD_HISTORY_KEY); } catch {}
  // Clear all cached panel images using the unified cache
  clearUnifiedImageCache();
}

// ─── Storyboard Panel Image Cache (re-exported from unified cache) ─────────────────

// All storyboard panel image caching now uses the unified image cache in imageCacheService.ts.
// This eliminates duplicate storage and ensures identical images share the same entry.

// ─── Favorites ───────────────────────────────────────────────────────────────────
//
// IMPORTANT: Favorites store content hash references (`imageRef`) instead of full
// data URLs to avoid exhausting localStorage quota (typically 5–10MB).
// A single base64 data URL can be 500KB–2MB, so storing URLs directly allowed
// only ~5–20 favorites before quota overflow.
// By storing content hashes (~20 bytes each) that reference the unified image
// cache, we can store thousands of favorites in the same space.
// Images are resolved at read-time via `resolveImageRef()` from imageCacheService.

export interface FavoriteItem {
  id: string;
  /** Reference to the image/video source.
   * - data: URLs → stored directly (short, inline, no cache needed)
   * - blob: URLs → stored directly (valid for session lifetime)
   * - http: URLs → stored directly (valid for session lifetime)
   * - hash strings (36 chars) → looked up in unified cache
   * Consumers use resolveFavoriteImageRef() to get the actual display URL. */
  imageRef?: string;
  /** Always empty in storage (avoids quota overflow). Resolved at read-time. */
  imageUrl?: string;
  prompt?: string;
  source: 'expand' | 'random' | 'storyboard' | 'batch' | 'history' | 'gpt-image-2';
  sourceId?: string;
  tags?: Record<string, string[]>;
  r18: boolean;
  timestamp: number;
  /** 标记为视频收藏（收藏时连带提示词一起保存） */
  isVideo?: boolean;
  /** 视频工作流 ID（用于再次生成） */
  workflowId?: string;
}

const FAVORITES_KEY = 'nsfwxo_favorites';

export function getFavorites(): FavoriteItem[] {
  const items = loadHistory<FavoriteItem>(FAVORITES_KEY);
  // Resolve imageRef to actual display URL for each item.
  return items.map((item) => {
    if (!item.imageRef) return { ...item, imageUrl: item.imageUrl ?? '' };
    // If the ref is itself a data:/blob:/http: URL (legacy or session
    // references), pass it through verbatim.
    if (item.imageRef.startsWith('data:') || item.imageRef.startsWith('blob:') || item.imageRef.startsWith('http')) {
      return { ...item, imageUrl: item.imageRef };
    }
    // Try unified cache (for hash-based references written by the new
    // addFavorite path). On miss, return an empty string so callers can
    // show a "missing image" placeholder rather than a broken src.
    const fromCache = resolveImageRef(item.imageRef);
    return { ...item, imageUrl: fromCache ?? '' };
  });
}

/** 异步读取收藏：未命中内存 LRU 的 hash 引用按需从 IndexedDB 解析。 */
export async function getFavoritesAsync(): Promise<FavoriteItem[]> {
  const items = loadHistory<FavoriteItem>(FAVORITES_KEY);
  const out: FavoriteItem[] = [];
  for (const item of items) {
    if (!item.imageRef) {
      out.push({ ...item, imageUrl: item.imageUrl ?? '' });
      continue;
    }
    if (item.imageRef.startsWith('data:') || item.imageRef.startsWith('blob:') || item.imageRef.startsWith('http')) {
      out.push({ ...item, imageUrl: item.imageRef });
      continue;
    }
    const fromCache = await resolveImageRefAsync(item.imageRef);
    out.push({ ...item, imageUrl: fromCache ?? '' });
  }
  return out;
}

export function addFavorite(item: Omit<FavoriteItem, 'id' | 'timestamp'>): boolean {
  const favorites = getFavorites();
  const imageUrl = item.imageUrl ?? '';
  if (!imageUrl) return false;

  // Hash-ref strategy:
  // - data: URLs (full image data inline) MUST be offloaded to the unified
  //   image cache so we only store a small hash ref in the favorites list.
  //   Storing raw data: URLs here would blow past the localStorage quota
  //   after just a handful of favorites (~1MB per data URL).
  // - blob:/http: URLs are session-scoped references and resolve at read
  //   time via getFavorites() → resolveImageRef or direct passthrough.
  let refForStorage: string;
  let dataUrlToCache: string | null = null;
  if (imageUrl.startsWith('data:')) {
    dataUrlToCache = imageUrl;
    // Compute the same hash storeImage() will produce, and write the image
    // into the unified cache SYNCHRONOUSLY so getFavorites() can resolve
    // the ref on the very next read. Without the sync write, the async
    // storeImage() takes a tick (longer on first call when ensureLimits()
    // awaits the quota API), and the favorites tab renders with an empty
    // imageUrl → broken <img src="">. With this write the ref is hot by
    // the time we return.
    refForStorage = storeImageSync(imageUrl);
  } else {
    // blob:/http: keep the URL as-is — it will resolve at read time.
    refForStorage = imageUrl;
  }

  // One-time cleanup of legacy entries: previous versions of addFavorite
  // stored the full data: URL inside imageRef, which silently ate tens of
  // megabytes of localStorage quota. Strip those now so the new write
  // has room to land and so the History page can render them properly.
  const migrated = favorites.map((f) => {
    if (f.imageRef && f.imageRef.startsWith('data:')) {
      return { ...f, imageRef: hashString(f.imageRef.slice(0, 2048)) };
    }
    return f;
  });

  if (migrated.some((f) => f.imageRef === refForStorage)) return false;

  const newItemId = genId();
  const newItem: FavoriteItem = {
    ...item,
    id: newItemId,
    timestamp: Date.now(),
    imageRef: refForStorage,
    // imageUrl intentionally omitted — resolved at read-time via getFavorites()
    imageUrl: undefined,
  };
  migrated.unshift(newItem);
  saveHistory(FAVORITES_KEY, migrated);
  // Fire-and-forget the unified-store write. The provisional hash ref
  // already dedupes correctly; once storeImage resolves we swap the real
  // ref in. Failures are logged and the entry remains usable via the
  // provisional ref (resolveImageRef will miss → empty imageUrl but the
  // heart icon and metadata still display).
  if (dataUrlToCache !== null) {
    const captured = newItemId;
    storeImage(dataUrlToCache).then((ref) => {
      const stored = getFavorites();
      const idx = stored.findIndex((f) => f.id === captured);
      if (idx === -1) return;
      const updated = [...stored];
      updated[idx] = { ...updated[idx], imageRef: ref };
      try { saveHistory(FAVORITES_KEY, updated); } catch {}
    }).catch((err) => {
      console.warn('[addFavorite] storeImage failed, keeping provisional ref:', err);
    });
  }
  return true;
}

export function removeFavorite(id: string): void {
  const favorites = getFavorites().filter((f) => f.id !== id);
  saveHistory(FAVORITES_KEY, favorites);
}

/**
 * Check if an image URL (data URL, blob URL, or http URL) is favorited.
 * Supports both the new hash-based format and legacy data URL format.
 */
export function isFavorited(imageUrl: string): boolean {
  if (!imageUrl) return false;
  return getFavorites().some((f) => f.imageRef === imageUrl || f.imageUrl === imageUrl);
}

export function clearFavorites(): void {
  try { localStorage.removeItem(FAVORITES_KEY); } catch {}
}

/**
 * One-time migration: strips data URLs from legacy favorites/storyboard history
 * that predate the hash-ref migration. Can be called on app startup.
 * Returns the number of items cleaned.
 */
export function migrateLegacyStorageData(): { favoritesCleaned: number; storyboardsCleaned: number } {
  let favoritesCleaned = 0;
  let storyboardsCleaned = 0;

  try {
    // Migrate favorites: remove imageUrl field, keep imageRef
    const rawFavs = localStorage.getItem(FAVORITES_KEY);
    if (rawFavs) {
      const bytes = rawFavs.length * 2;
      const favs = JSON.parse(rawFavs) as FavoriteItem[];

      // Always strip data: URLs. Also trim to 50 items if storage exceeds 5MB
      // (avoids quota overflow on subsequent saves when legacy data is still present)
      let needsSave = false;
      const cleaned = favs.map((f) => {
        const cleaned: FavoriteItem = { ...f };
        if (cleaned.imageUrl && cleaned.imageUrl.startsWith('data:')) {
          if (!cleaned.imageRef) {
            cleaned.imageRef = hashString(cleaned.imageUrl.slice(0, 2048));
          }
          cleaned.imageUrl = '';
          favoritesCleaned++;
          needsSave = true;
        }
        // Legacy: previous addFavorite versions stored the full data: URL
        // inside imageRef instead of a small hash. That silently ate tens
        // of megabytes of localStorage quota. Replace it with a hash
        // derived from the content so the unified cache (or any future
        // storeImage call) can resolve it.
        if (cleaned.imageRef && typeof cleaned.imageRef === 'string' && cleaned.imageRef.startsWith('data:')) {
          cleaned.imageRef = hashString(cleaned.imageRef.slice(0, 2048));
          favoritesCleaned++;
          needsSave = true;
        }
        return cleaned;
      });

      const shouldTrim = bytes > 5 * 1024 * 1024 && cleaned.length > 50;
      if (shouldTrim) {
        // Keep 50 most recent, all data: URLs already stripped above
        cleaned.splice(50);
        needsSave = true;
        console.warn(`[migrateLegacyStorageData] trimmed favorites from ${favs.length} to 50 items (size was ${Math.round(bytes / 1024 / 1024)}MB)`);
      }

      if (needsSave) {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(cleaned));
        console.log(`[migrateLegacyStorageData] cleaned ${favoritesCleaned} legacy favorites, trimmed: ${shouldTrim}`);
      }
    }

    // Migrate storyboard history: panelImages is allowed to hold full
    // data: URLs (used directly as <img src=...> at render time). We
    // historically attempted to convert them to short hash refs here,
    // but that broke image display: the hash function used in migration
    // (hashString, content-derived but lossy) is incompatible with the
    // hash the unified cache uses (computeImageHash, on full bytes), so
    // the migrated refs became orphans — resolveImageRef returned ''
    // for every panel and users saw empty placeholders after refresh.
    //
    // Keep data: URLs inline. The runtime path can still cache them
    // into the unified store via storeImage on the next render, which
    // is the right place to do it (it has the full payload).
    //
    // We do still need to guard against a previous (broken) version of
    // this migration that already rewrote panelImages into orphan hash
    // refs. Detect those entries (short strings that don't look like
    // a URL) and clear them, so the runtime cache fallback (generic
    // img_cache_${zipUrlHash}_N) can re-populate the panel on the
    // next load.
    const rawSb = localStorage.getItem(STORYBOARD_HISTORY_KEY);
    if (rawSb) {
      const bytes = rawSb.length * 2;
      const history = JSON.parse(rawSb) as StoryboardHistoryItem[];
      let modified = false;
      const migrated = history.map((h) => {
        if (h.panelImages) {
          for (const [idx, imgs] of Object.entries(h.panelImages)) {
            const cleaned = imgs.map((img) => {
              if (!img) return img;
              // Keep data:/blob:/http:/server-relative (/api/...) URLs as-is — these are valid <img> sources.
              if (img.startsWith('data:') || img.startsWith('blob:') || img.startsWith('http') || img.startsWith('/')) return img;
              // Anything else is a stale orphan hash from the broken
              // migration. Drop it so the generic cache fallback can
              // repopulate the panel from img_cache_${zipUrlHash}_N.
              storyboardsCleaned++;
              modified = true;
              return '';
            });
            if (JSON.stringify(cleaned) !== JSON.stringify(imgs)) {
              (h.panelImages as Record<number, string[]>)[Number(idx)] = cleaned;
            }
          }
        }
        return h;
      });

      // Trim storyboard history if > 5MB
      if (bytes > 5 * 1024 * 1024 && migrated.length > 30) {
        migrated.splice(30);
        modified = true;
        console.warn(`[migrateLegacyStorageData] trimmed storyboard history from ${history.length} to 30 items`);
      }

      if (modified) {
        localStorage.setItem(STORYBOARD_HISTORY_KEY, JSON.stringify(migrated));
        console.log(`[migrateLegacyStorageData] cleared ${storyboardsCleaned} orphan hash refs from storyboard panel entries`);
      }
    }
  } catch (e) {
    console.warn('[migrateLegacyStorageData] failed:', e);
  }

  return { favoritesCleaned, storyboardsCleaned };
}

// ─── Active Session Storage (persists current expand/random/storyboard state across page switches) ───

export interface ExpandSession {
  input: string;
  type: 'image' | 'video';
  count: number;
  results: { id: string; original: string; prompt: string; r18: boolean }[];
  outputPrompts: string[];
  selectedOutputIdx: number;
  outputText: string;
  /** 当前批次对应的智能扩写历史记录 ID：刷新后仍能把视频任务结果回写到该历史 */
  activeHistoryId?: string | null;
}

export interface RandomSession {
  type: 'image' | 'video';
  count: number;
  theme: string;
  results: {
    theme_label: string;
    theme: string;
    tags_used: Record<string, string[]>;
    prompt: string;
  }[];
  expandedIdx: number | null;
  // Bug fix: h3Prompts is persisted so H3 video prompts survive page switches.
  // genStates is NOT persisted here — its images field contains base64 data URLs
  // (3-8 MB per session) that would exceed the ~5 MB sessionStorage quota.
  // Images are recovered from taskManager.tasks via the relatedTasks fallback
  // in PromptResultCard on mount.
  h3Prompts: Record<number, string>;
  genStates?: Record<number, { loading: boolean; images: string[] }>;
  /** 当前一批抽卡任务的起始时间，用于过滤上一批任务资产 */
  batchStartedAt?: number;
  /** 当前批次对应的历史记录 id，后续生成的图片/视频写回该记录 */
  activeHistoryId?: string | null;
}

export interface GeneratedCard {
  id: string; // unique key for this card
  themeId: number;
  themeTitle: string;
  themeR18Level: string;
  outlineArc: string;
  outlineScenes: string[];
  panels: { panel_number: number; scene_description: string; image_prompt: string }[];
  expandedPanel: number | null;
  generatingOutline: boolean;
  error: string | null;
}

export interface StoryboardSession {
  plot: string;
  panelCount: number;
  panels: { panel_number: number; scene_description: string; image_prompt: string }[];
  expandedPanel: number | null;
  themeId?: number;
  themeTitle?: string;
  outlineArc?: string;
  outlineScenes?: string[];
  historyId?: string; // reference to storyboard history entry for image cache lookup
  // ── 持久化的多主题隔离提示词状态（Bug 修复：从其他页面返回后不再丢失） ──
  // key 格式：`${sbHistoryId}_${idx}`（多主题）或 `solo_${idx}`（单主题）
  panelVideoPrompts?: Record<string, string>;
  panelH3Prompts?: Record<string, string>;
  // H3 强制约束开关状态（per historyId）
  panelH3ConstraintEnabled?: Record<string, boolean>;
  // H3 共享部分按 historyId 隔离，序列化为 plain object（不存 Map/Set）
  panelH3CommonParts?: Record<string, {
    subjectDefinitions: string;
    summary: string;
    retentionAnalysis: string;
    detailedDescriptionIntro: string;
    overallSoundscape: string;
    nonDiegeticMusic: string;
  }>;
  // H3 Shot Map 按 historyId 隔离，每个 historyId 对应一组 [panelIndex, shot] 数组
  panelH3ShotMap?: Record<string, Array<[number, {
    panelIndex: number;
    pictureNumber: number;
    timestamp?: string;
    shotPrompt: string;
  }]>>;
  // 当前激活的主题 tab（多主题切换用）
  activeThemeTab?: number | null;
  // 多主题并行生成时的每个主题生成状态
  themeOutlineStates?: Record<string, {
    generating?: boolean;
    outlineArc?: string;
    outlineScenes?: string[];
    panels?: { panel_number: number; scene_description: string; image_prompt: string }[];
    historyId?: string;
    error?: string;
    startedAt?: number;
    progress?: string;
  }>;
  // 已选主题列表（用于多主题 tab 显示）
  selectedThemes?: Array<{ id: number; title: string; description?: string; tags?: string[]; r18_level?: string; category?: string }>;
}

function loadSession<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function saveSession(key: string, data: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(data));
  } catch {}
}

function clearSession(key: string): void {
  try { sessionStorage.removeItem(key); } catch {}
}

// Expand session
export function getExpandSession(): ExpandSession | null {
  return loadSession<ExpandSession>(EXPAND_SESSION_KEY);
}

export function saveExpandSession(session: ExpandSession): void {
  saveSession(EXPAND_SESSION_KEY, session);
}

export function clearExpandSession(): void {
  clearSession(EXPAND_SESSION_KEY);
}

// Random session
export function getRandomSession(): RandomSession | null {
  return loadSession<RandomSession>(RANDOM_SESSION_KEY);
}

export function saveRandomSession(session: RandomSession): void {
  saveSession(RANDOM_SESSION_KEY, session);
}

export function clearRandomSession(): void {
  clearSession(RANDOM_SESSION_KEY);
}

// Storyboard session
export function getStoryboardSession(): StoryboardSession | null {
  return loadSession<StoryboardSession>(STORYBOARD_SESSION_KEY);
}

export function saveStoryboardSession(session: StoryboardSession): void {
  saveSession(STORYBOARD_SESSION_KEY, session);
}

export function clearStoryboardSession(): void {
  clearSession(STORYBOARD_SESSION_KEY);
}

// ─── Grid (九宫格) Storyboard ─────────────────────────────────────────────────

const GRID_HISTORY_KEY = 'ai_prompt_grid_history';
const GRID_SESSION_KEY = 'ai_prompt_grid_session';

export interface GridPanel {
  panel_number: number;
  scene_description: string;
  image_prompt: string;
}

export interface GridHistoryItem {
  id: string;
  plot: string;
  grid_size: number;
  r18: boolean;
  panels: GridPanel[];
  timestamp: number;
  panelImages?: Record<number, string[]>;
  images?: string[];
  zipUrl?: string;
  panelZipUrls?: Record<number, string>;
  panelImageCounts?: Record<number, number>;
}

export interface GridSession {
  plot: string;
  gridSize: number;
  panels: GridPanel[];
  themeId?: number;
  themeTitle?: string;
  historyId?: string;
}

export function getGridHistory(): GridHistoryItem[] {
  return loadHistory<GridHistoryItem>(GRID_HISTORY_KEY);
}

export function addGridHistory(item: Omit<GridHistoryItem, 'id' | 'timestamp'>): string {
  const history = getGridHistory();
  const id = genId();
  history.unshift({ ...item, id, timestamp: Date.now() });
  saveHistory(GRID_HISTORY_KEY, history);
  return id;
}

export function touchGridHistory(id: string): void {
  const history = getGridHistory();
  const index = history.findIndex((h) => h.id === id);
  if (index === -1) return;
  const item = { ...history[index], timestamp: Date.now() };
  history.splice(index, 1);
  history.unshift(item);
  saveHistory(GRID_HISTORY_KEY, history);
}

export function removeGridHistory(id: string): void {
  const history = getGridHistory().filter((h) => h.id !== id);
  saveHistory(GRID_HISTORY_KEY, history);
  deleteCachedStoryboardPanelImages(id);
}

export function clearGridHistory(): void {
  try { localStorage.removeItem(GRID_HISTORY_KEY); } catch {}
}

export function clearGridHistoryImages(id: string): void {
  const history = getGridHistory();
  const index = history.findIndex((h) => h.id === id);
  if (index === -1) return;
  history[index] = {
    ...history[index],
    panelImages: undefined,
    images: undefined,
    zipUrl: undefined,
    panelZipUrls: undefined,
    panelImageCounts: undefined,
    timestamp: Date.now(),
  };
  saveHistory(GRID_HISTORY_KEY, history);
}

export function updateGridHistoryImages(
  id: string,
  panelImages: Record<number, string[]>,
  zipUrl?: string,
  panelImageCounts?: Record<number, number>
): void {
  const history = getGridHistory();
  const index = history.findIndex((h) => h.id === id);
  if (index !== -1) {
    const PER_PANEL_CAP = 4;
    const normalizedPanelImages: Record<number, string[]> = {};
    const updatedPanelIdxs: number[] = [];
    for (const [panelIdx, imgs] of Object.entries(panelImages)) {
      const idx = Number(panelIdx);
      updatedPanelIdxs.push(idx);
      const limited = imgs.slice(0, PER_PANEL_CAP);
      // Only keep image refs (cache keys / small refs), strip full data URLs to avoid quota overflow
      const cleaned = limited.map((img) => {
        if (!img) return img;
        // Full data URLs are too large for localStorage - strip them.
        // Keep http(s)/blob URLs and server-relative paths (daotai/MOSS images are
        // served as `/api/daotai/image/media/...`) so they still render in history.
        if (img.startsWith('data:')) return '';
        if (img.startsWith('blob:') || img.startsWith('http') || img.startsWith('/')) return img;
        return '';
      });
      // Only include panels with at least one valid ref
      if (cleaned.some((c) => c)) {
        normalizedPanelImages[idx] = cleaned;
      }
    }
    const existingPanelZipUrls = history[index].panelZipUrls || {};
    const mergedPanelZipUrls: Record<number, string> = { ...existingPanelZipUrls };
    if (zipUrl !== undefined) {
      for (const idx of updatedPanelIdxs) {
        mergedPanelZipUrls[idx] = zipUrl;
      }
    }
    const legacyZipUrl = zipUrl ?? history[index].zipUrl;
    const updatedItem: GridHistoryItem = {
      ...history[index],
      panelImages: { ...(history[index].panelImages || {}), ...normalizedPanelImages },
      images: Object.values({ ...(history[index].panelImages || {}), ...normalizedPanelImages }).flat().slice(0, 12),
      panelZipUrls: mergedPanelZipUrls,
      ...(legacyZipUrl !== undefined ? { zipUrl: legacyZipUrl } : {}),
      ...(panelImageCounts !== undefined ? { panelImageCounts } : {}),
      timestamp: Date.now(),
    };
    // Move the updated theme to the top; an edited/generated theme is the latest
    // history item even when its history id was reused.
    history.splice(index, 1);
    history.unshift(updatedItem);
    try {
      saveHistory(GRID_HISTORY_KEY, history);
    } catch {
      // If localStorage write fails, retry without images (keep metadata only)
      history[0] = {
        ...history[0],
        panelImages: undefined,
        images: undefined,
      };
      try {
        saveHistory(GRID_HISTORY_KEY, history);
      } catch {
        // Ignore - cache still holds the images
      }
    }
  }
}

export function getGridSession(): GridSession | null {
  return loadSession<GridSession>(GRID_SESSION_KEY);
}

export function saveGridSession(session: GridSession): void {
  saveSession(GRID_SESSION_KEY, session);
}

export function clearGridSession(): void {
  clearSession(GRID_SESSION_KEY);
}
