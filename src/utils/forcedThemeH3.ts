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
import { syncH3FinalPrompt } from './positivePromptRewrite';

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
  '女保镖护送任务遭伏击',
  '女记者赌场暗访被围猎',
  '女法医夜班停尸房报复',
  '女消防员废墟搜救中埋伏',
  '女佣撞破黑帮交易被灭口',
  '女运动员更衣室迷药轮辱',
  '女列车员货运专列被劫持',
  '女战地记者边境审讯营',
  '女纹身师被仇家砸店报复',
  '女模特试衣间假导演迷奸',
  '女药剂师实验室试药调教',
  '女驯兽师马戏团铁笼囚调',
  '女黑客机房断网反制',
  '女谈判专家人质交换反被扣',
  '女潜水教练沉船残骸被围困',
  '女赛车手维修站被对手围堵',
  '女家教被权势家长下药胁迫',
  '女大副货轮叛变被囚轮辱',
  '女摄影师荒野外拍遭雇主围捕',
  '女登山向导暴雪木屋被劫持',
  // ── 2027-01-01 新增 12 个强制凌辱主题（随机抽卡数据库）──
  "女钟表匠闭店夜修",
  "女茶艺师茶室夜关",
  "女饲养员闭园饲料间",
  "女气象观测员山顶夜班",
  "女花匠苗圃雨夜抢修",
  "女陶艺师窑房夜守",
  "女伴娘婚礼夜宴后",
  "女同传译员峰会深夜",
  "女古筝演奏者琴房夜练",
  "女新闻主播深夜演播厅",
  "女酿酒师酒窖夜巡",
  "女牙医诊所闭门夜诊",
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
    multiMan: true,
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
    multiMan: true,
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
  },  {
    label: "女保镖护送任务遭伏击",
    multiMan: true,
    loc: "the cargo dock warehouse by the harbor",
    surface: "the stacked wooden shipping crates",
    props: "her earpiece and handbag, the smuggler ledger, zip ties and leather belt",
  },
  {
    label: "女记者赌场暗访被围猎",
    multiMan: true,
    loc: "the VIP room of the casino",
    surface: "the green felt gambling table",
    props: "a hidden pen camera, marked playing cards, handcuffs and a champagne bottle",
  },
  {
    label: "女法医夜班停尸房报复",
    multiMan: true,
    loc: "the hospital's night-shift morgue",
    surface: "the stainless-steel autopsy table",
    props: "the autopsy report, forensic gloves, handcuffs and a tray of instruments",
  },
  {
    label: "女消防员废墟搜救中埋伏",
    multiMan: true,
    loc: "a collapsed building ruin after a fire",
    surface: "the dusty floor beside the rubble",
    props: "her firefighter helmet and radio, coiled rescue rope, leather belt and flashlight",
  },
  {
    label: "女佣撞破黑帮交易被灭口",
    multiMan: true,
    loc: "the private villa wine cellar",
    surface: "the heavy oak tasting table",
    props: "the maid tray and white apron, wine bottle, ledger and handcuffs",
  },
  {
    label: "女运动员更衣室迷药轮辱",
    multiMan: true,
    loc: "the locked team locker room",
    surface: "the wooden locker-room bench",
    props: "her sports bottle, towel, handcuffs and team jersey",
  },
  {
    label: "女列车员货运专列被劫持",
    multiMan: true,
    loc: "a locked freight train car",
    surface: "the wooden cargo pallet",
    props: "the conductor keys, lantern, rope and freight manifest",
  },
  {
    label: "女战地记者边境审讯营",
    multiMan: true,
    loc: "a border interrogation camp tent",
    surface: "the folding metal cot",
    props: "her press badge, recorder, zip ties and water bucket",
  },
  {
    label: "女纹身师被仇家砸店报复",
    multiMan: true,
    loc: "a closed tattoo parlor",
    surface: "the padded tattoo chair",
    props: "the tattoo machine, ink bottles, leather straps and broken glass",
  },
  {
    label: "女模特试衣间假导演迷奸",
    multiMan: true,
    loc: "a fashion show fitting room",
    surface: "the fitting-room bench",
    props: "the casting camera, garment bag, high heels and spiked drink",
  },
  {
    label: "女药剂师实验室试药调教",
    multiMan: true,
    loc: "a locked pharmaceutical laboratory",
    surface: "the stainless-steel lab bench",
    props: "the pill tray, medicine bottles, clipboard and handcuffs",
  },
  {
    label: "女驯兽师马戏团铁笼囚调",
    multiMan: true,
    loc: "a circus cage behind the big top",
    surface: "the straw-covered cage floor",
    props: "the whip, leather collar, iron chain and circus stool",
  },
  {
    label: "女黑客机房断网反制",
    multiMan: true,
    loc: "a server room in a data center",
    surface: "the cold server room floor",
    props: "her laptop with a cracked screen, network cable, handcuffs and USB key",
  },
  {
    label: "女谈判专家人质交换反被扣",
    multiMan: true,
    loc: "an abandoned hotel meeting room",
    surface: "the long conference table",
    props: "the briefcase, walkie-talkie, handcuffs and hostage folder",
  },
  {
    label: "女潜水教练沉船残骸被围困",
    multiMan: true,
    loc: "a sunken shipwreck cabin underwater",
    surface: "the tilted cabin floor",
    props: "her diving mask and air hose, rusted hatch, rope and flashlight",
  },
  {
    label: "女赛车手维修站被对手围堵",
    multiMan: true,
    loc: "a desert race pit garage",
    surface: "the hood of the race car",
    props: "her racing helmet and gloves, wrench, zip ties and fuel can",
  },
  {
    label: "女家教被权势家长下药胁迫",
    multiMan: true,
    loc: "a wealthy family's private study",
    surface: "the leather study sofa",
    props: "the textbook and notebook, spiked tea cup, handcuffs and house key",
  },
  {
    label: "女大副货轮叛变被囚轮辱",
    multiMan: true,
    loc: "the cargo hold of a freighter",
    surface: "the wooden cargo crate",
    props: "the ship logbook, rope, handcuffs and signal flare",
  },
  {
    label: "女摄影师荒野外拍遭雇主围捕",
    multiMan: true,
    loc: "an abandoned quarry at dusk",
    surface: "the flat rock ledge",
    props: "her camera and telephoto lens, camera bag, rope and flash",
  },
  {
    label: "女登山向导暴雪木屋被劫持",
    multiMan: true,
    loc: "a snowbound mountain cabin",
    surface: "the wooden cabin bed",
    props: "her climbing rope and carabiner, backpack, thermal blanket and handcuffs",
  },
  // ── 2027-01-01 新增 12 个强制凌辱主题（随机抽卡数据库）──
  {
    label: "女钟表匠闭店夜修",
    multiMan: false,
    loc: "the closed clockmaker's atelier at night",
    surface: "the oak repair table",
    props: "the pocket watch and tweezers, the glass counter, the wooden stool and the locked shop door",
  },
  {
    label: "女茶艺师茶室夜关",
    multiMan: false,
    loc: "the quiet tea room at closing time",
    surface: "the low wooden tea table",
    props: "the tea set and teapot, the photo prints used for blackmail, the bamboo chair and the locked tea-room door",
  },
  {
    label: "女饲养员闭园饲料间",
    multiMan: false,
    loc: "the zoo feed room after closing",
    surface: "the low wooden bench beside the hay stack",
    props: "the feed cart and feed sacks, the iron ring of keys, the hay stack and the feed-room door",
  },
  {
    label: "女气象观测员山顶夜班",
    multiMan: false,
    loc: "the isolated mountaintop weather station room at night",
    surface: "the narrow metal cot",
    props: "the pressure gauges and weather log, the brass knuckles, the kerosene lamp and the frost-covered door",
  },
  {
    label: "女花匠苗圃雨夜抢修",
    multiMan: false,
    loc: "the muddy nursery greenhouse on a rainy night",
    surface: "the wooden potting table",
    props: "the pruning shears on the table, the broken greenhouse frame, the flower crates and the rain-streaked glass wall",
  },
  {
    label: "女陶艺师窑房夜守",
    multiMan: false,
    loc: "the warm pottery kiln room at night",
    surface: "the stone kiln bench",
    props: "the trimming knife, the clay-dusted table, the teapot the visitor came back for and the glowing kiln door",
  },
  {
    label: "女伴娘婚礼夜宴后",
    multiMan: true,
    loc: "the lantern-lit garden pavilion of the private estate at night",
    surface: "the long stone table in the pavilion",
    props: "the gift boxes on the stone table, the wine glasses, the discarded bouquet and the lantern-lit corridor",
  },
  {
    label: "女同传译员峰会深夜",
    multiMan: true,
    loc: "the empty summit venue lounge at night",
    surface: "the long conference table",
    props: "the headset and glossary, the meeting pamphlets, the reception desk and the locked lounge door",
  },
  {
    label: "女古筝演奏者琴房夜练",
    multiMan: true,
    loc: "the quiet guzheng practice room at night",
    surface: "the music bench",
    props: "the guzheng on its stand, the sheet music, the desk lamp and the practice-room door",
  },
  {
    label: "女新闻主播深夜演播厅",
    multiMan: true,
    loc: "the dark television news studio after midnight",
    surface: "the anchor desk",
    props: "the script papers, the teleprompter, the studio lights and the lock on the control-room door",
  },
  {
    label: "女酿酒师酒窖夜巡",
    multiMan: true,
    loc: "the underground wine cellar at night",
    surface: "the heavy tasting table",
    props: "the fermentation log, the oak casks, the crate of empty bottles and the cellar stairs",
  },
  {
    label: "女牙医诊所闭门夜诊",
    multiMan: true,
    loc: "the dental treatment room after closing",
    surface: "the dental chair",
    props: "the dental instruments, the treatment lamp, the shutter key and the lowered rolling shutter",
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
    case '女保镖护送任务遭伏击':
      return ['the adult male sniper team leader in black tactical gear', 'the adult male second gunman in a dark jacket'];
    case '女记者赌场暗访被围猎':
      return ['the adult male casino enforcer in a dark suit', 'the adult male pit boss in a burgundy vest'];
    case '女法医夜班停尸房报复':
      return ['the adult male night morgue attendant in navy scrubs', 'the adult male security guard in a black uniform'];
    case '女消防员废墟搜救中埋伏':
      return ['the adult male fire crew chief in a soot-stained uniform', 'the adult male second firefighter in a dark helmet'];
    case '女佣撞破黑帮交易被灭口':
      return ['the adult male mob boss in a charcoal suit', 'the adult male bodyguard in a black shirt'];
    case '女运动员更衣室迷药轮辱':
      return ['the adult male team captain in a dark tracksuit', 'the adult male rival athlete in a navy jersey'];

    case '网约车迷昏劫持':
      return ['the adult male ride-hailing driver in a dark jacket', 'the adult male accomplice lurking in the back seat in a dark cap and jacket'];
    case '后巷拖拽强暴':
      return ['the adult male attacker in a dark hoodie', 'the adult male second attacker in a dark jacket'];
    case '女列车员货运专列被劫持':
      return ['the adult male train robber leader in a dark jacket', 'the adult male second robber in a dark work jacket'];
    case '女战地记者边境审讯营':
      return ['the adult male militant commander in olive fatigues', 'the adult male armed guard in a dark field jacket'];
    case '女纹身师被仇家砸店报复':
      return ['the adult male thug leader in a black leather vest', 'the adult male second thug in a dark jacket'];
    case '女模特试衣间假导演迷奸':
      return ['the adult male fake director in a dark blazer', 'the adult male accomplice with a camera in a black shirt'];
    case '女药剂师实验室试药调教':
      return ['the adult male lab supervisor in a white coat', 'the adult male security guard in a dark uniform'];
    case '女驯兽师马戏团铁笼囚调':
      return ['the adult male circus owner in a red ringmaster coat', 'the adult male ringhand in a black sleeveless shirt'];
    case '女黑客机房断网反制':
      return ['the adult male ringleader in a dark hoodie', 'the adult male second enforcer in a black shirt'];
    case '女谈判专家人质交换反被扣':
      return ['the adult male lead kidnapper in a dark jacket', 'the adult male second kidnapper in a grey hoodie'];
    case '女潜水教练沉船残骸被围困':
      return ['the adult male salvage gang leader in a black wetsuit', 'the adult male second salvager in a dark diving vest'];
    case '女赛车手维修站被对手围堵':
      return ['the adult male rival driver in a dark racing suit', 'the adult male mechanic in black overalls'];
    case '女家教被权势家长下药胁迫':
      return ['the adult male wealthy patriarch in a tailored suit', 'the adult male second man in a dark shirt'];
    case '女大副货轮叛变被囚轮辱':
      return ['the adult male chief engineer in a dark navy work jacket', 'the adult male mutinous sailor in a black work shirt'];
    case '女摄影师荒野外拍遭雇主围捕':
      return ['the adult male fake employer in a dark field jacket', 'the adult male second captor in a black hoodie'];
    case '女登山向导暴雪木屋被劫持':
      return ['the adult male lead poacher in a dark winter parka', 'the adult male second poacher in a black winter jacket'];
    case "女钟表匠闭店夜修":
      return ["the adult male customer in a dark coat holding a pocket watch"];
    case "女茶艺师茶室夜关":
      return ["the adult male guest in a dark jacket holding a phone with the blackmail photos"];
    case "女饲养员闭园饲料间":
      return ["the adult male temporary keeper in olive work clothes"];
    case "女气象观测员山顶夜班":
      return ["the adult male stranger in a wet hiking jacket with brass knuckles"];
    case "女花匠苗圃雨夜抢修":
      return ["the adult male drunk helper in mud-stained overalls holding pruning shears"];
    case "女陶艺师窑房夜守":
      return ["the adult male customer in a dark jacket holding the teapot and trimming knife"];
    case "女伴娘婚礼夜宴后":
      return ["the first adult male wedding guest in a wrinkled dark suit", "the second adult male wedding guest in a loose white shirt"];
    case "女同传译员峰会深夜":
      return ["the adult male security staff member in a dark uniform", "the second adult male night-shift staff member in a black shirt"];
    case "女古筝演奏者琴房夜练":
      return ["the first adult male drunken intruder in a dark jacket", "the second adult male drunken intruder in a grey hoodie"];
    case "女新闻主播深夜演播厅":
      return ["the adult male stagehand in a dark work shirt", "the second adult male stagehand in a grey jumpsuit"];
    case "女酿酒师酒窖夜巡":
      return ["the first adult male vineyard hand in a canvas jacket", "the second adult male vineyard hand in dark overalls"];
    case "女牙医诊所闭门夜诊":
      return ["the adult male patient in a dark jacket", "the second adult male patient in a grey hoodie"];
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
  }).map((x) => syncH3FinalPrompt(x));
}
