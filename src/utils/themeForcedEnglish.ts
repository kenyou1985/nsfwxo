/**
 * Forced-theme H3 narrative builder — V12 global scene/POV/position profiles
 * (V12: single-man themes get the forced blowjob block; the final carry is a
 *  suspended REAR-entry carry with her back to his chest; its POV shot is the
 *  woman's own eyes looking down at her own breasts/belly/thighs; standing men
 *  rest one hand on her head and the other on their own hip and never grip or
 *  stroke their own penis; the male closing line rides the low-angle visible
 *  penetration shot; the climax shot is a front close-up of her ecstatic face
 *  with the thrusting penetration visible; the waiting man only rests a hand on
 *  his hip and never strokes himself; female POV sees only her own body.)
 *   chain30 / 120s / 22 shots / [5,8,4,5] segments (Chain 30s clips)
 *   pika15  / 60s  / 15 shots / [3,5,3,4]
 *   pika15  / 120s / 26 shots / [3,3,3,3,4,3,3,4]
 *   pika15  / 180s / 36 shots / [3] * 12
 * Pacing is explicit so the backend can segment and timestamp the exact same profile.
 */
import type { SequenceTheme, ThemeDuration } from './themeDurationEnglish';
import { englishThemeText } from './themeH3English';
import { getForcedThemeTags } from './forcedThemeLabels';

export type ForcedFirstFrameState = 'clothed' | 'partial' | 'nude' | 'unknown';
export type ForcedFirstFrameAct = 'facial' | 'penetration' | 'female_oral' | 'male_oral' | 'fingering' | 'none';
export type ForcedPace = 'chain30' | 'pika15';

export const FORCED_CHAIN30_WORKFLOW_ID = '2117221178451431425';
export function forcedPaceFromWorkflow(workflowId?: string): ForcedPace {
  return workflowId === FORCED_CHAIN30_WORKFLOW_ID ? 'chain30' : 'pika15';
}
export function forcedDurationForWorkflow(duration: ThemeDuration, workflowId?: string): ThemeDuration {
  if (forcedPaceFromWorkflow(workflowId) === 'chain30') return 120;
  if (duration <= 60) return 60;
  if (duration >= 180) return 180;
  return 120;
}
export function forcedPaceTag(pace: ForcedPace, shotCount: number): string {
  return `[H3_PACE:${pace}_${shotCount}]`;
}
export function forcedShotCountForWorkflow(duration: ThemeDuration, workflowId?: string): number {
  if (forcedPaceFromWorkflow(workflowId) === 'chain30') return 22;
  const d = forcedDurationForWorkflow(duration, workflowId);
  return d === 60 ? 15 : d === 180 ? 36 : 26;
}

const SHOT_COUNT: Record<ThemeDuration, number> = { 15: 6, 30: 9, 60: 15, 120: 26, 180: 36 };

const MULTI_MAN_TITLES = new Set([
  '地下车库迷药掳走', '私人会所轮奸之夜', '废弃仓库拘禁调教', '权贵酒局迷醉轮辱',
  '人妻债主私刑凌辱', '荒废疗养院禁锢', '地牢铁链轮奸', '审讯室暴力轮辱',
  '女保镖护送任务遭伏击', '女记者赌场暗访被围猎', '女法医夜班停尸房报复',
  '女消防员废墟搜救中埋伏', '女佣撞破黑帮交易被灭口', '女运动员更衣室迷药轮辱',
  '网约车迷昏劫持', '后巷拖拽强暴', '女列车员货运专列被劫持', '女战地记者边境审讯营',
  '女纹身师被仇家砸店报复', '女模特试衣间假导演迷奸', '女药剂师实验室试药调教',
  '女驯兽师马戏团铁笼囚调', '女黑客机房断网反制', '女谈判专家人质交换反被扣',
  '女潜水教练沉船残骸被围困', '女赛车手维修站被对手围堵', '女家教被权势家长下药胁迫',
  '女大副货轮叛变被囚轮辱', '女摄影师荒野外拍遭雇主围捕', '女登山向导暴雪木屋被劫持',
]);
// 单人清单不再写死：强制凌辱主题统一以 forcedThemeLabels.ts 的展示分类为唯一事实源。
const SINGLE_MAN_TITLES = new Set<string>();

export function isForcedTheme(theme: SequenceTheme, rawPrompts: string[]): boolean {
  const blob = [theme.title, theme.description, theme.scenario, ...rawPrompts.slice(0, 3)].join(' ');
  return theme.category === '强制凌辱' || /强暴|轮奸|迷奸|下药|迷醉|绑架|拘禁|轮辱|胁迫|强行|强迫|侵犯/.test(blob);
}

export function isForcedMultiMan(theme: SequenceTheme, _rawPrompts?: string[]): boolean {
  // 强制凌辱：与主题库卡片/筛选标签共用同一份名单，杜绝“卡片标多男一女、生成却按单男”的不一致。
  const uiTags = getForcedThemeTags(String((theme as any).id || ''), String(theme.category || ''));
  if (uiTags.length) {
    return uiTags.some((tag) => tag === '两男两女' || tag === '两男一女' || tag === '多男一女');
  }
  if (SINGLE_MAN_TITLES.has(theme.title)) return false;
  if (MULTI_MAN_TITLES.has(theme.title)) return true;
  if (theme.category === '多人派对') return true;
  const s = [theme.title, theme.description, theme.scenario].join(' ');
  const twoWomenOneMan = /(两名|两女|双女|两个女)/.test(s) && /一(?:名|个|位)?(?:成年)?男/.test(s);
  if (twoWomenOneMan) return false;
  return /轮奸|轮辱|轮暴|轮番|双男|两(?:名|个|位)?[^，。；]{0,10}男|多名|多人/.test(s);
}

/** Theme-specific opening setting, final confinement setting, surface and opening outfit. */
type ThemeVisual = { opening: string; final: string; surface: string; outfit: string };
const VISUALS: Record<string, ThemeVisual> = {
  '地下车库迷药掳走': { opening: 'a dim underground parking garage beside a parked sedan', final: 'a windowless soundproofed basement', surface: 'the thin mattress on the basement floor', outfit: 'a tailored black office blazer, white blouse, black pencil skirt, sheer stockings and black high heels' },
  '私人会所轮奸之夜': { opening: 'the velvet-walled corridor of a private members club at night', final: 'the locked private room of the club', surface: 'the red velvet sofa', outfit: 'an elegant black evening dress, pearl necklace and high heels' },
  '废弃仓库拘禁调教': { opening: 'a derelict loading yard outside an abandoned warehouse', final: 'the derelict warehouse', surface: 'the stained bare mattress inside', outfit: 'a worn dark jacket, grey T-shirt, black jeans and scuffed boots' },
  '网约车迷昏劫持': { opening: 'the back seat of a moving ride-hailing sedan', final: 'a rural house cellar', surface: 'the old mattress beside the cellar stairs', outfit: 'a fitted black coat over a white blouse, dark trousers and ankle boots' },
  '权贵酒局迷醉轮辱': { opening: 'the chandelier-lit corridor of a private villa', final: 'the locked private dining room in the villa', surface: 'the long polished dining table', outfit: 'a floor-length black evening gown, pearl necklace and high heels' },
  '人妻债主私刑凌辱': { opening: 'the shuttered storefront of a loan office at night', final: 'the cramped underground loan-shark office', surface: 'the heavy wooden desk', outfit: 'a cashmere cardigan over a satin blouse, fitted midi skirt and low heels' },
  '荒废疗养院禁锢': { opening: 'a debris-strewn corridor of an abandoned sanatorium', final: 'the abandoned sanatorium ward', surface: 'the rusted iron hospital bed', outfit: 'a thin beige trench coat over a white blouse, dark trousers and worn shoes' },
  '后巷拖拽强暴': { opening: 'the rain-wet back alley behind a bar', final: 'the blind corner at the dead end of the back alley beside stacked crates', surface: 'the wet ground beside the crates', outfit: 'a black leather jacket, short dark dress, ripped tights and ankle boots' },
  '地牢铁链轮奸': { opening: 'the dim stone cellar passage of a private manor', final: 'the private manor stone dungeon', surface: 'the threadbare mattress on the dungeon floor', outfit: 'a black velvet gown and high heels' },
  '审讯室暴力轮辱': { opening: 'the long fluorescent-lit corridor of a private holding facility', final: 'the private concrete interrogation room', surface: 'the steel table', outfit: 'a fitted dark blazer, grey shirt, narrow skirt and ankle boots' },
  '女保镖护送任务遭伏击': { opening: 'the lantern-lit cargo dock at the harbor at night', final: 'the cargo dock warehouse by the harbor', surface: 'the stacked wooden shipping crates', outfit: 'a black tactical blazer, fitted black tank top, cargo trousers and combat boots' },
  '女记者赌场暗访被围猎': { opening: 'the neon-lit casino floor at night', final: 'the VIP room of the casino', surface: 'the green felt gambling table', outfit: 'a sequined black cocktail dress, press lanyard and high heels' },
  '女法医夜班停尸房报复': { opening: 'a cold tiled corridor outside the hospital morgue', final: 'the hospital night-shift morgue', surface: 'the stainless-steel autopsy table', outfit: 'a white lab coat over navy scrubs and surgical clogs' },
  '女消防员废墟搜救中埋伏': { opening: 'a smoke-blackened street outside a collapsed building ruin', final: 'a collapsed building ruin after a fire', surface: 'the dusty floor beside the rubble', outfit: 'a soot-stained firefighter turnout coat over dark trousers and heavy boots' },
  '女佣撞破黑帮交易被灭口': { opening: 'the grand marble corridor of a private villa', final: 'the private villa wine cellar', surface: 'the heavy oak tasting table', outfit: 'a black maid dress with a white frilled apron, white collar and black shoes' },
  '女运动员更衣室迷药轮辱': { opening: 'the tiled corridor of a team locker room after hours', final: 'the locked team locker room', surface: 'the wooden locker-room bench', outfit: 'a dark team tracksuit over a navy sports jersey, shorts and athletic sneakers' },
  '女列车员货运专列被劫持': { opening: 'a rattling aisle inside a moving freight train', final: 'a locked freight train car', surface: 'the wooden cargo pallet', outfit: 'a fitted navy railway crew uniform, white shirt, pencil skirt, black stockings and low heels' },
  '女战地记者边境审讯营': { opening: 'a muddy dusk road through a border outpost', final: 'a border interrogation camp tent', surface: 'the folding metal cot', outfit: 'a khaki field jacket, black turtleneck, cargo trousers and dusty combat boots' },
  '女纹身师被仇家砸店报复': { opening: 'the front counter of a closed tattoo parlor at night', final: 'the closed tattoo parlor', surface: 'the padded tattoo chair', outfit: 'a sleeveless black band T-shirt, ripped black jeans and heavy boots' },
  '女模特试衣间假导演迷奸': { opening: 'a brightly lit backstage corridor at a fashion show', final: 'a fashion show fitting room', surface: 'the fitting-room benches', outfit: 'a satin slip dress, an oversized modelling trench coat and stiletto heels' },
  '女药剂师实验室试药调教': { opening: 'a sterile corridor outside a locked laboratory', final: 'the locked pharmaceutical laboratory', surface: 'the stainless-steel lab bench', outfit: 'a white laboratory coat over a dark blouse, pencil skirt and low heels' },
  '女驯兽师马戏团铁笼囚调': { opening: 'the crowded aisle behind the circus big top', final: 'a circus cage behind the big top', surface: 'the straw-covered cage floor', outfit: 'a red ringmaster tailcoat over a black corset, fishnet tights and black boots' },
  '女黑客机房断网反制': { opening: 'a humming corridor of a data center server room', final: 'the locked server room in the data center', surface: 'the cold server room floor', outfit: 'a black hoodie, dark cargo trousers and sneakers' },
  '女谈判专家人质交换反被扣': { opening: 'an empty elevator lobby outside a closed function room', final: 'an abandoned hotel meeting room', surface: 'the long conference table', outfit: 'a tailored charcoal pantsuit, white silk blouse and low heels' },
  '女潜水教练沉船残骸被围困': { opening: 'the deck of a small dive boat above a wreck site', final: 'a sunken shipwreck cabin underwater', surface: 'the tilted cabin floor', outfit: 'a black shorty wetsuit' },
  '女赛车手维修站被对手围堵': { opening: 'the sunlit paddock lane of a desert race pit garage', final: 'the desert race pit garage', surface: 'the hood of the race car', outfit: 'a zipped black-and-red racing suit and racing boots' },
  '女家教被权势家长下药胁迫': { opening: 'the front hallway of a wealthy family mansion', final: 'the private study of the wealthy family mansion', surface: 'the leather study sofa', outfit: 'a neat cream blouse, pleated navy skirt, thin cardigan and flat shoes' },
  '女大副货轮叛变被囚轮辱': { opening: 'the steel corridor and deck-side passage of a freighter', final: 'the cargo hold of the freighter', surface: 'the wooden cargo crate', outfit: 'a navy officer uniform, white shirt, fitted navy skirt, dark stockings and low heels' },
  '女摄影师荒野外拍遭雇主围捕': { opening: 'an abandoned quarry at dusk', final: 'the abandoned quarry at dusk', surface: 'the flat rock ledge', outfit: 'a khaki utility vest over a black tee, fitted cargo trousers and hiking boots' },
  '女登山向导暴雪木屋被劫持': { opening: 'a snowy trail in a mountain storm near a cabin', final: 'the snowbound mountain cabin', surface: 'the wooden cabin bed', outfit: 'a red thermal jacket, zip-neck thermal trousers and heavy snow boots' },
  '地下电梯': { opening: 'a dim cramped underground elevator car of an apartment building at night', final: 'a dim cramped underground elevator car of an apartment building at night', surface: 'the elevator floor', outfit: 'a dark tailored commuter jacket over a white blouse, a fitted pencil skirt and low heels' },
};

function visualsFor(theme: SequenceTheme): ThemeVisual {
  const hit = VISUALS[theme.title];
  if (hit) return hit;
  const raw = [theme.scenario, theme.description].join(' ');
  const en = englishThemeText(theme.scenario || theme.description || '');
  // Legacy forced themes store their scene and outfit in the translated scenario.
  let loc = '';
  const lm = /(?:Location|Scene):\s*([^.;]+)/i.exec(en);
  if (lm) loc = lm[1].trim().toLowerCase();
  if (!loc) {
    const blob = [theme.title, raw].join(' ');
    if (/监狱|牢房|prison|jail/i.test(blob)) loc = 'a dim prison cell';
    else if (/战场|俘虏|battlefield/i.test(blob)) loc = 'a dim prisoner-of-war tent';
    else if (/角斗|colosseum/i.test(blob)) loc = 'a torch-lit stone chamber of the Roman arena';
    else if (/审讯|interrogat/i.test(blob)) loc = 'a dim concrete interrogation room';
    else if (/缚灵|temple/i.test(blob)) loc = 'a candle-lit temple chamber';
    else if (/教堂|church/i.test(blob)) loc = 'a dim church chamber';
    else if (/电梯|elevator/i.test(blob)) loc = 'a dim cramped underground elevator at night';
    // 公区/特殊场景必须先于“公寓/酒店”泛匹配：否则“公寓楼梯间”“酒店走廊”会被误配成客厅或客房。
    else if (/楼梯|stairwell/i.test((theme.title || '') + ' ' + blob)) loc = 'a dim empty stairwell at night';
    else if (/烂尾楼|未完工|unfinished building/i.test(blob)) loc = 'a dim unfinished concrete building at night';
    else if (/消防通道|消防梯|fire exit/i.test(blob)) loc = 'a dim concrete fire-exit stairwell at night';
    else if (/通道|天桥|tunnel|underpass/i.test(blob)) loc = 'a dim empty pedestrian underpass at night';
    else if (/货轮|底舱|freighter|cargo hold|ship hold/i.test(blob)) loc = 'the dim bottom cargo hold of a freighter at night';
    else if (/游艇|yacht/i.test(blob)) loc = 'a dim private yacht cabin at night';
    else if (/飞机|plane|jet/i.test(blob)) loc = 'a dim private jet cabin at high altitude';
    else if (/木屋|cabin/i.test(blob)) loc = 'a dim wooden cabin in the mountains at night';
    else if (/露营|帐篷|tent/i.test(blob)) loc = 'a dim campsite tent on a rainy night';
    else if (/货车|卡车|truck/i.test(blob)) loc = 'the cargo hold of a moving box truck at night';
    else if (/影院|影厅|cinema|screening/i.test(blob)) loc = 'a dim private cinema screening room at night';
    else if (/展厅|画廊|gallery/i.test(blob)) loc = 'a dim closed art gallery at night';
    else if (/洗衣房|laundry/i.test(blob)) loc = 'a dim self-service laundry room at night';
    else if (/医院|医务|hospital|clinic/i.test(blob)) loc = 'a dim hospital ward at night';
    else if (/教室|classroom/i.test(blob)) loc = 'a dim abandoned classroom at night';
    else if (/书店|bookshop|bookstore/i.test(blob)) loc = 'a dim closed antiquarian bookshop at night';
    else if (/监控室|security room/i.test(blob)) loc = 'a dim security monitor room at night';
    else if (/直播间|live stream|streamer/i.test(blob)) loc = 'a dim live-streamer backstage room at night';
    else if (/化妆间|dressing room/i.test(blob)) loc = 'a dim theatre dressing room at night';
    else if (/拳馆|拳击|boxing|fight club/i.test(blob)) loc = 'a dim underground boxing gym at night';
    else if (/录音棚|recording studio/i.test(blob)) loc = 'a dim recording studio at night';
    else if (/桑拿|sauna/i.test(blob)) loc = 'a dim sauna room at night';
    else if (/按摩|massage/i.test(blob)) loc = 'a dim massage room at night';
    else if (/保洁|housekeep/i.test(blob)) loc = 'a dim hotel housekeeping service room at night';
    else if (/酒店|宾馆|hotel/i.test(blob)) loc = 'a dim hotel room at night';
    else if (/公寓|客厅|apartment|living room/i.test(blob)) loc = 'a modern private apartment living room';
    else if (/办公室|office/i.test(blob)) loc = 'a modern high-rise executive office at night';
    else if (/仓库|warehouse/i.test(blob)) loc = 'a dim abandoned warehouse';
    else if (/地下车库|停车场|parking/i.test(blob)) loc = 'a dim underground parking garage';
    else if (/地铁|电车|公交|列车|tram|bus|train/i.test(blob)) loc = 'a dim moving passenger carriage at night';
    else if (/泳池|游泳|pool/i.test(blob)) loc = 'a dim indoor swimming-pool changing room';
    else if (/图书馆|library/i.test(blob)) loc = 'a dim closed library between the bookshelves';
    else if (/健身房|gym/i.test(blob)) loc = 'a dim closed gym';
    else if (/电梯|elevator/i.test(blob)) loc = 'a dim cramped elevator at night';
    else if (/走廊|楼道|corridor|hallway/i.test(blob)) loc = 'a dim empty corridor at night';
    // 公厕/卫生间要先于“公园”判定：如“公园公共男厕隔间”不能被当成公园角落。
    else if (/卫生间|淋浴|更衣|男厕|女厕|公厕|厕所|隔间|toilet|restroom|bathroom|locker/i.test(blob)) loc = 'a dim tiled restroom at night';
    else if (/巷|街头|公园|海边|天台|alley|street|park|seaside|rooftop/i.test(blob)) loc = 'a dim secluded corner at night';
    else if (/树林|郊外|forest/i.test(blob)) loc = 'a dark secluded clearing in the woods at dusk';
    else if (/卫生间|淋浴|更衣|restroom|bathroom|locker/i.test(blob)) loc = 'a dim tiled restroom at night';
    else loc = 'a dim locked private room at night';
  }
  // keep legacy location concise: first comma-clause is the place, the rest are dressing details
  const shortLoc = loc.split(',')[0].trim() || loc;
  const finalLoc = /alley|street|park|road|dock|harbor|outdoor|outdoors|woods|forest|seaside|beach|rooftop|quarry|clearing/i.test(shortLoc) ? shortLoc : shortLoc;
  let outfit = '';
  const om = /(?:Wardrobe|Clothing):[^;.]*?(?:wearing|wears|wear|dressed in|in)\s+([^;.]+)/i.exec(en);
  if (om) outfit = om[1].replace(/\b(?:short|long|fitted)?\s*$/, '').trim();
  if (!outfit) {
    const cm = /女性穿([^；。;]+)/.exec(raw);
    if (cm) outfit = englishThemeText('女性穿' + cm[1]).replace(/^.*?wearing\s+/i, '').replace(/[。.]$/, '').trim().toLowerCase();
  }
  if (!outfit || /^short$/i.test(outfit)) outfit = 'a fitted dark top, a short skirt and heels';
  let surface = 'the bare floor';
  if (/电梯|elevator/i.test(raw + ' ' + en)) surface = 'the elevator floor';
  else if (/bed|bedroom|hotel|sofa|apartment|公寓|客房/i.test(raw + ' ' + en)) surface = /sofa|客厅|living room/i.test(raw + en) ? 'the leather sofa' : 'the bed';
  else if (/desk|office|办公室|审讯|table|书桌/i.test(raw + ' ' + en)) surface = 'the desk';
  else if (/cabin|木屋/i.test(raw)) surface = 'the wooden cabin bed';
  else if (/roof|天台|rooftop/i.test(raw + en)) surface = 'the bare rooftop floor';
  else if (/car|vehicle|sedan|轿车|出租车/i.test(raw + ' ' + en)) surface = 'the back seat';
  else if (/warehouse|仓库|prison|jail|cell|监狱|tunnel|hallway|巷|alley|ground|floor/i.test(raw + ' ' + en)) surface = 'the bare floor';
  else if (/grass|树林|forest|公园|park|outdoor/i.test(raw + ' ' + en)) surface = 'the damp ground';
  return { opening: shortLoc, final: finalLoc, surface, outfit };
}

export function forcedSettingEn(theme: SequenceTheme): string {
  return visualsFor(theme).final;
}

/** Theme-specific opening setting (where the fully dressed prologue takes place, before the single carry). */
export function forcedOpeningEn(theme: SequenceTheme): string {
  return visualsFor(theme).opening;
}

type Pose = 'missionary' | 'doggy' | 'cowgirl' | 'standingRear' | 'liftedLeg' | 'reverseCowgirl' | 'standingCarry' | 'pileDriver';
type ShotMode = 'normal' | 'pov' | 'close' | 'lowAngle';

interface ForcedCtx {
  theme: SequenceTheme;
  total: number;
  duration: ThemeDuration;
  multi: boolean;
  opening: string;
  setting: string;
  surface: string;
  outfit: string;
}

type ShotSpec =
  | { kind: 'establish' | 'chase' | 'threat' | 'beg' | 'slap' | 'chokeCarry' | 'violence' | 'carry' | 'undress' | 'aftermath' | 'dualFinish' | 'finish' }
  | { kind: 'awaitDressed' }
  | { kind: 'undressAfter'; part: 0 | 1 }
  | { kind: 'fleeChaseCatch' | 'threatBegSlap' | 'chokeCarryUndress' }
  | { kind: 'completeOpening' | 'completeOpeningDressed' | 'standingCarryClimaxEnding' }
  | { kind: 'dressedHold'; variant: number }
  | { kind: 'relayDoggy'; variant: number }
  | { kind: 'standingWallLift'; man: 0 | 1; variant: number }
  | { kind: 'ending'; part?: 0 | 1 | 2 }
  | { kind: 'insert'; pose: Pose; man: 0 | 1; variant: number; mode: ShotMode }
  | { kind: 'blowjob'; man: 0; mode: 'normal' | 'pov' | 'close'; variant: number }
  | { kind: 'cowgirlOral'; bottom: 0 | 1; mode: ShotMode; variant: number }
  | { kind: 'doggyOral'; rear: 0 | 1; mouth: 0 | 1; mode: 'normal' | 'pov' | 'close'; variant: number }
  | { kind: 'foreplay'; stage: 'lick' | 'finger'; mode: 'close' | 'normal' | 'close'; man: 0 | 1; variant: number };

function buildCtx(theme: SequenceTheme, total: number, duration: ThemeDuration, multi?: boolean): ForcedCtx {
  const v = visualsFor(theme);
  return {
    theme, total, duration,
    multi: typeof multi === 'boolean' ? multi : isForcedMultiMan(theme),
    opening: v.opening, setting: v.final, surface: v.surface, outfit: v.outfit,
  };
}

function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }
function man(ctx: ForcedCtx, idx: 0 | 1): string {
  return ctx.multi ? (idx === 0 ? 'the Black man' : 'the white man') : 'the man';
}

// ---------- story / staging shots (compact, fully dressed until undress) ----------
const MAN_OUTFIT = 'black long-sleeve tactical shirts, black cargo trousers and heavy boots';
// 每次多人镜头都重复一次“演员锁定”。Pika / H3 没有上传两位男主的参考图，只能靠文本锁定；
// 只在顶部 subject_definitions 写一次不够，脱衣镜头仍会把黑人男生成第二个白人男。
const CAST_LOCK = 'CAST LOCK — exact headcount: this film contains exactly three people: Subject 1 (the one adult woman), Subject 2 (ONE dark-skinned Black man with deep dark-brown skin, short black buzz cut and full beard) and Subject 3 (ONE fair-skinned white man with short dark-blond hair and clean-shaven face). Each person appears exactly once in the whole shot. In frame there are never more than three people: never a fourth person, no extra man, no extra woman, never two Black men, never two white men, never a clone, twin, duplicate, reflection, mirror copy or lookalike of either man. When both men are in frame there is exactly one Black man on one side and exactly one white man on the side where the shot places him. Do not draw any additional male figure from the reference pictures. If a POV actor is the camera, only the other man may appear as a separate visible person. If a shot shows three men or two men of the same skin tone, that shot is invalid.';

function establishShot(ctx: ForcedCtx): string {
  return `Static medium-wide shot, ${ctx.opening}. <Picture 1>, an adult woman in ${ctx.outfit}, walks alone, then spots ${ctx.multi ? 'two men' : 'a man'} stepping out of the shadows ahead. Her face floods with fear, she spins around and starts running away. Her face and full outfit are clearly visible.`;
}

function chaseShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Dynamic medium tracking shot, ${ctx.opening}. <Picture 1> sprints away in ${ctx.outfit}; ${man(ctx, 0)} and ${man(ctx, 1)} sprint after her, close the distance in seconds, catch her by both arms and haul her to a stop in the middle of ${ctx.opening}. All three are fully dressed; the men wear ${MAN_OUTFIT}.`
    : `Dynamic medium tracking shot, ${ctx.opening}. <Picture 1> sprints away in ${ctx.outfit}; ${man(ctx, 0)} sprints after her, closes the distance in seconds, catches her by the arm and hauls her to a stop in the middle of ${ctx.opening}. Both are fully dressed; he wears ${MAN_OUTFIT}.`;
}

function threatShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Static medium shot, ${ctx.opening}. ${cap(man(ctx, 0))} grips <Picture 1>'s upper arm and pulls her close inside ${ctx.opening}, leaning close with a cold stare while ${man(ctx, 1)} looms at her other side. The men speak low, menacing threats; she trembles, shrinks back and shakes her head. All three are fully dressed.`
    : `Static medium shot, ${ctx.opening}. ${cap(man(ctx, 0))} grips <Picture 1>'s upper arm and pulls her close inside ${ctx.opening}, leaning close with a cold stare and speaking low, menacing threats. She trembles, shrinks back and shakes her head. Both are fully dressed.`;
}

function begShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Static medium shot, ${ctx.opening}. <Picture 1> sinks to her knees on the ground in ${ctx.opening} between the two men, tear-streaked and shaking. She clasps her hands together in front of her chest, looks up at them and pleads in a broken voice. ${cap(man(ctx, 0))} and ${man(ctx, 1)} stand over her, both fully dressed.`
    : `Static medium shot, ${ctx.opening}. <Picture 1> sinks to her knees on the ground in ${ctx.opening}, tear-streaked and shaking. She clasps her hands together in front of her chest, looks up at him and pleads in a broken voice. ${cap(man(ctx, 0))} stands over her, fully dressed.`;
}

function slapShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Static medium shot, ${ctx.opening}. <Picture 1> kneels begging with tears on her cheeks. ${cap(man(ctx, 1))} swings his open palm and slaps her hard across the face once; her head snaps sideways and she cries out, recoiling as the impact reddens her cheek. ${cap(man(ctx, 0))} watches beside her. All three remain fully dressed.`
    : `Static medium shot, ${ctx.opening}. <Picture 1> kneels begging with tears on her cheeks. ${cap(man(ctx, 0))} swings his open palm and slaps her hard across the face once; her head snaps sideways and she cries out, recoiling as the impact reddens her cheek. Both remain fully dressed.`;
}

function chokeCarryShot(ctx: ForcedCtx): string {
  const same = ctx.opening.trim().toLowerCase() === ctx.setting.trim().toLowerCase();
  const place = same
    ? `in ${ctx.setting}, carrying her a short distance across the same space`
    : `from ${ctx.opening} into ${ctx.setting}`;
  return ctx.multi
    ? `Static medium tracking shot, ${ctx.opening}. ${cap(man(ctx, 0))} steps behind kneeling <Picture 1>, clamps one hand around her throat and squeezes and lifts until she chokes and goes completely limp. Still gripping her throat, he hauls her up, swings her limp body over his shoulder and carries her once ${place}; ${man(ctx, 1)} follows beside them. He lays her down on ${ctx.surface}. All three stay fully dressed and nobody carries or drags her a second time.`
    : `Static medium tracking shot, ${ctx.opening}. ${cap(man(ctx, 0))} steps behind kneeling <Picture 1>, clamps one hand around her throat and squeezes and lifts until she chokes and goes completely limp. He hauls her limp body over his shoulder and carries her once ${place}, then lays her down on ${ctx.surface}. Both stay fully dressed and nobody carries or drags her a second time.`;
}

function fleeChaseCatchShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Static-to-tracking medium-wide shot, ${ctx.opening}. <Picture 1>, an adult woman in ${ctx.outfit}, walks alone; two unmistakably different men in ${MAN_OUTFIT} step out of the shadows ahead: the dark-skinned Black man with a short buzz cut and full beard, and the fair-skinned white man with short dark-blond hair and a clean-shaven face. She spins around and sprints away; the Black man and the white man immediately sprint after her, close the distance in seconds, catch her by both arms and haul her to a stop in the middle of ${ctx.opening}. All three are fully dressed.`
    : `Static-to-tracking medium-wide shot, ${ctx.opening}. <Picture 1>, an adult woman in ${ctx.outfit}, walks alone; the man in ${MAN_OUTFIT} steps out of the shadows ahead. She spins around and sprints away; he immediately sprints after her, closes the distance in seconds, catches her by the arm and hauls her to a stop in the middle of ${ctx.opening}. Both are fully dressed.`;
}

function threatBegSlapShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Static medium shot, ${ctx.opening}. ${cap(man(ctx, 0))} grips <Picture 1>'s upper arm and pulls her close inside ${ctx.opening}, leaning close with a cold stare and a low menacing threat while ${man(ctx, 1)} looms at her other side. Trembling, <Picture 1> sinks to her knees between them, clasps her hands and pleads through tears. ${cap(man(ctx, 1))} immediately swings his open palm and slaps her hard across the cheek once; her head snaps sideways and she cries out. All three remain fully dressed.`
    : `Static medium shot, ${ctx.opening}. ${cap(man(ctx, 0))} grips <Picture 1>'s upper arm and pulls her close inside ${ctx.opening}, leaning close with a cold stare and a low menacing threat. Trembling, <Picture 1> sinks to her knees, clasps her hands and pleads through tears. He immediately swings his open palm and slaps her hard across the cheek once; her head snaps sideways and she cries out. Both remain fully dressed.`;
}

function chokeCarryUndressShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Continuous medium tracking shot, ${ctx.opening} into ${ctx.setting}. The dark-skinned Black man (Subject 2, tall muscular, short black buzz cut, full beard) steps behind kneeling <Picture 1>, clamps one hand around her throat and squeezes until she chokes and goes completely limp. He swings her limp body over his shoulder and carries her from ${ctx.opening} into ${ctx.setting} while the fair-skinned white man (Subject 3, tall muscular, short dark-blond hair, clean-shaven) follows them inside; the Black man lays her on ${ctx.surface}. Standing over her, the Black man and the white man immediately tear off all her clothes and strip off their own shirts and trousers until all three are completely nude. Throughout the undressing and after it, the two men stay two unmistakably different people: one Black man with deep dark-brown skin, short black hair and a beard, and one white man with fair skin, short dark-blond hair and no beard; each man appears exactly once, never clones or twins, never two white men and never two Black men. All three are fully dressed at the start of this shot and completely nude by the end. This is the only carry and the only undressing in the entire film.`
    : `Continuous medium tracking shot, ${ctx.opening} into ${ctx.setting}. ${cap(man(ctx, 0))} steps behind kneeling <Picture 1>, clamps one hand around her throat and squeezes until she chokes and goes completely limp. He swings her limp body over his shoulder and carries her from ${ctx.opening} into ${ctx.setting}, then lays her on ${ctx.surface}. Standing over her, he immediately tears off all her clothes and strips off his own shirt and trousers until both are completely nude. Both are fully dressed at the start of this shot and completely nude by the end. This is the only carry and the only undressing in the entire film.`;
}

function endingShot(ctx: ForcedCtx): string {
  const beats = ctx.total >= 24 ? 3 : 2;
  return ctx.multi
    ? `Static medium shot, ${ctx.setting}, ending beat 1 of ${beats}. The dark-skinned Black man (Subject 2) and the fair-skinned white man (Subject 3) — two clearly different men, one Black and one white, each appearing exactly once — remain exactly in place, standing nude over <Picture 1>. The Black man points a threatening finger toward her face and growls a final warning while the white man glares beside him. <Picture 1> kneels on ${ctx.surface}, naked and trembling, arms wrapped around her breasts, semen leaking from her mouth and thighs, tears streaming as she sobs and nods. No further sexual activity; nobody touches her; hold this quiet threatening confrontation.`
    : `Static medium shot, ${ctx.setting}, ending beat 1 of ${beats}. The man remains exactly in place, standing nude over <Picture 1>, growling a final warning while pointing toward her face. <Picture 1> kneels on ${ctx.surface}, naked and trembling, arms wrapped around her breasts, semen leaking from her thighs, tears streaming as she sobs and nods. No further sexual activity; nobody touches her; hold this quiet threatening confrontation.`;
}

function endingVariantShot(ctx: ForcedCtx, part: 0 | 1 | 2): string {
  if (part === 0) return endingShot(ctx);
  const beats = ctx.total >= 24 ? 3 : 2;
  if (part === 1) {
    return ctx.multi
      ? `Static medium-close shot, ${ctx.setting}, ending beat 2 of ${beats}. The dark-skinned Black man (Subject 2) and the fair-skinned white man (Subject 3) stay rooted exactly where they stand, still nude over kneeling <Picture 1>; one is Black and one is white, two different faces and bodies, never the same man twice. The Black man leans down slightly and jabs one accusing finger toward her face, jaw tight, and snarls one final warning; the white man glares at her from beside him. <Picture 1> flinches, shoulders shaking, arms wrapped around her breasts, semen on her chin and thighs, tears streaming as she sobs an apology. Nobody moves from their place and nobody touches her. No further sexual activity.`
      : `Static medium-close shot, ${ctx.setting}, ending beat 2 of ${beats}. The man stays rooted exactly where he stands, still nude over kneeling <Picture 1>. He leans down slightly and jabs one accusing finger toward her face, jaw tight, and snarls one final warning. <Picture 1> flinches, shoulders shaking, arms wrapped around her breasts, semen on her chin and thighs, tears streaming as she sobs an apology. Nobody moves from their place and nobody touches her. No further sexual activity.`;
  }
  return ctx.multi
    ? `Static medium-wide shot, ${ctx.setting}, ending beat 3 of 3, final hold. The dark-skinned Black man (Subject 2) and the fair-skinned white man (Subject 3) stand motionless in place, completely nude, glaring down at <Picture 1>; one Black man on one side and one white man on the other, never duplicated. She kneels on ${ctx.surface}, arms wrapped around her breasts, semen leaking down her chin and thighs, tears still streaming as her aching sobs quiet to sniffles and her head lowers; she nods weakly. Hold this quiet threatening tableau unchanged to the last frame. No further sexual activity, no touching, no penetration.`
    : `Static medium-wide shot, ${ctx.setting}, ending beat 3 of 3, final hold. The man stands motionless in place, completely nude, glaring down at <Picture 1>. She kneels on ${ctx.surface}, arms wrapped around her breasts, semen leaking down her chin and thighs, tears still streaming as her aching sobs quiet to sniffles and her head lowers; she nods weakly. Hold this quiet threatening tableau unchanged to the last frame. No further sexual activity, no touching, no penetration.`;
}

function undressShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Static medium shot, ${ctx.setting}. <Picture 1> lies on ${ctx.surface} and stirs. The dark-skinned Black man (Subject 2) and the fair-skinned white man (Subject 3) — one Black man and one white man, two different men, each appearing exactly once — stand over her, tear off her clothes and strip off their own shirts and trousers until all three are completely naked. She struggles and covers her breasts. All three are fully nude by the end of this shot.`
    : `Static medium shot, ${ctx.setting}. <Picture 1> lies on ${ctx.surface} and stirs. The man stands over her, tears off her clothes and strips off his shirt and trousers until both are completely naked. She struggles and covers her breasts. Both are fully nude by the end of this shot.`;
}

// 独立脱衣段的第 5、6 个镜（前一个镜已经完成唯一一次脱衣；这里只保持裸体状态，绝不出现任何衣物/脱衣措辞）。
function undressAfterShot(ctx: ForcedCtx, part: 0 | 1): string {
  if (!ctx.multi) {
    return part === 0
      ? `Static close-up, ${ctx.setting}. Naked <Picture 1> lies on ${ctx.surface}, her bare breasts and thighs catching the light, the man already completely nude above her. Both are completely nude and stay completely nude.`
      : `Static medium shot, ${ctx.setting}. Both are already completely nude on ${ctx.surface}: the man caresses <Picture 1>'s bare thighs while she trembles and covers her breasts. No penetration yet; both remain completely nude through the last frame.`;
  }
  return part === 0
    ? `Static close-up, ${ctx.setting}. Naked <Picture 1> lies on ${ctx.surface}, her bare breasts and thighs catching the light. Above her stand the dark-skinned Black man (Subject 2) and the fair-skinned white man (Subject 3), already completely nude — one Black man and one white man, two different faces and bodies, each appearing exactly once, never two copies of the same man. All three are completely nude and stay completely nude.`
    : `Static medium shot, ${ctx.setting}. All three are already completely nude on ${ctx.surface}: the dark-skinned Black man (Subject 2) strokes his erection while the fair-skinned white man (Subject 3) caresses <Picture 1>'s bare thighs; she trembles and covers her breasts. No penetration yet; the two unmistakably different men — one Black, one white, never the same man twice — stay completely nude through the last frame.`;
}

// Chain30 开场段的纯“已就绪但未脱衣”收尾镜：不含 undress/strip/nude/naked 等词，
// 让 WARDROBE LOCK 把这个 30 秒段整体锁在“全员穿着衣服”，避免模型提前跳到脱衣。
function awaitDressedShot(ctx: ForcedCtx): string {
  if (!ctx.multi) {
    return `Static medium close shot, ${ctx.setting}. <Picture 1> lies trembling on ${ctx.surface}, still fully dressed in ${ctx.outfit}. The man stands over her, still fully dressed in his black long-sleeve shirt, cargo trousers and boots, watching her. Everyone stays fully dressed through the last frame; nothing is removed.`;
  }
  return `Static medium close shot, ${ctx.setting}. <Picture 1> lies trembling on ${ctx.surface}, still fully dressed in ${ctx.outfit}. The dark-skinned Black man and the fair-skinned white man stand over her, both still fully dressed in black long-sleeve shirts, cargo trousers and boots, watching her and catching their breath. Everyone stays fully dressed through the last frame; nothing is removed.`;
}

function violenceShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Static medium shot, ${ctx.opening}. <Picture 1> turns to run; the men corner her. ${cap(man(ctx, 0))} punches her twice, then locks a choke around her neck from behind while ${man(ctx, 1)} pins her arms. She struggles, then goes limp and collapses to the ground. All three remain fully dressed.`
    : `Static medium shot, ${ctx.opening}. <Picture 1> turns to run; ${man(ctx, 0)} corners her. He punches her twice, then locks a choke around her neck from behind. She struggles, goes limp and collapses to the ground. Both remain fully dressed.`;
}

function carryShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Static medium tracking shot, ${ctx.opening} into ${ctx.setting}. ${cap(man(ctx, 0))} lifts her limp body once onto his shoulder and carries her from ${ctx.opening} into ${ctx.setting} while ${man(ctx, 1)} follows them inside. He lays her down on ${ctx.surface}. All three stay fully dressed throughout this one continuous carry.`
    : `Static medium tracking shot, ${ctx.opening} into ${ctx.setting}. ${cap(man(ctx, 0))} lifts her limp body once onto his shoulder and carries her from ${ctx.opening} into ${ctx.setting}. He lays her down on ${ctx.surface}. Both stay fully dressed throughout this one continuous carry.`;
}

function aftermathShot(ctx: ForcedCtx): string {
  return ctx.multi
    ? `Static medium shot, ${ctx.setting}, quiet aftermath. The dark-skinned Black man (Subject 2) and the fair-skinned white man (Subject 3) are already fully dressed in dark shirts and trousers, standing over naked <Picture 1> kneeling on ${ctx.surface}. Semen streaks her face and drips down her thighs; she sobs softly, head bowed. The two different men turn and walk away; she stays alone in frame.`
    : `Static medium shot, ${ctx.setting}, quiet aftermath. The man is already fully dressed in a dark shirt and trousers, standing over naked <Picture 1> kneeling on ${ctx.surface}. Semen streaks her face and drips down her thighs; she sobs softly, head bowed. He turns and walks away; she stays alone in frame.`;
}

const POSE_LABEL: Record<Pose, string> = {
  missionary: 'missionary', doggy: 'doggy-style rear entry', cowgirl: 'cowgirl', standingRear: 'standing bent-over rear entry',
  liftedLeg: 'standing bent-over rear entry with one of her legs lifted high (raised-leg rear entry)', reverseCowgirl: 'reverse cowgirl', standingCarry: 'suspended rear-entry carry from behind with both hands cupping her thighs from underneath (her back pressed to his chest, facing away from him)',
  pileDriver: 'pile-driver position (打桩机姿势): she lies on her back with her hips lifted high and both legs folded back and spread wide, while his huge erect penis descends slowly straight down from above and slides all the way inside her wet vagina to the hilt in slow, heavy, controlled deep strokes',
};

function standingRearSupport(ctx: ForcedCtx): string {
  return `she braces both palms flat on a wall or a sturdy piece of furniture that is actually visible in ${ctx.setting} (never a wall or object that is not in the scene), or when nothing is within reach she rests both hands on her own thighs while arching her back and pushing her buttocks out`;
}

function poseMechanics(ctx: ForcedCtx, pose: Pose, who: string): string {
  const pic = '<Picture 1>';
  switch (pose) {
    case 'doggy': return `${pic} is on her hands and knees on ${ctx.surface}; ${who} kneels behind her, grips her hips and thrusts his erect penis into her vagina from behind.`;
    case 'cowgirl': return `${cap(who)} lies on his back on ${ctx.surface}; ${pic} straddles him facing him, his erect penis inside her vagina as she rides him upright.`;
    case 'standingRear': return `${pic} stays on her feet in ${ctx.setting} with her back toward ${who}, bent forward at the waist with her feet apart; ${standingRearSupport(ctx)}. ${cap(who)} stands directly behind her, grips her hips and thrusts his erect penis into her wet vagina from behind while the same position continues.`;
    case 'liftedLeg': return `${pic} stays in ${ctx.setting} with her back toward ${who}, bent forward at the waist; ${standingRearSupport(ctx)}. ${cap(who)} stands directly behind her and wraps one arm under one of her thighs, lifting that knee high and opening her leg wide at hip height while she balances on her other leg; he keeps his erect penis buried in her wet vagina from behind and continues deep thrusts in this raised-leg standing rear-entry pose for the entire shot. He does not withdraw or lower her leg.`;
    case 'standingCarry': return `${cap(who)} stands upright directly behind ${pic} in ${ctx.setting} and holds her completely off the floor in a suspended rear-entry carry from behind: ${pic} faces away from him with her back pressed against his chest, her arms reaching back and wrapping around his neck and shoulders, her breasts free and uncovered in full view, her legs lifted clear of the floor and flexed at the knees with her bare thighs spread wide. ${who} cups and supports her bare thighs from underneath with both hands — one hand under each thigh just above the back of her knee, his forearms staying below and beside her thighs, never crossing in front of her belly or the camera's view of her body and the penetration point — holding her whole weight high against his body; her feet dangle in the air, her legs do not wrap around his waist, his hands never hold her buttocks or waist. Neither of his hands ever grips, guides or touches his own penis. His thick erect penis enters her wet vagina from behind and below and drives up into her with hard deep upward strokes, bouncing her body against his chest and making her bare breasts bounce freely. She is passively lifted and rocked by his thrusts, she does not ride or thrust herself.`;
    case 'missionary': return `${pic} lies on her back on ${ctx.surface}; ${who} kneels between her spread thighs and thrusts his erect penis into her vagina from the front.`;
    case 'pileDriver': return `Strict first-person POV from ${who}'s own eyes looking steeply down in the pile-driver position (打桩机姿势): <Picture 1> lies flat on her back on ${ctx.surface}, shoulders and upper back pressed to ${ctx.surface}, hips lifted high, both legs folded back toward her chest with knees bent and spread wide apart. Only ${who}'s one huge, thick, erect penis enters the frame from the TOP center edge, hugely foreshortened and enormous in the foreground, and slowly sinks straight DOWN into her wet vagina. He lowers it with deliberate control until the whole thick shaft is buried all the way to the hilt and its base presses flush against her outer labia — no part of the shaft stays outside, no gap, no shallow tip-only poking. He holds the full-depth insertion, slowly draws back only halfway, then sinks the entire length to the hilt again in a slow, heavy, languid rhythm — no rapid jackhammering, no violent fast slamming, no quick short jabs. ${who}'s own face, head, hair, shoulders, chest, abs, torso, waist, hips, thighs, legs, hands and arms NEVER appear in frame — he is completely off-camera and disembodied, and no male hands touch her hips, thighs, buttocks or belly. Every full insertion makes her labia stretch around the thick base, her raised hips shift, her bare breasts sway and her mouth fall open in pleasure. Thick white viscous fluid visibly oozes and flows out of her filled vagina around the base of his thick shaft on every slow stroke, coating her labia and his shaft, stretching in creamy white strands and dripping down her buttocks onto ${ctx.surface}.`
    default: return `${cap(who)} lies on his back on ${ctx.surface}; ${pic} straddles him facing away toward his feet, riding his erect penis while he holds her hips.`;
  }
}

function closeMechanics(ctx: ForcedCtx, pose: Pose, who: string, variant: number): string {
  const fluid = variant % 2 === 0 ? 'clear fluid coats his shaft and her inner thighs' : 'white cream gathers around the base of his shaft';
  switch (pose) {
    case 'doggy': return `Extreme close-up from behind on ${who}'s hips and <Picture 1>'s bare buttocks. His thick erect penis slides deep into her wet vagina in doggy position; her flesh ripples with each stroke and ${fluid}.`;
    case 'cowgirl': return `Extreme close-up low between their hips in cowgirl position. <Picture 1> sinks down onto ${who}'s thick erect penis, her wet vagina stretching around his shaft as she rises and falls; her thighs flare beside him and ${fluid}.`;
    case 'standingRear': return `Extreme close-up from behind on their hips in ${ctx.setting}. <Picture 1> stays bent forward at the waist, ${standingRearSupport(ctx)}, while ${who} drives his thick erect penis into her wet vagina from behind with steady strokes; her lips cling to his shaft and ${fluid}. Both feet stay on the floor.`;
    case 'liftedLeg': return `Extreme close-up from behind and slightly below on their hips in ${ctx.setting}. <Picture 1> stays bent forward at the waist, ${standingRearSupport(ctx)}, one thigh lifted and held wide open high beside her hip by ${who}'s forearm hooked under her knee; her other foot stays planted on the floor while ${who} drives his thick erect penis into her wet vagina from behind in the same raised-leg standing rear-entry pose with steady deep strokes; her lips cling to his shaft and ${fluid}.`;
    case 'standingCarry': return `Extreme close-up from behind and slightly below on <Picture 1>'s bare buttocks, lifted spread thighs and the penetration point in the suspended rear-entry carry in ${ctx.setting}. ${who} stands upright directly behind her with her back pressed against his chest, her arms reaching back around his neck and shoulders, her feet dangling above the floor; both his hands cup the undersides of her bare thighs — one hand under each thigh just above the back of her knee — with his forearms staying below and beside her thighs and never crossing in front of the penetration; his thick erect penis slides in and out of her wet vagina from behind and below in full view; ${fluid}.`;
    case 'missionary': return `Extreme close-up at their joined hips in missionary position. ${who}'s thick erect penis slides deep into <Picture 1>'s wet vagina between her spread thighs; ${fluid}.`;
    case 'pileDriver': return `Extreme close-up at the joined genitals in pile-driver position (打桩机姿势), ${who} kneeling upright above <Picture 1>'s raised hips with her thighs folded back and spread wide. His thick erect penis descends straight down from above in slow, heavy, controlled strokes: it slides all the way down into her wet vagina until his entire thick shaft is buried to the hilt and its base sits flush against her stretched outer labia — nothing of the shaft remains visible outside, no gap and no half-insertion. He pauses deep, slowly withdraws only halfway, then sinks it all the way home again in the same slow deliberate rhythm — no rapid hammering and no violent fast slamming. Each full-depth insertion visibly stretches her lips around his thick base and pushes creamy white fluid out around the seal. Thick white viscous fluid visibly oozes and pours out of her filled vagina around the buried base of his shaft on each deep stroke, creamy white strands stretching between her open labia and his base, smearing over her inner thighs and dripping down onto ${ctx.surface}.`;
    default: return `Extreme close-up from behind in reverse cowgirl. <Picture 1>'s bare buttocks fill the foreground as ${who}'s thick erect penis slides into her wet vagina from below; ${fluid}.`;
  }
}

function insertionShot(ctx: ForcedCtx, spec: Extract<ShotSpec, { kind: 'insert' }>): string {
  const who = man(ctx, spec.man);
  const other = man(ctx, spec.man === 0 ? 1 : 0);
  if (spec.mode === 'lowAngle') {
    const fluid = spec.variant % 2 === 0 ? 'Clear fluid coats his shaft and her inner thighs.' : 'White cream gathers around the base of his shaft.';
    if (spec.pose === 'standingCarry') {
      return `Extreme low-angle close-up from near floor level tilted upward in ${ctx.setting} at the suspended rear-entry carry seen from behind her. ${ctx.multi ? `EXACTLY THREE people exist in ${ctx.setting}: <Picture 1>, ${cap(who)} who holds her up behind her, and ${cap(other)} — the other clearly different man, who stays apart at the side in the background watching; never a clone, never any extra man. ${cap(other)} stands one body-width aside, one hand resting on his own hip (arm akimbo) and the other hand hanging relaxed at his side; he never grips, holds, guides or strokes his own penis, and his arms stay at his sides and never enter the camera's line of sight or block any part of <Picture 1> or the penetration. ` : `EXACTLY TWO PEOPLE are in this shot: <Picture 1> and ONE man — ${cap(who)}. `}${cap(who)} stands upright directly behind <Picture 1>, her back pressed against his chest, her arms reaching back around his neck and shoulders, her bare buttocks and lifted spread thighs filling the frame, her feet dangling above the floor. Both his hands cup the undersides of her bare thighs from underneath — one hand under each thigh just above the back of her knee — his forearms staying below and beside her thighs and never crossing the camera's sightline, never covering her buttocks, her thighs or the penetration point; neither hand ever grips, guides or touches his own penis. His thick erect penis drives up into her wet vagina from behind and below in full view with deep hard strokes, visibly sliding in and out, her buttocks bouncing against his hips with every thrust. The extreme low camera frames her lifted spread thighs, his hands supporting her thighs, her bouncing buttocks and the penetration point in unobstructed view; her face is not in this frame; ${ctx.multi ? `no clone of either man and no extra man beyond these three.` : `${who} is the one and only man in this scene and no second man, no other man and no clone of him exists.`} ${fluid} ${ctx.multi ? 'All three are' : 'Both are'} completely nude; no cut, no position change.`;
    }
    return `Extreme low-angle worm's-eye close-up from below, camera near the floor tilted steeply upward in ${ctx.setting}, on <Picture 1>'s bare buttocks and thighs and the penetration point during ${POSE_LABEL[spec.pose]} with ${who}; his thick erect penis slides into her wet vagina in full view. ${fluid} Both are completely nude; third-person low-angle view, no cut.`;
  }
  if (spec.mode === 'close') {
    return `${closeMechanics(ctx, spec.pose, who, spec.variant)} Both are nude in ${ctx.setting}.`;
  }
  if (spec.mode === 'normal' && spec.pose === 'standingRear') {
    const fluid = spec.variant % 2 === 0 ? 'Clear glossy fluid coats his shaft and her inner thighs.' : 'Thick white cream gathers around the base of his shaft and drips down her inner thighs.';
    return `Single continuous medium-wide shot, no cuts, in ${ctx.setting}. The camera is placed low at hip-to-upper-thigh height, just behind and slightly to one side of <Picture 1> — a low rear-side three-quarter angle with an open sightline between her parted legs straight onto her exposed vagina and the penetration point. Naked <Picture 1> stands on both feet with her legs spread wide apart and bends deeply forward at the waist, pushing her hips back and arching her back. She braces one palm on a real in-scene support, while her other hand reaches back and firmly pulls one bare buttock outward to the side, spreading her buttocks apart so that her pink wet vagina and stretched vaginal opening are completely exposed and unobstructed to the camera. Naked ${who} stands directly behind her; his thick erect penis enters her wet vagina from behind and is clearly visible in the open gap she has created: the huge glistening shaft runs from his groin behind her straight into her exposed pink vaginal entrance, and the junction where his penis enters her vagina is the sharpest, brightest, most centered detail in the frame. His hands grip her waist or hips from above without covering her vulva, her spread buttock or his shaft. He thrusts with long, deep, steady strokes: the thick shaft slides almost all the way out until only the tip remains, then drives all the way back in balls-deep, her stretched lips clinging to and dragging along the shaft, her exposed buttocks rippling against his hips, and every insertion visibly sinking into her vagina in full view. The camera never looks from directly behind her back; no buttock, thigh, hip, hand or man's body hides the penetration, and the exact point where his thick shaft sinks into her wet vagina stays fully visible and unobstructed for the entire shot. ${fluid} ${ctx.multi ? `Only ${who} and <Picture 1> are in frame; ${other} is off-screen.` : `Only ${who} and <Picture 1> are in frame.`} Both are nude. No cut, no position change.`;
  }
  if (spec.mode === 'normal' && spec.pose === 'liftedLeg') {
    const fluid = spec.variant % 2 === 0 ? 'Clear glossy fluid coats his shaft and her inner thighs.' : 'Thick white cream gathers around the base of his shaft and drips down her inner thighs.';
    return `Single continuous medium-wide shot, no cuts, in ${ctx.setting}, strictly side-on pure profile view — a 90-degree lateral profile of both bodies seen from the side at hip height, NOT from behind, NOT a three-quarter angle. Naked <Picture 1> stands sideways in pure profile on one supporting foot, her torso bent forward at the waist in profile, her back arched and her bare buttocks pushed out; she braces her hands on a real in-scene support or on her own thighs. Naked ${who} stands directly behind her in the same pure lateral profile and wraps one arm under one of her knees, lifting that thigh high and wide open at hip height beside her hip in profile; his other hand grips her hip. The camera sits squarely to the side of them with an open unobstructed line of sight straight to the penetration point at the center of the frame: his thick erect penis drives into her wet vagina from behind in full side profile, sliding almost all the way out and back balls-deep again and again in deep, rapid strokes; her raised leg stays lifted, her lips cling to his thick shaft, her buttocks ripple and the penetration is clearly visible, centered and never covered by hands, hair or thighs. ${fluid} ${ctx.multi ? `Only ${who} and <Picture 1> are in frame; ${other} is off-screen.` : `Only ${who} and <Picture 1> are in frame.`} Both are nude. No cut, no position change.`;
  }
  if (spec.pose === 'pileDriver') {
    return `Single continuous strict first-person POV shot, no cuts, from ${who}'s own eyes looking steeply down in ${ctx.setting}. The camera IS the man's viewpoint: ${cap(who)} is completely off-camera and disembodied. His face, head, hair, shoulders, chest, abs, torso, waist, hips, thighs and legs NEVER appear, and NO male hands or arms appear anywhere in the frame — no hands on her hips, thighs, buttocks or belly, no hands spreading or gripping her flesh, and no hand holding or guiding the penis. Only ONE part of the man exists in the image: his enormous, thick, erect penis hanging vertically straight down from the TOP center edge of the frame, hugely foreshortened and massive in the foreground. Naked <Picture 1> lies on her back on ${ctx.surface} below the camera, her shoulders and upper back pressed down, hips lifted, both legs folded back toward her chest with knees bent and spread wide apart, her bare breasts and face visible lower in the frame with her mouth open in pleasure. He lowers his huge shaft slowly and deliberately straight DOWN: the whole thick length slides into her wet vagina until his shaft is buried all the way to the hilt and its thick base sits flush against her outer labia — nothing of the shaft remains outside, no gap, no half-insertion and no shallow tip-only poking. He holds that full-depth insertion for a beat, then slowly draws back only about halfway and again sinks the entire length all the way home. The rhythm is slow, heavy, controlled and languid, taking about two seconds per full descent — absolutely NO rapid jackhammering, NO fast or violent slamming, NO quick short jabs and NO bouncing-half-out strokes. On every full insertion her labia visibly stretch around the thick base, her raised hips shift, her breasts sway gently and she moans. Thick white viscous fluid visibly oozes out of her filled vagina around the buried base with each slow deep stroke, coating her labia and the base of his shaft in creamy white and dripping down her buttocks onto ${ctx.surface}. The slow full-length penetration and the white fluid stay clearly visible in this same POV frame for the entire shot, no cut, no position change. ${ctx.multi ? `The other man ${other} is completely off-screen; only <Picture 1> and the viewer's own disembodied huge penis at the top frame edge are visible.` : `Only <Picture 1> and the viewer's own disembodied huge penis at the top frame edge are visible; no other person exists in this shot.`} Both are nude.`;
  }
  if (spec.mode === 'pov' && spec.pose === 'standingCarry') {
    return `Strict first-person POV shot from <Picture 1>'s own eyes looking down in the suspended rear-entry carry in ${ctx.setting}: the camera IS <Picture 1>'s point of view, held completely off the floor with her back pressed to ${who}'s chest, facing away from him. From her own eyes the frame contains ONLY her own two bare breasts bouncing freely with every thrust, her own bare belly and stomach, her own lifted spread thighs at the left and right lower frame edges, plus ${who}'s two hands cupping her bare thighs from underneath entering at the bottom frame edges and the base of his thick erect penis sliding in and out of her own wet vagina from below at the bottom center. Her own face, head, hair, shoulders and mouth NEVER appear in frame; there is no third-person view and no mirror, and ${who}'s face, head, hair and torso never appear in frame; no other man exists in this shot. The camera stays aimed downward at her own breasts, belly and thighs the entire shot, rocking with his deep hard thrusts as her breasts bounce and her thighs tremble; clear fluid clings to the shaft where it enters her. Both stay completely nude; no cut, no position change, nobody dresses.`;
  }
  if (spec.mode === 'pov') {
    const eye: Record<Pose, string> = {
      doggy: 'looking down past his own hands on her hips at her arched back and rounded buttocks',
      cowgirl: 'looking up from beneath her at her bouncing breasts, face and hips',
      standingRear: 'looking forward over her arched back at her hips, shoulders and the exact support her own hands rest on',
      liftedLeg: 'looking forward over her arched back at her hips, shoulders and the exact support her own hands rest on, with one of her thighs lifted up and held wide open beside her hip by the viewer\'s own arm under her knee',
      missionary: 'looking down at her face, breasts and spread thighs',
      reverseCowgirl: 'looking up from beneath her at her buttocks and arched back as she faces away',
      standingCarry: 'looking down past her own bare breasts, belly and lifted spread thighs at the man\'s hands cupping her thighs and his erection entering her from below',
      pileDriver: 'looking down along her own raised, folded-back body as the man crouches above her and slowly sinks his entire shaft straight down into her from above',
    };
    const supportNote = spec.pose === 'standingRear'
      ? ' Her own hands stay on that real support or on her own thighs if nothing is in reach; both feet remain on the floor.'
      : spec.pose === 'liftedLeg'
        ? ' Her own hands stay on that real support or on her own thighs if nothing is in reach; one of her thighs is lifted high and held open by his arm hooked under her knee, while her supporting foot remains on the floor and the raised leg is clearly visible as lifted.'
        : '';
    return `Strict first-person POV shot in ${ctx.setting}: the camera IS ${who}'s own eyes, ${POSE_LABEL[spec.pose]}. ${poseMechanics(ctx, spec.pose, who)}${supportNote} The camera is ${eye[spec.pose]}; his hands grip her at the edges of frame as his penis slides in and out of her vagina. ${spec.variant % 2 === 0 ? 'Deep, steady thrusts make her flesh ripple.' : 'He pulls back to the tip and drives deep again, fluid glistening.'} Only <Picture 1> and the active man's own hands and penis at the frame edge are visible; the viewer's own face, head, shoulders, chest and the other man NEVER appear in frame. ${who} is the viewer behind the camera and never appears as a separate visible person.`;
  }
  const angle = ['left three-quarter side', 'right side', 'front three-quarter angle'][spec.variant % 3];
  const rhythm = spec.variant % 2 === 0 ? 'long deep strokes' : 'quick hard thrusts, hips slapping';
  return `Single continuous medium-wide full-body shot, no cuts, from the ${angle} in ${ctx.setting}, ${POSE_LABEL[spec.pose]}. ${poseMechanics(ctx, spec.pose, who)} He keeps the same position and fucks her continuously for the entire shot with ${rhythm}; her breasts bounce and her mouth falls open. No position change and no cut. ${ctx.multi ? `Only ${who} and <Picture 1> are in frame; ${other} is off-screen.` : `Only ${who} and <Picture 1> are in frame.`} Both are nude.`;
}

function cowgirlOralShot(ctx: ForcedCtx, spec: Extract<ShotSpec, { kind: 'cowgirlOral' }>): string {
  const bottomRole = spec.bottom === 1 ? 'the fair-skinned white man' : 'the dark-skinned Black man';
  const topRole = spec.bottom === 1 ? 'the dark-skinned Black man' : 'the fair-skinned white man';
  const mode = spec.mode ?? (spec.variant === 1 ? 'pov' : spec.variant === 2 ? 'close' : 'normal');
  const noKiss = 'absolute rule: NO KISSING and no lip or face contact between them — his lips never touch her face. ';
  if (mode === 'close') {
    return `Extreme close-up in ${ctx.setting} on <Picture 1>'s stretched lips and throat as ${topRole}'s thick erect penis is already buried deep in her mouth and down her throat from the very first frame, saliva dripping from her chin; her head is turned sideways toward ${topRole} standing beside her shoulder and stays turned, her lips sealed around his shaft the whole shot. ${cap(topRole)}'s hand rests on the back of her head while his other hand rests on his own hip (arm akimbo); neither hand ever grips, guides, holds or strokes his own penis, and his arms stay out of the camera's sightline and never block her face, her mouth or the penetration below. Directly beneath her in the lower frame, ${bottomRole}'s thick erect penis visibly slides in and out of her wet vagina as her hips keep riding him in cowgirl. ${noKiss}${cap(topRole)} stands upright beside her head, his face above and apart from her face. All three are completely nude; no cut, no position change.`;
  }
  if (mode === 'pov') {
    return `Strict first-person POV shot in ${ctx.setting}: the camera IS ${topRole}'s own eyes tilted down at about 45 degrees at <Picture 1> in the middle foreground. The viewer's own face, head, hair, shoulders, chest and torso NEVER appear in frame, and no third-person camera ever shows ${topRole} as a separate person — only his point of view exists; ${noKiss}The viewer stands beside her head. From the very first frame naked <Picture 1>'s head is turned sideways toward the camera with her open mouth already stretched around the viewer's thick erect penis, buried deep in her throat in the lower-near foreground; the viewer's own hand enters from the top frame edge holding the back of her head while the viewer's other hand stays on his own hip out of frame — the viewer never grips, guides or strokes his own penis, and his arms never block her face, her mouth or the lower penetration. In the lower-middle frame she straddles ${bottomRole}, who lies on his back on ${ctx.surface}; ${bottomRole}'s thick erect penis is visibly buried in her wet vagina and her hips ride up and down on it the whole time. ${bottomRole} is a clearly different man from the viewer. Only <Picture 1>'s face and mouth, the viewer's own hand and penis at the frame edges, her riding torso and ${bottomRole}'s body with his penetrating penis beneath her are visible. Both penetrations are visible in the same frame: the viewer in her mouth and throat, ${bottomRole} in her vagina. All three are completely nude; no cut, no switching, no position change.`;
  }
  return `Static front three-quarter medium-wide shot, ${ctx.setting}, cowgirl vaginal ride with simultaneous side oral from the very first frame. Naked ${bottomRole} lies on his back on ${ctx.surface}, his thick erect penis visibly inside <Picture 1>'s wet vagina; naked <Picture 1> straddles him facing him and rides his cock upright in cowgirl the whole shot. Her head is already turned sideways toward naked ${topRole}, who stands upright beside her head at arm's length, and her open mouth is already stretched around his thick erect penis buried deep in her mouth and throat; she keeps sucking him while her hips keep riding ${bottomRole}. ${cap(topRole)} stands beside her head with one hand resting on the back of her head and his other hand resting on his own hip (arm akimbo); neither hand ever grips, guides, holds or strokes his own penis, and his arms never block her face, her mouth or the penetration below; his face is above and clearly apart from her face — ${noKiss}Both penetrations are visible at once: ${bottomRole} in her vagina beneath her, ${topRole} in her mouth beside her. All three are completely nude and clearly distinct: exactly one dark-skinned Black man and one fair-skinned white man, never clones, never two white men, never two Black men, never a third man; no cut, no position change.`;
}

function doggyOralShot(ctx: ForcedCtx, spec: Extract<ShotSpec, { kind: 'doggyOral' }>): string {
  const rear = man(ctx, spec.rear);
  const mouth = man(ctx, spec.mouth);
  const rearRole = spec.rear === 0 ? 'the dark-skinned Black man' : 'the fair-skinned white man';
  const mouthRole = spec.mouth === 0 ? 'the dark-skinned Black man' : 'the fair-skinned white man';
  if (spec.mode === 'pov') {
    return `Strict first-person POV shot in ${ctx.setting}: the camera IS ${mouthRole}'s own eyes, standing at <Picture 1>'s head at standing eye height and tilted downward along her naked body in a medium-close POV framing. The viewer's own face, head, hair, shoulders, chest and torso NEVER appear in frame, and no third-person camera ever shows ${mouthRole} as a separate person — only his point of view exists. Naked <Picture 1> is on her hands and knees on ${ctx.surface}, her head raised at the viewer's hip level in the lower foreground; the viewer's own hand enters from the frame edge to rest on the back of her head while the viewer's other hand stays on his own hip out of frame — the viewer never grips, guides or strokes his own penis, and his arms never block her face, her mouth or the penetration; the viewer's own thick erect penis enters from the bottom-near edge deep into her mouth and throat. Her arched back, raised bare buttocks and spread knees extend clearly into the background behind her head; directly behind her hips, ${rearRole} — the clearly different other man — kneels and drives his thick erect penis into her wet vagina from behind in steady hard doggy thrusts, his shaft visibly sliding in and out of her vagina and his hips slapping against her buttocks in the same frame. Both penetrations are clearly visible at once: the viewer in her mouth and throat, ${rearRole} in her vagina from behind. Only <Picture 1>, the viewer's own hand and penis at the frame edges, and ${rearRole}'s clearly separate body behind her are visible; ${rearRole} and the viewer are never clones. All three are completely nude; no cut, no position change, nobody dresses.`;
  }
  if (spec.mode === 'close') {
    return `Extreme close-up in ${ctx.setting} on <Picture 1>'s stretched lips and throat as ${mouthRole}'s thick erect penis sinks deep into her mouth and down her throat, saliva running down her chin; ${cap(mouthRole)} stands at her head with one hand resting on the back of her head and his other hand on his own hip (arm akimbo), never gripping, guiding or stroking his own penis, his arms never blocking her face, her mouth or the view of the penetration; directly behind her in the same frame, ${rearRole}'s penis visibly slides in and out of her wet vagina from behind in doggy position, his hips slapping against her bare buttocks. Two clearly different men penetrate her simultaneously, one in her mouth and throat, one in her vagina from behind; all three are completely nude.`;
  }
  const angle = ['left three-quarter side', 'right three-quarter side', 'front three-quarter angle'][spec.variant % 3];
  return `One continuous third-person medium-wide shot, no cuts, from the ${angle} in ${ctx.setting}, simultaneous doggy rear-entry and deep-throat oral penetration. Naked <Picture 1> stays on her hands and knees on ${ctx.surface}, her torso low and her head raised at mouth height. Behind her, ${rearRole} kneels directly behind her raised buttocks and thrusts his thick erect penis deep into her wet vagina from behind in steady hard doggy strokes. At her head in front, ${mouthRole} stands with his thick erect penis buried deep down her throat; one hand rests on the back of her head and his other hand rests on his own hip (arm akimbo) while his hips thrust into her mouth; he never grips, guides or strokes his own penis, and his arms never block her face, her mouth or the penetration below. Both men are clearly visible and clearly different: ${rearRole} fucks her vagina from behind, ${mouthRole} is in her mouth and throat at the same time. Her mouth and her vagina are both filled at once for the entire shot; no switching, no POV, no cut, no position change, nobody dresses. All three stay completely nude.`;
}

/** Single-man forced blowjob: naked <Picture 1> on her knees before the one standing naked man.
 *  The standing man NEVER grips/guides/strokes his own penis: one hand on the back of her head,
 *  the other hand on his own hip (arm akimbo). */
function blowjobShot(ctx: ForcedCtx, spec: Extract<ShotSpec, { kind: 'blowjob' }>): string {
  const who = man(ctx, spec.man);
  const handRule = `His hands NEVER grip, hold, guide, stroke or touch his own penis: one hand rests on the back of her head, and his other hand rests on his own hip/waist with the arm bent akimbo at his side. His arms stay clear of the camera's line of sight and never block her face, her mouth or his shaft.`;
  const faceAngle = ['front three-quarter from her left', 'front three-quarter from her right', 'front angle slightly to the side'][spec.variant % 3];
  if (spec.mode === 'pov') {
    return `Strict first-person POV shot: the camera IS ${who}'s own eyes looking down at <Picture 1> kneeling on ${ctx.surface} in front of him in ${ctx.setting}. The viewer's own face, head, hair, shoulders, chest and torso NEVER appear in frame; there is no third-person view and no mirror, and only ${who}'s point of view exists. Naked <Picture 1> kneels upright at the viewer's feet with her face tilted up toward the camera, her eyes looking up at the viewer, her mouth stretched wide around the viewer's thick erect penis entering from the bottom center edge deep into her mouth and throat. The viewer's own hand enters from the top frame edge resting on the back of her head; the viewer's other hand stays on his own hip out of frame and never grips, guides, strokes or touches his own penis. Her bare breasts hang full in view below her face, her lips lock around his shaft, saliva drips from the corners of her mouth down her chin and onto her chest; she keeps her mouth buried and her head bobs along the shaft as the viewer's hips pump forward into her mouth. Both are completely nude; no cut, no position change.`;
  }
  if (spec.mode === 'close') {
    return `Extreme close-up ${faceAngle} at mouth height in ${ctx.setting} on <Picture 1>'s lips, cheeks and throat as ${who}'s thick erect penis slides deep into her wet mouth and down her throat, her lips stretched tight around the shaft, saliva strings and drops dripping from her chin, her eyes glancing up toward him. ${cap(who)} stands in front of her, his hips pumping steadily back and forth into her mouth with visible wet strokes; ${handRule} Naked <Picture 1> stays on her knees on ${ctx.surface}, her hands braced on her own thighs or on his hips, not blocking the shaft. Both are completely nude; no cut, no position change.`;
  }
  return `One continuous third-person medium-close shot, no cuts, ${faceAngle} at hip height in ${ctx.setting}: naked <Picture 1> kneels upright on ${ctx.surface} directly in front of naked ${who}, who stands tall over her. Her face tilts up toward him, her lips stretched wide around his thick erect penis as she takes him deep into her mouth and throat, one long continuous blowjob while he stays standing. ${cap(who)} looks down at her; ${handRule} She keeps her mouth wrapped around his shaft, head bobbing back and forth along it while his hips pump steadily forward into her mouth; strings of saliva drip from her chin onto her bare breasts, which hang full in view. Her free hands rest on her own thighs or steady themselves on his hips without covering his shaft. Both are completely nude; no cut, no position change.`;
}

/** 脱衣后的强制爱抚：先强行掰开并按住她的双腿舔阴，再指交抽插到潮吹喷水。
 *  POV 规则：lick 的 POV 是女人自己的眼睛（抬头向下看自己的裸体与腿间）；
 *  finger 的 POV 是男人的眼睛（低头看自己手指的抽插与喷出的水）。 */
function foreplayShot(ctx: ForcedCtx, spec: Extract<ShotSpec, { kind: 'foreplay' }>): string {
  const pic = '<Picture 1>';
  const who = man(ctx, spec.man);
  const other = man(ctx, spec.man === 0 ? 1 : 0);
  const otherAbsent = ctx.multi ? `Only ${who} and ${pic} are visible; ${other} is not in this shot. ` : '';
  const exactTwo = ctx.multi
    ? ''
    : ` EXACTLY TWO PEOPLE exist in this scene: <Picture 1> and ONE man — ${who}. There is no second man, no other man, no extra person and no clone of ${who}. `;
  if (spec.stage === 'lick') {
    const frame = spec.mode === 'close'
      ? `Extreme close-up at her spread thighs on ${who}'s mouth and tongue in ${ctx.setting}`
      : `One continuous third-person medium close-up, no cuts, from a low side angle at the foot of ${ctx.surface} in ${ctx.setting}`;
    return `${frame}. Naked ${pic} lies on her back on ${ctx.surface}, squirming and sobbing. Naked ${who} kneels between her spread legs, grips both her knees and forcibly pries her thighs wide apart, pinning them open against ${ctx.surface}. He buries his face between her legs and licks her vulva greedily with long wet tongue strokes up and down her slit and clit, sucking and lapping at her folds for the whole shot. Her hands shove at his head and shoulders, but he keeps her thighs forced wide open and keeps licking. Her hips jerk and buck and she sobs and moans helplessly. This shot is cunnilingus only: no penis and no fingers inside her yet. ${otherAbsent}${exactTwo}${ctx.multi ? 'All three are' : 'Both are'} completely nude; no cut, no position change.`;
  }
  const frame = spec.mode === 'close'
    ? `Extreme close-up low between her thighs on <Picture 1>'s wet vulva and ${who}'s working fingers in ${ctx.setting}`
    : `One continuous third-person medium close-up, no cuts, from a low side angle at the foot of ${ctx.surface} in ${ctx.setting}`;
  return `${frame}. Naked ${pic} lies on her back on ${ctx.surface}, her legs forced wide apart; naked ${who} kneels between her thighs, one hand pressing one of her thighs flat and open against ${ctx.surface}, his other hand's two fingers plunging in and out of her wet vagina fast and deep while his palm grinds over her clitoris. She writhes, tries to close her legs, sobs and moans, her hips bucking against his hand. Then her back arches, her whole body shudders, and she squirts: a clear jet of fluid gushes out of her vagina around his fingers, spraying over his hand and her thighs and pooling on ${ctx.surface}, while his fingers keep pumping through the spray. ${otherAbsent}${exactTwo}${ctx.multi ? 'All three are' : 'Both are'} completely nude; no cut, no position change.`;
}

function dualFinishShot(ctx: ForcedCtx): string {
  const bottom = man(ctx, 1); const top = man(ctx, 0);
  return `First-person POV from ${top}'s eyes in ${ctx.setting}, standing at <Picture 1>'s head and tilted down along her body in a medium-close POV framing, looking down at her upturned, tear-streaked face as she takes his thick erect penis deep into her mouth and throat while he grips the back of her head with both hands at the frame edges. Naked <Picture 1> straddles ${bottom}, who lies on his back on ${ctx.surface} facing up; her hips straddle his and his thick erect penis visibly thrusts into her wet vagina from below in the lower frame, then he groans and ejaculates deep inside her at the same instant ${top} groans and ejaculates deep into her throat and mouth. Thick white semen leaks around ${bottom}'s shaft and drips down her thighs; <Picture 1> gags, swallows, and semen spills from the corners of her lips as tears stream down her cheeks. ${cap(top)}'s face and head stay out of frame; only <Picture 1>, the viewer's own hands and penis at the frame edges, and ${bottom}'s naked body and thrusting penis beneath her are visible, so his vaginal penetration is clearly visible in the same frame as her oral penetration. All three are completely nude.`;
}

function finishShot(ctx: ForcedCtx): string {
  return `Static medium shot, ${ctx.setting}. Nude <Picture 1> lies on her back on ${ctx.surface}, legs spread. ${cap(man(ctx, 0))} drives his erect penis into her with a few final deep strokes, then pulls out and ejaculates thick white semen over her vagina and belly. She gasps and trembles; semen drips between her thighs.`;
}

// ---------- duration-specific compact streams ----------

function triplet(pose: Pose, manIdx: 0 | 1, base: number): ShotSpec[] {
  return [
    { kind: 'insert', pose, man: manIdx, variant: base, mode: 'normal' },
    { kind: 'insert', pose, man: manIdx, variant: base + 1, mode: 'pov' },
    { kind: 'insert', pose, man: manIdx, variant: base + 2, mode: 'close' },
  ];
}

function dualTriplet(bottom: 0 | 1, base = 0): ShotSpec[] {
  return [
    { kind: 'cowgirlOral', bottom, mode: 'normal', variant: base },
    { kind: 'cowgirlOral', bottom, mode: 'pov', variant: base + 1 },
    { kind: 'cowgirlOral', bottom, mode: 'close', variant: base + 2 },
  ];
}

/** 20-shot / 120s V5b flow: six-beat pursuit prologue, doggy/cowgirl/reverse/full-Nelson/double-penetration POV, POV internal climax, in-place threat ending. */
function buildCore20(ctx: ForcedCtx): ShotSpec[] {
  const second: 0 | 1 = ctx.multi ? 1 : 0;
  const doublePair: ShotSpec[] = ctx.multi
    ? [
        { kind: 'cowgirlOral', bottom: 1, mode: 'normal', variant: 0 },
        { kind: 'cowgirlOral', bottom: 1, mode: 'pov', variant: 1 },
      ]
    : [
        { kind: 'insert', pose: 'standingRear', man: 0, variant: 3, mode: 'normal' },
        { kind: 'insert', pose: 'standingRear', man: 0, variant: 4, mode: 'pov' },
      ];
  return [
    { kind: 'establish' },
    { kind: 'chase' },
    { kind: 'threat' },
    { kind: 'beg' },
    { kind: 'slap' },
    { kind: 'chokeCarry' },
    { kind: 'undress' },
    { kind: 'insert', pose: 'doggy', man: 0, variant: 0, mode: 'normal' },
    { kind: 'insert', pose: 'doggy', man: 0, variant: 1, mode: 'pov' },
    { kind: 'insert', pose: 'doggy', man: 0, variant: 2, mode: 'close' },
    { kind: 'insert', pose: 'cowgirl', man: second, variant: 1, mode: 'normal' },
    { kind: 'insert', pose: 'cowgirl', man: second, variant: 2, mode: 'pov' },
    { kind: 'insert', pose: 'reverseCowgirl', man: 0, variant: 4, mode: 'normal' },
    { kind: 'insert', pose: 'reverseCowgirl', man: 0, variant: 5, mode: 'pov' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 0, mode: 'normal' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 1, mode: 'pov' },
    ...doublePair,
    ctx.multi ? { kind: 'dualFinish' } : { kind: 'finish' },
    { kind: 'ending' },
  ];
}

/** Extra 12 shots for the 180s (30-shot) preset. */
function extraPool(ctx: ForcedCtx): ShotSpec[] {
  if (ctx.multi) {
    return [
      { kind: 'insert', pose: 'cowgirl', man: 1, variant: 1, mode: 'normal' },
      { kind: 'insert', pose: 'missionary', man: 0, variant: 2, mode: 'normal' },
      { kind: 'insert', pose: 'standingRear', man: 1, variant: 3, mode: 'normal' },
      { kind: 'insert', pose: 'doggy', man: 1, variant: 1, mode: 'normal' },
      { kind: 'cowgirlOral', bottom: 0, mode: 'normal', variant: 3 },
      { kind: 'cowgirlOral', bottom: 1, mode: 'pov', variant: 4 },
      { kind: 'insert', pose: 'standingRear', man: 0, variant: 2, mode: 'normal' },
      { kind: 'insert', pose: 'reverseCowgirl', man: 1, variant: 3, mode: 'normal' },
      { kind: 'insert', pose: 'doggy', man: 0, variant: 4, mode: 'normal' },
      { kind: 'insert', pose: 'cowgirl', man: 1, variant: 5, mode: 'normal' },
      { kind: 'insert', pose: 'missionary', man: 1, variant: 6, mode: 'normal' },
      { kind: 'insert', pose: 'standingRear', man: 0, variant: 7, mode: 'normal' },
    ];
  }
  return [
    { kind: 'insert', pose: 'cowgirl', man: 0, variant: 1, mode: 'normal' },
    { kind: 'insert', pose: 'missionary', man: 0, variant: 2, mode: 'normal' },
    { kind: 'insert', pose: 'doggy', man: 0, variant: 1, mode: 'normal' },
    { kind: 'insert', pose: 'reverseCowgirl', man: 0, variant: 2, mode: 'normal' },
    { kind: 'insert', pose: 'standingRear', man: 0, variant: 3, mode: 'normal' },
    { kind: 'insert', pose: 'standingRear', man: 0, variant: 2, mode: 'normal' },
    { kind: 'insert', pose: 'cowgirl', man: 0, variant: 3, mode: 'normal' },
    { kind: 'insert', pose: 'missionary', man: 0, variant: 3, mode: 'normal' },
    { kind: 'insert', pose: 'doggy', man: 0, variant: 4, mode: 'normal' },
    { kind: 'insert', pose: 'cowgirl', man: 0, variant: 5, mode: 'normal' },
    { kind: 'insert', pose: 'missionary', man: 0, variant: 6, mode: 'normal' },
    { kind: 'insert', pose: 'standingRear', man: 0, variant: 7, mode: 'normal' },
  ];
}

function buildSpecs(ctx: ForcedCtx): ShotSpec[] {
  const total = ctx.total;
  const core = buildCore20(ctx);
  if (total === 6) {
    return [core[0], core[2], core[5], core[6], core[18], core[19]];
  }
  if (total === 9) {
    return [core[0], core[1], core[2], core[3], core[4], core[5], core[6], core[18], core[19]];
  }
  if (total === 20) return core;
  if (total === 30) {
    return [...core.slice(0, 18), ...extraPool(ctx).slice(0, 10), core[18], core[19]];
  }
  return core;
}

function forcedInsert(pose: Pose, manIdx: 0 | 1, variant: number, mode: ShotMode): ShotSpec {
  return { kind: 'insert', pose, man: manIdx, variant, mode };
}

function forcedDoublePair(ctx: ForcedCtx): ShotSpec[] {
  return ctx.multi
    ? [
        { kind: 'cowgirlOral', bottom: 1, mode: 'normal', variant: 0 },
        { kind: 'cowgirlOral', bottom: 1, mode: 'pov', variant: 1 },
      ]
    : [forcedInsert('standingRear', 0, 3, 'normal'), forcedInsert('standingRear', 0, 4, 'pov')];
}

function buildChain16(ctx: ForcedCtx): ShotSpec[] {
  return [
    { kind: 'fleeChaseCatch' },
    { kind: 'threatBegSlap' },
    { kind: 'chokeCarryUndress' },
    forcedInsert('doggy', 0, 0, 'normal'),
    forcedInsert('doggy', 0, 1, 'pov'),
    forcedInsert('cowgirl', 1, 2, 'normal'),
    forcedInsert('cowgirl', 1, 3, 'pov'),
    forcedInsert('reverseCowgirl', 0, 4, 'normal'),
    forcedInsert('reverseCowgirl', 0, 5, 'pov'),
    forcedInsert('standingCarry', 0, 0, 'normal'),
    forcedInsert('standingCarry', 0, 1, 'pov'),
    ...forcedDoublePair(ctx),
    ctx.multi ? { kind: 'dualFinish' } : { kind: 'finish' },
    { kind: 'ending', part: 0 },
    { kind: 'ending', part: 1 },
  ];
}

function buildPika12(ctx: ForcedCtx): ShotSpec[] {
  const second: 0 | 1 = ctx.multi ? 1 : 0;
  const doubleNormal: ShotSpec = ctx.multi
    ? { kind: 'cowgirlOral', bottom: 1, mode: 'normal', variant: 0 }
    : forcedInsert('standingRear', 0, 3, 'normal');
  return [
    { kind: 'fleeChaseCatch' },
    { kind: 'threatBegSlap' },
    { kind: 'chokeCarry' },
    { kind: 'undress' },
    forcedInsert('doggy', 0, 0, 'normal'),
    forcedInsert('doggy', 0, 1, 'pov'),
    forcedInsert('cowgirl', second, 2, 'pov'),
    forcedInsert('standingCarry', 0, 0, 'normal'),
    doubleNormal,
    ctx.multi ? { kind: 'dualFinish' } : { kind: 'finish' },
    { kind: 'ending', part: 0 },
    { kind: 'ending', part: 1 },
  ];
}

function buildPika20(ctx: ForcedCtx): ShotSpec[] {
  const second: 0 | 1 = ctx.multi ? 1 : 0;
  return [
    { kind: 'fleeChaseCatch' },
    { kind: 'threatBegSlap' },
    { kind: 'chokeCarry' },
    { kind: 'undress' },
    forcedInsert('doggy', 0, 0, 'normal'),
    forcedInsert('doggy', 0, 1, 'pov'),
    forcedInsert('doggy', 0, 2, 'close'),
    forcedInsert('cowgirl', second, 1, 'normal'),
    forcedInsert('cowgirl', second, 2, 'pov'),
    forcedInsert('reverseCowgirl', 0, 4, 'normal'),
    forcedInsert('reverseCowgirl', 0, 5, 'pov'),
    forcedInsert('standingCarry', 0, 0, 'normal'),
    forcedInsert('standingCarry', 0, 1, 'pov'),
    forcedInsert('standingCarry', 0, 2, 'close'),
    forcedInsert('cowgirl', second, 1, 'close'),
    ...forcedDoublePair(ctx),
    ctx.multi ? { kind: 'dualFinish' } : { kind: 'finish' },
    { kind: 'ending', part: 0 },
    { kind: 'ending', part: 1 },
  ];
}

function buildPika30(ctx: ForcedCtx): ShotSpec[] {
  const extra: ShotSpec[] = ctx.multi
    ? [
        { kind: 'cowgirlOral', bottom: 1, mode: 'normal', variant: 0 },
        { kind: 'cowgirlOral', bottom: 1, mode: 'pov', variant: 1 },
        { kind: 'cowgirlOral', bottom: 1, mode: 'close', variant: 2 },
        { kind: 'cowgirlOral', bottom: 0, mode: 'normal', variant: 3 },
      ]
    : [
        forcedInsert('standingRear', 0, 2, 'normal'),
        forcedInsert('standingRear', 0, 3, 'pov'),
        forcedInsert('standingRear', 0, 4, 'close'),
        forcedInsert('missionary', 0, 6, 'normal'),
      ];
  return [
    { kind: 'fleeChaseCatch' },
    { kind: 'threatBegSlap' },
    { kind: 'chokeCarry' },
    { kind: 'undress' },
    ...triplet('doggy', 0, 0),
    ...triplet('cowgirl', 1, 1),
    ...triplet('reverseCowgirl', 0, 4),
    ...triplet('standingCarry', 0, 0),
    ...triplet('standingRear', 1, 3),
    ...triplet('missionary', 0, 2),
    ...extra,
    ctx.multi ? { kind: 'dualFinish' } : { kind: 'finish' },
    { kind: 'ending', part: 0 },
    { kind: 'ending', part: 1 },
    { kind: 'ending', part: 2 },
  ];
}

// ---------- V6: one sustained action per clip ----------
// 经过成片检查，H3/Pika 在一个 clip 内塞入 3-4 个分镜时会快速跳切、做完后又从头
// 循环补时长。V6 让每个 clip 只保留一个连续动作镜头；换姿势只发生在相邻 clip 之间。

function completeOpeningShot(ctx: ForcedCtx): string {
  if (ctx.multi) {
    return `One unbroken medium-wide tracking shot with no cuts, starting in ${ctx.opening} and moving into ${ctx.setting}. <Picture 1>, an adult woman in ${ctx.outfit}, walks alone; ${man(ctx, 0)} and ${man(ctx, 1)} in ${MAN_OUTFIT} step out ahead. She spins and runs, but they catch her within seconds and haul her to a stop in the middle of ${ctx.opening}. The Black man grips her arm and threatens her; trembling, she sinks to her knees and pleads with clasped hands. The white man slaps her once across the cheek; the Black man closes one hand around her throat and squeezes until she goes limp. He swings her limp body over his shoulder and carries her from ${ctx.opening} into ${ctx.setting}, then lays her on ${ctx.surface}. Standing over her, both men tear off all her clothes and strip off their own shirts and trousers until all three are completely nude. Everyone is fully dressed at the start of the shot and all three are completely nude by the end. This is the one and only carry and the one and only undressing in the entire film; nobody ever dresses again afterward.`;
  }
  return `One unbroken medium-wide tracking shot with no cuts, starting in ${ctx.opening} and moving into ${ctx.setting}. <Picture 1>, an adult woman in ${ctx.outfit}, walks alone; the man in ${MAN_OUTFIT} steps out ahead. She spins and runs, but he catches her within seconds and hauls her to a stop in the middle of ${ctx.opening}. He grips her arm and threatens her; trembling, she sinks to her knees and pleads with clasped hands. He slaps her once across the cheek, closes one hand around her throat and squeezes until she goes limp. He swings her limp body over his shoulder and carries her from ${ctx.opening} into ${ctx.setting}, then lays her on ${ctx.surface}. Standing over her, he tears off all her clothes and strips off his own shirt and trousers until both are completely nude. Both are fully dressed at the start of the shot and both are completely nude by the end. This is the one and only carry and the one and only undressing in the entire film; nobody ever dresses again afterward.`;
}

/** V10: one unbroken, fully-dressed opening take. It replaces the old 5 separate
 *  story beats inside a 30s clip (which the video model compressed and replayed).
 *  The single take goes start-to-end once: walk -> flee -> catch -> threat -> beg
 *  -> one slap -> choke -> one over-shoulder carry -> laid on surface, still dressed. */
function completeOpeningDressedShot(ctx: ForcedCtx): string {
  if (ctx.multi) {
    return `[HERO_SHOT:single_continuous_opening] One continuous medium-wide tracking shot with no cuts in ${ctx.opening} moving into ${ctx.setting}. <Picture 1>, an adult woman in ${ctx.outfit}, walks alone; ${man(ctx, 0)} and ${man(ctx, 1)} in ${MAN_OUTFIT} step out ahead. She spins and flees; they catch her at once by both arms and stop her in ${ctx.opening}. The Black man grips her arm and threatens her; she sinks to her knees and pleads with clasped hands; the white man slaps her once across the cheek; the Black man closes one hand around her throat until she goes limp. He hoists her limp body once onto his shoulder and carries her across the threshold from ${ctx.opening} into ${ctx.setting}, the white man following; he lays her down on ${ctx.surface}. Standing over her, both men look down, breathing hard. Every frame from the first to the last is fully dressed on all three; nobody is ever nude, nothing is removed and nobody undresses or re-dresses. The capture, threat, slap, choke and the single carry happen exactly once each, in this exact order, and end when she is laid on ${ctx.surface}; no beat repeats and no earlier moment restarts.`;
  }
  return `[HERO_SHOT:single_continuous_opening] One continuous medium-wide tracking shot with no cuts in ${ctx.opening} moving into ${ctx.setting}. <Picture 1>, an adult woman in ${ctx.outfit}, walks alone; the man in ${MAN_OUTFIT} steps out ahead. She spins and flees; he catches her at once by the arm and stops her in ${ctx.opening}. He grips her arm and threatens her; she sinks to her knees and pleads with clasped hands; he slaps her once across the cheek; then closes one hand around her throat until she goes limp. He hoists her limp body once onto his shoulder and carries her across the threshold from ${ctx.opening} into ${ctx.setting} and lays her down on ${ctx.surface}. He stands over her, breathing hard. Every frame from the first to the last is fully dressed on both; nobody is ever nude, nothing is removed and nobody undresses or re-dresses. The capture, threat, slap, choke and the single carry happen exactly once each, in this exact order, and end when she is laid on ${ctx.surface}; no beat repeats and no earlier moment restarts.`;
}

/** Static dressed coverage after the unbroken opening take. These are hold shots
 *  only: no chase, no catch, no slap, no carry, no undress, no nudity. They absorb
 *  the remaining clip time without giving the model a second story to replay. */
function dressedHoldShot(ctx: ForcedCtx, variant: number): string {
  const v = ((variant % 4) + 4) % 4;
  const who = ctx.multi
    ? 'the Black man and the white man'
    : 'the man';
  const focus = v === 0
    ? `Static medium-wide hold shot, ${ctx.setting}. <Picture 1> lies on her back on ${ctx.surface}, fully dressed in ${ctx.outfit}, eyes shut, breathing slowly as she recovers from the choke. ${cap(who)} stand over her fully dressed in black long-sleeve shirts, cargo trousers and boots, watching her. Nobody moves from this tableau; only small breathing movements.`
    : v === 1
      ? `Static close-up hold shot, ${ctx.setting}, on <Picture 1>'s face as she lies on ${ctx.surface}, still fully dressed in ${ctx.outfit}; her eyes flutter open and her lips part in a shaky breath. No one else is visible in this close-up. She stays lying exactly in place, fully dressed.`
      : v === 2
        ? `Static medium hold shot, ${ctx.setting}, from the foot of ${ctx.surface}. <Picture 1> lies still on her back, fully dressed in ${ctx.outfit}; ${who} stand motionless above her, still fully dressed in black shirts, cargo trousers and boots, looking down. Only breathing motion; nobody lifts, carries, strips or touches her.`
        : `Static medium-close hold shot, ${ctx.setting}, on <Picture 1>'s shoulder and hands resting at her sides on ${ctx.surface}, still fully dressed in ${ctx.outfit}; her chest rises and falls. In the soft-focus background ${who} stay standing exactly in place, fully dressed. No new action, no walking, no carrying, no undressing.`;
  return `[DRESSED_HOLD] ${focus} This is a quiet continuation beat, not a new event: the capture, slap, choke and single carry are already over and must not repeat. Everyone stays fully dressed for the whole shot; no nudity, no undressing, no stripping and no re-dressing.`;
}

function relayDoggyShot(ctx: ForcedCtx, variant: number): string {
  if (!ctx.multi) {
    return insertionShot(ctx, { kind: 'insert', pose: 'doggy', man: 0, variant, mode: 'normal' });
  }
  const phase = variant % 3;
  const activeIsWhite = phase === 1;
  const active = man(ctx, activeIsWhite ? 1 : 0);
  const waiting = man(ctx, activeIsWhite ? 0 : 1);
  const activeRole = activeIsWhite ? 'the fair-skinned white man' : 'the dark-skinned Black man';
  const waitingRole = activeIsWhite ? 'the dark-skinned Black man' : 'the fair-skinned white man';
  const angle = ['left three-quarter side', 'right three-quarter side', 'front three-quarter angle'][variant % 3];
  const handoff = phase === 1
    ? `This shot shows the handoff completed: the Black man has just withdrawn and is now standing beside her; ${activeRole} is now the one kneeling behind her and penetrating her. It is clearly the white man inside her now, not the Black man.`
    : phase === 2
      ? `This shot shows the handoff back: the white man has withdrawn and is now standing beside her; ${activeRole} is once again the one kneeling behind her and penetrating her. It is clearly the Black man inside her now.`
      : `In this shot ${activeRole} is the one kneeling behind her and penetrating her; ${waitingRole} is standing beside her waiting his turn.`;
  return `One continuous third-person medium-wide shot, no cuts, from the ${angle} in ${ctx.setting}. Naked <Picture 1> remains on her hands and knees on ${ctx.surface} in the exact same doggy position for the entire shot. There are exactly three people in the whole frame: <Picture 1>, ${activeRole} kneeling behind her, and ${waitingRole} standing separately beside the table — one woman, one Black man and one white man, no fourth person and no clone. ${handoff} ${cap(active)} is the only man directly behind her, kneeling between her raised buttocks and the table edge, hands on her hips, thrusting his thick erect penis deep into her wet vagina from behind with long hard strokes for the whole shot; his hips and buttocks are clearly visible behind her. ${cap(waiting)} stands at least one body-width away at the side of the table, fully out of arm's reach of her head and mouth, at a 90-degree side position with both hands resting on his own hips; he is only watching, not stroking himself, not touching her, not near her face or lips, and there is no oral contact with him in this shot. Only ${active} is inside her vagina; ${waiting} is not penetrating her and is not the man behind her. Her hands and knees never leave ${ctx.surface}, her torso stays bent in the same doggy position, no POV, no cut, no position change, nobody dresses. All three stay completely nude.`;
}

function standingWallLiftShot(ctx: ForcedCtx, manIdx: 0 | 1, variant: number): string {
  return insertionShot(ctx, { kind: 'insert', pose: 'standingRear', man: manIdx, variant, mode: 'normal' });
}

function standingCarryClimaxEndingShot(ctx: ForcedCtx): string {
  const black = man(ctx, 0);
  const white = ctx.multi ? man(ctx, 1) : '';
  return `One continuous extreme low-angle worm's-eye medium-wide shot from floor level behind <Picture 1>, camera tilted steeply upward, in ${ctx.setting}, no cuts, no POV. The camera sits behind <Picture 1>'s back and looks up at her bare back and ${black}'s front as naked ${black} stands tall facing the camera and holds naked <Picture 1> completely off the floor in a suspended face-to-face carry. <Picture 1> IS TURNED AWAY FROM THE CAMERA WITH HER BACK TO THE LENS: her bare back, shoulder blades, the back of her head, her bare buttocks and the backs of her lifted spread thighs fill the upward view; her face and breasts are hidden against ${black}'s chest and are NOT visible. She is hugging ${black} face-to-face: her chest is pressed to his chest, both her arms are wrapped forward around his neck and shoulders with her hands clasped behind his neck, and her whole body clings to him. ${black}'s face, neck, broad chest, abs and muscular front torso are clearly visible above and around her shoulder, facing down toward her. ${black}'s arms reach down and both hands firmly grab, cup and hoist her two bare thighs and legs up from underneath — one hand under each lifted thigh — dragging her whole weight high off the ground so her body hangs in the air against his front. His hands and forearms keep a firm hold on her lifted legs the entire shot; neither hand ever grips, guides or touches his own penis. Her legs are lifted high and bent apart at his sides, her feet dangling helplessly in the air. The low camera stays behind her and slightly to one side so that, beneath the curve of her raised buttocks and between her wide-spread thighs, it can also clearly see the underside of her crotch where his thick erect penis drives up into her wet vagina from below; the thick shaft visibly slides almost all the way out and rams back balls-deep again and again, her wet lips stretching around it. ${black} hammers her with brutal rapid deep upward thrusts from below, so her whole body jolts and bounces violently on his huge cock, her buttocks slapping against his hips, her back arching and her fingers digging into his shoulders with every impact, while she screams over his shoulder. Thick white creamy fluid coats and visibly oozes from her vagina around the base of his shaft and dangles in white strands, dripping down her thighs. The pounding escalates to the final climax: ${black} slams her down onto his full length one last hardest time, his hips pressed flush against her, and he ROARS as he comes INSIDE her, pumping a huge load of thick hot white semen deep into her vagina; the low camera keeps the penetration in clear upward view as his thick white cum visibly overflows and gushes out around his buried shaft, coating her labia and inner thighs, streaming and dripping down her thighs and buttocks toward the floor. He holds her aloft with both hands gripping her thighs and stays buried deep inside her to the final frame — no withdrawal, no pull-out, no cut, no position change, no quiet threat and no crying aftermath. ${ctx.multi ? `The other clearly different nude man — ${white} — stands one body-width aside in the background, one hand resting on his own hip (arm akimbo), his other arm relaxed at his side; he only watches, never touches her, never strokes his own penis, his arms never block the view and he never enters the penetration. EXACTLY THREE people exist in this shot: <Picture 1>, ${black} and ${white}; no clone and no extra person.` : `EXACTLY TWO people exist in this shot: <Picture 1> and ${black}; no other man, no clone and no extra person.`}`;
}

/** Dense pacing: Chain 30s clip = 5 shots; Pika 15s clip = 3 shots.
 *  Every non-opening clip stays on ONE position for its full duration; the
 *  shots inside a clip are alternate coverage (wide / POV / close) of that
 *  same position, never a pose jump. Only the opening clip changes wardrobe. */
function denseDoggyCoverage(ctx: ForcedCtx, withRelayBookends: boolean): ShotSpec[] {
  const second: 0 | 1 = ctx.multi ? 1 : 0;
  if (ctx.multi) {
    if (withRelayBookends) {
      return [
        // Black inside → white takes over → Black returns: each step is its own clearly-labelled shot.
        { kind: 'relayDoggy', variant: 0 },
        { kind: 'relayDoggy', variant: 1 },
        { kind: 'relayDoggy', variant: 2 },
        // Same doggy pose continues: pure rear-entry POV, then a third-person return to Black man.
        { kind: 'insert', pose: 'doggy', man: 0, variant: 3, mode: 'pov' },
        { kind: 'insert', pose: 'doggy', man: 1, variant: 4, mode: 'normal' },
      ];
    }
    return [
      { kind: 'relayDoggy', variant: 0 },
      { kind: 'relayDoggy', variant: 1 },
      // Continue the exact same doggy position from the white man's eyes: pure rear-entry POV.
      { kind: 'insert', pose: 'doggy', man: 1, variant: 1, mode: 'pov' },
    ];
  }
  return [
    { kind: 'insert', pose: 'doggy', man: 0, variant: 0, mode: 'normal' },
    { kind: 'insert', pose: 'doggy', man: 0, variant: 1, mode: 'pov' },
    { kind: 'insert', pose: 'doggy', man: 0, variant: 2, mode: 'close' },
    ...(withRelayBookends
      ? [
          { kind: 'insert', pose: 'doggy', man: 0, variant: 3, mode: 'normal' } as ShotSpec,
          { kind: 'insert', pose: 'doggy', man: 0, variant: 4, mode: 'pov' } as ShotSpec,
        ]
      : []),
  ];
}

/** 双插口交：后入抽插 + 口交同时进行。POV 版本必须来自“口交者”的第一人称视线。 */
function doggyDoubleOralShots(ctx: ForcedCtx, base = 0): ShotSpec[] {
  if (!ctx.multi) {
    return [
      { kind: 'insert', pose: 'doggy', man: 0, variant: base + 3, mode: 'normal' },
      { kind: 'insert', pose: 'doggy', man: 0, variant: base + 4, mode: 'pov' },
    ];
  }
  return [
    { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'normal', variant: base },
    { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'pov', variant: base + 1 },
  ];
}

function cowgirlDoubleOralShots(ctx: ForcedCtx, base = 0): ShotSpec[] {
  if (!ctx.multi) {
    return [
      { kind: 'insert', pose: 'cowgirl', man: 0, variant: base + 1, mode: 'normal' },
      { kind: 'insert', pose: 'cowgirl', man: 0, variant: base + 2, mode: 'pov' },
    ];
  }
  return [
    { kind: 'cowgirlOral', bottom: 1, mode: 'normal', variant: base },
    { kind: 'cowgirlOral', bottom: 1, mode: 'pov', variant: base + 1 },
  ];
}

function buildDenseChain20(ctx: ForcedCtx): ShotSpec[] {
  return [
    // Clip 1 · 30s / 5 shots · ONE unbroken dressed opening take (weighted by backend to ~62% of clip)
    // followed by four static dressed hold shots; no second chase/catch/carry can be replayed.
    { kind: 'completeOpeningDressed' },
    { kind: 'dressedHold', variant: 0 },
    { kind: 'dressedHold', variant: 1 },
    { kind: 'dressedHold', variant: 2 },
    { kind: 'dressedHold', variant: 3 },
    // Clip 2 · 30s / 8 shots · the only undressing, then immediately the forced foreplay:
    // cunnilingus POV (her eyes) and fingering-to-squirt POV (his eyes); then doggy: two men alternate, pure rear POV, doggy double-oral wide + POV
    { kind: 'undress' },
    { kind: 'foreplay', stage: 'lick', mode: 'close', man: 0, variant: 0 },
    { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
    { kind: 'relayDoggy', variant: 0 },
    { kind: 'relayDoggy', variant: 1 },
    { kind: 'insert', pose: 'doggy', man: 0, variant: 3, mode: 'pov' },
    ...(ctx.multi
      ? ([
          { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'normal', variant: 0 },
          { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'pov', variant: 1 },
        ] as ShotSpec[])
      : ([
          { kind: 'blowjob', man: 0, variant: 0, mode: 'normal' },
          { kind: 'blowjob', man: 0, variant: 1, mode: 'pov' },
        ] as ShotSpec[])),
    // Clip 3 · 30s / 4 shots · standing rear entry against a real in-scene support; then one leg lifts and stays lifted
    { kind: 'insert', pose: 'standingRear', man: 0, variant: 3, mode: 'normal' },
    { kind: 'insert', pose: 'standingRear', man: 0, variant: 4, mode: 'pov' },
    { kind: 'insert', pose: 'liftedLeg', man: 0, variant: 5, mode: 'normal' },
    { kind: 'insert', pose: 'liftedLeg', man: 0, variant: 6, mode: 'pov' },
    // Clip 4 · 30s / 5 shots · suspended rear-entry carry from behind (hands cup her thighs from underneath), low-angle, female POV, climax + quiet threat
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 0, mode: 'normal' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 4, mode: 'lowAngle' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 2, mode: 'normal' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 1, mode: 'pov' },
    { kind: 'standingCarryClimaxEnding' },
  ];
}

function buildDensePika12(ctx: ForcedCtx): ShotSpec[] {
  return [
    // Clip 1 · 15s / 3 shots · dressed opening ending in the single undress
    { kind: 'fleeChaseCatch' },
    { kind: 'threatBegSlap' },
    { kind: 'chokeCarryUndress' },
    // Clip 2 · 15s / 5 shots · immediately after the undress: forced cunnilingus POV (her eyes), fingering-to-squirt POV (his eyes), then doggy
    ...(ctx.multi
      ? ([
          { kind: 'foreplay', stage: 'lick', mode: 'close', man: 0, variant: 0 },
          { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
          { kind: 'relayDoggy', variant: 0 },
          { kind: 'relayDoggy', variant: 1 },
          { kind: 'insert', pose: 'doggy', man: 1, variant: 1, mode: 'pov' },
        ] as ShotSpec[])
      : ([
          { kind: 'foreplay', stage: 'lick', mode: 'close', man: 0, variant: 0 },
          { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
          { kind: 'blowjob', man: 0, variant: 0, mode: 'normal' },
          { kind: 'blowjob', man: 0, variant: 1, mode: 'pov' },
          { kind: 'blowjob', man: 0, variant: 2, mode: 'close' },
        ] as ShotSpec[])),
    // Clip 3 · 15s / 3 shots · single man: doggy normal, POV, close; multi: standing rear entry + lifted leg
    ...(ctx.multi
      ? ([
          { kind: 'insert', pose: 'standingRear', man: 0, variant: 3, mode: 'normal' },
          { kind: 'insert', pose: 'liftedLeg', man: 0, variant: 5, mode: 'normal' },
          { kind: 'insert', pose: 'liftedLeg', man: 0, variant: 6, mode: 'pov' },
        ] as ShotSpec[])
      : ([
          { kind: 'insert', pose: 'doggy', man: 0, variant: 3, mode: 'normal' },
          { kind: 'insert', pose: 'doggy', man: 0, variant: 4, mode: 'pov' },
          { kind: 'insert', pose: 'doggy', man: 0, variant: 5, mode: 'close' },
        ] as ShotSpec[])),
    // Clip 4 · 15s / 4 shots · suspended rear-entry carry from behind: normal, low-angle, strict female POV, climax + quiet threat
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 0, mode: 'normal' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 4, mode: 'lowAngle' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 1, mode: 'pov' },
    { kind: 'standingCarryClimaxEnding' },
  ];
}

function buildDensePika24(ctx: ForcedCtx): ShotSpec[] {
  const cowMan: 0 | 1 = ctx.multi ? 1 : 0;
  const doggyOralBlock: ShotSpec[] = ctx.multi
    ? [
        { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'normal', variant: 0 },
        { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'pov', variant: 1 },
        { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'close', variant: 2 },
      ]
    : [
        { kind: 'blowjob', man: 0, variant: 0, mode: 'normal' },
        { kind: 'blowjob', man: 0, variant: 1, mode: 'pov' },
        { kind: 'blowjob', man: 0, variant: 2, mode: 'close' },
      ];
  const cowgirlBlock: ShotSpec[] = ctx.multi
    ? [
        { kind: 'insert', pose: 'cowgirl', man: cowMan, variant: 1, mode: 'normal' },
        { kind: 'insert', pose: 'cowgirl', man: cowMan, variant: 3, mode: 'close' },
        { kind: 'cowgirlOral', bottom: 1, mode: 'normal', variant: 0 },
        { kind: 'cowgirlOral', bottom: 1, mode: 'pov', variant: 1 },
      ]
    : [
        { kind: 'insert', pose: 'cowgirl', man: 0, variant: 1, mode: 'normal' },
        { kind: 'insert', pose: 'cowgirl', man: 0, variant: 2, mode: 'pov' },
        { kind: 'insert', pose: 'cowgirl', man: 0, variant: 3, mode: 'close' },
        { kind: 'insert', pose: 'cowgirl', man: 0, variant: 4, mode: 'normal' },
      ];
  return [
    // Clip 1 · 15s / 3 shots · dressed opening
    { kind: 'fleeChaseCatch' },
    { kind: 'threatBegSlap' },
    { kind: 'chokeCarry' },
    // Clip 2 · 15s / 3 shots · the one and only undressing, then immediately the forced foreplay:
    // cunnilingus POV (her eyes) and fingering-to-squirt POV (his eyes)
    { kind: 'undress' },
    { kind: 'foreplay', stage: 'lick', mode: 'close', man: 0, variant: 0 },
    { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
    // Clip 3 · 15s / 3 shots · two men alternate in doggy, then pure rear POV in the same position
    { kind: 'relayDoggy', variant: 0 },
    { kind: 'relayDoggy', variant: 1 },
    { kind: 'insert', pose: 'doggy', man: 1, variant: 1, mode: 'pov' },
    // Clip 4 · 15s / 3 shots · doggy double-oral (rear POV stays on Black man; white man's throat POV)
    ...doggyOralBlock,
    // Clip 5 · 15s / 4 shots · cowgirl normal + close, then cowgirl double-oral normal + strict POV from the standing man's eyes
    ...cowgirlBlock,
    // Clip 6 · 15s / 3 shots · reverse cowgirl normal, strict POV, close
    { kind: 'insert', pose: 'reverseCowgirl', man: 0, variant: 4, mode: 'normal' },
    { kind: 'insert', pose: 'reverseCowgirl', man: 0, variant: 5, mode: 'pov' },
    { kind: 'insert', pose: 'reverseCowgirl', man: 0, variant: 6, mode: 'close' },
    // Clip 7 · 15s / 3 shots · standing bent-over rear entry, then one leg lifted high and kept lifted
    { kind: 'insert', pose: 'standingRear', man: 0, variant: 3, mode: 'normal' },
    { kind: 'insert', pose: 'liftedLeg', man: 0, variant: 5, mode: 'normal' },
    { kind: 'insert', pose: 'liftedLeg', man: 0, variant: 6, mode: 'pov' },
    // Clip 8 · 15s / 4 shots · suspended rear-entry carry from behind: normal, low-angle, strict female POV, climax + quiet threat (no sex after)
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 0, mode: 'normal' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 4, mode: 'lowAngle' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 1, mode: 'pov' },
    { kind: 'standingCarryClimaxEnding' },
  ];
}

function buildDensePika36(ctx: ForcedCtx): ShotSpec[] {
  const cowMan: 0 | 1 = ctx.multi ? 1 : 0;
  const cowgirlOralBlock: ShotSpec[] = ctx.multi
    ? [
        { kind: 'cowgirlOral', bottom: 1, mode: 'normal', variant: 0 },
        { kind: 'cowgirlOral', bottom: 1, mode: 'pov', variant: 1 },
        { kind: 'cowgirlOral', bottom: 1, mode: 'close', variant: 2 },
      ]
    : [
        { kind: 'insert', pose: 'cowgirl', man: 0, variant: 4, mode: 'normal' },
        { kind: 'insert', pose: 'cowgirl', man: 0, variant: 5, mode: 'pov' },
        { kind: 'insert', pose: 'cowgirl', man: 0, variant: 6, mode: 'close' },
      ];
  return [
    // Clip 1 · 15s / 3 shots · fully dressed opening
    { kind: 'fleeChaseCatch' },
    { kind: 'threatBegSlap' },
    { kind: 'chokeCarry' },
    // Clip 2 · 15s / 3 shots · the only undressing, then immediately the forced foreplay:
    // cunnilingus POV (her eyes) and fingering-to-squirt POV (his eyes)
    { kind: 'undress' },
    { kind: 'foreplay', stage: 'lick', mode: 'close', man: 0, variant: 0 },
    { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
    // Clip 3 · 15s / 3 shots · two men alternate doggy + pure rear POV
    { kind: 'relayDoggy', variant: 0 },
    { kind: 'relayDoggy', variant: 1 },
    { kind: 'insert', pose: 'doggy', man: 1, variant: 1, mode: 'pov' },
    // Clip 4 · 15s / 3 shots · multi: Black man returns in doggy, then doggy double-oral normal + strict POV;
    // single: forced blowjob normal, male POV, close-up
    ...(ctx.multi
      ? ([
          { kind: 'relayDoggy', variant: 2 },
          { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'normal', variant: 0 },
          { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'pov', variant: 1 },
        ] as ShotSpec[])
      : ([
          { kind: 'blowjob', man: 0, variant: 0, mode: 'normal' },
          { kind: 'blowjob', man: 0, variant: 1, mode: 'pov' },
          { kind: 'blowjob', man: 0, variant: 2, mode: 'close' },
        ] as ShotSpec[])),
    // Clip 5 · 15s / 3 shots · cowgirl core: normal, strict POV, close
    { kind: 'insert', pose: 'cowgirl', man: cowMan, variant: 1, mode: 'normal' },
    { kind: 'insert', pose: 'cowgirl', man: cowMan, variant: 2, mode: 'pov' },
    { kind: 'insert', pose: 'cowgirl', man: cowMan, variant: 3, mode: 'close' },
    // Clip 6 · 15s / 3 shots · cowgirl + standing oral double penetration: normal, strict first-person POV, close
    ...cowgirlOralBlock,
    // Clip 7 · 15s / 3 shots · reverse cowgirl normal, POV, close
    { kind: 'insert', pose: 'reverseCowgirl', man: 0, variant: 4, mode: 'normal' },
    { kind: 'insert', pose: 'reverseCowgirl', man: 0, variant: 5, mode: 'pov' },
    { kind: 'insert', pose: 'reverseCowgirl', man: 0, variant: 6, mode: 'close' },
    // Clip 8 · 15s / 3 shots · standing bent-over rear entry, then one leg lifted high and kept lifted
    { kind: 'insert', pose: 'standingRear', man: 0, variant: 3, mode: 'normal' },
    { kind: 'insert', pose: 'liftedLeg', man: 0, variant: 5, mode: 'normal' },
    { kind: 'insert', pose: 'liftedLeg', man: 0, variant: 6, mode: 'pov' },
    // Clip 9 · 15s / 3 shots · missionary normal, POV, close
    { kind: 'insert', pose: 'missionary', man: cowMan, variant: 2, mode: 'normal' },
    { kind: 'insert', pose: 'missionary', man: cowMan, variant: 3, mode: 'pov' },
    { kind: 'insert', pose: 'missionary', man: cowMan, variant: 4, mode: 'close' },
    // Clip 10 · 15s / 3 shots · suspended rear-entry carry from behind: normal, low-angle, strict female POV
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 0, mode: 'normal' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 4, mode: 'lowAngle' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 1, mode: 'pov' },
    // Clip 11 · 15s / 3 shots · carry continues with hard pounding (normal, low-angle, female POV)
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 2, mode: 'normal' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 5, mode: 'lowAngle' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 3, mode: 'pov' },
    // Clip 12 · 15s / 3 shots · carrying her by both legs into the final low-angle pounding and internal creampie finish
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 7, mode: 'normal' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 6, mode: 'lowAngle' },
    { kind: 'standingCarryClimaxEnding' },
  ];
}

function renderSpecRaw(ctx: ForcedCtx, spec: ShotSpec): string {
  switch (spec.kind) {
    case 'establish': return establishShot(ctx);
    case 'chase': return chaseShot(ctx);
    case 'threat': return threatShot(ctx);
    case 'beg': return begShot(ctx);
    case 'slap': return slapShot(ctx);
    case 'chokeCarry': return chokeCarryShot(ctx);
    case 'violence': return violenceShot(ctx);
    case 'carry': return carryShot(ctx);
    case 'undress': return undressShot(ctx);
    case 'undressAfter': return undressAfterShot(ctx, spec.part);
    case 'awaitDressed': return awaitDressedShot(ctx);
    case 'fleeChaseCatch': return fleeChaseCatchShot(ctx);
    case 'threatBegSlap': return threatBegSlapShot(ctx);
    case 'chokeCarryUndress': return chokeCarryUndressShot(ctx);
    case 'ending': return endingVariantShot(ctx, spec.part ?? 0);
    case 'aftermath': return aftermathShot(ctx);
    case 'dualFinish': return dualFinishShot(ctx);
    case 'finish': return finishShot(ctx);
    case 'insert': return insertionShot(ctx, spec);
    case 'blowjob': return blowjobShot(ctx, spec);
    case 'cowgirlOral': return cowgirlOralShot(ctx, spec);
    case 'doggyOral': return doggyOralShot(ctx, spec);
    case 'foreplay': return foreplayShot(ctx, spec);
    case 'completeOpening': return completeOpeningShot(ctx);
    case 'completeOpeningDressed': return completeOpeningDressedShot(ctx);
    case 'dressedHold': return dressedHoldShot(ctx, spec.variant);
    case 'relayDoggy': return relayDoggyShot(ctx, spec.variant);
    case 'standingWallLift': return standingWallLiftShot(ctx, spec.man, spec.variant);
    case 'standingCarryClimaxEnding': return standingCarryClimaxEndingShot(ctx);
  }
}

function sceneLockFor(ctx: ForcedCtx, spec: ShotSpec): string {
  const openingKinds = new Set(['establish', 'chase', 'threat', 'beg', 'slap', 'fleeChaseCatch', 'threatBegSlap', 'violence']);
  const movingKinds = new Set(['chokeCarry', 'carry', 'chokeCarryUndress', 'completeOpening', 'completeOpeningDressed']);
  if (openingKinds.has(spec.kind)) {
    return `SCENE LOCK: this shot is in ${ctx.opening}. Keep the same architecture, furniture, props, floor, wall materials, lighting and colour palette as the previous shot. Stay inside this one location; do not add any other room, building, outdoor location or vehicle that is not already part of ${ctx.opening}.`;
  }
  if (movingKinds.has(spec.kind)) {
    return `SCENE LOCK: this shot moves only from ${ctx.opening} into ${ctx.setting}; no other location exists. Keep the same continuous space, props and lighting, and do not cut to any third location, street, different room or different vehicle.`;
  }
  const same = ctx.opening.trim().toLowerCase() === ctx.setting.trim().toLowerCase();
  const stay = same
    ? `Stay in exactly this one location ${ctx.setting}; keep the same architecture, walls, furniture, props, floor, lighting and colour palette, and the same surface under her body.`
    : `Keep the same architecture, walls, furniture, props, floor, lighting and colour palette in ${ctx.setting}; keep the same surface under her body. Do not return to ${ctx.opening}.`;
  return `SCENE LOCK: this shot stays in ${ctx.setting}, the exact same place shown in the previous shot. ${stay} Do not introduce any new room, building, outdoor location or vehicle.`;
}

function renderSpec(ctx: ForcedCtx, spec: ShotSpec): string {
  const text = `${renderSpecRaw(ctx, spec)} ${sceneLockFor(ctx, spec)}`;
  const penetrating = spec.kind === 'insert'
    || spec.kind === 'cowgirlOral'
    || spec.kind === 'doggyOral'
    || spec.kind === 'dualFinish'
    || spec.kind === 'finish'
    || spec.kind === 'relayDoggy'
    || spec.kind === 'standingWallLift'
    || spec.kind === 'standingCarryClimaxEnding'
    || (spec.kind === 'foreplay' && spec.stage === 'finger');
  const throat = spec.kind === 'blowjob';
  const vocal = throat
    ? ' VOCAL LOCK: while her mouth and throat are filled by his penis in this shot, <Picture 1> is clearly and continuously heard: wet gagging, muffled choking moans and high breathy gasps timed to every pump of his hips into her mouth, mixed with broken sobbing and tearful whimpering; her voice is never silent and is never covered by music.'
    : penetrating
    ? (spec.kind === 'insert' && spec.pose === 'pileDriver'
      ? ' VOCAL LOCK: while she is being slowly and deeply penetrated in this shot, <Picture 1> is clearly and continuously heard: long low breathy moans and high gasping/panting in time with every slow full-depth downward stroke, mixed with broken sobbing, whimpering and tearful crying; her voice is never silent and is never covered by music.'
      : ' VOCAL LOCK: while she is being penetrated or fingered in this shot, <Picture 1> is clearly and continuously heard: loud rhythmic moans and high breathy gasping/panting in time with every thrust or pump of his fingers, mixed with broken sobbing, whimpering and tearful crying; her voice is never silent and is never covered by music.')
    : '';
  return ctx.multi ? `${text} ${CAST_LOCK}${vocal}` : `${text}${vocal}`;
}

type DialogueItem = { index: number; text: string };
function forcedDialoguePlan(ctx: ForcedCtx, specs: ShotSpec[]): DialogueItem[] {
  const plan: DialogueItem[] = [];
  const add = (index: number, speaker: 'S1' | 'S2', chinese: string, delivery: string) => {
    const idx = Math.max(0, Math.min(specs.length - 1, index));
    const who = speaker === 'S2' ? 'adult man S2' : 'adult woman S1';
    plan.push({ index: idx, text: `Spoken aloud once by ${who} only, one dry close-mic take, ${delivery}: (${speaker}): <d>[Chinese] ${chinese}</d>` });
  };
  const find = (kinds: string[]) => specs.findIndex((x) => kinds.includes(x.kind));
  const threatIdx = find(['threat', 'threatBegSlap', 'completeOpening']);
  const begIdx = find(['beg', 'threatBegSlap', 'completeOpening']);
  const undressIdx = find(['undress', 'chokeCarryUndress', 'completeOpening']);
  // 男主这句压在「站立背面抱起 + 低角度仰拍特写抽插」那一镜上：台词期间镜头里阴茎持续可见地插入抽动。
  const finishIdx = specs.findIndex((x) => x.kind === 'insert' && x.pose === 'standingCarry' && x.mode === 'lowAngle');
  const legacyFinishIdx = find(['dualFinish', 'finish', 'standingCarryClimaxEnding']);
  const resolvedFinishIdx = finishIdx >= 0 ? finishIdx : legacyFinishIdx;
  const endingIdxs = specs.map((x, i) => (x.kind === 'ending' ? i : -1)).filter((i) => i >= 0);
  if (endingIdxs.length === 0) {
    const fallback = find(['aftermath']);
    if (fallback >= 0) endingIdxs.push(fallback);
  }
  if (threatIdx >= 0) add(threatIdx, 'S2', '别跑。今天没人会来救你。', 'crisp low adult male voice, cold and commanding');
  const compactOpening = threatIdx >= 0 && threatIdx === begIdx && threatIdx === undressIdx;
  if (begIdx >= 0 && !compactOpening) add(begIdx, 'S1', '求求你们……放过我吧……', 'trembling tearful adult female voice, sobbing and pleading');
  if (undressIdx >= 0 && !compactOpening) add(undressIdx, 'S1', '不要……放开我……好疼……', 'trembling tearful adult female voice, crying and begging through broken sobs');
  if (compactOpening && begIdx >= 0) add(begIdx, 'S1', '求求你们……放过我吧……', 'trembling tearful adult female voice, sobbing and pleading');
  if (resolvedFinishIdx >= 0) add(resolvedFinishIdx, 'S2', '再跑啊？给我好好受着，这就是不听话的下场。', 'harsh mocking adult male voice, cruel and dominant, spoken in rhythm with his ongoing deep hard thrusts while his thick erect penis visibly keeps sliding in and out of her wet vagina throughout the entire line');
  if (endingIdxs.length > 0) {
    add(endingIdxs[0], 'S2', '记住这张脸。敢说报警，下次可没这么客气。闭嘴，别哭了。', 'cold threatening adult male voice, staying in place');
    add(endingIdxs[Math.min(1, endingIdxs.length - 1)], 'S1', '呜……我不敢了……好疼……', 'soft broken adult female voice, sobbing');
  }
  return plan;
}

/** Build the complete forced narrative H3 shot list for any duration preset. */
export function buildForcedNarrative(args: {
  theme: SequenceTheme; rawPrompts: string[]; duration: ThemeDuration; setting?: string; surface?: string; multiMan?: boolean; pace?: ForcedPace;
}): string[] {
  const pace = args.pace || 'pika15';
  const duration: ThemeDuration = pace === 'chain30'
    ? 120
    : args.duration <= 60 ? 60 : args.duration >= 180 ? 180 : 120;
  const expectedTotal = pace === 'chain30' ? 22 : duration === 60 ? 15 : duration === 180 ? 36 : 26;
  const ctx = buildCtx(args.theme, expectedTotal, duration, args.multiMan);
  if (args.setting) ctx.setting = args.setting;
  if (args.surface) ctx.surface = args.surface;
  const specs = pace === 'chain30'
    ? buildDenseChain20(ctx)
    : duration === 60 ? buildDensePika12(ctx) : duration === 180 ? buildDensePika36(ctx) : buildDensePika24(ctx);
  const total = specs.length;
  ctx.total = total;
  const slots = specs.map((spec) => renderSpec(ctx, spec));
  for (const item of forcedDialoguePlan(ctx, specs)) {
    const idx = Math.max(0, Math.min(total - 1, item.index));
    slots[idx] = `${slots[idx]} ${item.text}`;
  }
  return slots;
}

/** First-frame continuation used by random draw / first-frame-to-video. */
export function buildForcedFirstFrameContinuation(args: {
  theme: SequenceTheme; duration: ThemeDuration; shotCount: number;
  firstState: ForcedFirstFrameState; firstAct: ForcedFirstFrameAct; multiMan?: boolean;
  openingShot: string; setting?: string; surface?: string;
}): string[] {
  const total = Math.max(6, Math.min(30, Math.round(args.shotCount || SHOT_COUNT[args.duration] || 20)));
  const ctx = buildCtx(args.theme, total, args.duration, args.multiMan);
  if (args.setting) ctx.setting = args.setting;
  if (args.surface) ctx.surface = args.surface;
  const opening = String(args.openingShot || '').trim();
  const firstState = args.firstState === 'unknown' ? 'clothed' : args.firstState;
  const firstAct = args.firstAct || 'none';
  if (firstState === 'clothed' && firstAct === 'none') {
    return buildForcedNarrative({ theme: args.theme, rawPrompts: [], duration: args.duration, setting: ctx.setting, surface: ctx.surface, multiMan: args.multiMan }).slice(0, total);
  }
  const base = buildForcedNarrative({ theme: args.theme, rawPrompts: [], duration: args.duration, setting: ctx.setting, surface: ctx.surface, multiMan: args.multiMan });
  if (firstAct === 'facial') {
    const out = [opening || `Static medium shot: naked <Picture 1> kneels in ${ctx.setting}, semen streaking her face and chest.`];
    const clean = aftermathShot(ctx).replace('Aftermath ending shot', 'Aftermath shot');
    while (out.length < total - 1) out.push(clean);
    out.push(clean);
    return out.slice(0, total);
  }
  // Already in an act: keep the given first frame, then continue with the compact action stream (skip the story prologue).
  const introLen = total >= 20 ? 5 : 4;
  const isAct = firstAct !== 'none';
  const tail = isAct ? base.slice(introLen) : base.slice(1);
  const out = [opening || base[0], ...tail];
  while (out.length < total) out.push(base[base.length - 1]);
  return out.slice(0, total);
}
