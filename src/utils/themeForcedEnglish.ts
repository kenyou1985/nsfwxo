/**
 * Forced-theme H3 narrative builder (all durations).
 *
 * 最新契约（全局覆盖旧版随机体位/特写/三男设定）：
 *  1. 角色上限：单男主题只有 1 名成年男性；多人/轮辱主题恰好 2 名成年男性，
 *     全片、每个分镜、每句对白都不出现第 3 名男性，也不出现背景围观男性。
 *  2. 开场固定：先殴打（扇脸、脚踢、拳打）→ 撕烂并脱光衣服 → 女人全程拼命挣扎；
 *     之后才允许强制口交深喉，最后才进入插入。插入一旦开始就不再回到纯口交。
 *  3. 插入构图：全部采用固定机位的 中景/中全景 全身双人（或三人）镜头，
 *     严禁特写/生殖器特写/局部特写；不推拉不变焦不手持晃动。
 *  4. 双男轮辱固定分镜：
 *     a) 传教士：男一抽插 → 拔出 → 男二在同一体位立刻插入并继续抽插；
 *     b) 女上位正面骑乘 + 另一男在旁强制口交深喉，同时进行、同一画面。
 *  5. 对白：每镜最多 1 句，全片 1–3 句，不重复不回声。
 */
import type { SequenceTheme, ThemeDuration } from './themeDurationEnglish';

export type ForcedFirstFrameState = 'clothed' | 'partial' | 'nude' | 'unknown';
export type ForcedFirstFrameAct = 'facial' | 'penetration' | 'female_oral' | 'male_oral' | 'fingering' | 'none';

const SHOT_COUNT: Record<ThemeDuration, number> = { 15: 6, 30: 9, 60: 9, 120: 20, 180: 30 };

/** 与 forcedThemeH3.ts 中 multiMan=true 的 8 个主题保持一致。 */
const MULTI_MAN_TITLES = new Set([
  '地下车库迷药掳走',
  '私人会所轮奸之夜',
  '废弃仓库拘禁调教',
  '权贵酒局迷醉轮辱',
  '人妻债主私刑凌辱',
  '荒废疗养院禁锢',
  '地牢铁链轮奸',
  '审讯室暴力轮辱',
]);

/** 与 forcedThemeH3.ts 中 multiMan=false 的 2 个主题保持一致（即使原始设定里
 *  写了“两名同伙/三名暴徒”，新契约也只保留一名施暴者）；其余 8 个新主题保留两名。 */
const SINGLE_MAN_TITLES = new Set([
  '网约车迷昏劫持',
  '后巷拖拽强暴',
]);

export function isForcedTheme(theme: SequenceTheme, rawPrompts: string[]): boolean {
  const blob = [theme.title, theme.description, theme.scenario, ...rawPrompts.slice(0, 3)].join(' ');
  return theme.category === '强制凌辱' || /强暴|轮奸|迷奸|下药|迷醉|绑架|拘禁|轮辱|胁迫|强行|强迫|侵犯/.test(blob);
}

export function isForcedMultiMan(theme: SequenceTheme, _rawPrompts?: string[]): boolean {
  if (SINGLE_MAN_TITLES.has(theme.title)) return false;
  if (MULTI_MAN_TITLES.has(theme.title)) return true;
  if (theme.category === '多人派对') return true;
  const s = [theme.title, theme.description, theme.scenario].join(' ');
  const twoWomenOneMan =
    /(两名|两女|双女|两名成年女性|两名女性|两个女人|两个女)/.test(s) &&
    /一(?:名|个|位)?(?:成年)?男/.test(s);
  if (twoWomenOneMan) return false;
  return /轮奸|轮辱|轮暴|轮番|双男|两(?:名|个|位)?[^，。；]{0,10}男|多名|多人|群[体人]|围猎|围堵|围住|围拢|带人|手下|同伙|院长[^。；]{0,12}护工|护工[^。；]{0,12}院长/.test(s);
}

function isDogForcedTheme(theme: SequenceTheme): boolean {
  const m = /^theme_(\d+)$/.exec(theme.id);
  const n = m ? Number(m[1]) : NaN;
  return (n >= 434 && n <= 441) || /狗调|犬调|母狗|项圈/.test(`${theme.title} ${theme.description}`);
}

function inferSetting(theme: SequenceTheme): string {
  const s = `${theme.title} ${theme.description}`;
  if (/公园/.test(s)) return 'a deserted corner of a dark city park at night';
  if (/地下车库|地下停车场|停车场|车库/.test(s)) return 'a dim underground parking garage';
  if (/货轮|货舱|甲板|底舱|游艇|船舱|客舱|客船/.test(s)) return 'the lower hold of a ship';
  if (/电梯/.test(s)) return 'a stopped elevator';
  if (/办公室|办公桌|工位/.test(s)) return 'an empty office';
  if (/酒局|酒桌|餐桌|宴会厅|餐厅|饭局/.test(s)) return 'a private banquet room with a long dining table';
  if (/会所|包厢/.test(s)) return 'a private club lounge';
  if (/地牢|牢房/.test(s)) return 'a stone dungeon';
  if (/酒店|套房|客房|包间|客厅|别墅|公寓|卧室|民房|出租屋/.test(s)) return 'a private bedroom';
  if (/仓库|库房|厂房|工厂|车间|工具间|器材室/.test(s)) return 'an abandoned warehouse';
  if (/地下通道|隧道|通道/.test(s)) return 'a flooded underground passage';
  if (/小巷|后巷|巷子|胡同|暗巷|街角/.test(s)) return 'a narrow back alley at night';
  if (/天台|屋顶|楼顶/.test(s)) return 'a windswept rooftop at night';
  if (/树林|森林|山林|郊外|草地|荒野|山谷/.test(s)) return 'a dark isolated forest';
  if (/泳池|游泳池|海滩|海边|沙滩|礁石|码头/.test(s)) return 'a dark poolside area';
  if (/浴室|淋浴|桑拿|更衣室|卫生间|洗手间|厕所/.test(s)) return 'a tiled changing room';
  if (/楼梯|楼道|走廊|消防通道/.test(s)) return 'a dim stairwell';
  if (/医院|诊所|病房|医务|停尸|疗养院|值班室|保健室/.test(s)) return 'a deserted clinic room';
  if (/学校|教室|图书馆|实验室/.test(s)) return 'a deserted school room';
  if (/车|轿车|面包车|货车|公交|地铁|列车|车厢|后座|房车/.test(s)) return 'the back seat of a parked vehicle';
  if (/酒吧|夜店|酒馆|包房/.test(s)) return 'a private back room of a bar';
  if (/木屋|山庄|民宿|帐篷|露营/.test(s)) return 'an isolated cabin';
  return 'a dim enclosed room';
}

function surfaceFor(theme: SequenceTheme): string {
  // Surface must follow the SAME priority-resolved setting as the shot text,
  // otherwise e.g. 权贵酒局 (title) + 别墅客房 (description) yields a banquet
  // room whose people are thrown onto "the bed".
  const setting = inferSetting(theme);
  if (/back seat/.test(setting)) return 'the back seat';
  if (/banquet room|dining table/.test(setting)) return 'the long dining table';
  if (/private club lounge|private back room of a bar/.test(setting)) return 'the wide sofa';
  if (/empty office/.test(setting)) return 'the office desk';
  if (/private bedroom|isolated cabin|deserted clinic room/.test(setting)) return 'the bed';
  return 'the cold hard floor';
}

/** 只返回可供 @Scene 使用的纯场景短语，绝不把旧 scenario 的剧情/多人描述带进全局提示词。 */
export function forcedSettingEn(theme: SequenceTheme): string {
  return inferSetting(theme);
}

function finishType(rawLast: string): ForcedCtx['finishKind'] {
  if (/内射|中出|灌满|射进|顶进.*最深|射在.*体内|体内.*射精|深处.*射|填满/.test(rawLast)) return 'creampie';
  if (/外射|体外|射在.*(?:胸|乳|肚|腹|臀|屁|腿|背|身体|小腹)|射向.*(?:胸|乳|肚|腹|臀|腿|背)|(?:胸|腹|臀|腿|背).*射/.test(rawLast)) return 'body';
  return 'facial';
}

function manName(multi: boolean, idx: number): string {
  if (!multi) return 'her captor';
  return idx === 0 ? 'the first adult man' : 'the second adult man';
}

function otherManName(multi: boolean, idx: number): string {
  return manName(multi, idx === 0 ? 1 : 0);
}

function atSentenceStart(s: string): string {
  return s.replace(/^./, (c) => c.toUpperCase());
}

interface ForcedCtx {
  theme: SequenceTheme;
  total: number;
  multi: boolean;
  dog: boolean;
  setting: string;
  surface: string;
  finishKind: 'creampie' | 'body' | 'facial';
}

const MEDIUM_FRAMING =
  'CAMERA AND FRAMING — locked-off static tripod shot, zero camera movement (no push-in, pull-back, pan, tilt, zoom, dolly, orbit, handheld sway, shake, or mid-shot cut). Medium-wide full-body framing from a normal viewing distance: both adults’ faces, torsos, hips and legs are clearly visible together in the same frame; this is NOT a close-up, NOT a cropped shot, and there is absolutely no genital close-up, crotch close-up, macro view, or body-part-only framing.';

const COWGIRL_FRAMING =
  'CAMERA AND FRAMING — locked-off static tripod shot, zero camera movement (no push-in, pull-back, pan, tilt, zoom, dolly, orbit, handheld sway, shake, or cut). Medium-wide three-person framing from a normal viewing distance: the woman, the man beneath her and the second man at her head are all clearly visible together from head to feet in the same frame; this is NOT a close-up and there is absolutely no genital close-up, crotch close-up, or body-part-only framing.';

const SWITCH_FRAMING =
  'CAMERA AND FRAMING — locked-off static tripod shot, zero camera movement (no push-in, pull-back, pan, tilt, zoom, dolly, orbit, handheld sway, shake, or mid-shot cut). Medium-wide three-person framing from a normal viewing distance: the woman, the man withdrawing and the second man entering are all clearly visible together from head to feet in the same frame through the handoff; this is NOT a close-up and there is absolutely no genital close-up, crotch close-up, macro view, or body-part-only framing.';

const NO_EXTRA_MAN = 'Exactly the named adults are present; no third man, no crowd, no background men, no extra people.';

function assaultShot(ctx: ForcedCtx, strip: boolean, combined = false): string {
  const { multi, surface, setting } = ctx;
  // The men are already shirtless at the opening; they shed their trousers
  // together with the woman's stripping beat and are fully nude from Shot 3 on.
  // Do not say "completely nude" in the opening sentence: the backend's action
  // classifier treats any nudity claim as an undress beat and would mark the
  // woman nude before her clothes are actually torn off.
  const maleState = multi
    ? 'Both adult men are shirtless, barefoot and wearing dark work trousers from the start. '
    : 'The adult man is shirtless, barefoot and wearing dark work trousers from the start. ';
  const start = multi
    ? `Medium handheld shot in ${setting}. The first adult man slaps <Picture 1> hard across the face with an open palm, then kicks her legs out from under her. The second adult man catches her wrist and slams her down onto ${surface}.`
    : `Medium handheld shot in ${setting}. The adult man slaps <Picture 1> hard across the face with an open palm, then kicks her legs out from under her and slams her down onto ${surface}.`;
  const struggle = multi
    ? 'She screams, twists her body, scratches at their arms, kicks back and tries to crawl away; the first man slaps her face again and punches her side while the second man holds her down. She keeps struggling desperately, crying and fighting every grip.'
    : 'She screams, twists her body, scratches at his arms, kicks back and tries to crawl away; he slaps her face again, kicks her thigh and punches her side, pinning her down while she keeps struggling desperately, crying and fighting every grip.';
  const stripText = strip
    ? multi
      ? `The first man grips her collar and tears her top or dress and bra off her body; the second man holds her kicking legs and rips her lower garment and panties down and off until she is completely nude. She keeps threshing and covering herself as the last torn cloth is thrown aside.`
      : `He grips her collar and tears her top or dress and bra off her body, then holds her kicking legs and rips her lower garment and panties down and off until she is completely nude. She keeps threshing and covering herself as the last torn cloth is thrown aside.`
    : '';
  const state = strip
    ? 'From this shot onward she is completely nude and never gets dressed again. No forced oral and no penetration have happened yet.'
    : 'Her clothes are still on at the end of this shot; only beatings and struggling have happened, with no undressing, oral sex or penetration yet.';
  const menUndress = strip
    ? (multi
      ? 'While they tear her clothes, both men also shed their trousers; from this moment both men are completely nude and stay completely nude in every following shot.'
      : 'While he tears her clothes, the man also sheds his trousers; from this moment he is completely nude and stays completely nude in every following shot.')
    : '';
  return `${combined ? 'Medium handheld shot. ' : ''}${maleState}${start} ${struggle} ${stripText} ${menUndress} ${state} ${NO_EXTRA_MAN}`.replace(/\s+/g, ' ').trim();
}

function oralShot(ctx: ForcedCtx, variant: number): string {
  const who = manName(ctx.multi, ctx.multi ? variant % 2 : 0);
  const side = ctx.multi
    ? `${otherManName(ctx.multi, ctx.multi ? variant % 2 : 0).replace(/^the /, 'The ')} stands beside her holding her shoulder and keeping her in place; only these two men are present.`
    : '';
  return `Static locked-off medium close-up, fixed eye-level framing, zero camera movement. In ${ctx.setting}, <Picture 1> kneels completely nude and ${who} stands completely nude in front of her. He grabs a fistful of her hair with both hands, tilts her head back and forces his erect penis past her lips all the way down into her throat; she gags, retches, tears streak her cheeks and thick saliva runs from her mouth down her chin. He holds her head and pumps his hips, thrusting his penis deep into her throat in short hard strokes while she chokes and pushes weakly at his thighs. ${side} ${NO_EXTRA_MAN} This is forced oral deepthroat only: no vaginal penetration in this shot.`;
}

function missionShot(ctx: ForcedCtx, manIdx: number, variant: number): string {
  const who = manName(ctx.multi, manIdx);
  const motion = variant % 2 === 0
    ? 'He pulls his hips back until only the tip remains, then drives his entire penis back inside her vagina in long full strokes; her breasts bounce and her hips rock with every thrust.'
    : 'He keeps a steady hard rhythm, hips slapping against her inner thighs as his penis slides in and out of her vagina; she clutches the surface beneath her while her body jolts with each thrust.';
  return `Static penetration shot, in ${ctx.setting}. <Picture 1> lies completely nude on her back on ${ctx.surface}, knees bent and legs spread wide. ${atSentenceStart(who)} is completely nude and kneels upright between her thighs in missionary position, his erect penis fully inside her vagina. ${motion} Both faces, chests, hips, thighs and legs are visible in the same medium-wide frame. ${MEDIUM_FRAMING} Only ${who} and <Picture 1> are in this shot. No fellatio or oral sex is happening in this shot. ${NO_EXTRA_MAN}`;
}

function switchShot(ctx: ForcedCtx, fromIdx: number, toIdx: number, variant: number): string {
  const from = manName(ctx.multi, fromIdx);
  const to = manName(ctx.multi, toIdx);
  const detail = variant % 2 === 0
    ? 'He holds her legs open so her position never changes.'
    : 'He keeps his hands on her thighs so she stays in the exact same position.';
  return `Static locked-off medium-wide three-person shot, in ${ctx.setting}. <Picture 1> stays on her back on ${ctx.surface}, completely nude, knees bent and legs spread in missionary position. ${atSentenceStart(from)} is on top of her with his erect penis inside her vagina; he completes one last visible full thrust, pulls his penis completely out, and withdraws to the side within the same frame without ejaculating. Without any pause, ${to}—a visibly different adult man with a different face, hair and build, also completely nude—moves in from the other side of the same frame, takes the exact same place between her thighs, pushes his erect penis into her vagina in the identical missionary position, and continues thrusting in the same rhythm. ${detail} All three adults remain visible in the same continuous medium-wide frame; only one man is inside her at any moment; there is no double vaginal penetration. Both men’s actions are shown clearly one after the other in this single continuous shot. ${SWITCH_FRAMING} No oral sex in this shot. ${NO_EXTRA_MAN}`;
}

function cowgirlOralShot(ctx: ForcedCtx, bottomIdx: number, topIdx: number, variant: number): string {
  const bottom = manName(ctx.multi, bottomIdx);
  const top = manName(ctx.multi, topIdx);
  const rhythm = variant % 2 === 0
    ? 'Her hips rise and drop as she rides him, and both men thrust at the same time: the man beneath her drives his hips upward into her vagina while the man at her head drives his penis down into her throat.'
    : 'She bounces in his lap while both men keep pumping simultaneously: the man beneath her thrusts up into her vagina in strong strokes and the man at her head pumps his penis deep into her throat, drool running down his shaft.';
  return `Static simultaneous double-use shot, in ${ctx.setting}. <Picture 1> is completely nude in upright cowgirl position, facing forward toward ${bottom}, straddling his hips with her hands braced on his chest. ${atSentenceStart(bottom)} lies on his back completely nude on ${ctx.surface}, gripping her waist and thrusting his erect penis up into her vagina as she rides him. At the exact same time, ${top}—the other visibly different adult man, also completely nude—stands beside her head at ${bottom}’s shoulder, grips her hair with both hands and forces his erect penis deep into her throat, thrusting it in and out in active deepthroat strokes while she gags and tears run down her face. ${rhythm} All three adults (the woman and exactly two men) are clearly visible in the same medium-wide frame. ${COWGIRL_FRAMING} Simultaneous vaginal penetration and forced oral deepthroat happen together in this shot; no cutaway and no third man.`;
}

function singleCowgirlShot(ctx: ForcedCtx, variant: number): string {
  const who = manName(false, 0);
  const rhythm = variant % 2 === 0
    ? 'She rises almost off his penis and sinks back down repeatedly while he thrusts his hips upward to meet her, his hips slapping against her thighs.'
    : 'She rides him in a steady bouncing rhythm while he grips her hips and pumps upward into her vagina in deep strokes.';
  return `Static penetration shot, in ${ctx.setting}. ${atSentenceStart(who)} lies on his back completely nude on ${ctx.surface}. <Picture 1> straddles him in upright cowgirl position facing him, her back straight and her hands on his chest, riding his erect penis in and out of her vagina. ${rhythm} Both faces, torsos, hips and legs are visible in the same medium-wide frame. ${MEDIUM_FRAMING} Only ${who} and <Picture 1> are in this shot. No oral sex is happening. ${NO_EXTRA_MAN}`;
}

function finishShot(ctx: ForcedCtx, opts: { manIdx: number; pose: 'missionary' | 'cowgirl' | 'body'; finalInCowgirlWithOral?: boolean }): string {
  const who = manName(ctx.multi, opts.manIdx);
  const whoOther = ctx.multi ? manName(ctx.multi, opts.manIdx === 0 ? 1 : 0) : '';
  const kind = ctx.multi ? 'creampie' : ctx.finishKind;
  if (kind === 'creampie') {
    const pose = opts.pose === 'missionary'
      ? `<Picture 1> lies on her back on ${ctx.surface}, knees bent and legs spread wide, with ${who} kneeling upright between her thighs in missionary position, his erect penis buried deep inside her vagina.`
      : `<Picture 1> remains on top of ${who} in upright cowgirl position facing him, his erect penis buried deep inside her vagina while he lies on his back on ${ctx.surface}.`;
    return `Final creampie shot, locked-off static medium-wide full-body framing in ${ctx.setting}. ${pose} ${atSentenceStart(who)} drives his hips flush against her, groans, and ejaculates deep inside her vagina; thick white semen seeps out around his buried shaft and drips onto the skin below. Her hips shudder through a sharp involuntary climax, her back arches, and her mouth falls open as she trembles above or beneath him. Both faces, torsos, hips and legs stay visible in the same frame — no genital close-up and no camera movement.${ctx.multi && opts.pose === 'cowgirl' && opts.finalInCowgirlWithOral ? ` ${atSentenceStart(whoOther)} has pulled his penis out of her mouth and is no longer in contact with her; only ${who} and <Picture 1> are in this final frame.` : ''} ${NO_EXTRA_MAN}`;
  }
  if (kind === 'body') {
    return `Final external cumshot, locked-off static medium-wide full-body shot in ${ctx.setting}. ${atSentenceStart(who)} pulls his erect penis out of <Picture 1>’s vagina and strokes his slick shaft rapidly with one hand; he ejaculates thick white semen across her breasts and stomach, the semen splashing and running down her heated skin while her hips and thighs twitch. Both adults remain in the same frame from head to feet; no genital close-up and no camera movement. ${NO_EXTRA_MAN}`;
  }
  return `Final facial cumshot, locked-off static medium close-up in ${ctx.setting}. ${atSentenceStart(who)} pulls his erect penis out of her and strokes it rapidly in front of <Picture 1>’s face; he ejaculates thick white semen across her cheeks, lips and chin, strands of semen dripping down her face while she squeezes her eyes shut and pants. The finish shows her face, his hand and his penis in the same fixed frame; no insertion close-up and no camera movement. ${NO_EXTRA_MAN}`;
}

type ShotSpec =
  | { kind: 'assault' }
  | { kind: 'strip' }
  | { kind: 'assaultStrip' }
  | { kind: 'oral'; variant: number }
  | { kind: 'mission'; manIdx: number; variant: number }
  | { kind: 'switch'; fromIdx: number; toIdx: number; variant: number }
  | { kind: 'cowgirlOral'; bottomIdx: number; topIdx: number; variant: number }
  | { kind: 'singleCowgirl'; variant: number }
  | { kind: 'finish'; manIdx: number; pose: 'missionary' | 'cowgirl'; finalInCowgirlWithOral?: boolean };

function penetrationCycle(total: number, startOffset = 0): Array<'missionary' | 'cowgirl'> {
  if (total <= 0) return [];
  const out: Array<'missionary' | 'cowgirl'> = [];
  let left = total;
  let i = 0;
  while (left > 0) {
    const len = Math.min(3, left);
    let pose: 'missionary' | 'cowgirl' = i % 2 === 0 ? 'missionary' : 'cowgirl';
    if (left <= 3) pose = 'cowgirl';
    for (let k = 0; k < len; k++) out.push(pose);
    left -= len;
    i++;
  }
  return out;
}

function multiSpecs(ctx: ForcedCtx): ShotSpec[] {
  const t = ctx.total;
  if (t === 6) {
    return [
      { kind: 'assaultStrip' },
      { kind: 'oral', variant: 0 },
      { kind: 'mission', manIdx: 0, variant: 0 },
      { kind: 'switch', fromIdx: 0, toIdx: 1, variant: 0 },
      { kind: 'cowgirlOral', bottomIdx: 1, topIdx: 0, variant: 0 },
      { kind: 'finish', manIdx: 1, pose: 'cowgirl', finalInCowgirlWithOral: true },
    ];
  }
  if (t === 9) {
    return [
      { kind: 'assault' },
      { kind: 'strip' },
      { kind: 'oral', variant: 0 },
      { kind: 'mission', manIdx: 0, variant: 0 },
      { kind: 'switch', fromIdx: 0, toIdx: 1, variant: 0 },
      { kind: 'mission', manIdx: 1, variant: 1 },
      { kind: 'cowgirlOral', bottomIdx: 1, topIdx: 0, variant: 0 },
      { kind: 'cowgirlOral', bottomIdx: 1, topIdx: 0, variant: 1 },
      { kind: 'finish', manIdx: 1, pose: 'cowgirl', finalInCowgirlWithOral: true },
    ];
  }
  if (t === 20) {
    return [
      { kind: 'assault' },
      { kind: 'strip' },
      { kind: 'oral', variant: 0 },
      { kind: 'oral', variant: 1 },
      { kind: 'mission', manIdx: 0, variant: 0 },
      { kind: 'mission', manIdx: 0, variant: 1 },
      { kind: 'switch', fromIdx: 0, toIdx: 1, variant: 0 },
      { kind: 'mission', manIdx: 1, variant: 0 },
      { kind: 'mission', manIdx: 1, variant: 1 },
      { kind: 'switch', fromIdx: 1, toIdx: 0, variant: 1 },
      { kind: 'mission', manIdx: 0, variant: 0 },
      { kind: 'mission', manIdx: 0, variant: 1 },
      { kind: 'switch', fromIdx: 0, toIdx: 1, variant: 0 },
      { kind: 'mission', manIdx: 1, variant: 0 },
      { kind: 'mission', manIdx: 1, variant: 1 },
      { kind: 'cowgirlOral', bottomIdx: 1, topIdx: 0, variant: 0 },
      { kind: 'cowgirlOral', bottomIdx: 1, topIdx: 0, variant: 1 },
      { kind: 'cowgirlOral', bottomIdx: 1, topIdx: 0, variant: 2 },
      { kind: 'cowgirlOral', bottomIdx: 1, topIdx: 0, variant: 3 },
      { kind: 'finish', manIdx: 1, pose: 'cowgirl', finalInCowgirlWithOral: true },
    ];
  }
  // 180s / 30 shots
  return [
    { kind: 'assault' },
    { kind: 'strip' },
    { kind: 'oral', variant: 0 },
    { kind: 'oral', variant: 1 },
    { kind: 'mission', manIdx: 0, variant: 0 },
    { kind: 'mission', manIdx: 0, variant: 1 },
    { kind: 'mission', manIdx: 0, variant: 0 },
    { kind: 'switch', fromIdx: 0, toIdx: 1, variant: 0 },
    { kind: 'mission', manIdx: 1, variant: 0 },
    { kind: 'mission', manIdx: 1, variant: 1 },
    { kind: 'switch', fromIdx: 1, toIdx: 0, variant: 1 },
    { kind: 'mission', manIdx: 0, variant: 0 },
    { kind: 'mission', manIdx: 0, variant: 1 },
    { kind: 'switch', fromIdx: 0, toIdx: 1, variant: 0 },
    { kind: 'mission', manIdx: 1, variant: 0 },
    { kind: 'mission', manIdx: 1, variant: 1 },
    { kind: 'mission', manIdx: 1, variant: 0 },
    { kind: 'switch', fromIdx: 1, toIdx: 0, variant: 1 },
    { kind: 'mission', manIdx: 0, variant: 1 },
    ...Array.from({ length: 10 }, (_, i): ShotSpec => ({
      kind: 'cowgirlOral', bottomIdx: 0, topIdx: 1, variant: i,
    })),
    { kind: 'finish', manIdx: 0, pose: 'cowgirl', finalInCowgirlWithOral: true },
  ];
}

function singleSpecs(ctx: ForcedCtx): ShotSpec[] {
  const t = ctx.total;
  const tail = (prep: ShotSpec[]) => {
    const avail = t - prep.length - 1;
    const poses = penetrationCycle(avail);
    const shots: ShotSpec[] = [];
    let missionVariant = 0;
    let cowgirlVariant = 0;
    for (const pose of poses) {
      if (pose === 'missionary') {
        shots.push({ kind: 'mission', manIdx: 0, variant: missionVariant++ });
      } else {
        shots.push({ kind: 'singleCowgirl', variant: cowgirlVariant++ });
      }
    }
    const lastPose = poses[poses.length - 1] || 'missionary';
    return [...prep, ...shots, { kind: 'finish', manIdx: 0, pose: lastPose } as ShotSpec];
  };
  if (t === 6) {
    return tail([{ kind: 'assaultStrip' }, { kind: 'oral', variant: 0 }]);
  }
  if (t === 9) {
    return tail([{ kind: 'assault' }, { kind: 'strip' }, { kind: 'oral', variant: 0 }, { kind: 'oral', variant: 1 }]);
  }
  return tail([{ kind: 'assault' }, { kind: 'strip' }, { kind: 'oral', variant: 0 }, { kind: 'oral', variant: 1 }]);
}

function renderSpec(ctx: ForcedCtx, spec: ShotSpec): string {
  switch (spec.kind) {
    case 'assault': return assaultShot(ctx, false);
    case 'strip': return assaultShot(ctx, true);
    case 'assaultStrip': return assaultShot(ctx, true, true);
    case 'oral': return oralShot(ctx, spec.variant);
    case 'mission': return missionShot(ctx, spec.manIdx, spec.variant);
    case 'switch': return switchShot(ctx, spec.fromIdx, spec.toIdx, spec.variant);
    case 'cowgirlOral': return cowgirlOralShot(ctx, spec.bottomIdx, spec.topIdx, spec.variant);
    case 'singleCowgirl': return singleCowgirlShot(ctx, spec.variant);
    case 'finish': return finishShot(ctx, { manIdx: spec.manIdx, pose: spec.pose, finalInCowgirlWithOral: spec.finalInCowgirlWithOral });
  }
}

function buildSpecs(ctx: ForcedCtx): ShotSpec[] {
  return ctx.multi ? multiSpecs(ctx) : singleSpecs(ctx);
}

function extractDialogueLines(rawPrompts: string[]): string[] {
  const re = /(?:\(S[12]\)|（S[12]）)\s*[:：]?\s*<d>[\s\S]*?<\/d>|<d>[\s\S]*?<\/d>/gi;
  const out: string[] = [];
  const seen = new Set<string>();
  const bannedMen = /\b(?:three|third|fourth|four|all three of (?:us|you|them)|the three men|three men)\b|三个男人|三个人|三人|老三|第三个男人|四名/gi;
  for (const p of rawPrompts) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(p))) {
      const line = m[0].trim();
      if (bannedMen.test(line)) { bannedMen.lastIndex = 0; continue; }
      bannedMen.lastIndex = 0;
      const key = line.replace(/^\(S[12]\)\s*[:：]?\s*/i, '').replace(/<[^>]+>/g, '').replace(/\s+/g, '').toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(line);
    }
  }
  return out;
}

function buildCtx(theme: SequenceTheme, rawPrompts: string[], total: number): ForcedCtx {
  const multi = isForcedMultiMan(theme, rawPrompts);
  const lastRaw = rawPrompts[rawPrompts.length - 1] || '';
  return {
    theme,
    total,
    multi,
    dog: isDogForcedTheme(theme),
    setting: inferSetting(theme),
    surface: surfaceFor(theme),
    finishKind: multi ? 'creampie' : finishType(lastRaw),
  };
}

/** Build the full forced narrative H3 shot list for any duration preset. */
export function buildForcedNarrative(args: {
  theme: SequenceTheme;
  rawPrompts: string[];
  duration: ThemeDuration;
  setting?: string;
  surface?: string;
}): string[] {
  const { theme, rawPrompts, duration } = args;
  const total = SHOT_COUNT[duration];
  const ctx = buildCtx(theme, rawPrompts, total);
  if (args.setting) ctx.setting = args.setting;
  if (args.surface) ctx.surface = args.surface;
  let specs = buildSpecs(ctx).slice(0, total);
  if (specs.length < total) {
    const last = specs[specs.length - 1];
    while (specs.length < total) specs.push(last);
  }
  const slots = specs.map((spec) => renderSpec(ctx, spec));
  // 对白总量硬上限：每镜最多 1 句，全片 1–3 句，避免多段链重复/回音。
  const maxLines = total <= 9 ? 1 : total <= 20 ? 2 : 3;
  const lines = extractDialogueLines(rawPrompts).slice(0, maxLines);
  const eligible: number[] = [];
  for (let i = 2; i < total - 1; i++) eligible.push(i);
  if (lines.length && eligible.length) {
    for (let j = 0; j < lines.length; j++) {
      const pos = lines.length === 1 ? Math.floor(eligible.length / 2)
        : Math.round((j * (eligible.length - 1)) / (lines.length - 1));
      const idx = eligible[pos];
      if (!slots[idx].includes('Spoken line:')) slots[idx] = `${slots[idx]} Spoken line: ${lines[j]}`;
    }
  }
  return slots.slice(0, total);
}

/**
 * 随机抽卡/首帧续写分支。
 * 若首帧尚未进入性行为（clothed/none），直接复用新的完整强制叙事；
 * 若首帧已经是性行为（由抽卡图决定，无法重拍开场），则从当前状态接续，
 * 后续仍严格遵守：≤2 男、中景/中全景非特写插入、双男固定分镜、无回音。
 */
export function buildForcedFirstFrameContinuation(args: {
  theme: SequenceTheme;
  duration: ThemeDuration;
  shotCount: number;
  firstState: ForcedFirstFrameState;
  firstAct: ForcedFirstFrameAct;
  multiMan?: boolean;
  openingShot: string;
  setting?: string;
  surface?: string;
}): string[] {
  const total = Math.max(6, Math.min(30, Math.round(args.shotCount || SHOT_COUNT[args.duration] || 20)));
  const firstState = args.firstState === 'unknown' ? 'clothed' : args.firstState;
  const firstAct = args.firstAct || 'none';
  const ctx = buildCtx(args.theme, [], total);
  if (typeof args.multiMan === 'boolean') ctx.multi = args.multiMan;
  if (args.setting) ctx.setting = args.setting;
  if (args.surface) ctx.surface = args.surface;
  ctx.finishKind = ctx.multi ? 'creampie' : ctx.finishKind;
  const opening = String(args.openingShot || '').trim();

  if (firstAct === 'none' && firstState === 'clothed') {
    return buildForcedNarrative({
      theme: args.theme,
      rawPrompts: [],
      duration: args.duration,
      setting: ctx.setting,
      surface: ctx.surface,
    }).slice(0, total);
  }

  if (firstAct === 'facial') {
    const out: string[] = [opening || `Medium static close-up: <Picture 1> kneels with semen streaked across her face and chest.`];
    const who = ctx.multi ? 'the two adult men' : 'the adult man';
    while (out.length < total) {
      out.push(`Static locked-off medium shot, zero camera movement: <Picture 1> stays kneeling in ${ctx.setting}, semen drying on her cheeks and collarbone, shoulders trembling as she sobs and catches her breath. ${who} stand at a distance and do not touch her again; no further penetration or oral sex. ${NO_EXTRA_MAN}`);
    }
    return out.slice(0, total);
  }

  if (firstAct === 'penetration') {
    // 首帧已经在插入：保留该帧作为 Shot 1，后续切到固定的新分镜。
    const rest: string[] = [];
    const need = total - 1;
    if (ctx.multi) {
      const specs: ShotSpec[] = [];
      let mIdx = 0;
      let variant = 0;
      // 任何时长都先给足“传教士→拔出换人”再进入女上位+口交同框，最后内射。
      const cowCount = Math.max(2, Math.min(4, need - 4));
      const missionSlots = Math.max(2, need - 1 - cowCount);
      for (let i = 0; i < missionSlots; i++) {
        if (i === 1 || (i > 1 && i % 3 === 0)) {
          const to = mIdx === 0 ? 1 : 0;
          specs.push({ kind: 'switch', fromIdx: mIdx, toIdx: to, variant });
          mIdx = to;
        } else {
          specs.push({ kind: 'mission', manIdx: mIdx, variant: variant++ });
        }
      }
      for (let i = 0; i < cowCount; i++) {
        specs.push({ kind: 'cowgirlOral', bottomIdx: mIdx, topIdx: mIdx === 0 ? 1 : 0, variant: i });
      }
      specs.push({ kind: 'finish', manIdx: mIdx, pose: 'cowgirl', finalInCowgirlWithOral: true });
      for (const s of specs) rest.push(renderSpec(ctx, s));
    } else {
      const poses = penetrationCycle(need - 1);
      let mv = 0, cv = 0;
      for (const p of poses) rest.push(p === 'missionary' ? renderSpec(ctx, { kind: 'mission', manIdx: 0, variant: mv++ }) : renderSpec(ctx, { kind: 'singleCowgirl', variant: cv++ }));
      rest.push(renderSpec(ctx, { kind: 'finish', manIdx: 0, pose: poses[poses.length - 1] || 'missionary' }));
    }
    return [opening || renderSpec(ctx, { kind: 'mission', manIdx: 0, variant: 0 }), ...rest].slice(0, total);
  }

  // 首帧不是插入：按顺序把当前首帧当作开场，然后补强制口交深喉→插入（如果首帧已裸/已口交则不重复殴打脱衣）。
  const out: string[] = [opening || renderSpec(ctx, { kind: 'assaultStrip' })];
  if (firstAct === 'female_oral') {
    const oralVariantStart = 1;
    if (out.length < total - 1) out.push(renderSpec(ctx, { kind: 'oral', variant: oralVariantStart }));
  } else if (firstAct === 'none') {
    if (firstState !== 'nude' && out.length < total - 1) out.push(renderSpec(ctx, { kind: 'strip' }));
    if (out.length < total - 1) out.push(renderSpec(ctx, { kind: 'oral', variant: 0 }));
  } else {
    // male_oral / fingering：仍接一段强制口交深喉
    if (firstState !== 'nude' && out.length < total - 1) out.push(renderSpec(ctx, { kind: 'strip' }));
    if (out.length < total - 1) out.push(renderSpec(ctx, { kind: 'oral', variant: 0 }));
  }
  const remaining = total - out.length;
  if (ctx.multi) {
    const specs: ShotSpec[] = [];
    let mIdx = 0, variant = 0;
    if (remaining <= 0) {
      // no tail slots left
    } else if (remaining === 1) {
      specs.push({ kind: 'finish', manIdx: 0, pose: 'missionary' });
    } else if (remaining === 2) {
      specs.push({ kind: 'switch', fromIdx: 0, toIdx: 1, variant: 0 });
      specs.push({ kind: 'finish', manIdx: 1, pose: 'cowgirl', finalInCowgirlWithOral: true });
    } else if (remaining === 3) {
      specs.push({ kind: 'mission', manIdx: 0, variant: 0 });
      specs.push({ kind: 'switch', fromIdx: 0, toIdx: 1, variant: 0 });
      specs.push({ kind: 'finish', manIdx: 1, pose: 'cowgirl' });
    } else if (remaining === 4) {
      specs.push({ kind: 'mission', manIdx: 0, variant: 0 });
      specs.push({ kind: 'switch', fromIdx: 0, toIdx: 1, variant: 0 });
      specs.push({ kind: 'cowgirlOral', bottomIdx: 1, topIdx: 0, variant: 0 });
      specs.push({ kind: 'finish', manIdx: 1, pose: 'cowgirl', finalInCowgirlWithOral: true });
    } else {
      const cowCount = Math.max(2, Math.min(4, remaining - 3));
      const missionSlots = Math.max(2, remaining - 1 - cowCount);
      for (let i = 0; i < missionSlots; i++) {
        if (i === 1 || (i > 1 && i % 3 === 0)) {
          const to = mIdx === 0 ? 1 : 0;
          specs.push({ kind: 'switch', fromIdx: mIdx, toIdx: to, variant });
          mIdx = to;
        } else {
          specs.push({ kind: 'mission', manIdx: mIdx, variant: variant++ });
        }
      }
      for (let i = 0; i < cowCount; i++) {
        specs.push({ kind: 'cowgirlOral', bottomIdx: mIdx, topIdx: mIdx === 0 ? 1 : 0, variant: i });
      }
      specs.push({ kind: 'finish', manIdx: mIdx, pose: 'cowgirl', finalInCowgirlWithOral: true });
    }
    while (out.length < total) {
      const next = specs.shift();
      if (!next) break;
      out.push(renderSpec(ctx, next));
    }
  } else {
    const poses = penetrationCycle(Math.max(0, remaining - 1));
    let mv = 0, cv = 0;
    for (const p of poses) out.push(p === 'missionary' ? renderSpec(ctx, { kind: 'mission', manIdx: 0, variant: mv++ }) : renderSpec(ctx, { kind: 'singleCowgirl', variant: cv++ }));
    if (out.length < total) out.push(renderSpec(ctx, { kind: 'finish', manIdx: 0, pose: poses[poses.length - 1] || 'missionary' }));
  }
  return out.slice(0, total);
}
