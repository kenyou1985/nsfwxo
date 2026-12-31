/**
 * 两男一女·双插为主 强制凌辱 H3 逐镜提示词（仅 theme_571 ~ theme_585 使用）
 *
 * 与 themeForcedEnglish.ts 的旧强制主题完全隔离：旧主题的输出零改动。
 * 出场沿用原流程：fleeChaseCatch → threatBegSlap → chokeCarryUndress
 * （Chain30 沿用 completeOpeningDressed + dressedHold ×4 + undress）。
 *
 * 写法（2026-12-28 晚按成片 QA 再压一轮）：
 *  - 参照 themeForcedEnglish（单男强制主题）的密度：每镜 800–1300 字、只写这一个静态姿势；
 *    不再堆大段 CAST/DP/ORAL/POSE 锁（旧版每镜 3–4 千字，模型抓不住主体，人物串位/串色）。
 *  - 每镜第一句就把「谁在哪一侧、谁跪/谁躺/谁站、哪个孔、哪根阴茎」说死；
 *    肤色与阴茎颜色逐句对应（Subject 2 = 黑人 = deep dark-brown shaft；Subject 3 = 白人 = pale-pink shaft）。
 *  - 双插镜：一孔一根、同一瞬间都插到根；口交+阴道镜：一根在阴道、一根在口喉。POV 镜只出现观众自己那根（或明写两根各在哪）。
 *  - 姿势路线：侧卧口交+阴道 → 四肢着地后入阴道+口交 → 侧卧双插 → 女上位双插 / 三明治双插 →
 *    仰躺腿间阴道 + 头顶直跪深喉 → 站立托举双插 → 口爆 → 单男 POV 打桩机中出 → 精液流出、女人独自哭泣。
 *
 * [Camera] 检测依赖每镜开头的固定前缀（Extreme macro close-up / Low-angle medium shot /
 * Strict first-person POV shot from the named POV man / Third-person medium shot from a three-quarter /
 * Strict male first-person POV in the pile-driver position），改文案时前缀不能动。
 */
import type { SequenceTheme, ThemeDuration } from './themeDurationEnglish';
import { DUAL_GANG_VISUALS, dualGangSeedFor } from '../data/dualGangThemes';

export type DualMode = 'normal' | 'close' | 'lowAngle' | 'pov' | 'front' | 'frontView';
type CastIdx = 0 | 1;

export type DualAct =
  | 'introMissionaryOral'
  | 'switchPound'
  | 'dpDoggy'
  | 'cowgirlDp'
  | 'sandwichDp'
  | 'vaginalFaceFuck'
  | 'standingLiftDp'
  | 'oralCumshot'
  | 'pileCreampie'
  | 'throatAfterCreampie'
  | 'aftermath';

/** 双插强制主题自带逐镜机位与打光，禁止通用电影升级层再覆盖 [Camera]。 */
export const DUAL_GANG_STAGE_MARKER = '[H3_DUAL_GANG_STAGE_V2]';

export interface DualSpec {
  act: DualAct;
  mode: DualMode;
  /** 第一个动作位（阴道插入者/站前托举者/打桩机插入者）的黑白角色；另一人自动取反。 */
  first: CastIdx;
  variant: number;
}

interface DualCtx {
  theme: SequenceTheme;
  total: number;
  opening: string;
  setting: string;
  surface: string;
  outfit: string;
  lighting: string;
  threatZh: string;
  begZh: string;
  finishZh: string;
  cryZh: string;
}

function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }
function man(idx: CastIdx): string {
  return idx === 0 ? 'the Black man (Subject 2)' : 'the white man (Subject 3)';
}
/** 生殖器锚点：必须与所属男人的肤色一一对应 */
function shaft(idx: CastIdx): string {
  return idx === 0 ? 'deep dark-brown shaft' : 'pale-pink shaft';
}
function pubes(idx: CastIdx): string {
  return idx === 0 ? 'dark pubic hair' : 'dark-blond pubic hair';
}

/** 统一的景别前缀：角度为画面服务，不再让镜头旋转/极端仰拍把人体关系弄错；前缀是 [Camera] 检测锚。 */
function cameraPrefix(mode: DualMode, variant: number): string {
  if (mode === 'close') {
    return 'Extreme macro close-up, razor-sharp on the stated anatomy, wet glossy highlights on skin and fluid, one continuous handheld take.';
  }
  if (mode === 'lowAngle') {
    return 'Low-angle medium shot from knee height at a three-quarter side angle, tilting slightly upward; anatomically correct, all three bodies readable, both shafts and both penetration points clearly visible and unobstructed, one continuous take.';
  }
  if (mode === 'pov') {
    return 'Strict first-person POV shot from the named POV man\'s own eyes with natural handheld body motion; his own face and torso stay behind the camera. The frame shows exactly the anatomy and shafts described here, each attached to its owner and buried in its stated hole.';
  }
  const side = variant % 2 === 0 ? 'left' : 'right';
  return `Third-person medium shot from a three-quarter ${side} side angle at hip height, steady slow push-in, one continuous take; all three bodies and both penetration points in clear view. Low-key practical light with a warm rim light on sweat and wet skin; faces and true shaft colours well lit.`;
}

function sceneLock(ctx: DualCtx): string {
  return `Same location throughout: ${ctx.setting}; same ${ctx.surface} under her.`;
}

/* ------------------------------------------------------------------------- */
/* 单个动作位的画面写法（每镜只写一个静态姿势）                                  */
/* ------------------------------------------------------------------------- */

/** 1. 女侧卧脸转向男B：男A在身后抬腿插入阴道 + 男B在脸前跪着把阴茎送入口中深喉 */
function introMissionaryOralShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const sa = shaft(spec.first);
  const sb = shaft((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> lies on her SIDE on ${ctx.surface}, her body curled slightly forward in a relaxed side-lying position, her head toward ${b} and her hips toward ${a}. Both her legs are pressed TOGETHER and CLOSED — knees bent, thighs, knees and feet held tightly together side by side — her legs are NOT spread apart and NOT raised in the air; her closed legs extend toward ${a}. ${cap(a)} kneels on both knees on the floor directly BEHIND her back at her hips, his big thighs straddling her closed legs, his torso leaning over her back, both of his hands on her hip and her waist, NEVER on his own ${sa}; his hips pressed against her bare buttocks, and his ${sa} enters from BEHIND, sliding forward between her tightly closed thighs straight into her wet pink VAGINA — the front hole between her pink labia — BURIED TO THE ROOT up to his hips, and he pumps deep steady strokes while her legs stay closed together and only her hips rock. Her face is turned toward ${b}. ${cap(b)} kneels on both knees on the floor directly IN FRONT OF her face at her head, his pelvis level with her open mouth; BOTH of his hands are put flat on the floor on either side of her head (or one resting on her shoulder), palms down and far away from his groin; he NEVER touches, holds, grips, guides, strokes or touches his own ${sb} with a hand — his ${sb} slides in completely hands-free between her parted lips and all the way DEEP DOWN HER THROAT TO THE ROOT UP TO HIS GROIN, her lips sealed around the shaft, her nose buried in his ${pubes((1 - spec.first) as CastIdx)}, a hard bulge on her throat, her face pressed right up against his groin. Both men kneel at the same instant: ${sa} buried to the root in her VAGINA from behind between her closed legs, and ${sb} buried to the root DEEP in her MOUTH and THROAT; the vaginal shaft is NEVER in her anus.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight macro close-up of her upturned face and her raised thighs in the same sharp frame: in the upper half <Picture 1>'s lips are stretched wide around ${cap(b)}'s ${sb} sliding deep in her mouth, saliva stringing from her chin; in the lower half between her raised spread thighs ${cap(a)}'s ${sa} is buried to the root and pumps in and out of her wet pink VAGINA (the front opening, never her anus), coated in white cream. Both penises sharp, real, clearly different in skin tone.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${cameraPrefix('lowAngle', spec.variant)} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${b}'s own eyes: close-up of <Picture 1>'s face turned toward the lens, lips stretched around the viewer's own ${sb} that runs from the bottom-centre edge straight into her mouth and throat, saliva on her chin, tears in her eyes. Only her face, upper chest and the viewer's own shaft are in frame; her hips and the other man stay out of frame. Exactly one penis is visible: the viewer's own ${sb} in her mouth.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/** 2. 两男轮换抽插：女四肢着地，身后男插阴道，身前男插嘴，两人反向轮换节奏 */
function switchPoundShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const sa = shaft(spec.first);
  const sb = shaft((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> is on her hands and knees on ${ctx.surface}, hips at the LEFT toward ${a}, head at the RIGHT toward ${b}, back arched, buttocks raised. ${cap(a)} kneels on the floor directly behind her hips at the left, both hands on her waist, driving his ${sa} from behind deep into her wet pink VAGINA, white cream dripping down her thighs. ${cap(b)} STANDS UPRIGHT on the floor at the RIGHT, directly in front of her head, legs straight, facing her bowed head, his hips at her mouth height, both hands on the back of her head, feeding his ${sb} straight between her parted lips deep down her throat; she turns her head to the right toward his groin, her nose in his ${pubes((1 - spec.first) as CastIdx)}, saliva sags from her chin. ${a} kneels behind her hips and ${b} stands upright at the right; both are inserted at once and pump in alternating counter-rhythm: when ${a} drives into her VAGINA, ${b} pulls back; when ${b} pushes into her MOUTH, ${a} pulls out. Her breasts sway beneath her.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight close-up with her face at the RIGHT half of the frame in profile and the Black man (Subject 2) behind her at the LEFT, both actions sharp in the same shot: her lips are stretched wide around the white man (Subject 3)'s pale-pink shaft as it slides in and out of her mouth, his hands on the back of her head, her nose pressed to his dark-blond pubic hair, saliva stringing from her chin down his shaft and onto his testicles; her arched naked back runs across the middle of the frame; behind her at the left, the Black man's deep dark-brown shaft is buried to the root in her wet pink vagina from behind, his dark hands gripping her waist, white cream foaming at its base. Two clearly different shafts in two clearly different holes at the same instant: the pale-pink shaft in her mouth, the deep dark-brown shaft in her vagina.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${cameraPrefix('lowAngle', spec.variant)} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${a}'s own eyes behind <Picture 1>, looking forward over her arched back and shoulders. The viewer's own ${sa} extends from the bottom edge of frame deep into her wet pink VAGINA from behind, white cream foaming at the base; beyond her shoulders ${b} STANDS UPRIGHT on the floor at the RIGHT, directly in front of her head, his straight bare legs and hips visible at the right of frame, his ${sb} at mouth height. She has turned her head to the right toward his groin and is actively working on ${b}'s ${sb} with her hands and mouth: HER HAND (her slim fingers clearly visible in the lower-right foreground) is wrapped tightly around the middle of ${b}'s ${sb}, gripping the shaft and stroking it up and down in rhythm, while the tip of her extended tongue licks the glans and the rim of the corona with the flat of her tongue; at the same instant she opens her lips, takes the glans of ${b}'s ${sb} into her mouth and sucks it hard with hollowed cheeks, her head bobbing, saliva stringing from her chin down the shaft; then she pulls off just to the glans, licks the glans tip in circles, and takes the whole length deep into her throat again and again. ${cap(b)}'s both hands rest on the back of her head. Exactly two penises are visible: the viewer's own ${sa} in her VAGINA and ${b}'s ${sb} in her MOUTH, one shaft per hole, each attached to its owner.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/**
 * 3. 双插主镜（dpDoggy 槽位）：女侧卧抬腿，前男插阴道 + 后男插肛门（纯侧面剖面）。
 */
function dpSideDpShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const sa = shaft(spec.first);
  const sb = shaft((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> lies on her LEFT side on ${ctx.surface}, perfectly side-on, head at the LEFT of frame and hips at the RIGHT; her lower leg rests on the surface, her top leg is lifted high and held open so her wet pink VAGINA (front) and her tight ANUS (rear, just behind it) are both exposed. ${cap(a)} kneels on the floor at her front facing her belly, one hand supporting her raised thigh, driving his ${sa} from the front deep into her wet pink VAGINA. ${cap(b)} kneels on the floor behind her back, chest pressed on her back, one hand on her hip, driving his ${sb} from behind deep into her tight ANUS, beneath her raised leg. Both men kneel, one at her front and one at her back; at the same instant both shafts are buried to the root — ${sa} in her VAGINA, ${sb} in her ANUS — with only the wet perineum between them; white cream oozes from both holes.`;
  const profileCam = spec.mode === 'lowAngle'
    ? 'Low-angle medium shot from knee height at a pure 90-degree side-on profile, tilting slightly upward; exactly two men and one woman, correct limbs, the front vaginal entrance and the rear anal entrance both clearly visible and unobstructed, one continuous take.'
    : 'Strict 90-degree side-on profile medium shot at hip height, lens perpendicular to her lying body, steady slow push-in; correct limbs and spatial relations, the front vaginal entrance and the rear anal entrance both clearly visible in pure side profile, unobstructed, one continuous take.';
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Side-on macro close-up with both holes side by side in the same sharp frame: on the LEFT (front) ${cap(a)}'s ${sa} slides in and out of her stretched pink VAGINA between her raised thighs; on the RIGHT (rear) ${cap(b)}'s ${sb} slides in and out of her separate tight ANUS from behind; both shafts buried to the root, white cream oozing from both entrances and the wet perineum between them. Two distinct penises, different skin tones, each in its own hole.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${profileCam} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${b}'s own eyes behind <Picture 1>, looking down over her shoulder and back. The viewer's own ${sb} extends from the bottom edge of frame into her tight ANUS; beneath her lifted front thigh, ${a}'s ${sa} is clearly visible pumping in and out of her wet pink VAGINA at the same moment. Exactly two penises are visible: ${b}'s ${sb} in her ANUS and ${a}'s ${sa} in her VAGINA, each in its own hole, never duplicated or swapped.`;
  }
  return `${profileCam} ${base}`;
}

/** 4. 双插 A：女上骑乘 — 黑人男仰躺在下（阴道），白人男跪在身后（肛门）；镜头低位仰拍，两洞两杆同框 */
function cowgirlDpShot(ctx: DualCtx, spec: DualSpec): string {
  const under = man(spec.first); // 仰躺被骑（阴道）
  const rear = man((1 - spec.first) as CastIdx); // 跪在身后（肛门）
  const sUnder = shaft(spec.first);
  const sRear = shaft((1 - spec.first) as CastIdx);
  const base = `${cap(under)} lies flat ON HIS BACK on ${ctx.surface}, head at the LEFT, knees bent and spread apart. Naked adult woman <Picture 1> sits straight UPRIGHT on top of him in COWGIRL facing his head on the LEFT: her torso is vertical and tall above him, her knees are spread wide on the floor on either side of his hips, her hands rest on his chest, and her round bare buttocks face ${rear} behind her. ${cap(under)}'s ${sUnder} points straight UP from his groin into her wet pink VAGINA from directly below, buried to the root, her stretched pink labia tight around its base; she bounces up and down on his lap. ${cap(rear)} KNEELS ON BOTH KNEES on ${ctx.surface} directly behind her back on the RIGHT, chest pressed to her shoulder blades, belly touching her back, his pelvis flush against her buttocks, both hands on her waist and NEVER on his own shaft; his ${sRear} is ALREADY sunk straight FORWARD from directly behind into her tight puckered ANUS between her two round buttock cheeks, buried to the root, sliding in and out in counter-rhythm without ever leaving her body. At the same instant two holes are filled: ${sUnder} in her VAGINA from below at the front, ${sRear} in her ANUS from behind; both shafts are thick, wet and clearly visible in the same frame with white cream foaming at their bases.`;
  if (spec.mode === 'frontView') {
    // 正面第三人称：女骑乘面朝镜头，仰躺男头朝镜头在下，后男直跪背后插肛门
    return `Third-person frontal medium-wide full-body shot, no cuts, from a low-level camera positioned straight in front of the woman at the foot of the surface in ${ctx.setting}, facing her directly, slight upward tilt, gentle slow push-in. Naked adult woman <Picture 1> sits straight UPRIGHT astride ${under} in a COWGIRL riding posture, facing the camera: her face, bare breasts and belly are fully frontal toward the lens, her torso vertical and tall, her knees bent and spread wide apart on ${ctx.surface} on either side of his hips, her hands on his chest, her round bare buttocks pushed back behind her, and she bounces up and down on him with her breasts shaking. ${cap(under)} lies flat ON HIS BACK on ${ctx.surface} beneath her with his head toward the camera at the bottom of the frame and his legs extending away; his ${sUnder} rises from his groin straight UP from directly below between her spread thighs into her wet pink VAGINA, buried to the root, her stretched pink labia tight around its base. ${cap(rear)} kneels upright on ${ctx.surface} directly behind her back, chest pressed to her shoulder blades, both hands on her waist, his hips pressed flush against her buttocks; his ${sRear} drives straight FORWARD from behind into her tight puckered ANUS between her two round buttock cheeks, buried to the root up to his hips, pumping in counter-rhythm. At the same instant two holes are filled: ${sUnder} in her VAGINA from below at the front, ${sRear} in her ANUS from behind; both shafts thick, wet, clearly different in skin tone and clearly visible in the same frame at their entrances, white cream foaming at both bases.`;
  }
  if (spec.mode === 'front') {
    // 低角度仰拍 POV：机位贴近地面在后方一侧，仰视她坐直的背影、跳动的臀部和两根同时插入的阴茎
    return `Low-angle first-person POV shot, camera low at floor level on the rear-right side just behind ${under}'s hip, tilted upward toward the three bodies, one continuous handheld take with gentle breathing sway timed to her bouncing. Naked adult woman <Picture 1> sits straight UPRIGHT astride ${under} in cowgirl, her back toward ${rear} on the RIGHT: her arched naked back, shoulder blades and bouncing round bare buttocks fill the centre of the frame above the low lens, her face turned in profile to the LEFT. ${cap(under)} lies on his back on ${ctx.surface} beneath her, head at the LEFT of frame, knees bent and spread; his ${sUnder} rises from his groin at the bottom of the frame straight UP between her spread thighs into her wet pink VAGINA, buried to the root, the shaft and her stretched pink labia clearly visible below her hips. ${cap(rear)} KNEELS ON BOTH KNEES directly behind her back at the RIGHT of frame — both knees planted on the floor right behind her knees, thighs upright, his chest pressed against her shoulder blades, his belly touching her back, his hips pressed flush against her buttocks at her rear and NOT standing and NOT beside her; both hands grip her waist and NEVER touch his own shaft; his ${sRear} is ALREADY buried from behind all the way into her tight puckered ANUS between her two round buttock cheeks, BURIED TO THE ROOT UP TO HIS HIPS on the first frame and every frame after, sliding in and out in counter-rhythm, the ${rear.includes('white') ? 'pale-pink' : 'deep dark-brown'} shaft visibly sunk into her anal ring at the middle of her buttocks the whole time. Both penetration points stay clearly visible in the same frame at the same moment: the front hole, her wet pink VAGINA, stretched around ${under}'s ${sUnder} coming up from below; the rear hole, her tight puckered ANUS, stretched around ${rear}'s ${sRear} coming in from behind. Exactly two thick wet penises of different skin tone, one per hole, white cream foaming at both bases and running down her thighs.`;
  }
  if (spec.mode === 'close') {
    const continuity = spec.variant === 3
      ? ' This is the direct continuation of the previous shot: the very same double-penetration pose, the very same rear close framing and the very same positions of all three bodies. She keeps rocking her hips up and down at the same steady rhythm; the white man STAYS kneeling upright on both knees directly behind her on the same centre line, his pelvis pressed to her buttocks, his pale-pink shaft already buried to the root in her anus on the first frame and sliding in and out of her anus without pause; the Black man’s dark shaft keeps sliding up and down inside her vagina from below. The camera only pushes in slightly tighter on the two stretched entrances.'
      : '';
    return `${cameraPrefix('close', spec.variant)} Close-up from a three-quarter REAR angle at her buttock height, camera positioned behind her hips and about 45 degrees to her left side, tilted slightly upward, tight on her arched lower back, her two round bare buttocks and BOTH penetration points in sharp focus. Naked adult woman <Picture 1> sits upright astride ${under} in cowgirl with her BACK TO THE CAMERA — the back of her head and her shoulder blades at the top of the frame, her spine above her round bare buttocks, which fill the centre of the frame, her knees spread wide on ${ctx.surface} on either side of his hips. ${cap(under)} lies flat ON HIS BACK on ${ctx.surface} beneath her; his ${sUnder} rises straight UP from directly below between her spread thighs and is buried to the root in her wet pink VAGINA at the lower centre of the frame, the dark shaft clearly visible entering her from below, sliding up and down inside her as she bounces on his lap. ${cap(rear)} KNEELS ON BOTH KNEES DIRECTLY BEHIND HER ON THE SAME CENTRE LINE — his knees planted on ${ctx.surface} right behind her, his chest pressed to her shoulder blades, his hips flush against her buttocks — NOT standing and NOT off to her side. His pelvis is pressed flush to the backs of her thighs and buttocks, his belly touching her back, his knees on the floor right behind her knees — he is LOW and CLOSE, never standing up behind her and never off to her side. From the very first frame to the very last his ${sRear} is ALREADY sunk from DIRECTLY BEHIND into her tight puckered ANUS — the small pink ring at the centre of her two bare buttock cheeks — BURIED TO THE ROOT UP TO HIS HIPS on every stroke, sliding straight forward and back in counter-rhythm; the ${rear.includes('white') ? 'pale-pink' : 'deep dark-brown'} shaft visibly disappears into her anus at the middle of her buttocks in EVERY frame of the entire shot — it never slips out, never lies on top of her buttocks, never hangs free and never appears beside her hip. His two hands grip her hips/waist and NEVER touch his own shaft. Two thick wet penises of clearly different skin tone, each in its own hole — ${sUnder} rising into her VAGINA from below at the lower centre, ${sRear} sunk into her ANUS from directly behind at the middle of her buttocks — white cream foaming around both entrances and dripping down her thighs; she is clearly riding the man beneath her, bouncing up and down between both men, rear view.${continuity}`;
  }
  if (spec.mode === 'lowAngle') {
    return `Low-angle medium shot from floor level at a front-right three-quarter angle, camera low and tilted upward in ${ctx.setting}, one continuous take; all three bodies readable and BOTH penetration points clearly visible and unobstructed. ${cap(under)} lies flat on his back on ${ctx.surface} with his head toward the LEFT and his knees bent and spread; naked adult woman <Picture 1> rides him in an upright COWGIRL posture, sitting straight UPRIGHT astride his hips, torso vertical, her hands on his chest, her knees spread wide on ${ctx.surface} on both sides of his hips, her bare buttocks bouncing on his lap. ${cap(under)}'s ${sUnder} rises straight UP from below between her spread thighs into her wet pink VAGINA, buried to the root, her stretched pink labia tight around its base. ${cap(rear)} KNEELS ON BOTH KNEES on ${ctx.surface} directly behind her back on the RIGHT — both knees on the floor right behind her, thighs upright, pelvis pressed flush against her buttocks, belly touching her back, chest pressed to her shoulder blades — NOT standing and NOT beside her; his two hands grip her waist and NEVER touch his own shaft; his ${sRear} is ALREADY driven straight FORWARD all the way into her tight puckered ANUS between her two round buttock cheeks, BURIED TO THE ROOT UP TO HIS HIPS from the very first frame to the very last, pumping in counter-rhythm, the ${rear.includes('white') ? 'pale-pink' : 'deep dark-brown'} shaft visibly sunk into her anal ring in every frame — never resting on her buttocks, never hanging outside her body. Both shafts are thick, wet and buried in their own hole: ${sUnder} in her VAGINA from below, ${sRear} in her ANUS from behind, white cream foaming at both entrances and running down her thighs.`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${rear}'s own eyes behind <Picture 1>, looking down over her shoulder. The viewer's own ${sRear} extends from the bottom edge of frame into her tight ANUS; beyond her waist and between her spread thighs, ${under}'s ${sUnder} is clearly visible rising from below into her wet pink VAGINA as she bounces on him. Exactly two penises are visible: ${rear}'s ${sRear} in her ANUS and ${under}'s ${sUnder} in her VAGINA, each on its owner and in its own hole.`;
  }
  return `Third-person medium shot from a three-quarter rear-right side angle at hip height, looking past ${rear}'s right hip toward the three bodies, steady slow push-in, one continuous take; all three bodies and both penetration points in clear view. Low-key practical light with a warm rim light on sweat and wet skin; true shaft colours well lit. ${base}`;
}

/** 5. 双插 B（三明治）：下位男仰躺在她身下从下后方插入肛门，前位男跪在她正面双腿间插入阴道（全模式统一语义） */
function sandwichDpShot(ctx: DualCtx, spec: DualSpec): string {
  const rear = man(spec.first); // 前位跪姿：从正面插入阴道
  const under = man((1 - spec.first) as CastIdx); // 下位仰躺：从下后方插入肛门
  const sRear = shaft(spec.first);
  const sUnder = shaft((1 - spec.first) as CastIdx);
  const body = `${cap(under)} lies FLAT ON HIS BACK on ${ctx.surface}, knees bent up and spread apart. Naked adult woman <Picture 1> reclines on top of him, leaning her torso BACK against ${under}'s chest, her face, bare breasts and belly turned toward the camera; her knees are bent up and spread wide apart, her feet planted on ${ctx.surface} on either side of his hips, her hips resting on his lap, her buttocks pressed back against his groin. ${cap(under)}'s ${sUnder} rises from below and behind her hips, between her two round buttock cheeks, straight up into her tight puckered ANUS — the back hole — buried to the root, and he pumps it in and out of her ANUS in deep steady strokes. ${cap(rear)} kneels upright on ${ctx.surface} directly in FRONT of her, between her spread knees, facing her front, torso upright and leaning slightly forward over her, both hands gripping her hips and NEVER touching his own shaft; his ${sRear} is ALREADY buried up to the root UP TO HIS HIPS inside her wet pink VAGINA — the front hole — on the first frame and every frame after, his hips flush against her front, pumping from the FRONT in counter-rhythm, the ${rear.includes('white') ? 'pale-pink' : 'deep dark-brown'} shaft visibly sunk into her pink labia and never outside her body. Both holes are filled at the same instant: ${sUnder} in her ANUS from below and behind, ${sRear} in her VAGINA from the front.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight macro close-up of the junction between her two holes, both openings sharp in the same frame, her buttocks and raised thighs around them: her wet pink VAGINA at the front is stretched around ${cap(rear)}'s ${sRear} driven in from the front, buried to the root up to his hips, her pink labia tight around its base; her tight puckered ANUS, the small rosette of her rear hole at the centre of her two round buttock cheeks, is stretched around ${cap(under)}'s ${sUnder} entering from below and behind, buried to the root. Both shafts are thick, wet and actually INSIDE their own hole on every stroke — not outside the body, not on her belly, thighs or lips; clearly different in skin tone; white cream foams at both entrances and runs down her perineum and thighs. Two distinct penises, one per hole: ${sRear} in the VAGINA at the front, ${sUnder} in the ANUS behind. No hand holds, grips or guides either shaft — both men's hands stay on her hips and thighs.`;
  }
  if (spec.mode === 'lowAngle') {
    return `Low-angle medium shot from floor level at a front-right three-quarter angle, camera low and tilted upward in ${ctx.setting}, one continuous take; exactly three adults, correct limbs, both penetration points clearly visible. Naked adult woman <Picture 1> reclines FRONT-FACING toward the camera on top of ${under}: her face, bare breasts and belly are fully visible toward the lens, her upper back resting against ${under}'s chest, her knees bent and spread wide apart with her feet planted on ${ctx.surface}. ${cap(under)} lies on his back on ${ctx.surface} beneath and behind her — his shoulders and head resting on the surface at the far side — his arms around her waist, his hands on her ribs and NEVER on his own shaft; his ${sUnder} enters from behind and below, between her two round buttock cheeks, straight into her tight puckered ANUS, BURIED TO THE ROOT from the first frame to the last, and he keeps pumping deep steady ANAL strokes in and out of her anus: ${sUnder} stays in her ANUS the whole time, never in her vagina and never outside her body. ${cap(rear)} kneels on both knees on ${ctx.surface} directly in FRONT of her, low and close between her spread knees, his thighs nearly touching hers, facing her front, torso upright and leaning slightly forward over her; BOTH of his hands grip her hips and her waist — his hands NEVER hold, touch, guide or stroke his own ${sRear}; his ${sRear} is ALREADY driven from the FRONT straight back into her wet pink VAGINA — the front hole — BURIED TO THE ROOT UP TO HIS HIPS on the very first frame, his hips and groin pressed flush against her front, and it stays deeply inside her wet pink VAGINA on every frame of the entire shot, pumping in counter-rhythm; the ${rear.includes('white') ? 'pale-pink' : 'deep dark-brown'} shaft visibly disappears into her pink labia at the front and never hovers outside, never rests on her belly, outer lips or thighs. Both holes are filled at the same instant: ${sUnder} in her tight ANUS from below and behind, ${sRear} in her wet pink VAGINA from the front. Both shafts are thick, wet and clearly visible in the same frame at their entrances, clearly different in skin tone; white cream foams at both bases and runs down her thighs; she rocks between the two men, breasts shaking.`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${under}'s own eyes as he lies on his back beneath her, looking forward along his own body: the viewer's own ${sUnder} extends from the bottom-centre edge of frame deep into her tight ANUS between her buttocks; in front, beyond her waist, ${cap(rear)}'s ${sRear} is clearly visible thrusting from the front into her wet pink VAGINA. Exactly two penises are visible: ${under}'s ${sUnder} in her ANUS from below and ${rear}'s ${sRear} in her VAGINA from the front.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${body}`;
}

/** 6. 双插 C：女平躺抬腿，一男在腿间抽插阴道，另一男直跪头顶强制深喉到喉凸、拔出咳再按回 */
function vaginalFaceFuckShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const sa = shaft(spec.first);
  const sb = shaft((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> lies flat on her BACK on ${ctx.surface}, head toward the top toward ${b}, hips toward ${a}, both legs raised in the air, thighs pulled wide apart. ${cap(a)} KNEELS ON BOTH KNEES on the floor directly between her spread raised thighs, facing her pelvis at her hips, his knees on the floor pressed against her calves, BOTH of his hands gripping her hips; his groin pressed against her pelvis, his ${sa} driven DEEP in her wet pink VAGINA — the front hole — BURIED TO THE ROOT up to his hips on EVERY stroke, and he fucks her in firm steady deep strokes, white cream foaming at the base of his shaft: his ${sa} NEVER leaves her vagina and never rests on her belly, thigh or groin. ${cap(b)} kneels UPRIGHT on the floor astride her head at the top, torso vertical, knees on either side of her head, his pelvis planted directly above her face at her mouth; his ${sb} points straight down between her stretched lips and stays BURIED TO THE ROOT UP TO HIS GROIN in her mouth and throat, her nose pressed in his ${pubes((1 - spec.first) as CastIdx)}, a hard bulge on her throat, tears on her cheeks. He fucks her mouth in short hard fast strokes, each time pulling back only to his glans, thick saliva strings between glans and lips, then ramming back to the hilt in her throat. Both men stay in these exact positions from the first frame to the last: ${cap(a)} between her legs at her hips with ${sa} buried in her VAGINA, ${cap(b)} at her head with ${sb} buried in her MOUTH and THROAT.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight close-up from a high three-quarter side angle with deep sharp focus across both actions: in the upper half <Picture 1>'s upturned face, ${cap(b)}'s ${sb} buried to the root between her stretched lips, her nose in his ${pubes((1 - spec.first) as CastIdx)}, a hard bulge on her throat, tears on her cheeks; he pulls to the glans, she coughs with flying saliva, he shoves it all the way back down. In the lower half, between her raised spread thighs, her wet pink VAGINA is clearly seen with ${cap(a)}'s thick ${sa} plunged ALL THE WAY INSIDE her to the root up to his hips, her pink labia stretched tight around the base of ${sa} as it pumps deep in and out of her, white cream foaming at the seal and dripping down her perineum: ${sa} is deep inside her vagina on every stroke — not lying over her labia, not resting on her clitoris, not sliding on her belly, thigh or groin, and never outside her body. Both shafts are sharp, real and clearly distinct in skin tone: ${sb} in her MOUTH, ${sa} in her VAGINA.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${cameraPrefix('lowAngle', spec.variant)} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} Close-range POV from ${b}'s own eyes directly above <Picture 1>'s upturned face, looking straight down from 25-35 cm so her face fills the centre of frame large and clear: her tear-filled eyes look up into the lens, lips parted and wet. The viewer's own ${sb} enters from the bottom-centre edge and slides straight between her stretched lips to the root in her throat; only his shaft and lower groin at the bottom edge appear, his torso and face stay behind the camera. Her nose rests against his ${pubes((1 - spec.first) as CastIdx)}, a hard ridge bulges on her throat. He pulls out to the tip, she coughs and strings of saliva break, then he feeds the entire length back down. Only her face, upper chest and the viewer's own shaft are in frame; her hips and the other man stay outside the frame. Exactly one penis is visible: the viewer's own ${sb} in her mouth.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/** 7. 双插 D：女正面抱住前男被托举悬空插阴道 + 后男站在背后插肛门 */
function standingLiftDpShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const sa = shaft(spec.first);
  const sb = shaft((1 - spec.first) as CastIdx);
  const base = `STANDING CARRY: ${cap(a)} stands upright facing her; naked adult woman <Picture 1> faces ${a} chest to chest, arms wrapped around his neck, lifted off the floor and held up only by his two hands cupping her buttocks from below; her legs are spread wide in an M shape, knees bent outward beside his hips, feet dangling in the air; his ${sa} drives from below straight up into her wet pink VAGINA, buried to the root. ${cap(b)} stands upright on the floor directly behind her back, knees slightly bent so his pelvis is at her buttocks, chest pressed to her shoulder blades, both hands on her waist, driving his ${sb} horizontally forward from behind into her tight ANUS, buried to the root. Both men stand on the floor; she hangs between them, facing ${a} while ${b} is behind her back; ${a} alone holds her up. At the same instant ${sa} fills her VAGINA and ${sb} fills her ANUS, white cream at both bases.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${a}'s own eyes as he lies flat ON HIS BACK on ${ctx.surface} beneath her, his head low on the surface toward the bottom edge, the lens at floor level tilted slightly upward, looking past the white man straight at the woman mounted on the dark man's own lap. In the NEAR FOREGROUND ${cap(b)} KNEELS WITH HIS BACK TO THE CAMERA directly in front of the lens: the camera sees the back of his dark-blond head, his bare muscular back, shoulder blades and bare buttocks, his hips driving forward away from the lens. His single ${sb} enters from directly behind into <Picture 1>'s tight puckered ANUS at the centre of her two bare buttock cheeks, BURIED TO THE ROOT UP TO HIS HIPS, sliding in and out in counter-rhythm; the pale-pink shaft is visibly sunk in her anus above her buttocks. Naked adult woman <Picture 1> straddles the lap of ${a} the Black man beyond him, facing AWAY from the camera toward his feet: her round bare buttocks rest on the dark man's groin, his own single ${sa} rises straight up from the bottom-centre of the frame deep into her wet pink VAGINA from directly below, buried to the root, her stretched pink labia wrapped tight around its base as she rocks and bounces on it. Two thick wet penises of clearly different skin tone are visible in the same frame — the viewer's own ${sa} in her VAGINA from below, and ${b}'s ${sb} in her ANUS from behind — each attached to its owner, each buried to the root in its own hole, white cream foaming at both entrances.`;
  }
  if (spec.mode === 'lowAngle') {
    return `Low-angle medium shot from knee height at a three-quarter rear-right angle from behind ${b}'s side, tilted slightly upward in ${ctx.setting}, one continuous take; all three bodies readable and BOTH penetration points clearly visible and unobstructed. STANDING CARRY: ${cap(a)} stands upright on the floor facing her at the front; naked adult woman <Picture 1> faces ${a} chest to chest, arms wrapped around his neck, lifted off the floor and held up only by his two hands cupping her buttocks from underneath; her legs are spread wide in an M shape, knees bent outward beside his hips, feet dangling in the air; his ${sa} drives from below straight up into her wet pink VAGINA, buried to the root, white cream at its base. ${cap(b)} stands upright on the floor DIRECTLY BEHIND her back at her rear, his chest pressed against her shoulder blades, knees slightly bent so his pelvis is level with her buttocks, both hands on her waist, his hips pressed flush against her buttocks; his ${sb} drives straight forward horizontally from behind into her tight ANUS between her two round buttock cheeks, buried to the root up to his hips, pumping in and out in counter-rhythm, the shaft visibly buried in her anus, never in her vagina and never outside her body. At the same instant ${sa} fills her VAGINA and ${sb} fills her ANUS, white cream at both bases.`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${b}'s own eyes behind <Picture 1>, looking forward over her shoulder and trembling back. The viewer's own ${sb} extends from the bottom edge of frame deep into her tight ANUS; between her raised thighs below, ${a}'s ${sa} is clearly visible thrusting upward into her wet pink VAGINA as she clings to ${a}. Exactly two penises are visible: ${b}'s ${sb} in her ANUS and ${a}'s ${sa} in her VAGINA.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/** 8. 口爆：一男在腿间抽插阴道，另一男在头顶直跪深喉并口内射精、拔出再按回 */
function oralCumshotShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const sa = shaft(spec.first);
  const sb = shaft((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> lies flat on her back on ${ctx.surface}, head at the top toward ${b}, hips toward ${a}, both legs raised and spread wide. ${cap(a)} kneels on the floor between her thighs, both hands on her hips, driving his ${sa} deep in and out of her wet pink VAGINA, white cream foaming at its base. ${cap(b)} kneels UPRIGHT on the floor astride her head at the top, torso vertical, knees on either side of her head, pelvis directly above her face; his ${sb} points straight down between her parted lips to the root in her throat, her nose in his ${pubes((1 - spec.first) as CastIdx)}, a hard bulge on her throat, saliva running down her cheeks. Midway ${b} groans and ejaculates deep in her mouth: thick creamy white semen pulses around the buried shaft, bubbles out between her stretched lips and runs down her chin as she chokes and swallows; he pulls out slowly to the tip, thick white strings between glans and lips, she coughs with cum on her lips, then he slides it back to the root.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight high-angle close-up from beside her head looking down the length of her body, deep sharp focus on both actions in the same frame. In the UPPER HALF, <Picture 1>'s upturned face: <Picture 1> lies on her back with her head at the top of the frame, ${cap(b)}'s ${sb} comes straight down from the top edge, dead-centre between her stretched parted lips, sliding deep down her throat, her nose against his ${pubes((1 - spec.first) as CastIdx)}, tears streaking her cheeks; it pulses and shoots thick creamy white semen into her mouth, foaming around the buried shaft and bubbling out over her tongue, lips and chin as she swallows with her eyes on the lens. In the LOWER HALF of the frame, between her raised spread thighs below her face, ${cap(a)}'s ${sa} is buried to the root in her wet pink VAGINA — the front hole — and hammers in and out of her with thick white cream foaming at the entrance and running down her perineum. The two shafts are sharp, real and clearly different in skin tone: ${sb} in her MOUTH above, ${sa} in her VAGINA below; both attached to their owners, no extra limbs or shafts.`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} Close-range POV from ${b}'s own eyes just above <Picture 1>'s upturned face, looking straight down from 25-35 cm so her face fills the centre of frame large and clear: her tearful eyes look up into the lens. The viewer's own ${sb} extends from the bottom-centre edge and slides straight between her parted lips deep into her mouth; only his shaft and lower groin at the bottom edge show, his torso and face stay behind the camera. His hips jerk and thick white semen jets from the tip into her mouth, foams around his shaft and bubbles out over her lips and chin. He slowly pulls out, thick pearly strings and a fresh spurt landing on her lower lip as she gasps up at the camera. Only her face, upper chest and the viewer's own shaft are in frame; her hips and the other man stay outside the frame. Exactly one penis is visible: the viewer's own ${sb} in her mouth.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/** 9. 单男打桩机 POV：男方脸/身体不入镜，只有他的阴茎向下垂直插入阴道并内射；全程可见白浆 */
function pileCreampieShot(ctx: DualCtx, spec: DualSpec): string {
  const tone = shaft(spec.first);
  const base = `Rear-view over-the-back camera in the pile-driver position on ${ctx.surface}: the camera hovers low directly behind the naked Black man's (Subject 2's) bare heels and looks forward past his hips between his legs. The naked Black man (Subject 2) faces away from the camera, crouching over <Picture 1> with his bare back, shoulders and the back of his head rising toward the top edge of the frame, his bare buttocks and heavy hanging testicles in the center, and both of his bare feet planted flat on ${ctx.surface} at the lower left and lower right of the frame. His thighs are bent and spread wide, and his own single thick erect ${tone} extends forward from his crotch and angles downward between his legs into <Picture 1>. Naked <Picture 1> lies flat on her back on ${ctx.surface} beneath him with her hips lifted high to meet his crotch, her knees folded back beside her shoulders and her legs spread wide on either side of his hips; her upturned breasts, flat belly and open-mouthed face are visible below him between his spread thighs. His thick erect penis descends and sinks slowly inch by inch into her wet pink VAGINA until his entire length is buried to the hilt; her labia hug the thick base. He drags the whole wet length almost all the way out to the glans and sinks it slowly back to the root: long, slow, heavy, full-length deep strokes, again and again, never rushing. Thick creamy white fluid leaks from her stretched pussy around his buried shaft, oozing over his cock and her perineum and dripping onto ${ctx.surface}; her breasts tremble with each slow descent. On the last deep stroke his hips shudder and he empties his load inside her: thick pearly white semen floods out around the base of his buried shaft, gushes over his cock and down her thighs as she trembles; he remains buried to the hilt to the last frame. Both are completely nude. Exactly one man exists in this shot: no second man, no second shaft, no second pair of hands; the image holds only this one man's back, hips, buttocks, testicles, feet and own shaft, and her body.`;
  const variantNote = spec.variant % 2 === 0
    ? 'The camera gives a tiny jolt with every slow deep push, slightly tightening on the wet seal where his shaft enters her pussy.'
    : 'Sweat beads on her quivering thighs; her inner lips drag inward around his shaft on each inward push and evert on each slow pullback; white fluid drips visibly with every stroke.';
  return `${base} ${variantNote}`;
}

/** 10. 收尾：女人独自躺着哭泣，白浆从阴道口倒流 */
function aftermathFinal(ctx: DualCtx, spec: DualSpec): string {
  const base = `Alone in this shot: the naked adult woman <Picture 1> lies collapsed on her back on ${ctx.surface}, legs spread and trembling, chest heaving with broken sobs. Thick pearly white semen gushes from her gaping wet pink VAGINA, runs over her swollen pink lips and down her perineum into a pool on ${ctx.surface}; thick white cum also oozes from her ANUS and coats her inner thighs. Her mouth is full of a fresh thick load of white semen that keeps oozing out from between her parted lips and the corners of her mouth, running down her chin in milky strings and pooling on her collarbone, streaking her chin and cheek. Her eyes are red and swollen and squeezed shut, tears streaming down her cheeks, mascara smeared, hair stuck to her wet face. Her brows are knit tight, her face crumpled in agony and grief, her head lolling to one side away from the lens, her mouth torn open in a hoarse wailing sob; she hugs one arm over her breasts, shoulders and chest shaking uncontrollably with violent, broken sobbing.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Macro close-up between <Picture 1>'s spread trembling thighs: thick pearly white semen gushes out of her swollen wet pink pussy, sliding down her perineum and dripping onto ${ctx.surface} into a milky puddle; her inner lips twitch and her buttocks clench weakly as another drop wells out. In the soft-focus upper background her face is turned aside and crumpled in grief: eyes squeezed shut, brows knit, her open mouth wet with thick white semen oozing from the corners of her lips down her chin, mouth open in a broken wailing sob, tears streaking her cheeks, her shoulders shaking with the sob.`;
  }
  if (spec.mode === 'lowAngle') {
    return `Low-angle medium shot from low on the floor looking slightly upward at her face and leaking body, steady slow push-in, anatomically correct and unobstructed, one continuous take. ${base}`;
  }
  return `Third-person medium shot from a three-quarter side angle at hip height, steady slow push-in, anatomically correct and unobstructed, one continuous take. ${base}`;
}

/** 11. 打桩机内射后的深喉口爆：单男 POV，拔出后把沾满精液与白浆的阴茎直接插进她嘴里深喉抽插，再口爆，阴茎与嘴同时流精 */
function throatAfterCreampieShot(ctx: DualCtx, spec: DualSpec): string {
  const tone = shaft(spec.first);
  const base = `Strict male first-person POV in the pile-driver mouth-fuck position on ${ctx.surface}: the camera IS his own eyes high above her, looking steeply straight down from the top of his own piledriver posture as she lies FLAT ON HER BACK on ${ctx.surface} beneath him, her head directly below the camera at the bottom-centre of the frame, her face upturned toward the lens, her hair spread on the surface, her wide-open mouth aimed straight up at him, her bare breasts and belly receding behind her chin. He kneels upright astride her head, his knees planted on the surface on either side of her head, his pelvis directly above her face; his own single thick ${tone} descends vertically from the top-centre edge of the frame straight down into her wide-open mouth and throat, buried to the root on every downward thrust, her nose pressed against his groin at the top-centre edge, a hard bulge on her throat. He fucks her mouth and throat hard and fast in a vigorous piledriver rhythm: the whole shaft drives straight down between her stretched lips to the hilt, drags back only to his glans, and slams straight back down deep into her throat again and again. Thick creamy white semen and clear frothy saliva smear her lips, tongue, chin and cheeks; foam and strings of drool spill from the corners of her stretched mouth around his shaft; she gags, retches and struggles under him, tears squeezing from her red eyes and streaming down her temples. Only her upturned face, her upper chest and the viewer's own ${tone} entering from the top-centre edge are in frame; his torso, shoulders, face and head stay behind the camera; exactly one man and one penis exist in this shot. Both are completely nude.`;
  const variantNote = spec.variant % 2 === 0
    ? 'On a deep plunge he groans and ejaculates: thick creamy white semen pulses from his tip deep into her throat and mouth, floods around the buried shaft and bubbles out between her stretched lips, oozing down her chin and cheeks; he drags his shaft out to the glans, a thick white string between tip and lips, then rams it straight back to the hilt in her throat.'
    : 'He keeps his semen-slick shaft buried in her throat, grinding deep; a fresh gout of thick creamy white semen wells out around its base and runs from the corners of her lips down her neck; he pulls out slowly to the tip, thick strings of semen and saliva stretching between glans and lips, then shoves it back to the root. Semen keeps leaking from her mouth over her chin while fresh cream still runs from her vagina between her thighs.';
  return `${base} ${variantNote}`;
}

function dualShot(ctx: DualCtx, spec: DualSpec): string {
  let text = '';
  switch (spec.act) {
    case 'introMissionaryOral': text = introMissionaryOralShot(ctx, spec); break;
    case 'switchPound': text = switchPoundShot(ctx, spec); break;
    case 'dpDoggy': text = dpSideDpShot(ctx, spec); break;
    case 'cowgirlDp': text = cowgirlDpShot(ctx, spec); break;
    case 'sandwichDp': text = sandwichDpShot(ctx, spec); break;
    case 'vaginalFaceFuck': text = vaginalFaceFuckShot(ctx, spec); break;
    case 'standingLiftDp': text = standingLiftDpShot(ctx, spec); break;
    case 'oralCumshot': text = oralCumshotShot(ctx, spec); break;
    case 'pileCreampie': text = pileCreampieShot(ctx, spec); break;
    case 'throatAfterCreampie': text = throatAfterCreampieShot(ctx, spec); break;
    case 'aftermath': text = aftermathFinal(ctx, spec); break;
  }
  const penetrating = spec.act !== 'aftermath';
  const throat = spec.act === 'introMissionaryOral' || spec.act === 'switchPound' || spec.act === 'vaginalFaceFuck' || spec.act === 'oralCumshot' || spec.act === 'throatAfterCreampie';
  let extra = '';
  if (penetrating) {
    if (spec.act === 'pileCreampie' || spec.act === 'throatAfterCreampie') {
      extra = ' Strict single-man POV: exactly one man exists in this shot, no second man, no second shaft.';
    } else if (spec.mode === 'pov') {
      // 纯主观口交镜（introMissionaryOral / vaginalFaceFuck / oralCumshot 的 pov）正文已写 "Exactly one penis is visible"；
      // switchPound 的 pov 是双人镜，保留两句。
      if (!(spec.act === 'introMissionaryOral' || spec.act === 'vaginalFaceFuck' || spec.act === 'oralCumshot')) {
        extra = ' Both stated penises are visible, one per man, each buried in its stated hole.';
      }
    } else {
      extra = ' Exactly three people exist in this shot: <Picture 1> (the woman), Subject 2 the Black man (dark-brown skin, black buzz cut, full beard, dark-brown penis) and Subject 3 the white man (fair skin, short dark-blond hair, clean-shaven, pale-pink penis). One erect real penis per man, each coloured as stated; no extra limbs, bodies, toys or shafts. Only the woman is penetrated; neither man puts anything in his own mouth. NEITHER man’s hands ever hold, grip, guide, stroke or touch his own penis — every man’s hands stay on her body or at his own sides; and NEITHER man pulls out: both real shafts stay buried deep in their stated holes from the very first frame to the very last frame.';
    }
    extra += ' Hold this one static pose from the first frame to the last in one continuous take; only hips thrust and she bounces.';
  }
  let vocal = '';
  if (spec.act === 'aftermath') {
    vocal = ' Vocal: her broken sobbing, hitched breaths and pained whimpers clearly audible through tears.';
  } else if (throat) {
    vocal = ' Vocal: her wet gagging, choking, muffled moans, gasping pants and squelching sounds in rhythm with each thrust.';
  } else {
    vocal = ' Vocal: her breathy shaking moans, gasping pants and wet squelching sounds in rhythm with each thrust.';
  }
  return `${text} ${sceneLock(ctx)}${extra}${vocal}`;
}

/* ------------------------------------------------------------------------- */
/* 四档分镜计划                                                              */
/* ------------------------------------------------------------------------- */

function pika60Specs(): DualSpec[] {
  return [
    { act: 'introMissionaryOral', mode: 'normal', first: 0, variant: 0 },
    { act: 'switchPound', mode: 'normal', first: 0, variant: 1 },
    { act: 'dpDoggy', mode: 'normal', first: 1, variant: 0 },
    { act: 'cowgirlDp', mode: 'normal', first: 0, variant: 1 },
    { act: 'sandwichDp', mode: 'normal', first: 1, variant: 2 },
    { act: 'vaginalFaceFuck', mode: 'normal', first: 1, variant: 0 },
    { act: 'vaginalFaceFuck', mode: 'close', first: 1, variant: 1 },
    { act: 'standingLiftDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'standingLiftDp', mode: 'lowAngle', first: 0, variant: 1 },
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 0 },
    { act: 'throatAfterCreampie', mode: 'pov', first: 0, variant: 1 },
    { act: 'aftermath', mode: 'close', first: 0, variant: 0 },
  ];
}

function pika120Specs(): DualSpec[] {
  return [
    { act: 'introMissionaryOral', mode: 'normal', first: 0, variant: 0 },
    { act: 'switchPound', mode: 'normal', first: 0, variant: 1 },
    { act: 'switchPound', mode: 'close', first: 0, variant: 2 },
    { act: 'switchPound', mode: 'pov', first: 0, variant: 3 },
    { act: 'cowgirlDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'cowgirlDp', mode: 'close', first: 0, variant: 2 },
    { act: 'cowgirlDp', mode: 'close', first: 0, variant: 3 },
    { act: 'cowgirlDp', mode: 'lowAngle', first: 0, variant: 2 },
    { act: 'cowgirlDp', mode: 'front', first: 0, variant: 3 },
    { act: 'sandwichDp', mode: 'lowAngle', first: 1, variant: 0 },
    { act: 'sandwichDp', mode: 'close', first: 1, variant: 1 },
    { act: 'vaginalFaceFuck', mode: 'normal', first: 1, variant: 1 },
    { act: 'vaginalFaceFuck', mode: 'close', first: 1, variant: 2 },
    { act: 'vaginalFaceFuck', mode: 'pov', first: 1, variant: 3 },
    { act: 'standingLiftDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'standingLiftDp', mode: 'lowAngle', first: 0, variant: 1 },
    { act: 'standingLiftDp', mode: 'close', first: 0, variant: 2 },
    { act: 'oralCumshot', mode: 'normal', first: 0, variant: 0 },
    { act: 'oralCumshot', mode: 'close', first: 0, variant: 1 },
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 0 },
    { act: 'throatAfterCreampie', mode: 'pov', first: 0, variant: 0 },
    { act: 'aftermath', mode: 'normal', first: 0, variant: 0 },
    { act: 'aftermath', mode: 'close', first: 0, variant: 1 },
  ];
}

function pika180Specs(): DualSpec[] {
  return [
    { act: 'introMissionaryOral', mode: 'normal', first: 0, variant: 0 },
    { act: 'introMissionaryOral', mode: 'close', first: 0, variant: 1 },
    { act: 'introMissionaryOral', mode: 'pov', first: 0, variant: 2 },
    { act: 'introMissionaryOral', mode: 'lowAngle', first: 0, variant: 3 },
    { act: 'switchPound', mode: 'normal', first: 0, variant: 0 },
    { act: 'switchPound', mode: 'close', first: 0, variant: 1 },
    { act: 'switchPound', mode: 'lowAngle', first: 0, variant: 2 },
    { act: 'dpDoggy', mode: 'normal', first: 1, variant: 0 },
    { act: 'dpDoggy', mode: 'close', first: 1, variant: 1 },
    { act: 'dpDoggy', mode: 'lowAngle', first: 1, variant: 2 },
    { act: 'cowgirlDp', mode: 'normal', first: 0, variant: 1 },
    { act: 'cowgirlDp', mode: 'close', first: 0, variant: 2 },
    { act: 'cowgirlDp', mode: 'pov', first: 0, variant: 3 },
    { act: 'sandwichDp', mode: 'normal', first: 1, variant: 0 },
    { act: 'sandwichDp', mode: 'close', first: 1, variant: 1 },
    { act: 'sandwichDp', mode: 'lowAngle', first: 1, variant: 2 },
    { act: 'vaginalFaceFuck', mode: 'normal', first: 1, variant: 0 },
    { act: 'vaginalFaceFuck', mode: 'close', first: 1, variant: 1 },
    { act: 'vaginalFaceFuck', mode: 'pov', first: 1, variant: 2 },
    { act: 'vaginalFaceFuck', mode: 'lowAngle', first: 1, variant: 3 },
    { act: 'standingLiftDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'standingLiftDp', mode: 'close', first: 0, variant: 1 },
    { act: 'standingLiftDp', mode: 'pov', first: 0, variant: 2 },
    { act: 'standingLiftDp', mode: 'lowAngle', first: 0, variant: 3 },
    { act: 'oralCumshot', mode: 'normal', first: 0, variant: 0 },
    { act: 'oralCumshot', mode: 'close', first: 0, variant: 1 },
    { act: 'oralCumshot', mode: 'pov', first: 0, variant: 2 },
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 0 },
    { act: 'throatAfterCreampie', mode: 'pov', first: 0, variant: 0 },
    { act: 'throatAfterCreampie', mode: 'pov', first: 0, variant: 1 },
    { act: 'aftermath', mode: 'normal', first: 0, variant: 0 },
    { act: 'aftermath', mode: 'close', first: 0, variant: 1 },
    { act: 'aftermath', mode: 'lowAngle', first: 0, variant: 2 },
  ];
}

function chain30Specs(): DualSpec[] {
  return [
    { act: 'introMissionaryOral', mode: 'normal', first: 0, variant: 0 },
    { act: 'introMissionaryOral', mode: 'close', first: 0, variant: 1 },
    { act: 'switchPound', mode: 'normal', first: 0, variant: 0 },
    { act: 'switchPound', mode: 'lowAngle', first: 0, variant: 1 },
    { act: 'dpDoggy', mode: 'normal', first: 1, variant: 0 },
    { act: 'dpDoggy', mode: 'close', first: 1, variant: 1 },
    { act: 'cowgirlDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'cowgirlDp', mode: 'lowAngle', first: 0, variant: 1 },
    { act: 'sandwichDp', mode: 'normal', first: 1, variant: 0 },
    { act: 'sandwichDp', mode: 'close', first: 1, variant: 1 },
    { act: 'vaginalFaceFuck', mode: 'normal', first: 1, variant: 0 },
    { act: 'vaginalFaceFuck', mode: 'close', first: 1, variant: 1 },
    { act: 'standingLiftDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 0 },
    { act: 'throatAfterCreampie', mode: 'pov', first: 0, variant: 1 },
    { act: 'aftermath', mode: 'close', first: 0, variant: 0 },
  ];
}

/** 把单个新双插分镜压成概要里的一句，保持 summary 与实际 Shot 文本一致（短句，省 token）。 */
function describeDualSpec(spec: DualSpec): string {
  const mode = spec.mode === 'close'
    ? 'tight close-up'
    : spec.mode === 'pov'
      ? 'strict first-person POV'
      : spec.mode === 'lowAngle'
        ? 'low-angle medium'
        : spec.mode === 'front'
          ? 'frontal medium'
          : 'side medium';
  let core = '';
  switch (spec.act) {
    case 'introMissionaryOral':
      core = 'she lies on her side: the man kneeling at her face feeds his shaft into her mouth/throat while the other kneeling man behind her hips drives into her vagina';
      break;
    case 'switchPound':
      core = 'all-fours: the man kneeling behind drives into her vagina, the man kneeling in front drives into her mouth, alternating counter-rhythm';
      break;
    case 'dpDoggy':
      core = 'side-lying DP: she lies on her side, top leg raised; the front kneeling man in her vagina, the rear kneeling man in her anus';
      break;
    case 'cowgirlDp':
      core = 'cowgirl DP: the man lies on his back beneath her (his shaft up in her vagina); the second man kneels behind her back, his shaft in her anus';
      break;
    case 'sandwichDp':
      core = 'cowgirl sandwich DP: man on his back under her (his shaft up in her vagina); second man kneeling behind her back (his shaft in her anus)';
      break;
    case 'vaginalFaceFuck':
      core = 'she lies on her back: one man kneels between her thighs pounding her vagina; the other kneels upright at her head, his shaft forced down her throat until it bulges, pulled out to the tip and shoved back';
      break;
    case 'standingLiftDp':
      core = 'standing carry DP: the front man holds her off the floor, her arms round his neck, legs spread in an M (his shaft up in her vagina); the second man stands behind her back (his shaft in her anus)';
      break;
    case 'oralCumshot':
      core = 'she lies on her back: one man pounds her vagina; the other kneels upright at her head, shaft in her mouth, ejaculates inside, pulls out to the tip, pushes back';
      break;
    case 'pileCreampie':
      core = 'SINGLE-MAN strict male POV pile-driver: only his own shaft descends from the top-centre edge, face and body out of frame; long slow full-length strokes deep in her vagina with cream leaking, ending hilt-deep creampie';
      break;
    case 'throatAfterCreampie':
      core = 'SINGLE-MAN strict male POV deep-throat: he pulls his semen-coated shaft out of her vagina and feeds it straight down into her mouth and throat, rapid hard face-fuck, gagging and drool, then a fresh oral cumshot';
      break;
    case 'aftermath':
      core = 'woman alone on her back, crying and sobbing, thick white semen leaking from her mouth, vagina and anus';
      break;
  }
  return `${mode} — ${core}`;
}

/**
 * 双插新主题专用全局概要：与 buildDualGangNarrative 的四档计划逐镜同步。
 * 由 themeLibrary.主题转视频提示词 在生成 summary 时调用。
 */
export function buildDualGangSummary(shotCount: number, nudeAll: string): string {
  const pace: 'chain30' | 'pika15' = shotCount === 22 ? 'chain30' : 'pika15';
  const actionSpecs = shotCount === 22
    ? chain30Specs()
    : shotCount <= 15 ? pika60Specs() : shotCount <= 26 ? pika120Specs() : pika180Specs();
  const opening: string[] = pace === 'chain30'
    ? [
        'one unbroken fully-dressed opening take',
        'quiet fully-dressed hold', 'quiet fully-dressed hold', 'quiet fully-dressed hold', 'quiet fully-dressed hold',
        `the only undress (${nudeAll})`,
      ]
    : [
        'fully dressed flee, chase and capture',
        'verbal threat, kneeling plea and one hard cheek slap',
        `choke carry through the doorway, laid on the surface, and the only undress (${nudeAll})`,
      ];
  const all = [...opening, ...actionSpecs.map(describeDualSpec)];
  const groupSizes = shotCount === 22
    ? [5, 8, 4, 5]
    : shotCount <= 15
      ? [3, 5, 3, 4]
      : shotCount <= 26
        ? [3, 3, 3, 3, 4, 3, 3, 4]
        : Array(12).fill(3) as number[];
  const totalSeconds = shotCount === 22 ? 120 : shotCount <= 15 ? 60 : shotCount <= 26 ? 120 : 180;
  const clipWord = shotCount === 22 ? 'four 30-second clips (5/8/4/5)' : shotCount <= 15 ? 'four 15-second clips (3/5/3/4)' : shotCount <= 26 ? 'eight 15-second clips (3/3/3/3/4/3/3/4)' : 'twelve 15-second clips (3 shots each)';
  const parts: string[] = [];
  let cursor = 0;
  for (let c = 0; c < groupSizes.length; c++) {
    const size = groupSizes[c];
    const first = cursor + 1;
    const last = cursor + size;
    const items: string[] = [];
    for (let j = 0; j < size; j++) {
      const idx = cursor + j;
      const desc = all[idx] || 'quiet crying aftermath';
      items.push(`Shot ${idx + 1}: ${desc}`);
    }
    parts.push(`Clip ${c + 1} Shots ${first}-${last}: ${items.join('; ')}.`);
    cursor += size;
  }
  return `${shotCount} shots over ${clipWord}, ${totalSeconds}s. One static pose per shot, one continuous take, no mid-shot repositioning. Three naked adults after Shot 3: <Picture 1> the woman, Subject 2 the Black man (deep dark-brown shaft) and Subject 3 the white man (pale-pink shaft). In every two-man sex shot both shafts are in their own holes at the same instant (vagina+anus, or vagina+mouth), both visible and clearly different in colour. Pile-driver shots are single-man POV: only his own shaft and the woman appear. No one dresses again, no restart, no loop after the crying close-up. ${parts.join(' ')}`;
}

/* ------------------------------------------------------------------------- */
/* 台词                                                                      */
/* ------------------------------------------------------------------------- */

function dialogueLine(speaker: 'S1' | 'S2', chinese: string, delivery: string): string {
  const who = speaker === 'S2' ? 'adult man S2 only' : 'adult woman S1 only';
  // 清理台词里的英文双引号，避免拼接回提示词后破坏结构。
  return `Spoken aloud once by ${who}, one dry close-mic take, ${delivery}: (${speaker}): <d>[Chinese] ${chinese.replace(/"/g, '')}</d>`;
}

function addDialogue(ctx: DualCtx, slots: string[], specs: DualSpec[], openingCount: number, pace: 'chain30' | 'pika15'): void {
  const append = (idx: number, speaker: 'S1' | 'S2', text: string, delivery: string) => {
    if (idx < 0 || idx >= slots.length) return;
    slots[idx] = `${slots[idx]} ${dialogueLine(speaker, text, delivery)}`;
  };
  // 开场威胁 / 求饶
  if (pace === 'chain30') {
    append(0, 'S2', ctx.threatZh, 'cold low adult male voice, slow and menacing');
    append(0, 'S1', ctx.begZh, 'trembling tearful adult female voice, sobbing and pleading');
  } else {
    // 开场镜（逃跑/追赶）也要指定男S2直接说话，避免开场静默被模型自发补成旁白。
    append(0, 'S2', '站住！别跑！', 'harsh low adult male voice shouting at her as he chases');
    append(1, 'S2', ctx.threatZh, 'cold low adult male voice, slow and menacing');
    append(2, 'S1', ctx.begZh, 'trembling tearful adult female voice, sobbing and pleading');
  }
  // 打桩机中出镜头：男主压着节奏说收尾狠话
  const pileIdx = specs.findIndex((s) => s.act === 'pileCreampie');
  if (pileIdx >= 0) append(openingCount + pileIdx, 'S2', ctx.finishZh, 'harsh mocking adult male voice, cruel and dominant, spoken in rhythm with his deep slow strokes while his thick shaft visibly keeps driving in and out of her');
  // 精液流出 + 哭泣
  const afterIdxs = specs.map((s, i) => (s.act === 'aftermath' ? openingCount + i : -1)).filter((i) => i >= 0);
  if (afterIdxs.length > 0) {
    append(afterIdxs[0], 'S1', ctx.cryZh, 'soft broken adult female voice, crying and sobbing uncontrollably through tears');
  }
}

/**
 * 新双插主题入口：themeForcedEnglish.buildForcedNarrative 仅在命中新主题时调用。
 */
export function buildDualGangNarrative(args: {
  theme: SequenceTheme;
  duration: ThemeDuration;
  total: number;
  pace: 'chain30' | 'pika15';
  openingSlots: string[];
}): string[] {
  const seed = dualGangSeedFor(args.theme);
  const v = DUAL_GANG_VISUALS[args.theme.title];
  if (!seed || !v) return [];
  const ctx: DualCtx = {
    theme: args.theme, total: args.total,
    opening: v.opening, setting: v.final, surface: v.surface, outfit: v.outfit, lighting: v.lighting,
    threatZh: seed.threatZh, begZh: seed.begZh, finishZh: seed.finishZh, cryZh: seed.cryZh,
  };
  const actionSpecs = args.pace === 'chain30'
    ? chain30Specs()
    : args.total <= 15 ? pika60Specs() : args.total <= 26 ? pika120Specs() : pika180Specs();
  const slots = [...args.openingSlots];
  if (slots.length > 0) slots[0] = `${DUAL_GANG_STAGE_MARKER} ${slots[0]}`;
  for (const spec of actionSpecs) slots.push(dualShot(ctx, spec));
  if (slots.length !== args.total) {
    // 防御：如果上游分档变化，按总数截断或重复收尾镜补齐，保持后端分段镜数不变。
    while (slots.length < args.total) slots.push(dualShot(ctx, { act: 'aftermath', mode: 'close', first: 0, variant: 0 }));
    slots.length = args.total;
  }
  addDialogue(ctx, slots, actionSpecs, args.openingSlots.length, args.pace);
  return slots;
}
