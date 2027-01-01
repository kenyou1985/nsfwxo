/** 强制凌辱主题的关系与人数组合标注（仅用于图生视频主题库展示与筛选）。 */

export type ForcedCastTag = '两男两女' | '两男一女' | '一男两女' | '多男一女';
export type ForcedRelationTag = '强奸' | '轮奸' | '轮奸暴力双插';
export type ForcedRelationFilter = '全部' | ForcedRelationTag | ForcedCastTag;

/** 单人强奸/强制插入主题：默认强制凌辱里未列入多人组合的都属于这一类。 */
const MULTI_CAST_BY_THEME: Record<string, ForcedCastTag> = {
  // 两男两女
  theme_455: '两男两女',
  // 一男两女
  theme_456: '一男两女',
  theme_457: '一男两女',
  theme_459: '一男两女',
  theme_477: '一男两女',
  // 两男一女（明确两名男性）
  theme_453: '两男一女',
  theme_454: '两男一女',
  theme_458: '两男一女',
  theme_474: '两男一女',
  theme_475: '两男一女',
  theme_547: '两男一女',
  // 多名男性（三名及以上或原文只写“多名/团伙/轮奸”）
  theme_460: '多男一女',
  theme_473: '多男一女',
  theme_476: '多男一女',
  theme_480: '多男一女',
  theme_541: '多男一女',
  theme_542: '多男一女',
  theme_543: '多男一女',
  theme_544: '多男一女',
  theme_545: '多男一女',
  theme_546: '多男一女',
  theme_548: '多男一女',
  theme_549: '多男一女',
  theme_550: '多男一女',
  theme_551: '多男一女',
  theme_552: '多男一女',
  theme_553: '多男一女',
  theme_554: '多男一女',
  theme_555: '多男一女',
  theme_556: '多男一女',
  theme_557: '多男一女',
  theme_558: '多男一女',
  theme_559: '多男一女',
  theme_560: '多男一女',
  theme_561: '多男一女',
  theme_562: '多男一女',
  theme_563: '多男一女',
  theme_564: '多男一女',
  theme_565: '多男一女',
  theme_566: '多男一女',
  theme_567: '多男一女',
  theme_568: '多男一女',
  theme_569: '多男一女',
  theme_570: '多男一女',
  // 新增 15 个两男一女·双插为主（theme_571 ~ theme_585）
  theme_571: '两男一女',
  theme_572: '两男一女',
  theme_573: '两男一女',
  theme_574: '两男一女',
  theme_575: '两男一女',
  theme_576: '两男一女',
  theme_577: '两男一女',
  theme_578: '两男一女',
  theme_579: '两男一女',
  theme_580: '两男一女',
  theme_581: '两男一女',
  theme_582: '两男一女',
  theme_583: '两男一女',
  theme_584: '两男一女',
  theme_585: '两男一女',
  // 新增 6 个多男轮奸主题（theme_605 ~ theme_610）
  theme_605: '多男一女',
  theme_606: '多男一女',
  theme_607: '多男一女',
  theme_608: '多男一女',
  theme_609: '多男一女',
  theme_610: '多男一女',
};

/** 同时包含单人强奸与多人轮奸两种情节的主题；其余多人主题主标注为轮奸。 */
const BOTH_RAPE_AND_GANG = new Set(['theme_541', 'theme_548', 'theme_550', 'theme_553', 'theme_560']);

/** 新增 15 个两男一女·双插为主主题（theme_571 ~ theme_585）：独立剧本，单加「轮奸暴力双插」标签与旧轮奸主题区分。 */
const VIOLENT_DOUBLE_PENETRATION_THEMES = new Set([
  'theme_571', 'theme_572', 'theme_573', 'theme_574', 'theme_575',
  'theme_576', 'theme_577', 'theme_578', 'theme_579', 'theme_580',
  'theme_581', 'theme_582', 'theme_583', 'theme_584', 'theme_585',
]);

export const FORCED_RELATION_FILTERS: ForcedRelationFilter[] = ['全部', '强奸', '轮奸', '轮奸暴力双插', '两男两女', '两男一女', '一男两女', '多男一女'];

export function getForcedThemeTags(themeId: string, category: string): string[] {
  if (category !== '强制凌辱') return [];
  const cast = MULTI_CAST_BY_THEME[themeId];
  if (!cast) return ['强奸'];
  const relations: ForcedRelationTag[] = cast === '一男两女'
    ? ['强奸']
    : BOTH_RAPE_AND_GANG.has(themeId)
      ? ['强奸', '轮奸']
      : ['轮奸'];
  if (VIOLENT_DOUBLE_PENETRATION_THEMES.has(themeId) && !relations.includes('轮奸暴力双插')) {
    relations.push('轮奸暴力双插');
  }
  return [...relations, cast];
}

export function forcedThemeTagClass(tag: string): string {
  switch (tag) {
    case '强奸': return 'bg-red-50 border-red-200 text-red-600';
    case '轮奸': return 'bg-fuchsia-50 border-fuchsia-200 text-fuchsia-700';
    case '轮奸暴力双插': return 'bg-rose-100 border-rose-300 text-rose-700';
    case '两男两女': return 'bg-sky-50 border-sky-200 text-sky-700';
    case '两男一女': return 'bg-indigo-50 border-indigo-200 text-indigo-700';
    case '一男两女': return 'bg-teal-50 border-teal-200 text-teal-700';
    case '多男一女': return 'bg-amber-50 border-amber-200 text-amber-700';
    default: return 'bg-bg-elevated border-border text-text-secondary';
  }
}

export function matchForcedRelationFilter(tags: string[], filter: ForcedRelationFilter): boolean {
  return filter === '全部' || tags.includes(filter);
}
