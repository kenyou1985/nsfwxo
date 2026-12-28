import { IMAGE_POSE_PRESETS, type VideoPosePreset } from '../data/presetPoses';

/**
 * H3 姿势导演库 v2
 * - 195 个视频姿势预设统一映射到 H3 姿势族（doggy / 站立后入 / 传教士 /
 *   女上位 / 抱起 / 口交 / 69 / 打桩机 / 多人 …）。
 * - 每个姿势族都有「正机位抽插描述」+「POV 第一人称分镜描述」+ 对应运镜。
 * - buildPoseH3Prompt 输出完整的 H3 六段式提示词，包含 9 个 [Shot N]，
 *   正机位与 POV 交替；导演台单镜替换也用同一份动作/运镜库生成具体提示词。
 */

export type H3PoseKey =
  | 'sixtyNine'
  | 'blowjob'
  | 'cunnilingus'
  | 'fingering'
  | 'pileDriver'
  | 'standingRear'
  | 'standingCarry'
  | 'doggy'
  | 'missionary'
  | 'cowgirl'
  | 'reverseCowgirl'
  | 'proneBone'
  | 'spooning'
  | 'lotus'
  | 'butterfly'
  | 'wheelbarrow'
  | 'dpCowgirl'
  | 'dpStanding'
  | 'dpDoggyBelow'
  | 'dpLyingOral'
  | 'dpOralRear'
  | 'dpCowgirlOral'
  | 'dpSideOral'
  | 'dpGroup'
  | 'multi'
  | 'climax'
  | 'creampieAftermath'
  | 'undressing'
  | 'masturbation'
  | 'opening'
  | 'other';

export type PoseShotVariant = 'normal' | 'pov' | 'povAlt';

export interface H3PoseRecipe {
  key: H3PoseKey;
  labelZh: string;
  labelEn: string;
  povKind: 'male' | 'female' | 'dual' | 'none';
  normalAction: string;
  povAction: string;
  povAltAction?: string;
  cameraNormal: string;
  cameraPov: string;
  cameraPovAlt?: string;
}

const W = '<Picture 1>';
const LIGHT = 'warm practical key light, cool rim light tracing sweat-slick skin, glossy wet highlights on skin and fluids, shallow depth of field, fine film grain';

const NORMAL_SIDE = `Handheld side-angle tracking shot at hip height, subtle breathing sway and slow push-in, 40mm lens, shallow focus; ${LIGHT}.`;
const NORMAL_MEDIUM = `Medium three-quarter shot, gentle orbit and slow push-in, 50mm lens, shallow depth of field; ${LIGHT}.`;
const NORMAL_CLOSE = `Extreme macro close-up on the joined genitals and the point of penetration, subtle handheld micro-shake in rhythm with the strokes, razor-thin focus; ${LIGHT}.`;
const POV_BASE = `Exact first-person POV camera at the viewer's eye line, gentle rhythmic handheld bob synced to the thrusts, slow push-in with breathing sway, no cut, shallow depth of field; ${LIGHT}.`;
const POV_CLOSE = `Tight first-person POV close-up, camera tilting down along the line of penetration, micro-shake timed to each stroke, shallow focus on the shaft and glistening fluids; ${LIGHT}.`;

export const H3_POSE_RECIPES: Record<H3PoseKey, H3PoseRecipe> = {
  sixtyNine: {
    key: 'sixtyNine',
    labelZh: '69 互舔口交',
    labelEn: '69 mutual oral',
    povKind: 'dual',
    normalAction: `${W} and the man are locked in a 69 mutual-oral position on the bed: she straddles his face, her bare hips and spread thighs framing his head as her wet vulva is lowered onto his mouth and his tongue licks and sucks her clit; she bends over his hips and takes his thick erect penis deep into her mouth and throat, one hand gripping the base of his shaft while her head bobs in rhythm. Both are completely nude, mouths working simultaneously, saliva glistening on his shaft and her thighs, continuous non-stop oral.`,
    povAction: `Strict first-person POV from the man's own eyes in a 69 mutual-oral position: the camera looks up along his own body at ${W}'s bare hips, wet vulva and breasts straddling over his face while her lips are stretched around the viewer's thick erect penis entering from the lower frame edge. Only her body and his own shaft at the bottom frame edge are visible; the viewer's own face, head and torso NEVER appear in frame.`,
    povAltAction: `Strict first-person POV from ${W}'s own eyes in the same 69 mutual-oral position, looking down over her own breasts and belly: her own mouth is stretched around the man's thick erect shaft at the bottom frame edge while his hands grip her hips; below her own swaying body the man is licking and servicing her pussy. Her own face, head and shoulders NEVER appear in frame; only her own breasts, belly, thighs and the shaft in her mouth are visible.`,
    cameraNormal: `Medium close-up at the side of the 69 position, slow orbit around the entwined bodies, holding both mouths and both sets of genitals in sharp focus; ${LIGHT}.`,
    cameraPov: POV_BASE,
    cameraPovAlt: POV_CLOSE,
  },
  blowjob: {
    key: 'blowjob',
    labelZh: '口交 / 深喉',
    labelEn: 'blowjob / deep-throat',
    povKind: 'male',
    normalAction: `${W} kneels upright on both knees directly in front of the man, her face tilted up toward him as her lips stretch wide around his thick erect penis, taking him deep into her mouth and throat in one long continuous blowjob. Her hand strokes the base of his glistening shaft, her head bobs back and forth with wet suction, saliva drips in glistening strings onto her bare breasts; both are completely nude.`,
    povAction: `Strict first-person POV from the man's own eyes looking down while ${W} gives him a sloppy blowjob: the viewer's own face, head, shoulders and torso NEVER appear. ${W} kneels at the viewer's feet, eyes looking up toward the camera, her lips stretched wide around the viewer's thick erect penis entering from the lower frame edge and filling her mouth and throat; the viewer's own hand enters from the top frame edge resting on the back of her head. Her full bare breasts hang and bounce below her face, saliva glistens; only her body and the shaft are visible.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  cunnilingus: {
    key: 'cunnilingus',
    labelZh: '舔阴',
    labelEn: 'cunnilingus',
    povKind: 'female',
    normalAction: `${W} lies on her back with her thighs spread wide and raised, her wet vulva fully exposed and glistening; the man lowers his head between her thighs and drags his tongue slowly up her slit and flicks and sucks her clitoris. Her hips buck against his mouth, her hands grip the sheets, her bare breasts rise and fall as her face twists in pleasure; both are nude.`,
    povAction: `Strict first-person POV from ${W}'s own eyes during cunnilingus, looking down over her own body: only her own bare breasts, soft belly, spread thighs and her own hands gripping the sheets are visible, with her lower belly trembling as the man's mouth and tongue lick her pussy between her legs at the bottom frame edge. Her own face and head NEVER appear in frame.`,
    cameraNormal: NORMAL_CLOSE,
    cameraPov: POV_BASE,
  },
  fingering: {
    key: 'fingering',
    labelZh: '手指插入',
    labelEn: 'fingering',
    povKind: 'female',
    normalAction: `${W} lies back with her thighs spread wide, her wet vulva fully exposed while the man presses two fingers deep inside her, pumping in and out of her slick vagina while his palm grinds against her clitoris. Her hips buck up to meet his hand, wetness coats his fingers and drips down her inner thighs; she is nude and arches her back, mouth open in a moan.`,
    povAction: `Strict first-person POV from ${W}'s own eyes during fingering, looking down over her own breasts and belly: her thighs are spread wide and her own hand grips the sheet as the man's two fingers finger-fuck her, plunging in and out of her wet pink vulva at the lower frame edge; only her own chest, belly, thighs and the entering fingers are visible. Her face never appears.`,
    cameraNormal: NORMAL_CLOSE,
    cameraPov: POV_CLOSE,
  },
  pileDriver: {
    key: 'pileDriver',
    labelZh: '打桩机 · 俯视插入',
    labelEn: 'pile-driver, steep top-down view',
    povKind: 'male',
    normalAction: `Low-angle view up from between their bodies in the pile-driver position: ${W} lies folded underneath with her lower back lifted, legs spread and knees bent toward her shoulders, her entire body exposed; the man props himself above her on straight arms, his hips driving his thick erect cock straight down into her wet vagina again and again in slow full-length strokes. Her mouth hangs open, her bare breasts bounce, and thick white creamy lubricant flows from her stretched entrance around his shaft.`,
    povAction: `Strict first-person POV from the man's own eyes looking steeply down in the pile-driver position: only ${W}'s upturned bare body, her spread thighs, bouncing breasts, her open mouth at mid-frame and her wet vulva at the lower center are visible, with the viewer's own thick erect penis entering vertically from the top frame edge and plunging all the way into her red swollen vagina. The viewer's own face, head, shoulders and torso NEVER appear; a huge erect penis descends from the top edge and sinks balls-deep into her, thick white viscous fluid oozing from her hole and sliding down her ass.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
  standingRear: {
    key: 'standingRear',
    labelZh: '站立后入',
    labelEn: 'standing rear entry',
    povKind: 'male',
    normalAction: `Slow steady deep strokes in standing rear entry, captured in a clean 90-degree pure side profile: ${W} stands with both hands braced against the wall and bends forward with her back arched and her bare ass pushed out; the man stands completely behind her, his chest close to her back, both facing the same direction, one hand gripping her hip, and thrusts his thick erect penis into her wet vagina from behind. Both bodies are clearly visible in side profile, especially the shaft visibly sliding in and out of her stretched pink entrance; her bare breasts sway, both are nude.`,
    povAction: `Strict first-person POV from the man's own eyes standing behind ${W} in standing rear entry: the camera looks down over her shoulder and along her arched bare back at her round glistening ass, one of the viewer's hands gripping her hip at the frame edge, as the viewer's own thick erect penis enters from the lower frame edge and pushes deep into her wet vagina from behind. Only her bare body and his hands and shaft at the frame edges are visible; his face, head, shoulders and chest NEVER appear.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
  standingCarry: {
    key: 'standingCarry',
    labelZh: '抱起悬空抽插',
    labelEn: 'standing suspended rear-entry carry',
    povKind: 'female',
    normalAction: `The man stands upright carrying ${W} completely off the floor in a rear-entry suspended carry: her bare back is pressed against his chest, facing away from him, both of her legs lifted high and spread wide while both his hands grip underneath her thighs and hold her open, his thick erect penis driving up into her wet vagina from below in strong deep strokes. Her bare breasts bounce and her body rises and falls on his shaft, both nude, sweaty, glistening.`,
    povAction: `Strict first-person POV from ${W}'s own eyes looking down over her own body while suspended in the rear-entry carry: only her own bouncing bare breasts, trembling belly, wide-spread thighs and the man's hands gripping beneath her thighs are visible; at the bottom edge her wet vagina is visibly stretched around his thick shaft pumping in and out of her from below. Her face and head NEVER appear in frame; only her own body and his entering shaft are visible.`,
    cameraNormal: `Low-angle medium shot from below the carry, slow rising handheld arc around the suspended bodies, 35mm lens, shallow depth of field; ${LIGHT}.`,
    cameraPov: POV_BASE,
  },
  doggy: {
    key: 'doggy',
    labelZh: '后入 · Doggy',
    labelEn: 'doggy-style rear entry',
    povKind: 'male',
    normalAction: `In doggy-style rear entry, ${W} is on her hands and knees on the bed with her back deeply arched and her ass raised and pushed out; the man kneels directly behind her, both hands gripping her hips, and thrusts his thick erect penis deep into her wet vagina in long hard pounding strokes. Her bare breasts bounce beneath her, her mouth falls open, both are completely nude, her wet lips visibly stretch and hug his shaft on every stroke.`,
    povAction: `Strict first-person POV from the man's own eyes kneeling behind ${W} in doggy-style rear entry: the camera looks down past the viewer's own hands gripping her hips at her arched back and round glistening ass as the viewer's thick erect penis enters from the bottom frame edge and slides in and out of her wet pink vagina. Only her bare body, her turned cheek at frame edge, his hands and his shaft at the frame edges are visible; his face, head, shoulders and chest NEVER appear.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
  missionary: {
    key: 'missionary',
    labelZh: '传教士',
    labelEn: 'missionary, legs raised',
    povKind: 'male',
    normalAction: `In the missionary position ${W} lies on her back with her legs raised and folded apart, her knees toward her chest; the man kneels between her thighs above her, his hands pressing her knees open, and drives his thick erect penis deep into her wet vagina in slow pounding strokes. Her bare breasts bounce with each thrust, her eyes roll, her hands grip his shoulders; both are completely nude and intensely aroused.`,
    povAction: `Strict first-person POV from the man's own eyes in the missionary position, looking down between ${W}'s raised spread legs: her bare breasts bounce at mid-frame, her flushed face looks up at the viewer, her knees are held open by the viewer's own hands entering at the left and right frame edges, and the viewer's thick erect penis plunges from the bottom frame edge into her wet pink vagina. The viewer's own face, head, shoulders and chest NEVER appear; only her body, his hands and shaft at the frame edges are visible.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
  cowgirl: {
    key: 'cowgirl',
    labelZh: '女上位骑乘',
    labelEn: 'cowgirl',
    povKind: 'male',
    normalAction: `${W} straddles the man's hips and rides him in a cowgirl position: the man lies back beneath her, his thick erect penis buried in her wet vagina, while she plants her hands on his chest, arches her back and bounces up and down on his shaft in a wild rhythmic ride. Her bare breasts bounce and sway, her head falls back, her ass slaps against his thighs, both are completely nude and gleaming with sweat.`,
    povAction: `Strict first-person POV from the man's own eyes lying under ${W} in the cowgirl position: the camera looks up over his own chest at her full bouncing bare breasts, her flushed face and her hips driving down onto the viewer's thick erect penis entering from the bottom frame edge; her hands press on his chest at the lower frame edge. The viewer's own face is never shown; only her body and the shaft sliding into her are visible.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  reverseCowgirl: {
    key: 'reverseCowgirl',
    labelZh: '反向女上位',
    labelEn: 'reverse cowgirl',
    povKind: 'male',
    normalAction: `${W} rides the man in a reverse cowgirl position: she sits astride his hips facing away from him with her back and bare ass toward the camera, his thick erect penis sliding deep into her wet vagina as she leans back, braces her hands behind her on his thighs and grinds and bounces her hips up and down. Her bare back arches, her round ass bounces, both are completely nude, wetness glistens on his shaft.`,
    povAction: `Strict first-person POV from the man's own eyes in the reverse cowgirl position, looking forward and down at ${W}'s bare back, arched spine and round bouncing ass riding on him, her hips rolling as the viewer's thick erect penis enters from the bottom frame edge and sinks into her wet pink vagina from below. Only her back, ass, hips and his shaft at the bottom edge are visible; his face and torso NEVER appear.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  proneBone: {
    key: 'proneBone',
    labelZh: '趴式压入',
    labelEn: 'prone bone',
    povKind: 'male',
    normalAction: `In the prone-bone position, ${W} lies completely flat on her stomach on the bed, her cheek resting sideways against the sheet and her legs pressed together beneath her; the man lies heavily on top of her back, pinning her down, and drives his thick erect penis deep into her wet vagina from behind in slow grinding thrusts. Both are completely nude, her bare ass and shoulders frame his pistoning hips, her fingers clutch the sheets, her face flushes with helpless pleasure.`,
    povAction: `Strict first-person POV from the man's own eyes in the prone-bone position, looking down over ${W}'s prone body: her bare shoulders, the curve of her back and her round ass fill the frame beneath the viewer while the viewer's own hands pin her hips at the left and right frame edges and the viewer's thick erect penis pumps from the bottom edge into her wet vagina from behind. The viewer's face, head and torso NEVER appear; only her back, ass and the shaft are visible.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
  spooning: {
    key: 'spooning',
    labelZh: '侧卧后入',
    labelEn: 'spooning side entry',
    povKind: 'male',
    normalAction: `${W} lies on her side with her knees drawn up and her top leg raised, her bare hips and ass pushed back against the man's lap; the man kneels or lies close behind her, his chest against her back, one hand gripping her raised thigh and his thick erect penis sliding deep into her wet vagina from behind in steady slow strokes. Her bare breasts and hip sway, both nude, intimate side view, her folds visibly stretched around his shaft.`,
    povAction: `Strict first-person POV from the man's own eyes spooning on his side behind ${W}: the camera looks past her bare shoulder and the curve of her waist at her raised thigh and round ass while the viewer's own hand grips her leg at the frame edge and the viewer's thick erect penis enters from the lower frame edge into her wet pink vagina from behind. Only her bare body, his hand and shaft are visible; his face and torso NEVER appear.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
  lotus: {
    key: 'lotus',
    labelZh: '莲花坐姿',
    labelEn: 'lotus seated face-to-face',
    povKind: 'male',
    normalAction: `${W} sits on the man's lap in a lotus position, facing him with both legs wrapped around his waist and her arms around his shoulders; the man sits upright holding her hips and pulls her down onto his thick erect penis, buried deep in her wet vagina, as they grind and kiss face to face. Both are completely nude, intimate and tender, her bare breasts press against his chest, their hips roll together.`,
    povAction: `Strict first-person POV from the man's own eyes sitting face to face with ${W} in the lotus position: the camera looks over his own chest at her flushed face, her bare breasts pressed against the viewer, her arms wrapped around the viewer's shoulders and her thighs spread around the viewer's waist while the viewer's thick erect cock enters from the bottom frame edge into her wet vagina. The viewer's own face never appears.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  butterfly: {
    key: 'butterfly',
    labelZh: '蝴蝶式抬腿',
    labelEn: 'butterfly spread-legs',
    povKind: 'male',
    normalAction: `${W} lies on her back at the bed's edge with both legs raised high and held wide open, knees bent, her soles planted on the mattress in a butterfly spread; the man stands or kneels between her thighs with his hands gripping her ankles, holding her wide open and thrusting his thick erect penis deep into her wet vagina in hard pounding strokes. Her bare breasts bounce, her face twists in pleasure, both nude.`,
    povAction: `Strict first-person POV from the man's own eyes looking down between ${W}'s widely raised butterfly thighs: her bare breasts bounce at mid-frame, her flushed face tilts back, the viewer's own hands grip her ankles at the left and right frame edges holding her wide open, while the viewer's thick erect penis enters from the bottom edge and thrusts into her wet pink vagina. The viewer's face and body never appear.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
  wheelbarrow: {
    key: 'wheelbarrow',
    labelZh: '手推车后入',
    labelEn: 'wheelbarrow rear entry',
    povKind: 'male',
    normalAction: `${W} supports herself on both hands on the floor while the man stands behind her and holds both her legs up in the air at his sides in a wheelbarrow position; her hips are suspended at hip height and his thick erect penis plunges into her wet vagina from behind in long hard strokes. Her bare back arches, her breasts hang and swing, both are completely nude and slick with sweat.`,
    povAction: `Strict first-person POV from the man's own eyes standing behind ${W} in the wheelbarrow position: the camera looks past the viewer's own hands gripping her raised thighs at the left and right frame edges, at her arched back and round bouncing ass as the viewer's thick erect penis enters from the bottom edge and pounds into her wet pink vagina. The viewer's face and torso NEVER appear.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
  dpCowgirl: {
    key: 'dpCowgirl',
    labelZh: '女上位双插（阴道+肛门）',
    labelEn: 'cowgirl double penetration',
    povKind: 'male',
    normalAction: `Two completely naked adult men and ${W} in a cowgirl double-penetration: man A lies flat on his back, ${W} straddles his hips facing him in cowgirl with her hands on his chest and rides his thick erect penis deep in her vagina; man B kneels upright directly behind her back, chest against her back, grips her waist and drives his own thick erect penis deep into her anus from behind. Both men thrust steadily at the same pace. Exactly two men and exactly two penises exist: man A's shaft is in her vagina below and only in her vagina, man B's shaft is in her anus from behind and only in her anus; each shaft stays attached to its own man, never crosses, merges, swaps holes or duplicates. ${W}'s breasts bounce, her head tilts back moaning.`,
    povAction: `Strict first-person POV from man A's own eyes lying flat on his back beneath ${W} in cowgirl double penetration: the camera looks up over his chest at her flushed face, bare bouncing breasts and torso leaning over him; his own thick erect penis enters from the bottom center frame edge and sinks into her wet vagina as she rocks her hips down onto him. Directly behind her raised hips, man B's face and muscular shoulders appear over her back as he kneels upright and drives his own separate thick erect shaft into her anus from behind. The viewer's face, head and torso stay behind the camera and never appear. Exactly two shafts total, each attached to its own man and each in its own hole: the viewer's shaft in her vagina and man B's shaft in her anus; no third shaft, no crossing or merging.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  dpStanding: {
    key: 'dpStanding',
    labelZh: '站立夹心双插',
    labelEn: 'standing sandwich double penetration',
    povKind: 'male',
    normalAction: `Two completely naked adult men and ${W} standing together in a standing sandwich double penetration in side view: man A stands facing her at the front, lifts one of her legs high beside his hip, and drives his thick erect penis deep into her vagina from the front while she wraps her arms around his neck; man B stands directly behind her with his chest pressed to her back, both hands gripping her hips, and drives his own thick erect penis deep into her anus from behind. Both men thrust in rhythm while she sags between them, mouth open. Exactly two men and exactly two penises exist: man A's shaft stays in her vagina and only her vagina, man B's shaft stays in her anus from behind and only her anus; each stays attached to its own man, never crosses, merges, swaps holes or duplicates.`,
    povAction: `Strict first-person POV from man A's own eyes facing ${W} during a standing sandwich double penetration: her flushed face, bare breasts and shoulders fill the center of the frame close to the camera while one of her thighs is lifted beside the viewer's hip at the lower left edge, and the viewer's own thick erect penis enters from the bottom center frame edge into her wet vagina. Over her shoulder directly behind her back, man B's face and muscular chest are visible as his own separate shaft thrusts into her anus from behind. The viewer's face, head and torso stay behind the camera and never appear. Exactly two shafts total, each attached to its own man and each in its own hole: viewer's shaft in her vagina and man B's shaft in her anus; no third shaft, no crossing or merging.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  dpDoggyBelow: {
    key: 'dpDoggyBelow',
    labelZh: '俯身双插（下方阴道+后方肛门）',
    labelEn: 'doggy double penetration from below and behind',
    povKind: 'male',
    normalAction: `Two completely naked adult men and ${W} in a doggy double penetration on a firm surface: ${W} is on her hands and knees, head lowered, back arched and hips raised high; man A lies on his back beneath her between her thighs, his face looking up at her belly, and drives his thick erect penis straight up into her wet vagina from below; man B kneels upright directly behind her raised buttocks, hands gripping her hips, and drives his own thick erect penis into her anus from behind in steady deep strokes. Both men thrust together. Exactly two men and two penises exist: man A's shaft is in her vagina from below and only her vagina, man B's shaft is in her anus from behind and only her anus; each remains attached to its own man and never crosses, merges, swaps holes or duplicates.`,
    povAction: `Strict first-person POV from man B's own eyes kneeling directly behind ${W} in doggy double penetration: her arched bare back, round buttocks and raised hips fill the center foreground; the viewer's own hands grip her hips at the left and right frame edges and the viewer's own thick erect penis enters from the bottom center frame edge and drives into her anus from behind. Directly beneath her hips between her spread knees, man A lies flat on his back looking upward, his own separate thick erect shaft rising vertically into her wet vagina from below. The viewer's face, head and torso stay behind the camera and never appear. Exactly two shafts total, each attached to its own man and each in its own hole: viewer's shaft in her anus and man A's shaft in her vagina; no third shaft, no crossing or merging.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
  dpLyingOral: {
    key: 'dpLyingOral',
    labelZh: '仰躺双插（阴道+深喉口交）',
    labelEn: 'lying double penetration with oral',
    povKind: 'male',
    normalAction: `Two completely naked adult men and ${W} in a face-up double-penetration with oral: ${W} lies flat on her back with her legs lifted and spread apart; man A kneels upright between her thighs, his hands on her knees, and drives his thick erect penis deep into her wet vagina in steady downward strokes; man B kneels astride her head above her face, leans forward with his hands resting on the back of her head, and his thick erect penis slides deep into her open mouth and throat as her lips wrap tightly around it. Exactly two men and exactly two penises exist: man A's shaft is in her vagina and only her vagina, man B's shaft is in her mouth and throat from above and only her mouth; each stays attached to its own man, never crosses, merges, swaps holes or duplicates. Her hands clutch the sheet, tears at her eyes.`,
    povAction: `Strict first-person POV from man B's own eyes kneeling above ${W}'s head and looking straight down along his body during double penetration: the viewer's own thick erect penis enters from the top center frame edge and slides straight down into ${W}'s wide-open mouth in the upper center foreground, her lips sealed tight around the shaft, face tilted up toward the camera. Below her chin, between her raised and spread thighs, man A kneels over her hips and drives his own separate thick erect shaft deep into her wet vagina from above, clearly visible in the lower center of the same frame. The viewer's face, head, chest, shoulders and arms stay behind the camera and never appear. Exactly two shafts total, each attached to its own man and each in its own hole: viewer's shaft in her mouth and man A's shaft in her vagina; no third shaft, no crossing or merging.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  dpOralRear: {
    key: 'dpOralRear',
    labelZh: '双男口交 + 后方插入',
    labelEn: 'two-man oral with rear vaginal entry',
    povKind: 'male',
    normalAction: `Two completely naked adult men and ${W} in a simultaneous oral-and-rear-entry double penetration: ${W} is on her hands and knees, hips raised high and back sloping forward, her head bowed forward and down; man A stands in front of her with his hips at her face, his single thick erect penis extending forward into her open mouth, her lips sealed tight around it as she sucks and bobs her bowed head; man B kneels upright directly behind her raised buttocks, grips her hips and drives his own single thick erect penis into her wet vagina from behind in deep steady strokes. Both men keep their positions and thrust continuously. Exactly two men and exactly two penises exist: man A's shaft is in her mouth and only her mouth, man B's shaft is in her vagina from behind and only her vagina; each stays attached to its own man, never crosses, merges, swaps holes or duplicates. Both penetrations stay clearly visible in the same frame.`,
    povAction: `Strict first-person POV from man A's own eyes standing in front of ${W}, looking down at her in a simultaneous oral-and-rear-entry double penetration: the viewer's own thick erect penis enters from the bottom center frame edge and ends in ${W}'s open mouth in the center foreground, her head bowed forward and down onto it, lips sealed tight as she sucks, her hands gripping the base of the viewer's shaft. Her shoulders and arched back slope away behind her head toward the upper background, where her raised buttocks and spread knees are clearly visible; man B kneels directly behind her hips and drives his own separate thick erect shaft into her wet vagina from behind. The viewer's face, head, chest, shoulders and torso stay behind the camera and never appear. Exactly two shafts total, each attached to its own man and each in its own hole: viewer's shaft in her mouth and man B's shaft in her vagina; no third shaft, no crossing or merging. Cross-camera note: man B in the background is a different man from the viewer and never holds a shaft near her mouth.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  dpCowgirlOral: {
    key: 'dpCowgirlOral',
    labelZh: '女上位口交 + 骑乘双插',
    labelEn: 'cowgirl vaginal ride with oral double penetration',
    povKind: 'male',
    normalAction: `Two completely naked adult men and ${W} in a simultaneous cowgirl-ride and oral double penetration: man A lies flat on his back with his thick erect penis buried deep in ${W}'s wet vagina; ${W} straddles his hips facing him in cowgirl, knees spread, and rocks her hips up and down riding his shaft; she bends her upper body forward and bows her head down to take man B's single thick erect penis deep in her mouth. Man B stands beside the bed at her head facing her, one hand resting lightly on the back of her head, and his shaft slides in and out of her lips as she sucks and bobs. Exactly two men and exactly two penises exist: man A's shaft stays in her vagina below and only her vagina, man B's shaft stays in her mouth above and only her mouth; each attached to its own man, never crosses, merges, swaps holes or duplicates.`,
    povAction: `Strict first-person POV from man B's own eyes standing at ${W}'s head looking down at her in simultaneous cowgirl-ride and oral double penetration: the viewer's own thick erect penis enters from the bottom center frame edge and ends in ${W}'s mouth in the center foreground, her head bowed forward and down onto it, lips sealed tight as she sucks and bobs, her hands gripping the base of the viewer's shaft. Behind her bowed head and shoulders, her bare back arches toward her raised hips; beneath her hips, man A lies flat on his back on the bed and his own separate thick erect shaft visibly slides into her wet vagina from below as she rocks on it. The viewer's face, head, chest, shoulders and torso stay behind the camera and never appear. Exactly two shafts total, each attached to its own man and each in its own hole: viewer's shaft in her mouth and man A's shaft in her vagina; no third shaft, no crossing or merging.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  dpSideOral: {
    key: 'dpSideOral',
    labelZh: '侧卧双插（口交+后方阴道）',
    labelEn: 'side-lying oral with rear vaginal entry',
    povKind: 'male',
    normalAction: `Two completely naked adult men and ${W} in a side-lying oral-and-rear-entry double penetration: ${W} lies on her side with her top leg raised and bent forward; man A lies directly behind her back in a close spooning position, his chest against her back, one hand lifting her top thigh, and drives his single thick erect penis into her wet vagina from behind; in front of her face, man B kneels with his single thick erect penis extending into her open mouth as she takes it deep and sucks, her lips sealed around his shaft. Exactly two men and exactly two penises exist: man A's shaft stays in her vagina from behind and only her vagina, man B's shaft stays in her mouth and only her mouth; each attached to its own man, never crosses, merges, swaps holes or duplicates.`,
    povAction: `Strict first-person POV from man B's own eyes kneeling in front of ${W}'s face and looking down at her side-lying double penetration: the viewer's own thick erect penis enters from the bottom center frame edge and ends in ${W}'s open mouth in the center foreground, her lips sealed tight around it as she sucks, her face turned up toward the camera. Behind her head her bare shoulder, waist and raised top thigh lead to her hip in the background, where man A lies directly behind her back in close spooning and drives his own separate thick erect shaft into her wet vagina from behind. The viewer's face, head, chest, shoulders and torso stay behind the camera and never appear. Exactly two shafts total, each attached to its own man and each in its own hole: viewer's shaft in her mouth and man A's shaft in her vagina; no third shaft, no crossing or merging.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  dpGroup: {
    key: 'dpGroup',
    labelZh: '多人 / 群交',
    labelEn: 'multi-partner group pose',
    povKind: 'male',
    normalAction: `Two or three completely naked adult men and ${W} in a consensual group-sex arrangement: ${W} is in the center on a bed, one man's thick erect penis in her wet vagina, another man's own thick erect penis in her open mouth or anus as described, her hands gripping a third shaft or bracing on the sheets. Only the named active participants appear; each visible shaft is attached to one clearly distinct man and occupies exactly one hole: one shaft per mouth, one per vagina, one per anus, never two shafts in the same hole and never a free-floating shaft. All bodies glisten with sweat.`,
    povAction: `Strict first-person POV from one active man's own eyes: the viewer's own thick erect penis enters from the bottom center frame edge into ${W}'s wet vagina or open mouth at the center foreground, her bare body highlighted under the camera, while another clearly distinct naked man behind or beside her has his own separate shaft in another hole. The viewer's face, head and torso never appear. Exactly one shaft per hole, each attached to its own man; no duplicate shaft, no third shaft crossing or merging.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  multi: {
    key: 'multi',
    labelZh: '多人 / 双插',
    labelEn: 'multi-partner group pose',
    povKind: 'male',
    normalAction: `${W} is surrounded and held by multiple naked adult male partners in a group sex scene: she lies or bends between them, one thick shaft sliding into her wet pussy while the others offer their erect cocks to her hands and mouth; the men's hands grip and lift her thighs, all bodies glistening with sweat, intense and explicit.`,
    povAction: `Strict first-person POV from one active man's own eyes in this multi-partner group sex scene: the viewer's thick erect penis enters from the bottom frame edge into ${W}'s wet vagina, her bare breasts bouncing and her face flushed with pleasure beneath the camera, other hands holding her hips and thighs at the frame edges; the viewer's own face and head NEVER appear.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  climax: {
    key: 'climax',
    labelZh: '高潮内射',
    labelEn: 'climax creampie',
    povKind: 'male',
    normalAction: `Final climax: ${W} is being fucked deep and hard, her face ecstatic, mouth open, nipples hard, her body glistening with sweat; the man drives his thick erect penis balls-deep into her wet vagina and floods her with a thick hot load of semen as she shudders and comes on his cock.`,
    povAction: `Strict first-person POV from the active participant's eyes at the climax and creampie: the viewer's own thick erect shaft at the bottom frame edge plunges balls-deep and releases a thick white load inside ${W}'s wet vagina while her body convulses and her face twists in ecstasy. The viewer's own face never appears.`,
    cameraNormal: NORMAL_CLOSE,
    cameraPov: POV_BASE,
  },
  creampieAftermath: {
    key: 'creampieAftermath',
    labelZh: '收尾 · 漏精哭泣',
    labelEn: 'creampie aftermath and tears',
    povKind: 'male',
    normalAction: `Aftermath close-up: the man has pulled his wet softening shaft out of ${W}; her bare thighs are still spread, her swollen wet vaginal lips are parted and a thick white trickle of semen slowly oozes and drips down from her hole onto her asshole and inner thigh while she lies trembling, hiding her face and sobbing.`,
    povAction: `Strict first-person POV looking down at ${W}'s parted trembling thighs and wet vulva in the creampie aftermath after sex: a thick white stream of semen slowly leaks from her wet opening and drips onto her inner thigh while her body shakes with sobs; only her lower belly, thighs and leaking pussy are visible, no face.`,
    cameraNormal: NORMAL_CLOSE,
    cameraPov: POV_CLOSE,
  },
  undressing: {
    key: 'undressing',
    labelZh: '脱衣',
    labelEn: 'undressing',
    povKind: 'male',
    normalAction: `${W} slowly strips off her clothes, sliding the fabric down her shoulders and hips until she stands or lies completely nude, eyes locked on the man, bare breasts and smooth skin revealed, the man watchfully moving closer.`,
    povAction: `Strict first-person POV from the man's own eyes watching ${W} undress: she faces the camera, slowly sliding her clothes off her shoulders and down her body, revealing her bare breasts, flat belly and thighs, her eyes fixed on the viewer; the viewer's own body stays out of frame.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  masturbation: {
    key: 'masturbation',
    labelZh: '自慰',
    labelEn: 'masturbation',
    povKind: 'female',
    normalAction: `${W} lies completely naked with her thighs spread, one hand sliding down her belly to rub slow circles on her wet clit while her other hand grips her breast; she arches her back, bites her lip and rolls her hips against her own fingers, wetness glistening on her pussy.`,
    povAction: `Strict first-person POV from ${W}'s own eyes during masturbation, looking down over her own body: her bare breasts fill the top of frame, her belly trembles and her own hand works between her spread thighs at the bottom frame edge, fingers sliding into her wet pink vulva; her face never appears.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  opening: {
    key: 'opening',
    labelZh: '剧情 / 前戏',
    labelEn: 'dramatic opening and foreplay',
    povKind: 'male',
    normalAction: `Dramatic opening shot: ${W} faces the man at close range, her breath quickening as he steps in close and grips her waist, pulling her body against him; the tension between them is electric and both are still dressed or half-undressed.`,
    povAction: `Strict first-person POV from the man's own eyes looking at ${W} from close range: she stares up into the camera, breathing hard as the viewer's own hands reach in from the bottom frame edges and grip her waist; the viewer's own face and body are never visible.`,
    cameraNormal: NORMAL_MEDIUM,
    cameraPov: POV_BASE,
  },
  other: {
    key: 'other',
    labelZh: '其他姿势',
    labelEn: 'custom explicit pose',
    povKind: 'male',
    normalAction: `${W} and the man are completely nude and tangled in a passionate explicit sex pose, the man's thick erect penis deep inside her wet vagina while her body arches and her bare breasts bounce with each thrust; her legs wrap around him and her flushed face twists with pleasure, both bodies glistening with sweat.`,
    povAction: `Strict first-person POV from the man's own eyes: the viewer's own thick erect penis enters from the bottom frame edge and plunges into ${W}'s wet pink vagina while her bare breasts bounce and her hands grip the viewer's hips at the frame edges; her face flushes with pleasure; the viewer's own face, head and torso NEVER appear.`,
    cameraNormal: NORMAL_SIDE,
    cameraPov: POV_BASE,
  },
};

/** 从预设名称 → H3 姿势族。 */
export function resolveH3PoseKey(pose: VideoPosePreset): H3PoseKey {
  // 去掉英文名里的 "#69 " 序号，避免序号被 /69/ 误判成 69 姿势。
  const zh = pose.nameZh || '';
  const zhLower = zh.toLowerCase();
  const en = (pose.name || '').replace(/^#\s*\d+\s*/, '').toLowerCase();
  const name = `${zhLower} ${en}`;
  const multi = /双插|双男|三人|三男|群p|群交|3p|4p|双龙|三明治|夹心|叠罗汉|连锁共淫|连锁口交|四面夹击|轮替|轮流/.test(zhLower)
    || /double penetration|threesome|group|double anal|double vaginal|sandwich/.test(en);
  if (multi) {
    const oral = /口交|深喉|含住|含入|含着|吮吸/.test(zh);
    if (/女上|骑乘/.test(zh)) return oral ? 'dpCowgirlOral' : 'dpCowgirl';
    if (/站立|悬空|托举|夹心/.test(zh)) return 'dpStanding';
    if (/俯身|狗爬|狗式/.test(zh)) return oral ? 'dpOralRear' : 'dpDoggyBelow';
    if (/侧卧|侧躺/.test(zh)) return oral ? 'dpSideOral' : 'dpGroup';
    if (/后入/.test(zh) && oral) return 'dpOralRear';
    if (oral && /阴道|抽插/.test(zh)) return 'dpLyingOral';
    if (/后入/.test(zh) && !oral && !/69|连锁/.test(zh)) return 'dpDoggyBelow';
    return 'dpGroup';
  }
  if (/69|六九|sixty[-\s]?nine/.test(name)) return 'sixtyNine';
  if (/倒立|piledriver|pile-driver|打桩机/.test(name)) return 'pileDriver';
  if (/手推车|wheelbarrow/.test(name)) return 'wheelbarrow';
  if (/全尼尔森|full nelson/.test(name)) return 'standingCarry';
  if (/口交|深喉|颜射|吞精|吹|吮吸|舔鞋/.test(name) && !/舔阴|双女互相舔/.test(name)) return 'blowjob';
  if (/舔阴|双女互相舔|强制吞精/.test(name) && !/口交/.test(name)) return 'cunnilingus';
  if (/蝴蝶/.test(name)) return 'butterfly';
  if (/莲花/.test(name)) return 'lotus';
  if (/反向女上|反向.*骑乘|反向.*女上|背对.*女上|反向亚马逊|反向螃蟹/.test(name)) return 'reverseCowgirl';
  if (/女上|骑乘|女蹲|亚马逊|螃蟹.*女上|后仰深插|后仰/.test(name)) return 'cowgirl';
  if (/传教士|v字腿|脚踝固定/.test(name)) return 'missionary';
  if (/趴式|趴入|压入|平躺.*后入|整身压入/.test(name)) return 'proneBone';
  if (/侧卧|侧入|侧位|剪刀|扭结|交错/.test(name)) return 'spooning';
  if (/站立.*(?:后入|doggy|扶墙)|扶墙|站立深后入|站立.*doggy/.test(name)) return 'standingRear';
  if (/抱起|悬空|靠墙.*站立|站立.*抱起|站立面对面/.test(name)) return 'standingCarry';
  if (/后入|doggy|狗式|后进/.test(name)) return 'doggy';
  if (/双女|两女|百合|女同/.test(name)) return 'other';
  return 'other';
}

export function getPoseRecipe(pose: VideoPosePreset): H3PoseRecipe {
  return H3_POSE_RECIPES[resolveH3PoseKey(pose)];
}

export function allH3PoseRecipes(): H3PoseRecipe[] {
  return Object.values(H3_POSE_RECIPES);
}

function positiveChinese(pose: VideoPosePreset): string {
  return String(pose.prompt || '').split('负面：')[0].replace(/^正向[:：]\s*/, '').trim();
}

/** 取原预设里更具辨识度的肢体细节（前 100 个视频姿势有对应的英文图生图描述）。 */
function poseSpecificEnglish(pose: VideoPosePreset): string {
  const img = IMAGE_POSE_PRESETS.find((p) => p.id === pose.id && p.nameZh === pose.nameZh);
  if (!img) return '';
  let core = img.prompt;
  core = core.replace(/^young woman[^]*?completely naked,\s*/i, '');
  core = core.split(/,\s*(?:full body shot|medium shot|close-up shot|full body view|standing full body view|soft natural window light|cinematic soft glow)/i)[0];
  core = core
    .replace(/\byoung woman\b/gi, 'adult woman')
    .replace(/\byoung man\b/gi, 'adult man')
    .replace(/\bathletic young man\b/gi, 'muscular adult man');
  return core.replace(/\s+/g, ' ').trim().slice(0, 360);
}

/** 单个 shot 的具体 H3 动作描述：正机位 / POV 第一人称。 */
export function buildPoseShotBody(pose: VideoPosePreset, variant: PoseShotVariant): string {
  const r = getPoseRecipe(pose);
  if (variant === 'pov') return r.povAction;
  if (variant === 'povAlt') return r.povAltAction || r.povAction;
  const action = r.normalAction;
  const en = poseSpecificEnglish(pose);
  if (en && !action.toLowerCase().includes(en.slice(0, 28).toLowerCase())) {
    return `${action} Variation detail: ${en}.`;
  }
  return action;
}

export function getPoseCamera(pose: VideoPosePreset, variant: PoseShotVariant = 'normal'): string {
  const r = getPoseRecipe(pose);
  if (variant === 'pov') return r.cameraPov;
  if (variant === 'povAlt') return r.cameraPovAlt || r.cameraPov;
  return r.cameraNormal;
}

function sceneForPose(pose: VideoPosePreset): string {
  const text = `${pose.name} ${pose.nameZh} ${pose.prompt}`.toLowerCase();
  const explicit: Array<[RegExp, string]> = [
    [/海边|沙滩|beach|seaside|ocean/, 'secluded beach at golden hour, sand, waves, open sky'],
    [/泳池|pool/, 'private poolside, water reflections, lounge chair'],
    [/厨房|kitchen/, 'modern kitchen, countertop, warm under-cabinet light'],
    [/阳台|balcony/, 'apartment balcony at dusk, city lights, railing'],
    [/楼梯|staircase|stairs/, 'wooden staircase, handrail, narrow landing'],
    [/汽车|车|car|backseat/, 'car backseat, fogged windows, street lights outside'],
    [/电梯|elevator/, 'mirror-lined elevator, cold overhead light'],
    [/办公室|办公桌|office|desk/, 'office desk, monitor glow, floor-to-ceiling window at night'],
    [/教室|classroom|podium/, 'empty classroom, podium, chalkboard, afternoon light'],
    [/阁楼|attic|skylight/, 'attic room under a skylight, dust in sunbeams'],
    [/镜子|mirror/, 'full-length mirror, reflected bodies, dim bedroom'],
    [/天台|rooftop/, 'rooftop at night, skyline, wind'],
    [/浴室|shower|bathroom/, 'steamy bathroom, glass shower, wet tiles'],
    [/健身房|gym/, 'private gym, rubber floor, dumbbell rack, mirror wall'],
    [/森林|forest|woods/, 'forest clearing, moss, filtered sunlight'],
    [/沙发|sofa|couch/, 'living-room sofa, cushions, warm lamp'],
    [/床|bed|bedroom/, 'bedroom, rumpled sheets, bedside lamp'],
    [/墙|wall/, 'against a plaster wall, hallway, low warm light'],
  ];
  for (const [re, scene] of explicit) if (re.test(text)) return scene;
  const hash = [...pose.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  if (/骑乘|cowgirl|riding|女上|反向/i.test(text)) return hash % 2 ? 'living-room sofa, cushions under knees, warm lamp' : 'bedroom bed, rumpled sheets, headboard';
  if (/站立|standing|抱起|carry|靠墙|wall/i.test(text)) return ['kitchen counter, warm pendant light', 'living-room window, city night', 'balcony railing at dusk', 'hallway wall, low warm light'][hash % 4];
  if (/后入|doggy|prone|趴/i.test(text)) return ['bedroom bed edge, sheets', 'living-room sofa arm, cushions', 'wooden desk, lamp'][hash % 3];
  if (/传教士|missionary|抬腿/i.test(text)) return ['bedroom bed, soft lamp', 'living-room sofa, cushions', 'hotel room, white sheets'][hash % 3];
  return ['bedroom, warm bedside lamp', 'living-room sofa, evening light', 'hotel suite, floor-to-ceiling window'][hash % 3];
}

export type PosePromptDuration = '15s' | '60s';

/** 15 秒精简版：3 个 shot —— 广角建立镜头 → 第一人称 POV → 细节特写 / 另一视角 POV。 */
const TAG_SEQ_15S: Array<{ variant: PoseShotVariant; cam: string; note: string }> = [
  { variant: 'normal', cam: 'Wide establishing shot at a three-quarter angle, 24mm lens, both full bodies and the room geometry clearly visible, slow lateral dolly-in with gentle parallax and rule-of-thirds staging, foreground depth framing.', note: 'Establish the full pose and both body positions clearly in one continuous wide shot.' },
  { variant: 'pov', cam: '__POV__', note: 'Strict first-person POV shot from the active participant’s own eyes, one unbroken immersive take.' },
  { variant: 'normal', cam: 'Tight detail close-up on the point of contact and the joined bodies, 85mm macro lens, slow push-in with subtle handheld micro-shake timed to the motion, razor-thin focus on wet highlights and skin texture.', note: 'Tight detail insert on the joined bodies; continuous same-position action.' },
];

const TAG_SEQ: Array<{ variant: PoseShotVariant; cam: string; note: string }> = [
  { variant: 'normal', cam: 'Wide establishing shot, both full bodies and the entire room visible, slow lateral tracking move.', note: 'Establish the full pose and both body positions clearly.' },
  { variant: 'normal', cam: 'Medium three-quarter shot at bed height, slow push-in, both faces and the joined bodies in frame.', note: 'The thrusting mechanics are clearly visible; same position continues.' },
  { variant: 'normal', cam: 'Extreme close-up macro on the point of penetration, subtle handheld micro-shake timed to each thrust.', note: 'Focus on the glistening stretched skin and the shaft sliding in and out.' },
  { variant: 'pov', cam: '__POV__', note: 'Strict first-person POV shot from the active participant’s own eyes.' },
  { variant: 'pov', cam: '__POV_CLOSE__', note: 'Tighter POV close-up; the viewer’s own body remains at the frame edge only.' },
  { variant: 'normal', cam: 'Over-the-shoulder medium shot from behind, shallow focus on the moving hips.', note: 'Back to the normal angle; continuous same-position action.' },
  { variant: 'normal', cam: 'High-angle look-down shot from above, wide framing of the entwined bodies.', note: 'Show the whole body geometry and wet highlights.' },
  { variant: 'normal', cam: 'Slight Dutch-angle handheld close shot at a low angle, urgent restrained sway.', note: 'Rhythmic impact and skin contact, no cut in the action.' },
  { variant: 'normal', cam: 'Slow pull-back wide ending shot, both bodies and the environment visible, gentle settle.', note: 'Hold the same pose to the end; the final visible thrust and wet detail linger.' },
];

export function buildPoseH3Prompt(pose: VideoPosePreset, duration: PosePromptDuration = '15s'): string {
  const r = getPoseRecipe(pose);
  const raw = String(pose.prompt || '');
  const negative = (raw.split('负面：')[1] || '').trim();
  const scene = sceneForPose(pose);
  const is15s = duration === '15s';
  const total = is15s ? 15 : 60;
  const seq = (is15s ? TAG_SEQ_15S : TAG_SEQ).map((entry) => ({ ...entry }));
  // 69 等双 POV 姿势：15 秒版用「正常建立 → 男方 POV → 女方 POV」，60 秒版第 5 镜切到第二视角。
  if (r.povKind === 'dual' && r.povAltAction) {
    if (is15s) {
      seq[2] = { ...seq[2], variant: 'povAlt', note: 'Second first-person POV shot from the other participant’s own eyes.' };
    } else {
      seq[4] = { ...seq[4], variant: 'povAlt', note: 'Second first-person POV shot from the other participant’s own eyes.' };
    }
  }
  const shots = seq.map((entry, i) => {
    const t = i * total / seq.length;
    const mm = Math.floor(t / 60).toString().padStart(2, '0');
    const ss = (t % 60).toFixed(3).padStart(6, '0');
    const cam = entry.cam === '__POV__'
      ? r.cameraPov
      : entry.cam === '__POV_CLOSE__'
        ? (r.cameraPovAlt || r.cameraPov)
        : entry.cam === '__CLOSE__'
          ? `Tight detail close-up on the point of contact and the joined bodies, 85mm macro lens, slow push-in with subtle handheld micro-shake timed to the motion, razor-thin focus on wet highlights and skin texture; ${LIGHT}.`
          : entry.cam === '__POV_ALT__'
            ? r.cameraPovAlt || r.cameraPov
            : (is15s ? `${entry.cam} ${LIGHT}.` : entry.cam);
    const variant: PoseShotVariant = entry.variant;
    const action = variant === 'pov' || variant === 'povAlt' ? buildPoseShotBody(pose, variant) : buildPoseShotBody(pose, 'normal');
    const variantText = variant === 'pov' || variant === 'povAlt'
      ? (r.povKind === 'dual' && variant === 'povAlt' ? 'Second first-person POV.' : 'Strict first-person POV.')
      : (is15s && i === 2 ? 'Third-person tight detail angle.' : 'Third-person normal camera angle.');
    return `[Shot ${i + 1}] ${mm}:${ss}\n${variantText} ${action} Scene: ${scene}. ${entry.note} [Camera] ${cam}`;
  }).join('\n');

  const countWord = is15s ? 'three' : 'nine';
  const summary = is15s
    ? `[H3_POSE_V2] A 15-second concise explicit three-shot adult sequence built from the "${pose.nameZh}" (${r.labelEn}) pose preset in ${scene}. Shot 1 is a wide establishing normal-angle shot, Shot 2 is a strict first-person POV shot${r.povKind === 'dual' && r.povAltAction ? ' from the first participant, and Shot 3 switches to the second first-person POV from the other participant' : ' from the active participant, and Shot 3 is a tight normal-angle detail close-up of the joined bodies'}. Every shot stays in the same pose and location unless a stated adjustment, and the action continues without a pause.`
    : `[H3_POSE_V2] A 60-second explicit nine-shot adult sequence built from the "${pose.nameZh}" (${r.labelEn}) pose preset in ${scene}. One continuous explicit position interrupted only by camera-angle cuts: wide and medium normal angles, macro detail close-ups, strict first-person POV shots (${r.povKind === 'dual' ? 'two POV perspectives' : r.povKind + ' POV'}), and normal-angle reaction shots. Every shot stays in the same pose and location unless a stated adjustment, and the action continues without a pause.`;

  return `subject_definitions:
<Subject 1> is @Woman <Picture 1> — the East Asian adult woman from the reference; preserve face, hair, body proportions and identity exactly.
<Subject 2> is @Man — a tall, muscular adult male partner; his face stays out of POV frames.

summary:
${summary}

retention_analysis:
<Subject 1> <Picture 1>: fully_preserved — face, hairstyle and body proportions stay identical to the reference.
<Subject 2>: attribute_transfer — adult male partner keeps the same build, skin tone and body type throughout; his face stays out of POV and macro close-ups.
Scene: fully_preserved — the same room, furniture, props and lighting continue across all ${countWord} shots.

detailed_description:
[ABSOLUTE OUTPUT CONSTRAINT] No subtitles, captions, on-screen text, typography, logos or watermarks; dialogue is audio only.
[Opening constraint] The first frame begins directly in Shot 1; no static reference freeze-frame.
Cinematic photorealistic live-action adult footage.
${shots}

overall_soundscape:
Room tone, wet skin contact, rhythmic body sounds, breathing and intimate moans perfectly synced to the pictured strokes. Only dialogue inside <d>...</d> may be spoken; no extra voices, no narration. NO music, NO BGM, NO score.
non_diegetic_music: None
${negative ? `\nnegative: ${negative}` : ''}`;
}
