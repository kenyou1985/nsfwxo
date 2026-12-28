/**
 * 主题预设库生成视频记录
 * - 主题库点击「生成」或应用主题后提交视频任务时，记录 themeId / themeTitle；
 * - 任务完成时把产物 URL 写入本 store（localStorage 持久化）；
 * - 主题预设库读取本 store，在对应主题卡片下直接展示预览、日期，支持播放/删除。
 */
export interface ThemeVideoRecord {
  id: string;
  themeId: string;
  themeTitle: string;
  url: string;
  taskId?: string;
  createdAt: number;
}

export interface ActiveThemeSelection {
  themeId: string;
  themeTitle: string;
  prompt: string;
}

export const THEME_VIDEOS_CHANGED_EVENT = 'nsfwxo:theme-videos-changed';

const STORAGE_KEY = 'nsfwxo_theme_videos_v1';
const MAX_RECORDS = 200;

let activeTheme: ActiveThemeSelection | null = null;
let cache: ThemeVideoRecord[] | null = null;

function normalize(raw: unknown): ThemeVideoRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: ThemeVideoRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<ThemeVideoRecord>;
    if (typeof r.id !== 'string' || typeof r.themeId !== 'string' || typeof r.url !== 'string' || !r.url) continue;
    out.push({
      id: r.id,
      themeId: r.themeId,
      themeTitle: typeof r.themeTitle === 'string' && r.themeTitle ? r.themeTitle : r.themeId,
      url: r.url,
      taskId: typeof r.taskId === 'string' ? r.taskId : undefined,
      createdAt: Number(r.createdAt) || Date.now(),
    });
  }
  // 排序规则：按日期倒序（最新在前），相同时间保持原顺序
  return out
    .map((v, i) => ({ v, i }))
    .sort((a, b) => (b.v.createdAt - a.v.createdAt) || (a.i - b.i))
    .map((x) => x.v);
}

function load(): ThemeVideoRecord[] {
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
    window.dispatchEvent(new CustomEvent(THEME_VIDEOS_CHANGED_EVENT));
  } catch {}
}

function persist(list: ThemeVideoRecord[], emit = true): void {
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

/** 读取全部主题视频记录（按生成时间倒序，最新在前） */
export function getThemeVideos(): ThemeVideoRecord[] {
  return [...load()];
}

/** 删除一条主题视频记录 */
export function removeThemeVideo(id: string): void {
  const list = load();
  const next = list.filter((v) => v.id !== id);
  if (next.length === list.length) return;
  persist(next);
}

export function setActiveTheme(selection: ActiveThemeSelection | null): void {
  activeTheme = selection;
}

function normalizeForMatch(s: string): string {
  // <Picture N> 可能在提交前被 sanitizeRefTags 改写为 <Subject N>/说明文字，统一归一化
  return s
    .replace(/\s+/g, '')
    .replace(/<(?:Picture|Subject)\s*\d+>/gi, '@P');
}

/**
 * 提交任务时读取当前主题；兼容 submit 前的参考标签清洗（sanitizeRefTags），
 * 用提示词中段的 160 字指纹做匹配，避免误挂到其他主题。
 */
export function getActiveThemeForPrompt(prompt: string): ActiveThemeSelection | null {
  if (!activeTheme || typeof prompt !== 'string') return null;
  const a = normalizeForMatch(activeTheme.prompt);
  const b = normalizeForMatch(prompt);
  if (!a || !b) return null;
  if (a === b) return activeTheme;
  for (const frac of [0.2, 0.4, 0.6]) {
    const start = Math.min(Math.floor(a.length * frac), Math.max(0, a.length - 160));
    const sample = a.slice(start, start + 160);
    if (sample.length >= 60 && b.includes(sample)) return activeTheme;
  }
  return null;
}

/**
 * 任务完成时调用：把生成视频挂到对应主题下。
 * sourceKey 保证同一任务重复回调不会重复入库。
 */
export function addThemeVideo(input: {
  themeId: string;
  themeTitle?: string;
  url: string;
  taskId?: string;
  sourceKey?: string;
}): void {
  if (!input.themeId || !input.url) return;
  const list = load();
  const id = input.sourceKey
    ? `src-${input.sourceKey}`
    : `tv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (list.some((v) => v.id === id || (v.themeId === input.themeId && v.url === input.url))) return;
  const record: ThemeVideoRecord = {
    id,
    themeId: input.themeId,
    themeTitle: input.themeTitle || input.themeId,
    url: input.url,
    taskId: input.taskId,
    createdAt: Date.now(),
  };
  const next = normalize([record, ...list]).slice(0, MAX_RECORDS);
  persist(next);
}
