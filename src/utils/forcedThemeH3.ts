/**
 * Theme-locked H3 video metadata for the 10 original "强制凌辱" themes.
 *
 * The full narrative is rendered by the authoritative forced-narrative builder
 * in `themeForcedEnglish.ts`. This module only keeps the per-theme location,
 * surface, props and cast-size metadata, plus the first-frame continuation
 * entry point used by the 随机抽卡 image-to-video flow.
 *
 * 注意：这里不再保存旧的“三男/一上来就插入”的逐镜示例文本；所有镜头一律由
 * `buildForcedNarrative` / `buildForcedFirstFrameContinuation` 生成，避免旧数据
 * 重新泄漏进 H3 提示词。
 */
import { buildForcedFirstFrameContinuation } from './themeForcedEnglish';

export type ForcedThemeState = 'clothed' | 'partial' | 'nude' | 'unknown';

export interface ForcedThemeH3Context {
  state: ForcedThemeState;
  firstAct?: 'female_oral' | 'male_oral' | 'fingering' | 'penetration' | 'facial' | 'none';
  r18?: boolean;
}

export interface ForcedThemeH3Profile {
  label: string;
  multiMan: boolean;
  loc: string;
  /** 可选：有明确场景迁移的主题按顺序列出（最后一项是全部性行为发生的最终地点）。 */
  sceneLocs?: string[];
  surface: string;
  props: string;
}

export const FORCED_THEME_LABELS = [
  '地下车库迷药掳走',
  '私人会所轮奸之夜',
  '废弃仓库拘禁调教',
  '网约车迷昏劫持',
  '权贵酒局迷醉轮辱',
  '人妻债主私刑凌辱',
  '荒废疗养院禁锢',
  '后巷拖拽强暴',
  '地牢铁链轮奸',
  '审讯室暴力轮辱',
] as const;

const PROFILES: ForcedThemeH3Profile[] = [
  {
    label: '地下车库迷药掳走',
    multiMan: true,
    loc: 'the windowless soundproofed basement',
    sceneLocs: ['underground garage', 'windowless soundproofed basement'],
    surface: 'the thin mattress on the basement floor',
    props: 'the chloroform-soaked cloth, zip ties, black blindfold and leather belt',
  },
  {
    label: '私人会所轮奸之夜',
    multiMan: true,
    loc: 'the locked private-club room',
    surface: 'the red velvet sofa',
    props: 'the drugged champagne glass, black leather belt, camera on a small tripod and debt ledger',
  },
  {
    label: '废弃仓库拘禁调教',
    multiMan: true,
    loc: 'the derelict warehouse',
    surface: 'the stained bare mattress',
    props: 'the iron collar and chain, the leather crop, the fallen notebook and recorder, and the hanging work lamp',
  },
  {
    label: '网约车迷昏劫持',
    multiMan: false,
    loc: 'the rural house cellar',
    sceneLocs: ['back seat of a ride-hailing sedan', 'rural house cellar'],
    surface: 'the old mattress beside the cellar trapdoor',
    props: 'the laced drink bottle, thick rope binding her wrists behind her back, the shovel and the wooden trapdoor',
  },
  {
    label: '权贵酒局迷醉轮辱',
    multiMan: true,
    loc: 'the locked private dining room in the villa',
    surface: 'the long polished dining table',
    props: 'the spiked champagne glass, spilled red wine and white tablecloth, the locked heavy oak door and the leather belt',
  },
  {
    label: '人妻债主私刑凌辱',
    multiMan: true,
    loc: 'the cramped underground loan-shark office',
    surface: 'the heavy wooden desk',
    props: 'the red-inked debt ledger, the green desk lamp, the leather belt and the desk phone on speaker',
  },
  {
    label: '荒废疗养院禁锢',
    multiMan: true,
    loc: 'the abandoned sanatorium ward',
    surface: 'the rusted iron hospital bed',
    props: 'the chloroform bottle and cloth, leather restraint straps, the rusted iron bed and the flickering fluorescent tube',
  },
  {
    label: '后巷拖拽强暴',
    multiMan: false,
    loc: 'the rain-wet back alley behind the bar',
    surface: 'the wet ground beside the stacked crates',
    props: 'the rain-slick brick wall, stacked crates, broken pearl necklace on the asphalt and black leather gloves',
  },
  {
    label: '地牢铁链轮奸',
    multiMan: true,
    loc: "the private manor's underground stone dungeon",
    surface: 'the threadbare mattress on the dungeon floor',
    props: 'the heavy iron chains and leather wrist cuffs, the whip on its hook, the DSLR camera on a tripod and its LED light',
  },
  {
    label: '审讯室暴力轮辱',
    multiMan: true,
    loc: 'the private concrete interrogation room',
    surface: 'the steel table',
    props: 'the steel handcuffs, black baton, interrogation file scattered on the floor and video camera on a tripod',
  },
];

const PROFILE_MAP = new Map(PROFILES.map((p) => [p.label, p]));

export function matchForcedTheme(themeHint: string): ForcedThemeH3Profile | null {
  const head = String(themeHint || '').split('\n')[0] || '';
  for (const label of FORCED_THEME_LABELS) {
    if (head === label || head.startsWith(`${label} `) || head.startsWith(`${label}：`) || head.startsWith(`${label}:`)) {
      return PROFILE_MAP.get(label) || null;
    }
  }
  // Also accept a hint that contains only the theme name (e.g. "主题: 地牢铁链轮奸").
  for (const label of FORCED_THEME_LABELS) {
    if (head.includes(label)) return PROFILE_MAP.get(label) || null;
  }
  return null;
}

export function isForcedThemeMultiMan(themeHint: string): boolean {
  return !!matchForcedTheme(themeHint)?.multiMan;
}

/**
 * Distinct adult male identities for multi-man forced themes. Subject 2 is
 * always the first entry; multi-man themes return at most one additional man
 * (Subject 3). The names double as explicit cues so H3 does not clone Subject 2
 * or collapse the two men into one.
 */
export function forcedThemeMaleRoster(themeHint: string): string[] | null {
  const p = matchForcedTheme(themeHint);
  if (!p) return null;
  switch (p.label) {
    case '地下车库迷药掳走':
      return ['the first masked adult abductor in dark work clothes', 'the second masked adult abductor in a dark jacket'];
    case '私人会所轮奸之夜':
      return ['the principal adult creditor in a dark suit', 'the second adult creditor in a dark suit'];
    case '废弃仓库拘禁调教':
      return ['the adult male gang leader in a dark sleeveless shirt', 'the second adult male gang member in a dark jacket'];
    case '权贵酒局迷醉轮辱':
      return ['the oldest adult male guest in a tailored waistcoat', 'the second adult male guest in a dark suit'];
    case '人妻债主私刑凌辱':
      return ['the primary adult male debt collector in a dark shirt', 'the second adult male debt collector in a dark jacket'];
    case '荒废疗养院禁锢':
      return ['the adult male hospital director in a worn lab coat', 'the adult male orderly in grey scrubs'];
    case '地牢铁链轮奸':
      return ['the adult male patron in a dark robe', 'his adult male bodyguard in leather armor'];
    case '审讯室暴力轮辱':
      return ['the adult male interrogator in a rolled-sleeve shirt', 'the second adult male strongman in a dark vest'];
    case '网约车迷昏劫持':
      return ['the adult male ride-hailing driver in a dark jacket'];
    case '后巷拖拽强暴':
      return ['the adult male attacker in a dark hoodie'];
    default:
      return p.multiMan
        ? ['the primary adult man', 'the second adult man']
        : ['the adult man'];
  }
}

/** 强制主题的规范化场景链；非强制主题返回 null。 */
export function forcedThemeSceneLocs(themeHint: string): string[] | null {
  const p = matchForcedTheme(themeHint);
  if (!p) return null;
  if (p.sceneLocs && p.sceneLocs.length) return p.sceneLocs;
  return [p.loc.replace(/^the\s+/i, '')];
}

function buildOpeningBeat(p: ForcedThemeH3Profile, ctx: ForcedThemeH3Context): string {
  const stateNote = ctx.state === 'nude'
    ? 'Keep her already fully nude state from Picture 1; her bare body stays uncovered to the end.'
    : ctx.state === 'partial'
      ? 'Keep the exact partially exposed state from Picture 1, with the torn garments and exposed skin exactly as shown.'
      : 'Keep the exact Picture 1 clothing state at the opening, then the torn garments stay pushed aside as the shots describe.';
  const castNote = p.multiMan
    ? 'Exactly two adult men exist in the entire video: the man in Picture 2 and one second, visibly different adult man generated from text; never show or imply a third man.'
    : 'Exactly one adult man exists in the entire video: the man in Picture 2; never duplicate him or add another male.';
  let base: string;
  switch (ctx.firstAct) {
    case 'penetration':
      base = `Picture 1 is the opening frame: keep the woman's exact position, nudity and the ongoing vaginal penetration shown in Picture 1 without pulling out. ${castNote}`;
      break;
    case 'female_oral':
      base = `Picture 1 is the opening frame: keep her kneeling and continue the forced oral deepthroat shown in Picture 1; his erect penis stays forced deep in her throat as she gags and tears run down her face. ${castNote}`;
      break;
    case 'male_oral':
      base = `Picture 1 is the opening frame: keep the cunnilingus shown in Picture 1 in the same position and continue the oral motion. ${castNote}`;
      break;
    case 'fingering':
      base = `Picture 1 is the opening frame: keep the manual fingering shown in Picture 1 in the same position and continue the motion. ${castNote}`;
      break;
    case 'facial':
      base = `Picture 1 is the opening frame: keep the facial-aftermath pose shown in Picture 1; semen is already on her face and no new penetration happens. ${castNote}`;
      break;
    default:
      base = `Picture 1 is the opening frame: keep her visible state from Picture 1 and stage the forced scene in ${p.loc} with no extra people. ${castNote}`;
  }
  const cameraNote = ctx.firstAct === 'penetration'
    ? 'Camera stays absolutely static: locked-off medium-wide full-body framing with both faces, torsos, hips and legs clearly visible in the same frame; NOT a close-up, no genital close-up, zero camera movement for the entire shot — no push-in, pull-back, pan, tilt, zoom, orbit, dolly, handheld sway or cut.'
    : 'Camera stays absolutely static: locked-off framing at the same distance as Picture 1, zero camera movement — no push-in, pull-back, pan, tilt, zoom, orbit, dolly, handheld sway or cut.';
  return `${base} ${stateNote} ${cameraNote} Anchor: ${p.props}.`.replace(/\s+/g, ' ').trim();
}

/**
 * Build a theme-locked list of n (6-30) shots. The first shot respects the
 * actual first frame's visible sex act, so H3 never resets an ongoing act.
 */
export function buildForcedThemeH3Shots(themeHint: string, shotCount: number, ctx: ForcedThemeH3Context): string[] | null {
  const p = matchForcedTheme(themeHint);
  if (!p) return null;
  const n = Math.max(6, Math.min(30, Math.round(shotCount || 20)));
  const firstState = ctx.state === 'unknown' ? 'clothed' : ctx.state;
  const openingShot = buildOpeningBeat(p, { ...ctx, state: firstState });
  const duration = n >= 30 ? 180 : n >= 20 ? 120 : n >= 9 ? 60 : 15;
  return buildForcedFirstFrameContinuation({
    theme: {
      id: `random_forced_${p.label}`,
      title: p.label,
      category: '强制凌辱',
      description: `${p.loc}; ${p.props}`,
      scenario: p.loc,
    },
    duration,
    shotCount: n,
    firstState,
    firstAct: ctx.firstAct || 'none',
    multiMan: p.multiMan,
    openingShot,
    setting: p.loc,
    surface: p.surface,
  });
}
