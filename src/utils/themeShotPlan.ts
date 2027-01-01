/**
 * 主题库「时长 → 镜头数」唯一事实源。
 *
 * 主题库页面、中文分镜生成、英文 H3 编排、强制叙事编排都从这里取表，
 * 避免面板显示 20 镜而实际脚本只出 20/26 镜的口径漂移。
 *
 *   15s  → 6 镜头  （1 段 15s）
 *   30s  → 9 镜头  （2 段 15s）
 *   60s  → 15 镜头 （4 段 15s，3/5/3/4）
 *   120s → 26 镜头 （8 段 15s，3/3/3/3/4/3/3/4）
 *   180s → 36 镜头 （12 段 15s，每段 3 镜）
 *
 * Chain30 工作流（2117221178451431425）固定 120s / 22 镜（[5,8,4,5]），
 * 由 themeForcedEnglish.forcedShotCountForWorkflow 单独处理。
 */
export type ThemeShotDuration = 15 | 30 | 60 | 120 | 180;

export const THEME_SHOT_COUNTS: Record<ThemeShotDuration, number> = {
  15: 6,
  30: 9,
  60: 15,
  120: 26,
  180: 36,
};

export function themeShotCount(duration: ThemeShotDuration): number {
  return THEME_SHOT_COUNTS[duration];
}
