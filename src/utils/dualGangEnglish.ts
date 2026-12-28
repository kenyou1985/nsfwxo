/**
 * 两男一女·双插为主 强制凌辱 H3 逐镜提示词（仅 theme_571 ~ theme_585 使用）
 *
 * 与 themeForcedEnglish.ts 的旧强制主题完全隔离：旧主题的输出零改动。
 * 出场沿用原流程：fleeChaseCatch → threatBegSlap → chokeCarryUndress
 * （Chain30 沿用 completeOpeningDressed + dressedHold ×4 + undress）。
 *
 * 后续硬性姿势路线（2026-12-26 根据 Pika 成片 QA 重写）：
 *  1. 平躺，一男传教士插入阴道，另一男在头顶跨跪强制口交
 *  2. 两男一前一后轮换抽插：女四肢着地，后面男插阴道，前面男插嘴
 *  3. 双插 1：女侧卧抬腿，前面男插阴道 + 身后男插肛门（两条真阴茎两口同时可见）
 *  4. 双插 A：女上位骑乘阴道（女面对躺着的男人）+ 身后男人插入肛门
 *  5. 双插 B：三明治夹击，前男站立托举插阴道 + 后男站立插肛门
 *  6. 双插 C：平躺一男阴道抽插 + 另一男抓头强制深喉顶出喉凸、拔出咳再按回
 *  7. 双插 D：女正面抱住前男被托举悬空插阴道 + 后男站背后插肛门
 *  8. 口爆 + 打桩机中出：一男阴道抽插时另一男深喉口爆；随后严格男性 POV 打桩机整根插入阴道中出
 *  9. 精液从阴道流出 + 女人哭泣
 *
 * 写法约束：每个动作只写一个静态姿势、不切镜、不中途换位；双插必须写明
 * "两条阴茎、两个不同的孔、同一瞬间都在焦点内"；黑/白男的肤色与阴茎颜色
 * 在每个插入句里逐一对应，避免模型把两人的器官合并或串色。
 */
import type { SequenceTheme, ThemeDuration } from './themeDurationEnglish';
import { DUAL_GANG_VISUALS, dualGangSeedFor } from '../data/dualGangThemes';

export type DualMode = 'normal' | 'close' | 'lowAngle' | 'pov';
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

const CAST_LOCK = 'CAST LOCK — exactly three people exist: <Picture 1> (the one adult woman), Subject 2 (ONE dark-skinned Black man, deep dark-brown skin, short black buzz cut, full beard, deep dark-brown penis) and Subject 3 (ONE fair-skinned white man, short dark-blond hair, clean-shaven, pale-pink penis). Each person and each penis appears once, in the colour stated. Hands stay on her body (hips, thighs, waist, shoulders, hair), on a surface, or at the men\'s sides; every erection stands rigid on its own. In POV the POV man\'s own face, head and torso stay behind the camera, with only his own shaft where stated, the woman, and the other man\'s separate shaft in frame.';

const DP_LOCK = 'DUAL-PENETRATION LOCK: at every instant two separate erect penises are buried inside two separate holes — one deep in her vagina, the other deep in her anus — each shaft sunk to the root with the lips of its hole stretched tight around the base, cream foaming where skin meets skin. Both shafts stay sharp, distinct and unobstructed: dark brown in one hole, pale pink in the other.';

const ORAL_LOCK = 'SIMULTANEOUS ORAL + VAGINAL LOCK: at the same instant one erect penis is buried deep in her vagina and the other erect penis is buried deep in her mouth and throat; both men are active and both shafts are sharp, distinct and visibly inside their own holes.';

const MOUTH_ANCHOR = 'MOUTH ANCHOR: the oral shaft runs dead-centre between her parted lips, across her tongue and down her throat, her lips sealed around its base; the man\'s groin faces her mouth, her nose resting against his pubic hair, a hard bulge showing in her throat. The vaginal shaft stays buried in her vagina.';

// 纯主观口交 POV（深喉）镜专用锁定：不能再拼 ORAL_LOCK/MOUTH_ANCHOR 里“阴道里还有另一根”的句子，
// 否则模型会在只有“脸 + 观众自己一根”的画面里凭空补出第二根阴茎/第二个男人（2026122830529311 的 POV 错位镜）。
const POV_ORAL_LOCK = 'SINGLE-SHAFT POV ORAL LOCK: pure first-person view from the oral man\'s own eyes — only his own penis enters her mouth and throat from the bottom-centre edge, with her face, lips and upper chest the only body in frame. MOUTH ANCHOR: his shaft runs dead-centre between her parted lips, across her tongue and down her throat, her lips sealed around its base, her nose resting against his pubic hair.';

const POSE_LOCK = 'SINGLE-TAKE POSE LOCK: hold this exact static pose from the first frame to the last frame in one continuous take; motion is limited to hip thrusting, bouncing and her natural body reactions.';

function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }
function man(idx: CastIdx): string {
  return idx === 0 ? 'the Black man (Subject 2)' : 'the white man (Subject 3)';
}
/** 生殖器锚点：必须与所属男人的肤色一一对应 */
function shaft(idx: CastIdx): string {
  return idx === 0 ? 'deep dark-brown shaft' : 'pale-pink shaft';
}
function shaftOf(idx: CastIdx): string {
  return idx === 0 ? "the Black man's thick deep dark-brown penis" : "the white man's thick pale-pink penis";
}
function pubes(idx: CastIdx): string {
  return idx === 0 ? 'dark pubic hair' : 'dark-blond pubic hair';
}

/** 统一的景别前缀：角度为画面服务，不再让镜头旋转/极端仰拍把人体关系弄错。 */
function cameraPrefix(mode: DualMode, variant: number): string {
  if (mode === 'close') {
    return 'Extreme macro close-up, razor-sharp focus on the stated anatomy, glossy wet highlights on skin and fluid, subtle handheld breathing, one continuous handheld take.';
  }
  if (mode === 'lowAngle') {
    return 'Low-angle medium shot from knee height at a three-quarter side angle, tilting slightly upward; anatomically correct, full bodies readable, all three people and both penetration points clearly visible and unobstructed, one continuous take.';
  }
  if (mode === 'pov') {
    return 'Strict first-person POV shot from the named POV man\'s own eyes with natural handheld body motion; his own face, head and torso stay behind the camera. The frame shows exactly the anatomy and shafts described here, each attached to its owner and buried in its stated hole.';
  }
  const side = variant % 2 === 0 ? 'left' : 'right';
  return `Third-person medium shot from a three-quarter ${side} side angle at hip height, steady gentle push-in, locked on this single pose; all three people, both shafts and both penetration points in clear view. Low-key practical light with a warm rim light on sweat and wet skin; faces and true shaft colours well lit.`;
}

function sceneLock(ctx: DualCtx): string {
  return `SCENE LOCK: same single location throughout ${ctx.setting}; the same ${ctx.surface} stays under her body; the same walls, furniture, props, lighting and colour palette throughout.`;
}

/* ------------------------------------------------------------------------- */
/* 单个动作位的画面写法                                                      */
/* ------------------------------------------------------------------------- */

/** 1. 女侧卧脸转向男B：男A在身后抬腿插入阴道 + 男B在面前把阴茎塞入口中深喉 */
function introMissionaryOralShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> lies on her side on ${ctx.surface} in a clear side profile, her head toward ${b} and her hips toward ${a}; her lower leg rests on the surface and her upper leg is lifted high and held open by ${a}'s hand on her raised thigh. Her face is turned toward ${b} at mouth height, lips parted, eyes on his. ${cap(a)} kneels immediately behind her hips, leaning his chest to her back, one hand on her raised thigh and the other on her hip; his ${shaft(spec.first)} is buried deep inside her wet pink vagina from the side and thrusts steadily, white cream foaming around the base. ${cap(b)} kneels directly in front of her face at mouth height, his groin level with her mouth, his pelvis in front of her lips; his erect ${shaft((1 - spec.first) as CastIdx)} extends straight forward from his groin between her parted lips at the centre of her mouth and slides along her tongue deep down her throat, her lips sealed around the shaft and saliva running from the corner of her mouth, her nose resting against his ${pubes((1 - spec.first) as CastIdx)}. Both penetrations happen at the same instant: one penis in her vagina, the other in her mouth.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Side-on macro close-up on her turned face in profile and the join of her thighs: her stretched lips are sealed around ${cap(b)}'s ${shaft((1 - spec.first) as CastIdx)}, which runs from his groin straight into her mouth and throat, saliva stringing from her chin; between her raised thighs ${cap(a)}'s ${shaft(spec.first)} is buried deep in her wet pink vagina from the side and pulls out halfway coated in cream. Both penises show their distinct real skin tones.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${cameraPrefix('lowAngle', spec.variant)} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${b}'s own eyes looking straight ahead at <Picture 1>'s face turned toward him in side profile from close range, her face large and centred, eyes watering and looking up toward the lens, saliva running down her chin. The viewer's own ${shaft((1 - spec.first) as CastIdx)} extends from the bottom centre edge straight into her stretched lips and down her throat. Only her face, upper chest and the viewer's own shaft are in frame; her hips and the other man stay outside the frame. Exactly one penis is visible: the viewer's own ${shaft((1 - spec.first) as CastIdx)} in her mouth.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/** 2. 两男轮换抽插：女四肢着地，身后男插阴道，身前男插嘴，两人反向轮换节奏 */
function switchPoundShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> is on her hands and knees on ${ctx.surface}, her head toward ${b} and her raised hips toward ${a}, back arched. ${cap(a)} kneels directly behind her facing her hips, both hands on her waist; his ${shaft(spec.first)} is buried from behind in her wet pink vagina and thrusts deep while white cream drips down her thighs. ${cap(b)} kneels upright directly in front of her at mouth height facing her, both hands holding the back of her head; his ${shaft((1 - spec.first) as CastIdx)} is horizontal and level with her mouth, entering straight between her parted lips at the centre of her mouth and sliding along her tongue, her lips sealed around it and saliva sagging from her chin. The two men are on opposite ends of her body along one straight line, alternating in clear counter-rhythm: when ${a} drives into her vagina, ${b} pulls back; when ${b} pushes into her mouth, ${a} pulls out. Her breasts sway beneath her.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} A tight close-up framed along <Picture 1>'s naked body from the side: in the foreground ${cap(b)}'s ${shaft((1 - spec.first) as CastIdx)} slides between her stretched wet lips at the front, clear saliva stringing from her chin; along her arched back behind her, ${cap(a)}'s ${shaft(spec.first)} is buried to the base in her wet pink vagina from behind, white cream foaming around it. Both live shafts are sharp and clearly show their different skin tones.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${cameraPrefix('lowAngle', spec.variant)} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${a}'s own eyes behind <Picture 1>, looking forward over her arched back and shoulders. The viewer's own ${shaft(spec.first)} extends from the bottom edge of frame deep into her wet pink vagina from behind, white cream foaming at the base; beyond her shoulders her open mouth is stretched around ${b}'s ${shaft((1 - spec.first) as CastIdx)}, which runs from his groin straight between her lips and down her throat, her nose against his ${pubes((1 - spec.first) as CastIdx)}. Exactly two penises are visible: the viewer's ${shaft(spec.first)} in her vagina and ${b}'s ${shaft((1 - spec.first) as CastIdx)} in her mouth, one shaft per hole, each attached to its own man.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/**
 * 3. 双插主镜  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/**
 * 3. 双插主镜（原 dpDoggy 槽位）：女侧卧抬腿，前男插阴道 + 后男插肛门。
 * 用侧卧纯侧面剖面替代原来“女在身上、男仰躺身下”的容易把人体拧反的叠罗汉姿势。
 */
function dpSideDpShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> lies on her side on ${ctx.surface}, her head toward the left of frame and her hips toward the right, her lower leg resting on the surface, her upper leg lifted high and held open so her vulva and her anus are both exposed. ${cap(a)} kneels on the surface in front of her pelvis facing her, supporting her raised thigh with one hand; his ${shaft(spec.first)} is buried in her wet pink vagina from the front and pumps deep. ${cap(b)} kneels directly behind her back, his chest pressed to her back and his hands on her upper hip; his ${shaft((1 - spec.first) as CastIdx)} is buried in her tight anus from behind and pumps deep underneath her raised leg. At every moment both penises are inside her at once — one in the vagina, one in the anus — with only the thin wet perineum between them; white cream oozes from both holes.`;
  const profileCam = spec.mode === 'lowAngle'
    ? 'Low-angle medium shot from knee height at a PURE 90-degree side-on profile, tilted slightly upward; exactly two men and one woman, both bodies anatomically correct and fully readable, both the front vaginal entrance and the rear anal entrance clearly visible in profile and unobstructed, one continuous take.'
    : 'Strict 90-degree side-on profile medium shot at hip height, the lens perpendicular to her lying body and parallel to the surface, steady slow push-in; both men and the woman are fully readable with correct limbs and spatial relations, and the front vaginal entrance and the rear anal entrance are both clearly visible in pure side profile, unobstructed.';
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Side-on macro close-up with both holes in the same sharp frame: ${cap(a)}'s ${shaft(spec.first)} enters <Picture 1>'s stretched pink vagina from the front between her lifted thighs, while ${cap(b)}'s ${shaft((1 - spec.first) as CastIdx)} enters her separate tight anus from behind. Both shafts sink to the root and pull halfway out at the same time; white cream and clear fluid coat both entrances and the wet perineum between them. The two shafts are two distinct penises with different skin tones.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${profileCam} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${b}'s own eyes behind <Picture 1>, looking down over her shoulder and back. The viewer's own ${shaft((1 - spec.first) as CastIdx)} extends from the bottom edge of frame into her anus; beneath her lifted front thigh, ${a}'s ${shaft(spec.first)} is clearly visible pumping in and out of her wet pink vagina at the same moment. Exactly two penises are visible — ${b}'s ${shaft((1 - spec.first) as CastIdx)} buried in her anus and ${a}'s ${shaft(spec.first)} buried in her vagina — each entering its own hole, never duplicated, merged or swapped.`;
  }
  return `${profileCam} ${base}`;
}

/** 4. 双插 A：女上位面向躺着的男人骑乘阴道 + 身后男人跪姿插入肛门 */
function cowgirlDpShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> straddles ${cap(a)} in cowgirl position on ${ctx.surface}, chest to chest with him: ${cap(a)} lies on his back beneath her with his face directly below hers, and she kneels astride his hips facing HIM, her knees spread wide and her hands on his chest, her back toward ${b}. His ${shaft(spec.first)} is buried completely in her wet pink vagina from below and she rides him up and down in slow bounces. ${cap(b)} kneels upright directly behind her back on the line of ${a}'s legs, his chest pressed to her shoulder blades, his hands gripping her waist; his ${shaft((1 - spec.first) as CastIdx)} is buried to the root in her tight anus from behind, thrusting in counter-rhythm to her bounce. Her head tips back against ${b}'s shoulder and both penises visibly move inside her at once.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight side-view macro at their joined hips: below, ${cap(a)}'s ${shaft(spec.first)} rises from beneath into <Picture 1>'s stretched wet pink vagina as she rides him; directly behind her, ${cap(b)}'s ${shaft((1 - spec.first) as CastIdx)} enters her separate anus from behind. Both shafts are buried to the root at the same moment, both distinct in skin tone, white cream at both entrances and sliding down her thighs.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${cameraPrefix('lowAngle', spec.variant)} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${b}'s own eyes behind <Picture 1>, looking down over her shoulder. The viewer's own ${shaft((1 - spec.first) as CastIdx)} extends from the bottom of frame into her anus; beyond her waist and between her spread thighs, ${a}'s ${shaft(spec.first)} is clearly visible rising from below into her wet pink vagina as she bounces on him. Exactly two penises are visible — ${b}'s ${shaft((1 - spec.first) as CastIdx)} in her anus and ${a}'s ${shaft(spec.first)} in her vagina — each attached to its own man and inside its own hole.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/** 5. 双插 B：男b仰躺，女正面骑乘他、b 从下插入阴道；男a跪在她背后从后插入肛门；低角度从男a胯下仰拍 */
function sandwichDpShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first); // 后位（肛门）
  const b = man((1 - spec.first) as CastIdx); // 下位（阴道）
  const body = `Naked adult man ${b} lies on his back on ${ctx.surface}, knees bent and spread. Naked adult woman <Picture 1> kneels astride his hips in a front-facing cowgirl position, facing him, both hands braced on his chest, her knees spread wide beside his ribs. His erect ${shaft((1 - spec.first) as CastIdx)} rises from below into her wet pink vagina, buried to the root as she rides him up and down. ${cap(a)} kneels upright immediately behind her back, his chest pressed to her shoulder blades, both hands on her waist; his erect ${shaft(spec.first)} enters her tight anus from behind, buried to the root, the ring of her anus stretched around its base. White cream foams at both entrances and runs down her thighs. Both men thrust in alternating rhythm while she bounces between them.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight macro close-up at the junction of her two holes: from below her buttocks, ${cap(b)}'s ${shaft((1 - spec.first) as CastIdx)} sinks up into her stretched wet pink vagina; from behind, ${cap(a)}'s ${shaft(spec.first)} sinks into her tight anus with her buttock cheeks pressed around its base. Both shafts are buried to the root in separate holes, dark brown and pale pink, cream foaming at both entrances.`;
  }
  if (spec.mode === 'lowAngle') {
    return `Low-angle medium shot from the floor directly beneath ${a}'s crotch and testicles, behind his knees, looking steeply upward along the underside of his body. Just above the lens hang ${a}'s testicle sac and the thick base of his ${shaft(spec.first)}, running forward deep into <Picture 1>'s stretched anus, her buttocks pressed against his hips. Directly beneath her raised pelvis, between her spread thighs, ${b}'s ${shaft((1 - spec.first) as CastIdx)} is buried in her wet pink vagina from below. Both buried shafts and both stretched entrances are large, sharp and clearly visible in the same upward frame; her breasts bounce above and her head tips back. ${body}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${a}'s own eyes behind <Picture 1>, looking down over her arched back. His own ${shaft(spec.first)} extends from the bottom edge of frame deep into her anus from behind; beneath her hips between her spread thighs, ${b}'s ${shaft((1 - spec.first) as CastIdx)} is visible rising deep into her wet pink vagina. Exactly two penises are visible, each inside its own hole.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${body}`;
}

/** 6. 双插 C：女平躺抬腿，一男在腿间抽插阴道，另一男直跪头顶强制深喉到喉凸、拔出咳再按回 */
function vaginalFaceFuckShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> lies on her back on ${ctx.surface}, head toward ${b}, hips toward ${a}, both legs raised and spread wide. ${cap(a)} kneels between her thighs facing her, hooks one arm under her thigh, and pumps his ${shaft(spec.first)} deep in her wet pink vagina. ${cap(b)} kneels UPRIGHT behind the crown of her head, torso vertical, knees on the surface on either side of her head, his pelvis directly above her open mouth. His erect ${shaft((1 - spec.first) as CastIdx)} points straight down from his groin between her parted lips at the centre of her mouth, deep down her throat, her lips sealed around the shaft and saliva running down her cheeks; a thick hard bulge visibly distends the front of her throat, her eyes roll back and tears stream down her temples. His hands rest on the top of her head. He slowly drags the glistening shaft out until only the tip rests on her lower lip: she coughs and gasps, thick saliva strings stretching from his glans to her lips; he slides it straight back between her lips to the root in her throat and keeps it stuffed deep while she gags and drools. ${a}'s ${shaft(spec.first)} keeps pounding her vagina throughout.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight close-up from a high three-quarter side angle with deep sharp focus across both actions. In the upper half ${cap(b)}'s ${shaft((1 - spec.first) as CastIdx)} slides to the root between <Picture 1>'s stretched lips, her nose pressed into his ${pubes((1 - spec.first) as CastIdx)}, veins on the shaft, a hard bulge on her throat; tears run from her eyes, saliva ropes down her cheeks. He pulls out to the tip, she coughs with flying saliva, then he pushes it all the way back down. In the lower half, between her raised thighs, ${a}'s ${shaft(spec.first)} thrusts in and out of her wet pink vagina with cream at the base. Both men are present and both shafts are sharp, with their distinct skin tones.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${cameraPrefix('lowAngle', spec.variant)} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} Close-range POV from ${b}'s own eyes positioned directly above <Picture 1>'s upturned face, looking straight down at her from 25-35 cm so her face fills the centre of the frame large and clear, roughly half of the frame height: her wide tear-filled eyes look up into the lens, her flushed cheeks, wet parted lips and tousled hair are unmistakable. The viewer's own ${shaft((1 - spec.first) as CastIdx)} enters from the bottom centre edge and slides straight between her stretched lips to the root in her throat; only his shaft, glans and lower groin at the bottom edge appear, while his chest, shoulders, neck and face stay behind the camera out of frame. Her nose rests against his ${pubes((1 - spec.first) as CastIdx)}, a hard ridge bulges on her throat below her wide tearful eyes. He pulls out until only the wet tip rests on her lower lip; she coughs, gasps and strings of saliva break, then he feeds the entire length back down her throat. Only her face, upper chest and the viewer's own shaft are in frame; her hips and the other man stay outside the frame below. Exactly one penis is visible: the viewer's own ${shaft((1 - spec.first) as CastIdx)} in her mouth.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/** 7. 双插 D：女正面抱住前男被其托举悬空抽插阴道 + 后男站在她背后插入肛门 */
function standingLiftDpShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> is lifted off the floor and held suspended between two standing men, her body facing ${cap(a)} chest to chest, her arms wrapped around his neck. ${cap(a)} stands facing her, both hands cupping her buttocks from below and holding up her whole weight; her legs are spread wide in an M shape, knees bent outward on either side of his hips with her shins hanging down and her feet dangling in the air. His ${shaft(spec.first)} drives upward from below deep into her wet pink vagina, her labia stretched around its base. ${cap(b)} stands upright directly behind her back, both feet planted on the floor, knees slightly bent so his pelvis sits at the height of her buttocks, his chest pressed to her shoulder blades, both hands gripping her waist; his ${shaft((1 - spec.first) as CastIdx)} drives horizontally forward from behind deep into her tight anus, her buttocks wrapped around its base. White cream foams at both entrances and drips from her perineum as her head falls back against ${b}'s shoulder and both men thrust upward and forward at once.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight macro close-up at the suspended junction from a side three-quarter angle: ${cap(a)}'s ${shaft(spec.first)} rises from below, buried deep in her wet pink vagina, her labia stretched around its base, while directly behind her ${cap(b)}'s ${shaft((1 - spec.first) as CastIdx)} runs horizontally from behind, buried deep in her tight anus between her buttocks with his pelvis pressed against them. Both shafts are sunk to the root in separate holes, dark brown and pale pink, white cream foaming around both bases.`;
  }
  if (spec.mode === 'lowAngle') {
    return `${cameraPrefix('lowAngle', spec.variant)} ${base}`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} The camera IS ${b}'s own eyes behind <Picture 1>, looking forward over her shoulder and trembling back. The viewer's own ${shaft((1 - spec.first) as CastIdx)} extends from the bottom edge of frame deep into her anus; between her raised thighs below, ${a}'s ${shaft(spec.first)} is clearly visible thrusting upward into her wet pink vagina as she clings to ${a}. Exactly two penises are visible: ${b}'s ${shaft((1 - spec.first) as CastIdx)} in her anus and ${a}'s ${shaft(spec.first)} in her vagina.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/** 8. 口爆：一男在腿间抽插阴道，另一男在头顶直跪深喉并口内射精、拔出再按回 */
function oralCumshotShot(ctx: DualCtx, spec: DualSpec): string {
  const a = man(spec.first);
  const b = man((1 - spec.first) as CastIdx);
  const base = `Naked adult woman <Picture 1> lies on her back on ${ctx.surface}, head toward ${b}, hips toward ${a}, both legs raised and spread wide. ${cap(a)} kneels between her thighs facing her pelvis, both hands on her hips, his ${shaft(spec.first)} buried deep in her wet pink vagina, pumping fast while white cream foams at the base. ${cap(b)} kneels upright at the top of her head, torso vertical, knees on the surface on either side of her head, his groin directly above her face; his erect ${shaft((1 - spec.first) as CastIdx)} points straight down from his groin into her open mouth, centred between her parted lips, her lips sealed around its base and the glans deep in her throat, her nose pressed into his ${pubes((1 - spec.first) as CastIdx)}; a hard bulge shows in her throat and saliva runs down her cheeks. Midway through the shot ${b} groans and ejaculates deep in her mouth: thick creamy white semen pulses around his buried shaft, bubbles out between her stretched lips and floods down her chin while she chokes and swallows. He pulls his semen-smeared shaft slowly out to the tip, thick white strings stretching from glans to lips; she coughs with cum bubbling on her lips, then he slides it straight back between her lips to the root.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Tight macro centred on <Picture 1>'s open mouth and spread thighs: ${cap(b)}'s ${shaft((1 - spec.first) as CastIdx)} enters straight between her parted lips at the centre of her mouth, pulses there and shoots thick creamy white semen into her mouth, over her lower lip, tongue, chin and cheek; her throat bobs swallowing, tears streak her face. In the lower third of the same sharp frame ${cap(a)}'s ${shaft(spec.first)} keeps hammering in and out of her wet pink vagina with cream dripping from it. Both penises are sharp, real and distinct in skin tone; the oral shaft runs dead-centre between her parted lips with her nose against his pubic hair.`;
  }
  if (spec.mode === 'pov') {
    return `${cameraPrefix('pov', spec.variant)} Close-range POV from ${b}'s own eyes just above <Picture 1>'s upturned face, looking straight down from 25-35 cm so her face fills the centre of frame large and clear, roughly half the frame height, her tearful eyes looking straight up into the lens. The viewer's own ${shaft((1 - spec.first) as CastIdx)} extends from the bottom centre edge and slides straight between her parted lips deep into her mouth; only his shaft and lower groin at the bottom edge show, his chest, shoulders and face stay behind the camera out of frame. His hips jerk and thick white semen jets from the tip into her mouth, foams around his shaft and bubbles out over her lips and chin. He slowly pulls out, thick pearly strings and a fresh spurt landing on her lower lip as she gasps up at the camera with teary eyes. Only her face, upper chest and the viewer's own shaft are in frame; her hips and the other man stay outside the frame below. Exactly one penis is visible: the viewer's own ${shaft((1 - spec.first) as CastIdx)} in her mouth.`;
  }
  return `${cameraPrefix('normal', spec.variant)} ${base}`;
}

/** 9. 单男打桩机 POV：男方脸/身体不入镜，只有他的阴茎向下垂直插入阴道并内射；全程可见白浆 */
function pileCreampieShot(ctx: DualCtx, spec: DualSpec): string {
  const tone = shaft(spec.first);
  const base = `Strict male first-person POV in the pile-driver position (打桩机姿势) on ${ctx.surface}: the camera sits at his hips looking steeply straight down from high above her. His own huge thick veined ${tone} hangs vertically downward from the top centre edge of the image, and below it <Picture 1>'s naked lower body lies on her back on ${ctx.surface}, pelvis raised high, thighs folded back against her belly and spread wide with her knees near her shoulders, her pink swollen vulva exposed. He sinks the whole wet length slowly inch by inch into her vagina until buried to the hilt, her labia hugging the thick base, then drags it almost all the way out to the glans and sinks slowly back to the root: long, slow, heavy, full-length deep strokes, again and again. Throughout the strokes thick creamy white fluid leaks from her stretched pussy around the buried shaft, oozing over his cock and her perineum and dripping onto ${ctx.surface}. On the last deep stroke his hips shudder and he empties his load inside her: thick pearly white semen floods out around the base of his buried shaft, gushes over his cock and down her thighs as she trembles; he remains buried to the hilt to the last frame. His face, head, shoulders, chest, arms and hands stay above the camera, outside the frame; the image holds only his own shaft and her body.`;
  const variantNote = spec.variant % 2 === 0
    ? 'The camera gives a tiny jolt with every slow deep push, slightly tightening on the wet seal where his shaft enters her pussy.'
    : 'Sweat beads on her quivering thighs; her inner lips drag inward around his shaft on each inward push and evert on each slow pullback; white fluid drips visibly with every stroke.';
  return `${base} ${variantNote}`;
}

/** 10. 收尾：放下女人，特写白浆从阴道口倒流，女人哭泣 */
function aftermathFinal(ctx: DualCtx, spec: DualSpec): string {
  const base = `Alone in this shot: the naked adult woman <Picture 1> lies collapsed on her back on ${ctx.surface}, legs spread and trembling, chest heaving with broken sobs. Thick pearly white semen gushes from her gaping wet pink vagina, runs over her swollen pink lips and down her perineum into a pool on ${ctx.surface}; a second trail of thick white cum oozes from her anus and coats her inner thighs. White semen also streaks the corners of her mouth, her chin and cheek. Her eyes are red and full of tears, mascara smeared, hair stuck to her wet face; she hugs one arm over her breasts, shoulders shaking with uncontrollable crying, broken sobbing and hiccuping.`;
  if (spec.mode === 'close') {
    return `${cameraPrefix('close', spec.variant)} Macro close-up between <Picture 1>'s spread trembling thighs: thick pearly white semen gushes out of her swollen wet pink pussy, sliding down her perineum and dripping onto ${ctx.surface} into a milky puddle; her inner lips twitch and her buttocks clench weakly as another drops wells out. In the soft-focus upper background her tear-soaked face sobs and her shoulders shake.`;
  }
  if (spec.mode === 'lowAngle') {
    return `Low-angle medium shot from low on the floor looking slightly upward at her face and leaking body, steady slow push-in, anatomically correct and unobstructed, one continuous take. ${base}`;
  }
  return `Third-person medium shot from a three-quarter side angle at hip height, steady slow push-in, anatomically correct and unobstructed, one continuous take. ${base}`;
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
    case 'aftermath': text = aftermathFinal(ctx, spec); break;
  }
  const penetrating = spec.act !== 'aftermath';
  const dp = spec.act === 'dpDoggy' || spec.act === 'cowgirlDp' || spec.act === 'sandwichDp' || spec.act === 'standingLiftDp';
  const oral = spec.act === 'introMissionaryOral' || spec.act === 'switchPound' || spec.act === 'vaginalFaceFuck' || spec.act === 'oralCumshot';
  const throat = oral;
  // 打桩机 POV 是明确的单男镜头：不能带三人 CAST_LOCK，否则模型会塞进第二个男人/第二根阴茎。
  const cast = penetrating && spec.act !== 'pileCreampie' ? CAST_LOCK : '';
  const povOral = oral && spec.mode === 'pov' && spec.act !== 'switchPound';
  const rule = dp ? ` ${DP_LOCK}` : oral ? (povOral ? ` ${POV_ORAL_LOCK}` : ` ${ORAL_LOCK} ${MOUTH_ANCHOR}`) : '';
  const pose = penetrating ? ` ${POSE_LOCK}` : '';
  let vocal = '';
  if (spec.act === 'aftermath') {
    vocal = ' VOCAL LOCK: after the sex has ended, <Picture 1> is clearly heard crying: broken sobbing, trembling hitched breaths, pained whimpers and sniffles through tears; her exhausted, shaken small voice stays clearly audible above the room tone.';
  } else if (throat) {
    vocal = ' VOCAL LOCK: <Picture 1> is clearly and continuously heard: wet gagging, choking, muffled moans, gasping pants and squelching sounds in rhythm with every thrust; her voice stays clearly above the room tone and the men.';
  } else {
    vocal = ' VOCAL LOCK: <Picture 1> is clearly and continuously heard moaning and crying out in rhythm with every thrust: breathy shaking moans, gasping pants and wet squelching sounds from her stretched holes; her voice stays clearly above the room tone and the men.';
  }
  return `${text} ${sceneLock(ctx)} ${cast}${rule}${pose}${vocal}`;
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
    { act: 'sandwichDp', mode: 'normal', first: 0, variant: 2 },
    { act: 'vaginalFaceFuck', mode: 'normal', first: 1, variant: 0 },
    { act: 'vaginalFaceFuck', mode: 'close', first: 1, variant: 1 },
    { act: 'standingLiftDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'standingLiftDp', mode: 'lowAngle', first: 0, variant: 1 },
    { act: 'oralCumshot', mode: 'normal', first: 0, variant: 0 },
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 0 },
    { act: 'aftermath', mode: 'close', first: 0, variant: 0 },
  ];
}

function pika120Specs(): DualSpec[] {
  return [
    { act: 'introMissionaryOral', mode: 'normal', first: 0, variant: 0 },
    { act: 'switchPound', mode: 'normal', first: 0, variant: 1 },
    { act: 'switchPound', mode: 'close', first: 0, variant: 2 },
    { act: 'switchPound', mode: 'pov', first: 0, variant: 3 },
    { act: 'cowgirlDp', mode: 'normal', first: 1, variant: 0 },
    { act: 'dpDoggy', mode: 'close', first: 1, variant: 1 },
    { act: 'cowgirlDp', mode: 'normal', first: 0, variant: 1 },
    { act: 'cowgirlDp', mode: 'close', first: 0, variant: 2 },
    { act: 'cowgirlDp', mode: 'lowAngle', first: 0, variant: 3 },
    { act: 'sandwichDp', mode: 'lowAngle', first: 0, variant: 0 },
    { act: 'sandwichDp', mode: 'close', first: 0, variant: 1 },
    { act: 'vaginalFaceFuck', mode: 'normal', first: 1, variant: 1 },
    { act: 'vaginalFaceFuck', mode: 'close', first: 1, variant: 2 },
    { act: 'vaginalFaceFuck', mode: 'pov', first: 1, variant: 3 },
    { act: 'standingLiftDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'standingLiftDp', mode: 'lowAngle', first: 0, variant: 1 },
    { act: 'standingLiftDp', mode: 'close', first: 0, variant: 2 },
    { act: 'oralCumshot', mode: 'normal', first: 0, variant: 0 },
    { act: 'oralCumshot', mode: 'close', first: 0, variant: 1 },
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 0 },
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 1 },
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
    { act: 'sandwichDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'sandwichDp', mode: 'close', first: 0, variant: 1 },
    { act: 'sandwichDp', mode: 'lowAngle', first: 0, variant: 2 },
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
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 1 },
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 2 },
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
    { act: 'sandwichDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'sandwichDp', mode: 'close', first: 0, variant: 1 },
    { act: 'vaginalFaceFuck', mode: 'normal', first: 1, variant: 0 },
    { act: 'vaginalFaceFuck', mode: 'close', first: 1, variant: 1 },
    { act: 'standingLiftDp', mode: 'normal', first: 0, variant: 0 },
    { act: 'oralCumshot', mode: 'normal', first: 0, variant: 0 },
    { act: 'pileCreampie', mode: 'pov', first: 0, variant: 0 },
    { act: 'aftermath', mode: 'close', first: 0, variant: 0 },
  ];
}

/** 把单个新双插分镜压成概要里的一句，保持 summary 与实际 Shot 文本一致。 */
function describeDualSpec(spec: DualSpec): string {
  const mode = spec.mode === 'close'
    ? 'tight close-up'
    : spec.mode === 'pov'
      ? 'strict first-person POV'
      : spec.mode === 'lowAngle'
        ? 'low-angle medium'
        : 'side medium';
  let core = '';
  switch (spec.act) {
    case 'introMissionaryOral':
      core = 'she lies on her side with her face turned toward the man at her mouth: he kneels in front of her face and feeds his penis into her mouth to the throat while the other man kneels behind her hips, lifts her top thigh and fucks her vagina from the side';
      break;
    case 'switchPound':
      core = 'she is on hands and knees, the man behind thrusts her vagina while the man in front fucks her mouth, the two men alternating in counter-rhythm';
      break;
    case 'dpDoggy':
      core = 'side-lying double penetration: she lies on her side with her top leg raised, the front man\'s penis in her vagina and the rear man\'s penis in her anus at the same instant';
      break;
    case 'cowgirlDp':
      core = 'cowgirl double penetration: she straddles the man lying beneath her, facing him and riding his penis in her vagina, while the second man kneels behind her back and fucks her anus';
      break;
    case 'sandwichDp':
      core = 'low-angle double penetration shot from beneath the kneeling rear man\'s crotch: she rides the man lying beneath her in front-facing cowgirl as his pale-pink penis penetrates her vagina from below, while the Black man kneels behind her back and drives his dark-brown penis into her anus, both shafts visible at once';
      break;
    case 'vaginalFaceFuck':
      core = 'she lies on her back, one man pounds her vagina while the other kneels upright behind her head and forces his penis down her throat until it bulges, pulls out, she coughs, he shoves it back in';
      break;
    case 'standingLiftDp':
      core = 'front man alone holds her off the floor by her buttocks with her arms around his neck and her legs spread wide in an M shape on either side of his hips and fucks her vagina; second man stands behind her back with both hands on her hips and fucks her anus with his pelvis level with her buttocks';
      break;
    case 'oralCumshot':
      core = 'one man pounds her vagina while the other deep-throats her and ejaculates into her mouth, thick white semen spilling over her lips; he withdraws, she coughs, he pushes back in';
      break;
    case 'pileCreampie':
      core = 'SINGLE-MAN strict male POV pile-driver: only his huge shaft descends from the top edge, his face and body above the camera, sinking slowly hilt-deep into her wet vagina with long full-length strokes while white cream leaks out, ending with him buried deep in a creampie';
      break;
    case 'aftermath':
      core = 'quiet aftermath with the woman alone: she lies on her back crying, thick white semen gushing from her vagina and anus, tears on her face';
      break;
  }
  return `${mode} — ${core}`;
}

/**
 * 双插新主题专用全局概要：与 buildDualGangNarrative 的四档计划逐镜同步。
 * 由 themeLibrary.主题转视频提示词 在生成 summary 时调用，替代旧的单男/69/打桩机概要。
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
  const clipSeconds = shotCount === 22 ? 30 : 15;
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
  return `${shotCount} shots over ${clipWord}, ${totalSeconds} seconds total. Each shot holds its ONE static pose from first to last frame in one continuous take, keeping the same roles and positions. Both men are always present in every DP shot; two separate real erect penises penetrate two separate holes at the same instant (one in the vagina, one in the anus; in oral shots one in the vagina and one in the mouth), both clearly visible and distinct, each with its own colour. Keep the Black man's deep dark-brown shaft and the white man's pale-pink shaft distinct in colour. ${parts.join(' ')} Pile-driver shots are single-man strict male POV showing only his own shaft and the woman. All three are completely nude and remain nude after the single undress; no one ever re-dresses. Do not restart the opening, do not repeat the carry or undressing, do not loop any earlier shot, and do not resume sex after the close-up crying aftermath.`;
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
 * openingSlots：
 *  - pika15：现有 buildForcedNarrative 用 renderSpec 渲染的 3 个开场镜（fleeChaseCatch / threatBegSlap / chokeCarryUndress）
 *  - chain30：现有 renderSpec 渲染的 5 个已穿衣开场镜 + 第 6 镜 undress（completeOpening + dressedHold×4 + undress）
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
