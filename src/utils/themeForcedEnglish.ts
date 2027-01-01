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
import { DUAL_GANG_VISUALS, isDualGangTheme } from '../data/dualGangThemes';
import { buildDualGangNarrative } from './dualGangEnglish';
import { THEME_SHOT_COUNTS } from './themeShotPlan';

export type ForcedFirstFrameState = 'clothed' | 'partial' | 'nude' | 'unknown';
export type ForcedFirstFrameAct = 'facial' | 'penetration' | 'female_oral' | 'male_oral' | 'fingering' | 'none';
export type ForcedPace = 'chain30' | 'pika15';

export const FORCED_CHAIN30_WORKFLOW_ID = '2117221178451431425';
export function forcedPaceFromWorkflow(workflowId?: string): ForcedPace {
  return workflowId === FORCED_CHAIN30_WORKFLOW_ID ? 'chain30' : 'pika15';
}
export function forcedDurationForWorkflow(duration: ThemeDuration, workflowId?: string): ThemeDuration {
  // Chain30 固定 120s / 22 镜；其余工作流按用户选择的时长原样出片（15/30 秒也走短叙事）。
  if (forcedPaceFromWorkflow(workflowId) === 'chain30') return 120;
  return duration;
}
export function forcedPaceTag(pace: ForcedPace, shotCount: number): string {
  return `[H3_PACE:${pace}_${shotCount}]`;
}
export function forcedShotCountForWorkflow(duration: ThemeDuration, workflowId?: string): number {
  if (forcedPaceFromWorkflow(workflowId) === 'chain30') return 22;
  return SHOT_COUNT[duration];
}

const SHOT_COUNT: Record<ThemeDuration, number> = THEME_SHOT_COUNTS;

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
  '海边礁石深夜强暴': { opening: 'the wet seaside rocks at night with crashing waves', final: 'the wet seaside rocks at night with crashing waves', surface: 'the wet rock ledge', outfit: 'a thin jacket and short skirt' },
  '地下电梯': { opening: 'a dim cramped underground elevator car of an apartment building at night', final: 'a dim cramped underground elevator car of an apartment building at night', surface: 'the elevator floor', outfit: 'a dark tailored commuter jacket over a white blouse, a fitted pencil skirt and low heels' },
  // 新增强制凌辱主题（theme_599 ~ theme_610）
  '女钟表匠闭店夜修': { opening: 'the narrow aisle of a closed clockmaker\'s shop at night, walls covered with ticking clocks', final: 'the closed clockmaker\'s workshop at night', surface: 'the velvet-lined oak watchmaker\'s workbench', outfit: 'a grey wool cardigan over a white shirt, a dark blue midi skirt, black tights and flat leather shoes' },
  '女茶艺师茶室夜关': { opening: 'the bamboo-curtained corridor of a traditional tea house after closing at night', final: 'the tea room of the traditional tea house after closing at night', surface: 'the low wooden tea table', outfit: 'a pale celadon qipao, a cream knit shawl and embroidered cloth shoes' },
  '女饲养员闭园饲料间': { opening: 'the dim service yard behind the zoo feed store after closing at night', final: 'the dim zoo feed store stacked with burlap sacks', surface: 'a thick bale of dry straw', outfit: 'an olive-green keeper\'s uniform shirt, khaki cargo trousers, tall rubber boots and canvas gloves' },
  '女气象观测员山顶夜班': { opening: 'the narrow iron stairs of a solitary mountaintop weather station in a snowstorm at night', final: 'the cramped instrument room of the mountaintop weather station', surface: 'the narrow cot beside the instrument console', outfit: 'a navy insulated storm jacket, a grey turtleneck sweater, black thermal trousers and hiking boots' },
  '女花匠苗圃雨夜抢修': { opening: 'the muddy path through a glass greenhouse in heavy night rain', final: 'the rain-soaked potting shed of the glass greenhouse', surface: 'the potting workbench covered with flower pots and soil', outfit: 'dark green waterproof bib overalls over a cream sweater, dark grey trousers and rubber boots' },
  '女陶艺师窑房夜守': { opening: 'the narrow brick courtyard beside a pottery kiln shed at night, firelight on the walls', final: 'the fire-lit pottery studio beside the brick kiln', surface: 'the heavy clay-splattered worktable', outfit: 'a clay-stained canvas apron over a black tank top, loose linen trousers and ankle boots' },
  '女伴娘婚礼夜宴后': { opening: 'the lantern-lit garden corridor of a private estate after a wedding banquet at night', final: 'the pavilion in the garden courtyard of the private estate at night', surface: 'the long stone table in the courtyard pavilion', outfit: 'a dusty-pink satin bridesmaid dress, a cream sheer shawl and silver heeled shoes' },
  '女同传译员峰会深夜': { opening: 'the silent corridor of a convention centre after the summit at night, emergency lights only', final: 'the dark conference hall of the convention centre', surface: 'the long walnut conference table', outfit: 'a navy pantsuit, an ivory silk blouse and black low heels' },
  '女古筝演奏者琴房夜练': { opening: 'the bamboo-shadowed courtyard of a traditional Chinese music room at night', final: 'the dim wooden music room with a guzheng lying on the floor', surface: 'the low wooden platform beside the guzheng', outfit: 'a pale lavender hanfu-style dress with sheer white sleeves and embroidered cloth shoes' },
  '女新闻主播深夜演播厅': { opening: 'the dim backstage corridor of a television news studio after midnight', final: 'the dark television news studio lit only by the teleprompter glow', surface: 'the anchor desk of the news studio', outfit: 'a burgundy fitted dress, a cream blazer and black stiletto heels' },
  '女酿酒师酒窖夜巡': { opening: 'the arched stone corridor of a hillside winery cellar at night', final: 'the underground oak-barrel cellar of the hillside winery', surface: 'the tasting table at the centre of the barrel cellar', outfit: 'an olive waxed barn jacket over a cream turtleneck sweater, dark work trousers and leather boots' },
  '女牙医诊所闭门夜诊': { opening: 'the dim corridor of a closed dental clinic at night, emergency lights only', final: 'the dark treatment room of the dental clinic', surface: 'the dental treatment chair', outfit: 'a white clinical coat over navy scrubs and white clogs' },
};

function visualsFor(theme: SequenceTheme): ThemeVisual {
  const dual = DUAL_GANG_VISUALS[theme.title];
  if (dual) return dual;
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

type Pose = 'missionary' | 'doggy' | 'cowgirl' | 'standingRear' | 'liftedLeg' | 'reverseCowgirl' | 'standingCarry' | 'pileDriver' | 'kneelStandRear';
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
  | { kind: 'completeOpening' | 'completeOpeningDressed' | 'standingCarryClimaxEnding' | 'creampieAftermath' }
  | { kind: 'dressedHold'; variant: number }
  | { kind: 'relayDoggy'; variant: number; pov?: boolean }
  | { kind: 'standingWallLift'; man: 0 | 1; variant: number }
  | { kind: 'ending'; part?: 0 | 1 | 2 }
  | { kind: 'insert'; pose: Pose; man: 0 | 1; variant: number; mode: ShotMode }
  | { kind: 'blowjob'; man: 0; mode: 'normal' | 'pov' | 'close'; variant: number }
  | { kind: 'cowgirlOral'; bottom: 0 | 1; mode: ShotMode; variant: number }
  | { kind: 'doggyOral'; rear: 0 | 1; mouth: 0 | 1; mode: 'normal' | 'pov' | 'close' | 'rearPov'; variant: number }
  | { kind: 'foreplay'; stage: 'lick' | 'finger'; mode: 'close' | 'normal' | 'close'; man: 0 | 1; variant: number }
  | { kind: 'sixtyNine'; mode: 'normal' | 'manPov' | 'womanPov'; man: 0 | 1 };

function buildCtx(theme: SequenceTheme, total: number, duration: ThemeDuration, multi?: boolean): ForcedCtx {
  const v = visualsFor(theme);
  return {
    theme, total, duration,
    multi: typeof multi === 'boolean' ? multi : isForcedMultiMan(theme),
    opening: v.opening, setting: v.final, surface: v.surface, outfit: v.outfit,
  };
}

function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }
// 海边礁石夜景（theme_433）：整部片全程露天礁石，不能出现室内地面/墙面/家具/床头等暗示。
function isSeasideNight(ctx: ForcedCtx): boolean {
  return /seaside rocks|crashing waves|wet rock ledge/i.test(`${ctx.setting} ${ctx.surface}`);
}
function outdoorizeSeaside(ctx: ForcedCtx, input: string): string {
  if (!isSeasideNight(ctx)) return input;
  let out = input;
  out = out.replace(/a wall or a sturdy piece of furniture that is actually visible in ([^.(]+) \(never a wall or object that is not in the scene\)/g, 'a wet rock ledge that is actually visible in $1 (never a stand-in object that is not in the scene)');
  out = out.replace(/hands braced on a real support/g, 'hands braced on the wet rock ledge in front of her');
  out = out.replace(/hands resting on a real support/g, 'hands resting on the wet rock ledge in front of her');
  out = out.replace(/on a real support or her own thighs/g, 'on the wet rock ledge ahead of her or her own thighs');
  out = out.replace(/a real support/g, 'the wet rock ledge');
  out = out.replace(/\bthe bare floor\b/g, 'the wet rock');
  out = out.replace(/\bfloor level\b/g, 'rock level');
  out = out.replace(/\bfloor height\b/g, 'ground level');
  out = out.replace(/\bthe floor\b/g, 'the wet rock');
  out = out.replace(/at mattress height/g, 'at hip height low over the wet rock');
  out = out.replace(/\bNaked the man\b/g, 'The naked man');
  out = out.replace(/\bnaked the man\b/g, 'the naked man');
  return out;
}
function man(ctx: ForcedCtx, idx: 0 | 1): string {
  return ctx.multi ? (idx === 0 ? 'the Black man' : 'the white man') : 'the man';
}

// ---------- story / staging shots (compact, fully dressed until undress) ----------
const MAN_OUTFIT = 'black long-sleeve tactical shirts, black cargo trousers and heavy boots';
// 每次多人镜头都重复一次“演员锁定”。Pika / H3 没有上传两位男主的参考图，只能靠文本锁定；
// 只在顶部 subject_definitions 写一次不够，脱衣镜头仍会把黑人男生成第二个白人男。
const CAST_LOCK = 'Cast: <Picture 1> (the woman), Subject 2 (the Black man) and Subject 3 (the white man); each appears once.';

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
    ? `Continuous medium tracking shot, ${ctx.opening} into ${ctx.setting}. The dark-skinned Black man (Subject 2, tall muscular, short black buzz cut, full beard) steps behind kneeling <Picture 1>, clamps one hand around her throat and squeezes until she chokes and goes completely limp. He swings her limp body over his shoulder and carries her from ${ctx.opening} into ${ctx.setting} while the fair-skinned white man (Subject 3, tall muscular, short dark-blond hair, clean-shaven) follows them inside; the Black man lays her on ${ctx.surface}. Standing over her, the Black man and the white man immediately tear off all her clothes and strip off their own shirts and trousers until all three are completely nude. Throughout the undressing and after it, the two men remain two unmistakably different people: one Black man with deep dark-brown skin, short black hair and a full beard, and one white man with fair skin, short dark-blond hair and a clean-shaven face; each man appears exactly once, one of each. All three are fully dressed at the start of this shot and completely nude by the end. This is the only carry and the only undressing in the entire film.`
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
  kneelStandRear: 'kneeling rear-entry position (女跪臀朝镜头、男站立身后弯腰后入): she kneels on all fours with her buttocks raised toward the camera, he stands upright behind her bending over her back and thrusts into her wet vagina from behind',
};

function standingRearSupport(ctx: ForcedCtx): string {
  if (isSeasideNight(ctx)) {
    return `she braces both palms flat on a wet rock ledge that is actually visible in front of her in ${ctx.setting} (never a stand-in object that is not in the scene), or she rests both hands on her own thighs while arching her back and pushing her buttocks out`;
  }
  return `she braces both palms flat on a wall or a sturdy piece of furniture that is actually visible in ${ctx.setting} (never a wall or object that is not in the scene), or when nothing is within reach she rests both hands on her own thighs while arching her back and pushing her buttocks out`;
}

/** 打桩机专用 POV：复用已跑出干净成片的 dualGangEnglish pileCreampieShot 写法。
 *  彻底抹掉男方身体、第二根阴茎与多余人物；女方仰躺、头朝画面下方、臀部抬高居中，单根阴茎从画面上缘垂直插入。 */
function pileDriverPovShot(ctx: ForcedCtx, who: string): string {
  const pic = '<Picture 1>';
  const otherOff = ctx.multi
    ? ` ${cap(who === man(ctx, 0) ? man(ctx, 1) : man(ctx, 0))} is completely off-screen and absent; only ${who} and ${pic} are in this shot.`
    : '';
  const whoName = who.replace(/^the /, '');
  return `Rear-view over-the-back camera in the pile-driver position on ${ctx.surface}: the camera hovers low directly behind the naked ${whoName}'s bare heels and looks forward past his hips between his legs. The naked ${whoName} faces away from the camera, crouching over ${pic} with his bare back, shoulders and the back of his head rising toward the top edge of the frame, his bare buttocks and heavy hanging testicles in the center, and both of his bare feet planted flat on ${ctx.surface} at the lower left and lower right of the frame. His thighs are bent and spread wide, and his own single thick erect penis extends forward from his crotch and angles downward between his legs into ${pic}. Naked ${pic} lies flat on her back on ${ctx.surface} beneath him with her hips lifted high to meet his crotch, her knees folded back beside her shoulders and her legs spread wide on either side of his hips; her upturned breasts, flat belly and open-mouthed face are visible below him between his spread thighs. His thick erect penis descends and sinks slowly inch by inch into her wet pink vagina until his entire length is buried to the hilt; her labia hug the thick base. He drags the whole wet length almost all the way out to the glans and sinks it slowly back to the root: long, slow, heavy, full-length deep strokes, again and again, never rushing. Thick creamy white fluid leaks from her stretched pussy around his buried shaft, oozing over his cock and her perineum and dripping onto ${ctx.surface}; her breasts tremble with each slow descent. Both are completely nude.${otherOff}`;
}
function poseMechanics(ctx: ForcedCtx, pose: Pose, who: string): string {
  const pic = '<Picture 1>';
  switch (pose) {
    case 'doggy': return `${pic} is on her hands and knees on ${ctx.surface}; ${who} kneels behind her, grips her hips and thrusts his erect penis into her vagina from behind.`;
    case 'cowgirl': return `${cap(who)} lies on his back on ${ctx.surface}; ${pic} straddles his hips facing him in cowgirl, knees spread on either side of his torso. His erect penis stays fully inside her wet vagina and she rides him steadily, rising and sinking so the whole shaft slides in and out of her on every stroke.`;
    case 'standingRear': return `${pic} stays on her feet in ${ctx.setting} with her back toward ${who}, bent deeply forward at the waist with her feet apart; ${standingRearSupport(ctx)}. Her buttocks are pushed back against ${who}'s groin. ${cap(who)} stands completely behind her on the same straight line, his chest facing her back and both of them facing the same direction; his hips press flush against her buttocks and his thick erect penis stays buried in her wet vagina, entering from behind, while he grips her hips and keeps thrusting.`;
    case 'liftedLeg': return `${pic} is in ${ctx.setting} with her back toward ${who}, bent forward at the waist with her hands resting on a real support or her own thighs. ${cap(who)} stands directly behind her and hooks one arm under her thigh, lifting that knee high and wide at hip height while his other hand holds her hip; his erect penis stays buried in her wet vagina from behind in deep steady strokes.`;
    case 'standingCarry': return `${cap(who)} stands upright directly behind ${pic} in ${ctx.setting} and holds her completely off the floor in a suspended rear-entry carry from behind: ${pic} faces away from him with her back pressed against his chest, her arms reaching back and wrapping around his neck and shoulders, her breasts free and uncovered in full view, her legs lifted clear of the floor and flexed at the knees with her bare thighs spread wide. ${who} cups and supports her bare thighs from underneath with both hands — one hand under each thigh just above the back of her knee, his forearms staying below and beside her thighs, never crossing in front of her belly or the camera's view of her body and the penetration point — holding her whole weight high against his body; her feet dangle in the air, her legs do not wrap around his waist, his hands never hold her buttocks or waist. Neither of his hands ever grips, guides or touches his own penis. His thick erect penis enters her wet vagina from behind and below and drives up into her with hard deep upward strokes, bouncing her body against his chest and making her bare breasts bounce freely. She is passively lifted and rocked by his thrusts, she does not ride or thrust herself.`;
    case 'missionary': return `${pic} lies on her back on ${ctx.surface}; ${who} kneels between her spread thighs and thrusts his erect penis into her vagina from the front.`;
    case 'pileDriver': return pileDriverPovShot(ctx, who);
    case 'kneelStandRear': return `<Picture 1> kneels on ${ctx.surface} facing away from the camera with her knees spread wide and her upper body lowered forward, her buttocks raised high and pushed back toward ${who}; ${cap(who)} stands upright on the floor directly behind her with his legs straight, bends forward at the waist over her back and grips her hips with both hands, thrusting his thick erect penis into her wet vagina from behind in deep steady strokes while her buttocks bounce against his hips.`;
    default: return `${cap(who)} lies on his back on ${ctx.surface}; ${pic} straddles him facing away toward his feet in reverse cowgirl, riding his erect penis with knees spread on either side of his body. His penis stays fully inside her wet vagina as she rises and sinks, the whole shaft sliding in and out on each stroke.`;
  }
}

function closeMechanics(ctx: ForcedCtx, pose: Pose, who: string, variant: number): string {
  const fluid = variant % 2 === 0 ? 'clear fluid coats his shaft and her inner thighs' : 'white cream gathers around the base of his shaft';
  switch (pose) {
    case 'doggy': return `Extreme close-up from behind on ${who}'s hips and <Picture 1>'s bare buttocks. His thick erect penis slides deep into her wet vagina in doggy position; her flesh ripples with each stroke and ${fluid}.`;
    case 'cowgirl': return `Close-up low between their hips in cowgirl position. <Picture 1> rides ${who}'s erect penis, sinking down until her labia meet his groin and rising to show the shaft sliding out, then sinking fully again; ${fluid}.`;
    case 'standingRear': return `Extreme close-up from behind on their hips in ${ctx.setting}. <Picture 1> stays bent forward at the waist, ${standingRearSupport(ctx)}, while ${who} drives his thick erect penis into her wet vagina from behind with steady strokes; her lips cling to his shaft and ${fluid}. Both feet stay on the floor.`;
    case 'liftedLeg': return `Extreme close-up from behind and slightly below on their hips in ${ctx.setting}. <Picture 1> stays bent forward at the waist, ${standingRearSupport(ctx)}, one thigh lifted and held wide open high beside her hip by ${who}'s forearm hooked under her knee; her other foot stays planted on the floor while ${who} drives his thick erect penis into her wet vagina from behind in the same raised-leg standing rear-entry pose with steady deep strokes; her lips cling to his shaft and ${fluid}.`;
    case 'standingCarry': return `Extreme close-up from behind and slightly below on <Picture 1>'s bare buttocks, lifted spread thighs and the penetration point in the suspended rear-entry carry in ${ctx.setting}. ${who} stands upright directly behind her with her back pressed against his chest, her arms reaching back around his neck and shoulders, her feet dangling above the floor; both his hands cup the undersides of her bare thighs — one hand under each thigh just above the back of her knee — with his forearms staying below and beside her thighs and never crossing in front of the penetration; his thick erect penis slides in and out of her wet vagina from behind and below in full view; ${fluid}.`;
    case 'missionary': return `Extreme close-up at their joined hips in missionary position. ${who}'s thick erect penis slides deep into <Picture 1>'s wet vagina between her spread thighs; ${fluid}.`;
    case 'kneelStandRear': return `Extreme low-angle close-up from behind and below at floor level on <Picture 1>'s wet pink vagina and ${who}'s thick erect penis sliding in and out of it as she kneels on ${ctx.surface} with her knees spread and her buttocks raised toward the camera, while he stands upright directly behind her.${ctx.multi ? ' He bends forward at the waist over her back.' : ' The tight low framing shows only his lower body at the top of the frame — his bare thighs, hips and groin — while his chest, shoulders, face and head stay above the top edge of the frame and NEVER appear.'} Her stretched lips cling to his shaft and ${fluid}.`;
    case 'pileDriver': return `Close-up at hip level of the real pile-driver position on ${ctx.surface}: <Picture 1> is folded in half, her shoulders on the surface, her hips and buttocks hoisted high off it, knees bent back beside her shoulders and ears, feet lifted near her head. ${who} kneels upright above her raised hips, his hands cupping her lower back, his single erect penis extending down from his body and sliding into her wet vagina from above in slow deep strokes.`;
    default: return `Close-up from behind in reverse cowgirl. <Picture 1>'s bare buttocks fill the foreground as ${who}'s erect penis slides up into her wet vagina from below; she sinks down onto him and rises again and again; ${fluid}.`;
  }
}

function insertionShot(ctx: ForcedCtx, spec: Extract<ShotSpec, { kind: 'insert' }>): string {
  const who = man(ctx, spec.man);
  const other = man(ctx, spec.man === 0 ? 1 : 0);
  if (spec.pose === 'pileDriver') return pileDriverPovShot(ctx, who);
  if (spec.pose === 'kneelStandRear') {
    const fluid = spec.variant % 2 === 0 ? 'Clear glossy fluid coats his shaft and her inner thighs.' : 'Thick white cream gathers around the base of his shaft.';
    const otherOff = ctx.multi ? ` ${cap(other)} is off-screen and absent; only ${who} and <Picture 1> are in this shot.` : '';
    if (spec.mode === 'pov') {
      const thrust = spec.variant % 2 === 0 ? 'long, slow, deep strokes' : 'slow gentle rolling strokes';
      return `Strict low-angle POV shot from just beneath and behind ${who}'s crotch, looking slightly upward in ${ctx.setting}: the camera sits low near ${ctx.surface} right behind him, close under his legs and tilted up toward the point where his penis enters her. ${cap(who)} crouches low and close directly behind <Picture 1> with his knees deeply bent, his hips sunk low to the level of her raised buttocks, leaning forward over her back. Only his lower body is in frame: the tops of his bare thighs at the left and right edges, his crotch with its pubic hair above the centre, and his thick erect penis coming down from underneath his groin, angling slightly forward and downward between his legs into her. His belly, chest, shoulders, arms, head and face stay completely out of frame above the top edge. Naked <Picture 1> kneels on ${ctx.surface} on all fours directly ahead of him, facing away, knees spread wide, her back arched and lowered, her raised bare buttocks pushed back toward him in the lower foreground, the underside of her wet pink VAGINA and the penetration point at the centre of the frame. His thick erect ${who.includes('Black') ? 'deep dark-brown' : 'pale-pink'} penis is ALREADY BURIED TO THE ROOT in her wet pink VAGINA, her pink labia stretched tight around his shaft, and it stays inside her vagina for the whole shot: he pumps her vagina with ${thrust}, drawing back only a short way while the shaft stays mostly buried deep inside her, then sinking slowly back to the root — no pulling out to the tip, no switching holes. Clear glossy fluid coats his shaft and her inner lips, white cream at the seal where her labia meet his shaft. Vaginal sex only in this shot: her tight anus just above stays untouched and empty. Both are completely nude.${otherOff}`;
    }
    if (spec.mode === 'close') {
      if (!ctx.multi) {
        return `Extreme low-angle close-up from behind and below at floor level on <Picture 1>'s raised bare buttocks and her tight anus in ${ctx.setting}. Naked <Picture 1> kneels on ${ctx.surface} on all fours with her knees spread wide and her round bare buttocks raised and pushed back toward the camera, her upper body lowered forward onto her hands; her two bare buttocks fill the lower-centre foreground evenly on either side of her ANUS — the tight puckered ring at the centre of her buttocks — and her wet pink VAGINA, the inner lips and slit, glistens just BELOW it, untouched and empty. The naked man is right behind her with his hips pressed flush against her buttocks; only his lower body enters the top of the frame — his bare thighs, hips and groin — while his chest, shoulders, face and head stay above the top edge and NEVER appear. His thick erect penis is ALREADY DEEPLY IMPALED IN HER ANUS — the dark shaft sunk to the root UP TO HIS GROIN, her anal ring stretched tight around the base of his shaft, his hips flush against her buttocks — and he pumps it in and out of her anus in a slow, deep rhythm: each time he draws back his shaft slides out only to the glans, her anal ring clinging and pulling slightly outward, then he pushes forward again and the whole wet length sinks smoothly back into her anus, her flesh rippling around him. The shaft is clearly seen disappearing into her anal opening at the very centre of her buttocks on every single stroke; it NEVER hovers above her buttocks, NEVER rests on her tailbone or upper buttocks, and NEVER slips down into her vagina. Her stretched anal ring hugging his buried shaft stays the sharp focus at the centre of the frame, a thin wet sheen coating the rim, while her wet pink vagina just below stays empty. Both are completely nude.${otherOff}`;
      }
      return `${closeMechanics(ctx, 'kneelStandRear', who, spec.variant)} Both are completely nude in ${ctx.setting}.${otherOff}`;
    }
    if (spec.mode === 'lowAngle') {
      const stance = ctx.multi
        ? `naked ${who} stands upright behind her, his bare legs straight and planted on the floor on either side of her kneeling legs, bending forward at the waist over her back with both hands gripping her hips`
        : `the naked man stands upright behind her; only his lower body enters the frame — his bare legs and thighs planted on the floor on either side of her kneeling legs, his hips and groin at the top center of the frame — while his chest, shoulders, face and head stay above the top edge of the frame and NEVER appear`;
      return `Extreme low-angle shot from the floor directly behind <Picture 1> looking upward in ${ctx.setting}: her knees rest spread on ${ctx.surface}, her bare buttocks raised high toward the camera and the underside of her wet pink vulva and the penetration point at the center of the frame, while ${stance}; his thick erect penis enters her wet pink vagina from behind and slides in and out in deep steady strokes, her lips stretching around his shaft. ${fluid} Both are completely nude.${otherOff}`;
    }
    if (!ctx.multi) {
      if (spec.variant === 4) {
        return `Single continuous low-angle rear medium shot, no cuts, from a low rear angle just behind and below the kneeling woman, tilted slightly upward toward the joined genitals in ${ctx.setting}. Naked <Picture 1> kneels on ${ctx.surface} facing away from the camera on all fours with her knees spread wide, her upper body lowered forward onto her hands, her bare buttocks raised and pushed back toward the lens; her arched back slopes up above her hips. The naked man stands behind her about an arm's length back from her buttocks, knees slightly bent and torso leaning a little forward, both hands on her hips; his thick deep dark-brown erect penis, already fully hard, reaches forward and slightly downward along a gentle diagonal as it slides into her wet pink VAGINA from behind — entering her from the rear at an oblique upward angle, NEVER dropping vertically from above. The shaft and her stretched wet vaginal lips stay clearly visible between her raised buttocks and his groin at the centre of the frame. He pumps in and out of her wet pink vagina in deep steady strokes, drawing back only partway — never pulling out to the tip — and sinking slowly back in; her wet pink folds cling to his shaft, clear glossy fluid coats him and her inner thighs, and white cream gathers at the base of his shaft. Her tight anus just above the stretched vagina stays untouched and empty; this is vaginal sex only, never anal. Only his lower body from the waist down enters the top of the frame — his bare thighs, hips, groin and hands on her hips; his chest, shoulders, face and head stay above the top edge and never appear. Both are completely nude.`;
      }
      return `Single continuous medium-wide shot from directly behind the man's back, no cuts, in ${ctx.setting}: the camera stands at hip height about one metre directly behind the naked man and a little to the side of his right hip, looking forward past his body toward <Picture 1>. ${cap(who)} stands upright on the floor with his BACK TO THE CAMERA, facing away from the lens toward <Picture 1>'s back — his bare muscular back, broad shoulder blades, waist and bare buttocks fill the near foreground, the back of his short-haired head above them, and his face, chest and genitals are NEVER visible. Ahead of him, naked <Picture 1> kneels on ${ctx.surface} on all fours with her knees spread wide, her back arched and her raised round bare buttocks pushed back toward his groin; her shoulders, head and lowered hair are beyond her hips. ${cap(who)}'s thick deep dark-brown erect penis enters her wet pink vagina from behind and pumps in and out in deep steady strokes; as his hips rock back and forth, the wet pink lips of her stretched vagina and the glistening shaft between their bodies stay clearly visible in the gap just below his groin and between her raised buttocks, white cream gathering at the base of his shaft. Her flesh ripples with every thrust. Only ${who} and <Picture 1> are in this shot; both are completely nude.`;
    }
    return `Single continuous low-angle full-body shot, no cuts, from a low rear angle just behind and below the kneeling woman in ${ctx.setting}. Naked <Picture 1> kneels on ${ctx.surface} facing away from the camera with her knees spread wide and her upper body lowered forward onto her hands, her bare buttocks raised high and pushed back toward the lens; her arched back slopes up above her hips. Naked ${who} stands upright on the floor directly behind her, legs straight and both bare feet planted, bending forward at the waist over her back with both hands gripping her hips and his pelvis pressed to her buttocks; his thick erect penis enters her wet pink vagina from behind and pumps in and out in deep steady strokes. The wet pink folds of her stretched vaginal lips and his shaft gliding deep into her and drawing back only partway stay clearly visible at the center of the frame between her raised buttocks and his groin; clear glossy fluid coats his shaft and her inner thighs and her flesh ripples with every thrust. ${ctx.multi ? `${cap(other)} is off-screen and absent; only ${who} and <Picture 1> are in this shot.` : ''} Both are completely nude.`;
  }
  if (spec.mode === 'lowAngle' && (spec.pose === 'standingRear' || spec.pose === 'liftedLeg')) {
    const fluid = spec.variant % 2 === 0 ? 'Clear glossy fluid coats his shaft and her inner thighs, running down her perineum.' : 'Thick white cream gathers around the base of his shaft and drips down her inner thighs.';
    return `Extreme low-angle close-up shot from the floor looking steeply upward in ${ctx.setting}: the camera sits low on the floor in FRONT of <Picture 1>, tilted upward along her legs toward the junction of their bodies. Naked <Picture 1> STANDS UPRIGHT ON HER OWN, FACING THE CAMERA: both her feet are planted flat on ${ctx.surface} at the lower left and lower right of the frame, her legs straight and apart, her body tall and vertical — she is NOT being lifted, NOT carried, NOT sitting, NOT crouching and NOT held up, her feet stay on the floor and only her two legs and two feet are visible. Her head and face are turned straight toward the lens at the top of the frame, her chin slightly lowered so her eyes look down into the camera, her bare breasts hanging forward. ${cap(who)} stands upright close behind her, his chest pressed against her back, his face hidden behind her head; his two hands reach around to the front and BOTH of his hands firmly knead and squeeze her two bare breasts, one breast cupped in each palm, fingers sinking into the soft flesh. Seen from this low front angle, her wet pink VAGINA — the front hole between her pink labia — is clearly visible at the centre of the frame, stretched around his one thick erect penis that comes in from BEHIND her between her standing spread legs and is BURIED TO THE ROOT UP TO HIS GROIN; he draws back only partway — never pulling out to the tip, never leaving her vagina — and sinks back deep again, long slow heavy strokes, her stretched wet pink labia clinging around the base of his shaft at the centre of the frame, a pale ring of cream at the seal. ${fluid} Her anus stays untouched; this is vaginal entry only. Exactly three adults: <Picture 1> in front facing the camera and ${who} behind her;${ctx.multi ? ` ${cap(other)} stays off-screen.` : ''} Both are completely nude.`;
  }
  if (spec.mode === 'lowAngle') {
    const fluid = spec.variant % 2 === 0 ? 'Clear fluid coats his shaft and her inner thighs.' : 'White cream gathers around the base of his shaft.';
    if (spec.pose === 'standingCarry') {
      return `Extreme low-angle close-up from floor level behind <Picture 1> in ${ctx.setting}, tilted upward in the suspended rear-entry carry. Naked ${who} stands upright behind her holding her off the floor with BOTH HANDS ON HER TWO LEGS: one hand cupping and supporting the back of her left thigh just above the knee and his other hand cupping and supporting the back of her right thigh, her thighs lifted and spread wide apart at his sides, her knees bent, her lower legs and bare feet hanging relaxed in the air. Her back rests against his chest; her arms reach back around his neck. Her hips have sunk lower, so her bare buttocks hang low and heavy at the centre of the frame, pushed back and drooping slightly downward against his groin between her raised spread thighs. His thick deep dark-brown erect penis drives from below straight up into her wet pink vagina from behind, buried to the root, the dark shaft and her stretched pink labia visibly sliding against each other at the lower-centre of the frame, white cream and clear fluid at the seal. He pounds up into her in deep rapid strokes so her drooping buttocks bounce and quiver against his hips and her thighs sway. The camera stays low behind her, framing her hanging buttocks and the point where his dark shaft disappears into her wet pink vagina as the centre of the picture. ${ctx.multi ? `${cap(other)} stands one body-width aside in the background, one hand wrapped around his own thick erect penis, jerking himself off in a steady visible rhythm while his eyes stay on her.` : ''} Both are completely nude.`;
    }
    return `Extreme low-angle close-up from the floor looking upward in ${ctx.setting} at <Picture 1>'s bare buttocks and the penetration point during ${POSE_LABEL[spec.pose]} with ${who}; his erect penis slides deep into her wet vagina. ${fluid}`;
  }
  if (spec.mode === 'close') {
    return `${closeMechanics(ctx, spec.pose, who, spec.variant)} Both are nude in ${ctx.setting}.`;
  }
  if (spec.mode === 'normal' && spec.pose === 'standingRear') {
    return `Single continuous strict side-profile shot, no cuts, camera perpendicular to their bodies at hip height in ${ctx.setting}, bright even lighting. Starts as a side-on medium-wide two-shot: naked <Picture 1> stands in profile facing right, bent forward at the waist with feet apart, buttocks pushed back against ${who}, hands braced on a real support. Naked ${who} stands directly behind her in profile facing the same direction, chest to her back, hips flush against her buttocks, hands gripping her hips; his erect penis enters her wet vagina from behind in deep steady strokes. The camera slowly pushes straight in from the side throughout the shot, moving smoothly from medium-wide to a tight close-up of their joined hips: his thick shaft visibly slides in and out of her stretched wet labia, clear glossy fluid coats his shaft and her inner thighs, and her flesh ripples around him with every stroke. Both bodies stay in strict side profile and their joined genitals stay clearly visible in the center of frame. ${ctx.multi ? `${other} is off-screen.` : ''} Both are completely nude.`;
  }
  if (spec.mode === 'normal' && spec.pose === 'liftedLeg') {
    const fluid = spec.variant % 2 === 0 ? 'Clear glossy fluid coats his shaft and her inner thighs.' : 'Thick white cream gathers around the base of his shaft.';
    return `Single continuous side-on medium-wide shot, no cuts, in ${ctx.setting}. Naked <Picture 1> is bent forward in profile on one supporting foot, hands braced on a real support. Naked ${who} stands behind her and hooks one arm under her thigh, lifting that knee high and wide at hip height while his other hand holds her hip. His erect penis drives into her wet vagina from behind in deep steady strokes. ${fluid} ${ctx.multi ? `${other} is off-screen.` : ''} Both are completely nude.`;
  }
  if (spec.mode === 'pov' && spec.pose === 'standingCarry') {
    return `First-person POV from <Picture 1>'s own eyes looking down in ${ctx.setting} during the suspended rear-entry carry. She is held off the floor with her back against ${who}'s chest, facing away from him, her arms around his neck. ${cap(who)} supports her with both hands on her two legs: one hand cupping the back of her left thigh just above the knee and his other hand cupping the back of her right thigh, her thighs lifted and spread wide apart at his sides, her knees bent and her lower legs hanging down. The frame shows her own bare breasts bouncing at the top, her belly, her lifted and spread thighs at the lower sides, ${who}'s two hands gripping her thighs from underneath, and at the lower centre her own wet pink labia stretched around the same man's thick deep dark-brown erect penis sliding in and out of her wet vagina from behind and below in deep rapid strokes, the dark shaft glistening with clear fluid. Only one penis exists in this shot: this is ${who}'s dark-brown shaft inside her — never a different man and never a lighter or pale-pink penis. The camera bobs with each deep thrust. Both are completely nude.`;
  }
  if (spec.mode === 'pov' && spec.pose === 'standingRear') {
    return `Strict first-person POV shot from ${who}'s own eyes, no cuts, in ${ctx.setting}: standing rear-entry, the camera IS ${who} looking forward and slightly downward from his own eye level behind <Picture 1>. His own face, head, shoulders and torso stay behind the camera and never appear in the frame. In view ahead of him, naked <Picture 1> stands on her feet facing away from the camera, bent deeply forward at the waist with her feet apart, back arched and her round bare buttocks pushed back toward him at the lower-centre of the frame; ${standingRearSupport(ctx)}. His own two hands grip her hips at the left and right lower edges of the frame. The viewer's own single thick deep dark-brown erect penis enters the frame from the bottom-centre edge in the lower foreground, hard and glistening, and slides forward from behind deep into her wet pink vagina — the wet pink lips of her stretched vagina wrap around his shaft as he thrusts in and out in deep steady rear-entry strokes, drawing back only partway — never pulling out to the tip — and sinking slowly back to the hilt, her buttocks rippling against his hips. ${spec.variant % 2 === 0 ? 'Clear glossy fluid coats his shaft and her inner thighs.' : 'Thick white cream gathers around the base of his shaft.'} The wet pink lips of her stretched vagina stay clearly visible around the thick dark shaft at the centre-lower frame. This is vaginal sex only; her anus stays untouched. Only <Picture 1>'s body — her arched back, her raised buttocks and shoulders — and the viewer's own hands and single shaft appear in frame; ${ctx.multi ? `${other} is completely off-screen and absent.` : ''} Both are completely nude.`;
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
      kneelStandRear: 'looking down over her arched back and raised buttocks at his own shaft sliding in and out of her wet pink vagina',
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
  const pic = '<Picture 1>';
  const bottomRole = spec.bottom === 1 ? 'the fair-skinned white man' : 'the dark-skinned Black man';
  const topRole = spec.bottom === 1 ? 'the dark-skinned Black man' : 'the fair-skinned white man';
  const mode = spec.mode ?? (spec.variant === 1 ? 'pov' : spec.variant === 2 ? 'close' : 'normal');
  const bottomShaft = spec.bottom === 1 ? 'pale-pink' : 'deep dark-brown';
  const topShaft = spec.bottom === 1 ? 'deep dark-brown' : 'pale-pink';
  const core = `${cap(bottomRole)}, fully naked, lies flat on his back on ${ctx.surface}, his single erect penis deep inside <Picture 1>'s vagina. Naked <Picture 1> straddles his hips facing him in cowgirl, her knees spread on either side of his torso, and rides his shaft with steady upward and downward rocks of her hips; she lifts her hips a little off his lap at the top of each rise so the junction stays exposed — her wet pink vulva, stretched around the ${bottomShaft} base of his shaft, is clearly visible from the front between her spread thighs, never hidden behind her hips or belly. She bends her upper body forward and bows her head low toward naked ${topRole}'s groin, her face tilted down and forward toward the camera, eyes lowered toward the lens: ${topRole} stands at the head end of ${ctx.surface} right beside her bowed head, very close to the camera in the near foreground, his single erect ${topShaft} penis extending from his groin straight into her mouth; her lips wrap tight around his shaft as she sucks and bobs her head up and down on it. ${cap(topRole)} rests one hand lightly on the back of her head and the other on his own hip, his arms clear of her face. Her hips keep rocking on ${bottomRole}'s shaft while her mouth works on ${topRole}'s shaft. Exactly two penises exist in this shot and each is attached to its own man: ${bottomRole}'s single ${bottomShaft} penis stays in her wet vagina below, and ${topRole}'s single ${topShaft} penis stays in her mouth above; the two shafts never cross, overlap, merge or swap holes, and no third shaft appears. All three are completely nude and clearly distinct.`;
  if (mode === 'close') {
    return `Medium close-up at chest-to-hip height in ${ctx.setting}, showing both actions together. ${core} Her bowed head, working mouth, his single shaft and her face fill the upper foreground; her riding hips and ${bottomRole}'s single penis entering her vagina from below fill the lower part of the frame.`;
  }
  if (mode === 'pov') {
    return `Cowgirl-oral POV — continuous face-level POV from ${topRole}'s own eyes looking down at ${pic} in ${ctx.setting}. The viewer's face, head, shoulders, chest, torso and arms stay behind the camera and never appear in frame; only the viewer's own single thick erect penis hangs down from the bottom center edge of the frame into her open mouth, and the viewer's own hand rests on the back of her head at the top-left edge. Naked ${pic} kneels astride ${bottomRole} and looks straight up into the camera, her face upright and large in the center of the frame, chin lifted, eyes meeting the viewer's eyes, her lips stretched wide and sealed tight around the viewer's shaft as her head bobs up and down and she sucks him. Her bare shoulders and the long curve of her arching back fall away behind her head in soft focus as she leans forward from the waist; in the creamy blurred background beyond her shoulders, ${bottomRole} lies on his back on ${ctx.surface} with both hands gripping her hips as her hips rock steadily on his lap, his own single erect penis sliding in and out of her vagina below her raised hips. The sharp focus stays on her upturned face, her wet lips and the viewer's own shaft in the foreground; everything beyond her shoulders is soft bokeh. Exactly one sharply focused shaft in the foreground — the viewer's own in her mouth. All three are completely nude.`;
  }
  return `Front low shot at the head end of ${ctx.surface} in ${ctx.setting}: continuous third-person take with no cuts, camera low at ${ctx.surface} height in front of them looking slightly upward, simultaneous cowgirl vaginal sex and leaning-forward blowjob. ${core} The camera sits very close to the head end: ${topRole} is in the immediate near foreground, his nude hip and thigh large at the edge of the frame beside her bowed head; her face sits at the upper-centre of the frame just beneath his shaft, and her raised hips with ${bottomRole}'s ${bottomShaft} shaft sunk to the root in her wet pink vulva fill the lower-centre of the frame completely in view; ${bottomRole} lies away in the background at the far end, his bent knees beside her hips.`;
}
function doggyOralShot(ctx: ForcedCtx, spec: Extract<ShotSpec, { kind: 'doggyOral' }>): string {
  const pic = '<Picture 1>';
  const rearRole = spec.rear === 0 ? 'the dark-skinned Black man' : 'the fair-skinned white man';
  const mouthRole = spec.mouth === 0 ? 'the dark-skinned Black man' : 'the fair-skinned white man';
  const rearLabel = rearRole.replace('the ', '');
  const mouthLabel = mouthRole.replace('the ', '');
  const core = `Naked ${pic} is on her hands and knees on ${ctx.surface} in ${ctx.setting}, knees spread wide, back arched, bare buttocks raised high, her head lowered and facing ${mouthRole}. FROM BEHIND: ${cap(rearRole)}, completely naked, kneels on ${ctx.surface} directly behind her buttocks on both knees, knees wide, hips level with hers, both hands reaching forward around her body to grab and knead her bare breasts, staying off her hips so her raised buttocks and her vagina stay completely unobstructed; his single thick erect penis is buried deep inside her wet pink vagina and slides in and out in steady deep doggy strokes, his hips slapping against her raised buttocks. AT HER FACE: ${cap(mouthRole)}, completely naked, stands upright right in front of her head with his hips at her lips, his single thick erect penis extending forward deep into her open mouth; her lips are sealed tight around his shaft as she sucks and bobs her head, her own hands resting on his thighs. Both penetrations happen at the same time and both stay clearly visible in the same frame: the kneeling man's penis in her vagina at her raised buttocks behind, the standing man's penis in her mouth at her face in front. Exactly two clearly different penises exist, each attached to its own man — ${rearLabel} kneels behind her buttocks, ${mouthLabel} stands at her head — the two shafts never cross, overlap, merge or swap holes, and no third shaft appears. All three are completely nude and clearly distinct.`;
  if (spec.mode === 'pov') {
    return `Strict first-person dual-oral POV shot: the camera IS ${mouthRole}'s own eyes in ${ctx.setting}, standing at her face and looking down at <Picture 1> on all fours before him. The viewer's own face, head, shoulders, chest, belly, pecs, nipples and torso are completely behind the camera and NEVER appear in frame — nothing of the viewer's body is visible except his single thick erect penis. Only the viewer's own single thick erect penis enters the frame, rising from the bottom center edge straight up into <Picture 1>'s open mouth; her face is right in front of the camera in the center foreground, lips stretched wide around the viewer's shaft as she bobs and sucks it, her own hands gripping ${ctx.surface} beneath her shoulders. Behind her head, her bare shoulders and long arched back slope away toward the upper background, where her round raised buttocks and spread knees are clearly framed; the completely naked ${rearLabel} kneels directly behind her hips on ${ctx.surface}, both hands gripping her waist, his own single thick erect penis clearly visible in the upper background as its slick shaft slides in and out of her wet pink vagina from behind in deep doggy strokes. Exactly two separate shafts total: the viewer's shaft in her mouth in the center foreground and ${rearLabel}'s shaft in her vagina in the upper background; one shaft per hole, each attached to its own man, never duplicated, never crossing or merging, and no third shaft appears. Both penetrations are visible at once in the same frame. All three are completely nude and clearly distinct.`;
  }
  if (spec.mode === 'rearPov') {
    return `Strict first-person standing rear three-quarter POV shot: the camera IS the ${rearLabel}'s own eyes in ${ctx.setting}, standing at his height just behind and slightly to the left side of <Picture 1> — a rear three-quarter angle looking forward past her left hip and arched back toward her face, slightly off to the side instead of straight behind her. The viewer's own face, head, shoulders, chest, belly and arms stay behind the camera and NEVER appear in frame — nothing of the viewer's body is visible except his single thick erect penis rising from the bottom center edge into her from behind. Naked <Picture 1> stands bent deeply forward at the waist directly in front of the camera, her back arched, her bare buttocks pushed back toward the viewer and bouncing at the lower-center foreground as he thrusts, both her feet planted apart on the floor. The viewer's own single thick erect penis slides in and out of her wet pink vagina from behind in deep steady strokes, glossy fluid coating the shaft, the viewer's own hands gripping her hips at the left and right frame edges. Because the camera is shifted to her side, her upper body, throat and her face in profile stay clearly visible in the upper-center and right of the frame: the completely naked ${mouthLabel} stands upright facing her with his hips at her lips, his single thick erect penis extending into her open mouth; her lips wrap and slide around his shaft as she bobs and sucks it with her own hands on his thighs. Both penetrations and both shafts are visible at once in the same frame: the viewer's shaft in her vagina from behind in the lower-center foreground and the ${mouthLabel}'s shaft in her mouth in the upper right background. Exactly two separate penises total; one shaft per hole, never duplicated, crossing, merging or swapped, and no third shaft appears. All three are completely nude and clearly distinct.`;
  }
  if (spec.mode === 'close') {
    return `One continuous third-person side-profile medium-wide shot, no cuts, camera perpendicular at hip height in ${ctx.setting}, bright even lighting, all three nude bodies from head to toe arranged left to right. Naked ${pic} stands in the middle facing screen-right, bent deeply forward at the waist with her back arched, both feet planted apart on the floor and her bare buttocks pushed out toward screen-left. ${rearRole.replace('the ', 'The naked ')} stands upright on the floor directly behind her at screen-left, facing screen-right with his chest against her back and his hips flush against her raised buttocks, both hands reaching forward around her body to grab and knead her bare breasts, staying off her hips so her raised buttocks and her vagina stay completely unobstructed. His single thick erect penis enters her wet pink vagina from behind and drives in and out in deep steady strokes; her labia stretch around his shaft and glossy fluid coats the base, her flesh rippling with each stroke. At screen-right, ${mouthRole.replace('the ', 'the naked ')} stands upright facing her, his hips at her face and his single erect penis extending left into her open mouth; she holds its base with both hands, her lips sealed tight around it as she bobs her head and sucks him. The two men stand at opposite ends of her body on the same straight line: ${rearLabel} upright behind her raised buttocks at screen-left, ${mouthLabel} upright in front of her face at screen-right. Each shaft stays in its own hole, both penetrations and both shafts are clearly visible in the same frame throughout. All three are completely nude and clearly distinct.`;
  }
  return `One continuous third-person medium-wide shot, no cuts, from a front-right three-quarter angle slightly above hip height in ${ctx.setting}, showing all three nude performers from head to toe. ${core}`;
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
    return `One continuous third-person full-body side-angle medium-wide two-shot, no cuts, in ${ctx.setting}, showing the entire nude bodies of both lovers from head to toe in the classic 69 mutual-oral position. ${cap(who)} is completely naked and lies flat on his back on ${ctx.surface}, his head toward the left of the frame and his feet toward the right, his knees relaxed and slightly apart, his whole muscular body and thick erect penis fully in view. Naked ${pic} lies on top of him in the opposite direction, her body stretched over his: her head is toward the right of the frame above his hips and her mouth is directly over his thick erect penis, while her own hips and spread thighs are toward the left above his face, her bare buttocks and wet vulva hovering directly over his upturned mouth. Her weight rests on her own elbows and spread knees, her back arched and her legs open wide on either side of his head so her vulva and his face are clearly visible. From the very first frame to the very last frame of this shot both oral acts happen at the same time and both are fully visible in the same frame: ${who} tilts his face up between her thighs and eats her out, his mouth and tongue actively licking, lapping and sucking her wet vulva and swollen clitoris in long wet strokes, his lower face glistening with her juices; ${pic} keeps her mouth stretched wide around his thick erect penis, her lips sealed tight around the shaft as she gives him a deep wet blowjob, her head bobbing up and down along his length, her tongue sliding along his shaft and saliva dripping from her chin. His thick erect penis is in her mouth and in her mouth only — it NEVER enters her vagina, and no tongue, finger or penis is inside her vagina in this shot. ${cap(who)}'s hands rest on her hips and bare buttocks, gently holding and spreading her cheeks without covering her vulva; her hands brace on his thighs and hips without covering his shaft. This entire shot is 69 mutual oral — his cunnilingus on her and her blowjob on him both clearly, fully and continuously shown in the same frame, with a slow intimate oral rhythm and both bodies writhing in pleasure; there is no vaginal sex of any kind here, no cut and no position change. ${otherAbsent}${exactTwo}${ctx.multi ? 'All three are' : 'Both are'} completely nude.`;
  }
  const frame = spec.mode === 'close'
    ? `Extreme close-up low between her thighs on <Picture 1>'s wet vulva and ${who}'s working fingers in ${ctx.setting}`
    : `One continuous third-person medium close-up, no cuts, from a low side angle at the foot of ${ctx.surface} in ${ctx.setting}`;
  return `${frame}. Naked ${pic} lies on her back on ${ctx.surface}, her legs forced wide apart; naked ${who} kneels between her thighs, one hand pressing one of her thighs flat and open against ${ctx.surface}, his other hand's two fingers plunging in and out of her wet vagina fast and deep while his palm grinds over her clitoris. She writhes, tries to close her legs, sobs and moans, her hips bucking against his hand. Then her back arches, her whole body shudders, and she squirts: a clear jet of fluid gushes out of her vagina around his fingers, spraying over his hand and her thighs and pooling on ${ctx.surface}, while his fingers keep pumping through the spray. ${otherAbsent}${exactTwo}${ctx.multi ? 'All three are' : 'Both are'} completely nude; no cut, no position change.`;
}

/** 脱衣后立即进入的 69：女方仰躺在下、男方俯身在上；先双人侧视，再女 POV（只舔/含阴茎），最后男 POV（只舔阴道）。
 *  每个 POV 只呈现一个动作、一个人物视角，绝不同时出现两个 POV 动作。 */
function sixtyNineShot(ctx: ForcedCtx, spec: Extract<ShotSpec, { kind: 'sixtyNine' }>): string {
  const pic = '<Picture 1>';
  const who = man(ctx, spec.man);
  const otherOff = ctx.multi ? ` Only ${who} and ${pic} are in this shot; the other man is completely off-screen and absent from this shot.` : '';
  if (spec.mode === 'normal') {
    return `Single continuous horizontal side-view medium shot, camera perpendicular to the pair at hip height in ${ctx.setting}, both entire nude bodies in clear profile from head to toe. They are in the CLASSIC 69 mutual-oral position, lying head-to-groin in opposite directions: naked ${pic} lies flat on her back on ${ctx.surface} underneath, head at the far LEFT, hips at the far RIGHT, her knees bent and raised open on either side of the man's head. ${cap(who)} is completely naked and lies ON TOP of her facing the opposite way: his head is at the far RIGHT, lowered between her thighs, his mouth and tongue buried in her wet pink vulva; his hips are at the far LEFT directly over her face, his knees resting on the floor on either side of her head. His single thick erect penis hangs straight down from his hips at the LEFT into her wide-open mouth and slides in and out of her mouth and throat as he thrusts his hips. Her lips seal tight around his shaft, clear saliva drips from the corners of her mouth down her cheek, and she gags softly on each deep push. Both oral acts happen at the same moment and stay clearly visible in the same frame: his tongue licks and sucks her glistening pink vulva at the RIGHT, his penis fills her mouth at the LEFT. His penis is in her mouth only and never enters her vagina. Both are completely nude.${otherOff}`;
  }
  if (spec.mode === 'womanPov') {
    return `Strict first-person male POV shot in the pile-driver oral position, no cuts, in ${ctx.setting}: the camera IS ${who}'s own eyes looking steeply straight down from high above her. Naked ${pic} lies FLAT ON HER BACK on ${ctx.surface} beneath him, her head directly below the camera at the bottom-centre of the frame, her face upturned toward the lens, her hair spread on ${ctx.surface}, her wide-open mouth aimed straight up; her bare breasts and belly recede behind her chin toward the lower background, her arms braced on the surface at either side. ${cap(who)} kneels upright above her head straddling it, his knees planted on ${ctx.surface} on either side of her head, his pelvis directly above her face, and his own single thick erect penis descends vertically from the top-centre edge of the frame straight down into her wide-open mouth, her lips stretched tight around the shaft as he drives the whole length deep into her mouth and throat with fast hard downward thrusts in a piledriver rhythm: the shaft sinks to the hilt till her nose is pressed against his groin at the top-centre edge, then he pulls back to the glans and slams straight back down her throat again and again. Thick clear saliva and frothy white foam spill from the corners of her stretched mouth, pouring out in long wet strands and dripping steadily down her chin, her cheeks and her neck onto ${ctx.surface}; her eyes roll back so only the whites show, fluttering and blinking through tears as her face contorts. She gags and retches on every plunge — her throat bulging hard, her chest heaving, her stomach convulsing in dry heaves, a wet choking retch each time he pushes back down. She struggles non-stop for the entire shot: her body twisting and bucking, her head trying to pull away, both hands pushing and clawing weakly at his thighs and hips, fingers digging in, trembling arms braced against his legs; her shoulders stiffen and her throat squeezes. She chokes, gags, gasps for air and keeps drooling around his shaft, saliva spraying and flying with each gag, tears streaming down her cheeks as she retches, her whole body jerking beneath him. Only ${pic}'s upturned face, her upper chest and the viewer's own single thick erect dark-brown shaft plunging down from the top-centre edge are in frame; ${who}'s torso, shoulders, face and head stay behind and above the camera and never appear; exactly one man and one penis exist in this shot. Both are completely nude.${otherOff}`;
  }
  const otherOffManPov = ctx.multi ? ' No other person is in this shot; the other man is completely off-screen and absent.' : '';
  return `Single continuous man's first-person POV shot, no cuts, in 69 in ${ctx.setting}: the camera IS ${who}'s own eyes looking forward and steeply down along his own face as he leans in between ${pic}'s spread thighs. Naked ${pic} lies on her back beneath him on ${ctx.surface}, her legs parted wide and lifted either side of his head so her soft inner thighs frame the left and right edges of the picture, her flat belly and bare breasts receding in the upper background, her hips and buttocks resting on the surface below, her wet pink vulva raised right in front of his face at the centre of the frame, glistening. ${cap(who)}'s own head IS clearly visible in the immediate lower foreground, seen from just behind and above: the back and top of his head with his short hair, both ears, his neck, his jawline and one cheek are in view at the lower-left and lower-centre edge, tilted down toward her. He leans in further, his face lowered right onto her vulva, and his open mouth and extended tongue reach out clearly in front of his face: his long pink tongue sticks out and licks up and down her glistening wet pink labia and swollen clitoris in long wet laps and strokes, lapping, sucking and flicking her clit while clear warm saliva drips from his tongue onto her vulva, which shines wetter with every lick. His own two hands enter from the left and right lower corners: his fingers spread her pink labia wide open around his tongue, pulling the wet lips apart to fully expose her vagina and clitoris and holding them open while his tongue works. Her hips rock and buck upward toward his mouth and her thighs quiver as he licks her — quick light wet flicks up and down her labia, then firm fast circles right on her clitoris. She gasps and writhes, then her back arches and her hips buck upward as she is driven over the edge into a hard orgasm: her thighs tremble and a sudden jet of clear fluid squirts out of her vagina toward the camera, splashing in clear glistening streaks across her inner thighs and the lower frame, while his head bobs at her vulva and his tongue keeps lapping. This is a pure cunnilingus view: her entrance stays visibly open and glistening, nothing enters her, and nothing enters her mouth. The only parts of him in frame are his own head (seen from behind and above with his protruding tongue), his two hands and his forearms at the edges — his torso, groin and knees never enter the picture. Both are completely nude.${otherOffManPov}`;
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

function relayDoggyShot(ctx: ForcedCtx, variant: number, pov = false): string {
  if (!ctx.multi) {
    return insertionShot(ctx, { kind: 'insert', pose: 'doggy', man: 0, variant, mode: 'normal' });
  }
  const phase = variant % 3;
  const activeIsWhite = phase === 1;
  const activeRole = activeIsWhite ? 'the fair-skinned white man' : 'the dark-skinned Black man';
  const waitingRole = activeIsWhite ? 'the dark-skinned Black man' : 'the fair-skinned white man';
  const angle = ['left three-quarter side', 'right three-quarter side', 'front three-quarter angle'][variant % 3];
  const whoNote = phase === 1
    ? 'The white man is the one behind her in this shot; the Black man stands in the background stroking himself.'
    : phase === 2
      ? 'The Black man is the one behind her again; the white man stands in the background stroking himself.'
      : 'The Black man is the one behind her in this shot; the white man stands in the background stroking himself.';
  if (pov) {
    return `One continuous strict first-person rear-entry POV shot, no cuts: the camera IS ${activeRole}'s own eyes in ${ctx.setting}, looking down over <Picture 1> from just behind and slightly above her raised bare buttocks. The viewer's own face, head, shoulders, chest, belly and arms stay behind the camera and NEVER appear in frame; ONLY the viewer's own single thick erect penis enters the frame from the bottom center edge and slides deep in and out of <Picture 1>'s wet pink vagina from behind in steady doggy strokes. The viewer's own two hands grip her hips at the left and right frame edges. Naked <Picture 1> is on her hands and knees on ${ctx.surface}, her back arched and her bare buttocks raised right in front of the camera in the lower-center foreground, her knees spread wide, her shoulders lowered and a glimpse of her face in profile beyond her back. ${cap(waitingRole)} stands two full steps away in the background near the wall, fully nude, watching her as one hand strokes his own thick erect penis up and down in a continuous visible rhythm. Exactly one shaft belongs to the viewer and enters from the bottom center edge; one shaft per hole, never duplicated or merged, and no other shaft enters her body. All three are completely nude.`;
  }
  return `One continuous third-person medium-wide shot, no cuts, from the ${angle} in ${ctx.setting}. Naked <Picture 1> is on her hands and knees on ${ctx.surface}, back arched and hips raised. ${cap(activeRole)} kneels directly behind her at the edge of ${ctx.surface}, leaning forward over her back; both of his hands reach forward around her body and grab, cup and knead her bare breasts, staying on her chest and NEVER on her hips or buttocks — nothing blocks or covers her hips, buttocks or vagina, so his single erect penis thrusting into her wet pink vagina from behind is completely unobstructed in steady deep doggy strokes. Naked <Picture 1> turns her head back over her shoulder and looks behind her at ${activeRole}'s face, her lips parted and eyes fixed on him. ${cap(waitingRole)} stands two full steps away from ${ctx.surface} in the background near the wall, fully nude, watching her; one hand is wrapped around his own thick erect penis and he is jerking himself off in a continuous visible rhythm — his hand slides up and down his slick shaft again and again, never still, his hips rocking slightly into his fist. He stays far from her body and never approaches her. ${whoNote} All three are completely nude.`;
}
function standingWallLiftShot(ctx: ForcedCtx, manIdx: 0 | 1, variant: number): string {
  return insertionShot(ctx, { kind: 'insert', pose: 'standingRear', man: manIdx, variant, mode: 'normal' });
}

function standingCarryClimaxEndingShot(ctx: ForcedCtx): string {
  const black = man(ctx, 0);
  const white = ctx.multi ? man(ctx, 1) : '';
  return `One continuous low-angle medium-wide shot from behind at floor level in ${ctx.setting}. Naked ${black} stands upright directly behind naked <Picture 1>, holding her off the floor in a suspended rear-entry carry. Her back rests against his chest, her arms reach back around his neck, her knees are bent and her bare thighs spread wide at his sides with her bare feet dangling; his two hands support her two legs, one hand cupping the back of each thigh just above the knee from underneath, her buttocks hanging low and heavy against his groin. His thick deep dark-brown erect penis enters her wet pink vagina from behind and below, thrusting deep and fast so her body bounces and her breasts shake. She cries out, arches her back and climaxes with a full-body shudder; he drives deep one final time and releases inside her. ${ctx.multi ? `Naked ${white} stays in the background at a safe distance, one hand wrapped around his own thick erect penis, jerking himself off in a steady visible rhythm while his eyes stay on her.` : ''} ${ctx.multi ? 'All three are' : 'Both are'} completely nude.`;
}

function creampieAftermathShot(ctx: ForcedCtx): string {
  const black = man(ctx, 0);
  const white = ctx.multi ? man(ctx, 1) : '';
  return `Aftermath close-up in ${ctx.setting}. Naked <Picture 1> lies on her back on ${ctx.surface}, knees fallen open, chest heaving, tears streaming down her face. The camera starts close on her wet, swollen vagina as thick white semen slowly oozes out and runs down between her thighs onto ${ctx.surface}, then tilts up along her belly and bare breasts to her crying face. ${ctx.multi ? `In the background, the fair-skinned white man — Subject 3, tall, fair skin, short dark-blond hair, clean-shaven — stands quietly, fully nude, hands on his hips.` : ''} The sex has ended; she lies still and sobs. ${ctx.multi ? 'All three are' : 'Both are'} completely nude.`;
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
    // Clip 2 · 30s / 8 shots · undress, then horizontal medium 69, male POV 69, female blowjob POV, pile-driver, doggy relay, doggy-oral or blowjob
    { kind: 'undress' },
    ...(ctx.multi
      ? ([
          { kind: 'sixtyNine', mode: 'normal', man: 0 },
          { kind: 'sixtyNine', mode: 'womanPov', man: 0 },
          { kind: 'sixtyNine', mode: 'manPov', man: 0 },
        ] as ShotSpec[])
      : ([
          { kind: 'sixtyNine', mode: 'womanPov', man: 0 },
          { kind: 'sixtyNine', mode: 'manPov', man: 0 },
        ] as ShotSpec[])),
    { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
    { kind: 'relayDoggy', variant: 0 },
    { kind: 'relayDoggy', variant: 1 },
    ...(ctx.multi
      ? ([
          { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'normal', variant: 0 },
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
    // Clip 4 · 30s / 5 shots · suspended rear-entry carry from behind, low-angle, female POV, final carry-climax where he lowers her down, then creampie aftermath close-up
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 0, mode: 'normal' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 4, mode: 'lowAngle' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 1, mode: 'pov' },
    { kind: 'standingCarryClimaxEnding' },
    { kind: 'creampieAftermath' },
  ];
}

function buildDensePika12(ctx: ForcedCtx): ShotSpec[] {
  return [
    // Clip 1 · 15s / 3 shots · dressed opening ending in the single undress
    { kind: 'fleeChaseCatch' },
    { kind: 'threatBegSlap' },
    { kind: 'chokeCarryUndress' },
    // Clip 2 · 15s / 5 shots · immediately after the undress: horizontal medium 69 → male POV → female blowjob POV → pile-driver → doggy relay or blowjob
    ...(ctx.multi
      ? ([
          { kind: 'sixtyNine', mode: 'normal', man: 0 },
          { kind: 'sixtyNine', mode: 'womanPov', man: 0 },
          { kind: 'sixtyNine', mode: 'manPov', man: 0 },
          { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
          { kind: 'relayDoggy', variant: 0 },
        ] as ShotSpec[])
      : ([
          { kind: 'sixtyNine', mode: 'womanPov', man: 0 },
          { kind: 'sixtyNine', mode: 'manPov', man: 0 },
          { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
          { kind: 'blowjob', man: 0, variant: 0, mode: 'normal' },
          { kind: 'blowjob', man: 0, variant: 1, mode: 'pov' },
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
    // Clip 4 · 15s / 4 shots · suspended rear-entry carry: low-angle, strict female POV, final carry-climax with lowering her down, then creampie aftermath close-up
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 4, mode: 'lowAngle' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 1, mode: 'pov' },
    { kind: 'standingCarryClimaxEnding' },
    { kind: 'creampieAftermath' },
  ];
}

function buildDensePika24(ctx: ForcedCtx): ShotSpec[] {
  const cowMan: 0 | 1 = ctx.multi ? 1 : 0;
  const doggyOralBlock: ShotSpec[] = ctx.multi
    ? [
        { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'normal', variant: 0 },
        { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'pov', variant: 1 },
        { kind: 'doggyOral', rear: 0, mouth: 1, mode: 'rearPov', variant: 2 },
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
    { kind: 'chokeCarryUndress' },
    // Clip 2 · 15s / 3 shots · horizontal medium 69 → male POV 69 → female blowjob POV
    { kind: 'sixtyNine', mode: 'normal', man: 0 },
    { kind: 'sixtyNine', mode: 'womanPov', man: 0 },
    { kind: 'sixtyNine', mode: 'manPov', man: 0 },
    // Clip 3 · 15s / 3 shots · pile-driver immediately after the POVs, then two men alternate in doggy
    { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
    { kind: 'relayDoggy', variant: 0 },
    { kind: 'relayDoggy', variant: 1, pov: true },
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
    // Clip 8 · 15s / 4 shots · suspended rear-entry carry: low-angle, strict female POV, final carry-climax where he lowers her down, then creampie aftermath close-up (no further sex)
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 4, mode: 'lowAngle' },
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 1, mode: 'pov' },
    { kind: 'standingCarryClimaxEnding' },
    { kind: 'creampieAftermath' },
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
    { kind: 'chokeCarryUndress' },
    // Clip 2 · 15s / 3 shots · horizontal medium 69 → male POV 69 → female blowjob POV
    { kind: 'sixtyNine', mode: 'normal', man: 0 },
    { kind: 'sixtyNine', mode: 'womanPov', man: 0 },
    { kind: 'sixtyNine', mode: 'manPov', man: 0 },
    // Clip 3 · 15s / 3 shots · pile-driver immediately after the POVs, then two men alternate in doggy
    { kind: 'insert', pose: 'pileDriver', man: 0, variant: 1, mode: 'normal' },
    { kind: 'relayDoggy', variant: 0 },
    { kind: 'relayDoggy', variant: 1 },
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
    // Clip 12 · 15s / 3 shots · low-angle carry into the final internal creampie finish, then he lowers her down to the semen-leaking aftermath close-up
    { kind: 'insert', pose: 'standingCarry', man: 0, variant: 6, mode: 'lowAngle' },
    { kind: 'standingCarryClimaxEnding' },
    { kind: 'creampieAftermath' },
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
    case 'sixtyNine': return sixtyNineShot(ctx, spec);
    case 'creampieAftermath': return creampieAftermathShot(ctx);
    case 'completeOpening': return completeOpeningShot(ctx);
    case 'completeOpeningDressed': return completeOpeningDressedShot(ctx);
    case 'dressedHold': return dressedHoldShot(ctx, spec.variant);
    case 'relayDoggy': return relayDoggyShot(ctx, spec.variant, spec.pov);
    case 'standingWallLift': return standingWallLiftShot(ctx, spec.man, spec.variant);
    case 'standingCarryClimaxEnding': return standingCarryClimaxEndingShot(ctx);
  }
}

function sceneLockFor(ctx: ForcedCtx, spec: ShotSpec): string {
  const openingKinds = new Set(['establish', 'chase', 'threat', 'beg', 'slap', 'fleeChaseCatch', 'threatBegSlap', 'violence']);
  const movingKinds = new Set(['chokeCarry', 'carry', 'chokeCarryUndress', 'completeOpening', 'completeOpeningDressed']);
  if (openingKinds.has(spec.kind)) return `Scene: ${ctx.opening}.`;
  if (movingKinds.has(spec.kind)) return `Scene: ${ctx.opening} moving into ${ctx.setting}.`;
  return `Scene: ${ctx.setting}.`;
}

function renderSpec(ctx: ForcedCtx, spec: ShotSpec): string {
  const brightSideRear = spec.kind === 'insert' && spec.pose === 'standingRear' && spec.mode === 'normal';
  const lock = brightSideRear ? `Scene: ${ctx.setting}. Bright, even lighting.` : sceneLockFor(ctx, spec);
  const outdoorLock = isSeasideNight(ctx)
    ? ' Outdoors on the open shore under the night sky: the open sea horizon, crashing waves and wet rocks surround them in this shot; the setting stays open-air seaside rock.'
    : '';
  const text = outdoorizeSeaside(ctx, `${renderSpecRaw(ctx, spec)} ${lock}${outdoorLock}`).replace(/\bNaked the man\b/g, 'The naked man').replace(/\bnaked the man\b/g, 'the naked man');
  const penetrating = spec.kind === 'insert'
    || spec.kind === 'cowgirlOral'
    || spec.kind === 'doggyOral'
    || spec.kind === 'dualFinish'
    || spec.kind === 'finish'
    || spec.kind === 'relayDoggy'
    || spec.kind === 'standingWallLift'
    || spec.kind === 'standingCarryClimaxEnding'
    || (spec.kind === 'foreplay' && spec.stage === 'finger');
  let vocal = '';
  if (spec.kind === 'sixtyNine') {
    vocal = spec.mode === 'normal'
      ? ' [Audio: wet licking and sucking, muffled moans and soft gagging.]'
      : spec.mode === 'manPov'
        ? ' [Audio: wet licking and lapping, her breathy gasps of pleasure.]'
        : ' [Audio: wet rhythmic face-fucking, her gagging, his low groan above her.]';
  } else if (spec.kind === 'blowjob') {
    vocal = ' [Audio: wet sucking, her muffled moans and soft gagging.]';
  } else if (spec.kind === 'foreplay' && spec.stage === 'lick') {
    vocal = ' [Audio: wet licking and her breathy gasps.]';
  } else if (spec.kind === 'creampieAftermath') {
    vocal = ' [Audio: quiet broken sobbing and trembling breaths.]';
  } else if (penetrating) {
    vocal = (spec.kind === 'insert' && spec.pose === 'pileDriver')
      ? ' [Audio: long low moans timed with each slow stroke.]'
      : ' [Audio: rhythmic moans, breathy gasps and broken sobs.]';
  }
  // 单人镜头（69 各视角、打桩机所有模式）里另一个男人明确离画，绝不能再追加三人 CAST_LOCK，
  // 否则末尾“Subject 2 和 Subject 3 各出现一次”会和正文“另一个男人离画”冲突，模型就会多画一个男人/第二根阴茎。
  const singleManShot = spec.kind === 'sixtyNine'
    || (spec.kind === 'insert' && spec.pose === 'pileDriver');
  // 第一人称 POV 镜头里摄像师本人（POV 男）不应出现在画面中（正文明确写了 viewer 胸/肩/身体 never appear），
  // 若仍在末尾追加三人 CAST_LOCK（"Subject 2 ... and Subject 3 ... each appears once"），
  // 会把 POV 男强行拉回画面（如 doggyOral pov 画面底部露出 viewer 裸胸）。
  const firstPersonPov = (spec.kind === 'insert' && spec.mode === 'pov')
    || (spec.kind === 'doggyOral' && spec.mode === 'pov')
    || (spec.kind === 'doggyOral' && spec.mode === 'rearPov')
    || (spec.kind === 'relayDoggy' && !!spec.pov)
    || (spec.kind === 'cowgirlOral' && spec.mode === 'pov')
    || (spec.kind === 'blowjob' && spec.mode === 'pov');
  return (ctx.multi && !singleManShot && !firstPersonPov) ? `${text} ${CAST_LOCK}${vocal}` : `${text}${vocal}`;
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
  const creampieAftermathIdx = find(['creampieAftermath']);
  if (creampieAftermathIdx >= 0) add(creampieAftermathIdx, 'S1', '呜……还在流……好疼……不要了……', 'soft broken adult female voice, crying and sobbing helplessly through tears, trembling and sniffling as she watches the semen leak out');
  if (endingIdxs.length > 0) {
    add(endingIdxs[0], 'S2', '记住这张脸。敢说报警，下次可没这么客气。闭嘴，别哭了。', 'cold threatening adult male voice, staying in place');
    add(endingIdxs[Math.min(1, endingIdxs.length - 1)], 'S1', '呜……我不敢了……好疼……', 'soft broken adult female voice, sobbing');
  }
  return plan;
}

/** 单人主题正面骑乘(cowgirl)太多 → 统一改为“女跪臀朝镜头、男站立身后弯腰后入”的低角度 kneelStandRear（保留原 mode/variant）；所有后入抬腿 POV 改为女人正常站立后入（双脚落地不抬腿）。 */
function applyForcedPoseRules(ctx: ForcedCtx, specs: ShotSpec[]): ShotSpec[] {
  return specs.map((s) => {
    if (s.kind !== 'insert') return s;
    if (!ctx.multi && s.pose === 'cowgirl') return { ...s, pose: 'kneelStandRear' as Pose };
    if (s.pose === 'liftedLeg' && s.mode === 'normal') return { ...s, mode: 'lowAngle' as ShotMode };
    if (s.pose === 'liftedLeg' && s.mode === 'pov') return { ...s, pose: 'standingRear' as Pose };
    return s;
  });
}

/** Build the complete forced narrative H3 shot list for any duration preset. */
export function buildForcedNarrative(args: {
  theme: SequenceTheme; rawPrompts: string[]; duration: ThemeDuration; setting?: string; surface?: string; multiMan?: boolean; pace?: ForcedPace;
}): string[] {
  const pace = args.pace || 'pika15';
  const duration: ThemeDuration = pace === 'chain30' ? 120 : args.duration;
  const expectedTotal = pace === 'chain30' ? 22 : SHOT_COUNT[duration];
  const ctx = buildCtx(args.theme, expectedTotal, duration, args.multiMan);
  if (args.setting) ctx.setting = args.setting;
  if (args.surface) ctx.surface = args.surface;
  // 新增的 15 个两男一女双插主题（theme_571~585）：独立编排，不改变旧强制主题的任何输出。
  if (isDualGangTheme(args.theme as any)) {
    ctx.multi = true;
    const openingSpecs: ShotSpec[] = pace === 'chain30'
      ? [
          { kind: 'completeOpeningDressed' },
          { kind: 'dressedHold', variant: 0 },
          { kind: 'dressedHold', variant: 1 },
          { kind: 'dressedHold', variant: 2 },
          { kind: 'dressedHold', variant: 3 },
          { kind: 'undress' },
        ]
      : expectedTotal <= 9
        ? [
            { kind: 'threatBegSlap' },
            { kind: 'chokeCarryUndress' },
          ]
        : [
            { kind: 'fleeChaseCatch' },
            { kind: 'threatBegSlap' },
            { kind: 'chokeCarryUndress' },
          ];
    const openingSlots = openingSpecs.map((spec) => renderSpec(ctx, spec));
    return buildDualGangNarrative({
      theme: args.theme,
      duration,
      total: expectedTotal,
      pace,
      openingSlots,
    });
  }
  const specs = applyForcedPoseRules(ctx, pace === 'chain30'
    ? buildDenseChain20(ctx)
    : expectedTotal <= 9 ? buildSpecs(ctx)
      : duration === 60 ? buildDensePika12(ctx) : duration === 180 ? buildDensePika36(ctx) : buildDensePika24(ctx));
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
