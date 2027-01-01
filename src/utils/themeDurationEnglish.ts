/**
 * Duration-aware English shot builder for theme H3 prompts.
 *
 * Duration is the source of truth for the shot count:
 *   15s → 6 shots, 30s → 9, 60s → 15, 120s → 26, 180s → 36 (shared table in themeShotPlan.ts).
 *
 * For themes that feature a man and a woman, every penetration shot is rebuilt
 * from an explicit position program so that a 9-shot prompt never repeats the
 * same insertion position three times and a 180s prompt uses 24 distinct
 * positions. Non-partner themes keep their original translated shots and get
 * category-appropriate middle extensions for 120s / 180s.
 *
 * POV coverage: every theme gets first-person POV shots. Forced themes carry
 * their own POV program; consensual partner themes switch every 3rd
 * penetration shot (and the oral shot) to a male-POV position; solo themes
 * rewrite every 3rd shot as the viewer's own eyes; lesbian / creature themes
 * replace every 3rd shot with category-specific POV shots.
 *
 * Dialogues (<d>...</d>) from the source beats are preserved once and attached
 * to the generated slots; the overall_soundscape rule in the caller still
 * asks every <d> line to be spoken exactly once.
 */
import { normalizeEnglishBeat } from './themeH3English';
import { buildForcedNarrative, forcedDurationForWorkflow, forcedPaceFromWorkflow, isForcedTheme } from './themeForcedEnglish';
import { THEME_SHOT_COUNTS } from './themeShotPlan';

export type ThemeDuration = 15 | 30 | 60 | 120 | 180;

export interface SequenceTheme {
  id: string;
  title: string;
  category: string;
  description: string;
  scenario: string;
  multiRef?: boolean;
}

export interface SequenceRawBeat {
  prompt: string;
}

interface Position {
  text: string;
  outdoor: boolean;
}

const SHOT_COUNT: Record<ThemeDuration, number> = THEME_SHOT_COUNTS;

/** 30 distinct insertion positions. 28 are plausible outdoors. */
const PARTNER_POSITIONS: Position[] = [
  { outdoor: true, text: '<Picture 1> lies on her back with her knees folded high toward her shoulders while he kneels between her legs and drives his erect penis deep into her vagina.' },
  { outdoor: true, text: '<Picture 1> is on her back with both legs wrapped tightly around his waist while he lies over her and thrusts his penis into her in missionary position.' },
  { outdoor: true, text: '<Picture 1> lies on her back with a folded blanket under her hips, legs raised and spread wide, while he kneels and pounds into her vagina.' },
  { outdoor: true, text: '<Picture 1> faces him and rides him upright in cowgirl position, her hands braced on his chest and her hips bouncing on his erect cock.' },
  { outdoor: true, text: '<Picture 1> leans forward over him in cowgirl position, breasts pressed against his chest, rolling her hips while he grips her buttocks and thrusts up into her.' },
  { outdoor: true, text: '<Picture 1> rides him in reverse cowgirl, facing away and leaning back against his chest while he holds her waist and drives upward into her.' },
  { outdoor: true, text: '<Picture 1> squats over his cock in a deep cowgirl squat, feet planted flat, riding him up and down while he guides her hips.' },
  { outdoor: true, text: '<Picture 1> is on all fours in doggy position, back arched and hips pushed out, as he kneels behind her and thrusts his penis into her vagina.' },
  { outdoor: true, text: '<Picture 1> kneels in doggy position with her chest lowered to the surface and her hips raised high while he holds her waist and enters her from behind.' },
  { outdoor: true, text: '<Picture 1> is bent forward in rear-entry position with one leg lifted high and hooked over his arm while he drives his penis into her at an upward angle.' },
  { outdoor: true, text: '<Picture 1> stands bent forward over a waist-high support with her hips pushed back, and he stands behind her, gripping her hips and thrusting into her.' },
  { outdoor: true, text: '<Picture 1> braces both hands against a wall, bent forward with her hips pushed out, while he stands behind and enters her from the rear.' },
  { outdoor: true, text: '<Picture 1> stands facing him against a wall with one leg hooked around his hip while he holds her raised thigh and thrusts into her.' },
  { outdoor: true, text: '<Picture 1> is lifted completely off the ground against a wall, legs wrapped around his waist and arms around his neck, while he holds her up and thrusts into her.' },
  { outdoor: true, text: '<Picture 1> and the man lie side by side in spooning position, her top leg drawn forward while he reaches around her and enters her from behind.' },
  { outdoor: true, text: '<Picture 1> lies on her side with her top leg raised while he kneels between her thighs and penetrates her at a side angle.' },
  { outdoor: true, text: '<Picture 1> sits in his lap facing him in lotus position, legs locked around his back, sinking down onto his cock while they kiss.' },
  { outdoor: true, text: '<Picture 1> sits in his lap facing away from him with her back to his chest and her legs spread wide while he thrusts upward into her.' },
  { outdoor: true, text: '<Picture 1> sits on the edge of a seat or ledge, legs spread and dangling, while he stands between them and drives into her.' },
  { outdoor: true, text: '<Picture 1> lies back with her hips at the edge of a surface, head and shoulders resting on it, while he stands between her raised legs and thrusts into her.' },
  { outdoor: true, text: '<Picture 1> lies flat on her stomach in prone-bone position while he lies on top of her from behind and drives his penis down into her vagina.' },
  { outdoor: true, text: '<Picture 1> lies on her back with her hips lifted and knees folded toward her chest in butterfly position while he kneels and thrusts into her from above.' },
  { outdoor: true, text: '<Picture 1> lies on her back with one leg raised high and the other extended in a wide V split while he kneels between her legs and penetrates her.' },
  { outdoor: true, text: '<Picture 1> leans back against a wall beside him, one hand braced behind her, one leg lifted, while he stands close and thrusts into her with his hand on her raised knee.' },
  { outdoor: false, text: '<Picture 1> sits facing him in an armchair with her legs draped over the armrests, and he kneels over her, holding her knees apart and thrusting into her.' },
  { outdoor: true, text: '<Picture 1> hugs a tree trunk or post, bent forward with her hips pushed out, while he stands behind her and enters her from the rear.' },
  { outdoor: true, text: '<Picture 1> lies on a low wall or rock with her hips at the edge and legs raised while he stands between her thighs and drives his cock into her.' },
  { outdoor: true, text: '<Picture 1> kneels on all fours while he lies on his back underneath her and thrusts his penis up into her from below.' },
  { outdoor: true, text: '<Picture 1> balances on her hands in wheelbarrow position while he holds both of her thighs and thrusts into her from behind.' },
  { outdoor: true, text: '<Picture 1> sits on one foot at the edge of a chair with the other leg lifted over his shoulder while he kneels between her legs and thrusts into her.' },
];

/**
 * 非强制（合意）双人主题的 POV 体位库。
 * 规则：镜头 = 男方双眼（第一人称），男方本人的脸/头/躯干绝不入画，只允许手/前臂出现在画面边缘。
 * buildPartnerSequence 每 3 个性爱镜头里把第 2 个换成 POV，形成「第三人称 → POV → 第三人称」循环，
 * 所以任何时长下所有非强制双人主题都有 POV，不再只有口交/特写。
 */
const PARTNER_POV_POSITIONS: Position[] = [
  { outdoor: true, text: "Strict first-person POV shot: the camera IS the man's own eyes looking down at <Picture 1> lying on her back beneath him, her face turned up to the lens and her bare breasts rising and falling as his hips thrust between her spread thighs, her legs wrapped around his waist; only his hands gripping her waist appear at the lower edges of frame, and his own face, head and torso never enter the frame." },
  { outdoor: true, text: "Strict first-person POV shot: the camera IS the man's own eyes looking up at <Picture 1> sitting astride him in cowgirl position, her bare torso, breasts and hips rising and falling above the lens as she rides him; her hands press down on his chest at the lower edge of the frame, and his own face and body never appear in frame." },
  { outdoor: true, text: "Strict first-person POV shot: the camera IS the man's own eyes looking up at <Picture 1> riding him in cowgirl position and leaning forward over him, her breasts close above the lens and her flushed face close to the lens as her hips roll on his cock; only her hands on his chest enter at the bottom of the frame, and his own face and body stay out of frame." },
  { outdoor: true, text: "Strict first-person POV shot: the camera IS the man's own eyes looking over <Picture 1>'s shoulder from behind as she rides him in reverse cowgirl facing away, her bare back, shoulders and bouncing buttocks filling the view in front of him; his hands grip her waist at the lower edges of frame, and his own face and torso never appear in frame." },
  { outdoor: true, text: "Strict first-person POV shot from behind: the camera IS the man's own eyes at her hip height looking down at <Picture 1>'s bare arched back, waist and raised buttocks while she is on all fours in front of him; she looks back over her shoulder toward the lens, his hands hold her hips at the edges of frame and his penis drives into her from behind, his own face and body never appear in frame." },
  { outdoor: true, text: "Strict first-person POV shot from behind: the camera IS the man's own eyes looking down at <Picture 1>'s lowered shoulders and raised bare buttocks as she kneels in doggy position in front of him; her back arches under his gaze, only his hands gripping her hips appear at the lower frame edges, and his own face and torso never enter frame." },
  { outdoor: true, text: "Strict first-person POV shot from behind at standing height: the camera IS the man's own eyes just behind <Picture 1>'s shoulder, looking down her bare back and hips as she bends forward with her hands braced in front of her and pushes her buttocks back onto him; his hands hold her waist at the edges of frame, and his own face and body never appear in frame." },
  { outdoor: true, text: "Strict first-person POV shot from behind: the camera IS the man's own eyes looking down at <Picture 1> bent forward in front of him with one bare leg lifted high and hooked over his arm, her wet vulva and his erect penis meeting at the bottom of the frame; her body arches and sways with each thrust, only his forearm holding her raised leg is visible at the frame edge, and his own face and torso never enter frame." },
  { outdoor: true, text: "Strict first-person POV shot: the camera IS the man's own eyes looking down along <Picture 1>'s bare back as she lies on her side pressed against him in spooning position, her top leg drawn forward around his hip while his penis enters her from behind; his hand cups her breast at the edge of frame, and his own face and body never appear in frame." },
  { outdoor: true, text: "Strict first-person POV shot: the camera IS the man's own eyes at her eye level as <Picture 1> sits in his lap facing him in lotus position, her legs locked around his back and sinking down onto his cock while they kiss; her face, bare breasts and shoulders fill his view at arm's length, and his own face and body never appear in frame." },
  { outdoor: true, text: "Strict first-person POV shot: the camera IS the man's own eyes looking up at <Picture 1>'s face as he lifts her completely off the ground in his arms, her legs wrapped around his waist and arms around his neck while he holds her up and thrusts into her; her flushed face, bare breasts and bouncing body fill the view, and his own face never appears in frame." },
  { outdoor: true, text: "Strict first-person POV shot: the camera IS the man's own eyes looking down at <Picture 1>'s bare back, shoulders and buttocks as she lies flat on her stomach beneath him and he drives his penis down into her from above; only his hands pressed beside her shoulders at the bottom of the frame are visible, and his own face and body never appear in frame." },
  { outdoor: true, text: "Strict first-person POV shot: the camera IS the man's own eyes looking over <Picture 1>'s bare shoulder as she sits in his lap facing away with her back to his chest and her legs spread on either side of his thighs, his hands sliding down her hips to spread her wider while he thrusts upward into her; her hair, shoulder and breasts fill the view, and his own face and torso never enter frame." },
  { outdoor: true, text: "Strict first-person POV shot from behind: the camera IS the man's own eyes at hip height looking at <Picture 1> on all fours in front of him, her buttocks pushed back against the lens as he grips her hips and thrusts deep from behind; her shoulders and head are low at the far end of the frame, and his own face and body never appear in frame." },
];

/** 女同主题专用 POV：镜头 = 其中一位女性的双眼，画面里不出现举镜人的脸/身体。 */
const LESBIAN_POV_SHOTS: string[] = [
  "Strict first-person POV shot from <Picture 1>'s own eyes: the camera IS <Picture 1>'s point of view looking down over her own bare breasts and stomach at <Picture 2> kneeling between her thighs and lowering her mouth to her; <Picture 1>'s hands grip <Picture 2>'s hair at the bottom edge of the frame, and <Picture 1>'s own face never appears in frame.",
  "Strict first-person POV shot from <Picture 2>'s own eyes: the camera IS <Picture 2>'s point of view looking up at <Picture 1> straddling her face, <Picture 1>'s bare hips and thighs filling the frame above her while <Picture 1> holds the back of <Picture 2>'s head and rocks forward; <Picture 2>'s own body stays out of frame.",
  "Strict first-person POV shot from <Picture 1>'s own eyes: the camera IS <Picture 1>'s point of view looking at <Picture 2> crawling up her body, her face rising toward the lens for a kiss while her bare breasts press against <Picture 1>'s chest; only <Picture 1>'s hands on <Picture 2>'s shoulders appear at the frame edge.",
  "Strict first-person POV shot from <Picture 2>'s own eyes: the camera IS <Picture 2>'s point of view looking down at <Picture 1>'s bare back and raised hips as <Picture 1> kneels on all fours in front of her; <Picture 2>'s hands grip <Picture 1>'s waist at the lower edges of frame as she thrusts her strap-on into her from behind, and <Picture 2>'s own body stays out of frame.",
  "Strict first-person POV shot from <Picture 1>'s own eyes: the camera IS <Picture 1>'s point of view looking down at <Picture 2> lying on her back beneath her, <Picture 2>'s face tilted up toward the lens and her bare breasts rising as their hips grind together; <Picture 1>'s own face and body never appear in frame.",
  "Strict first-person POV shot from <Picture 2>'s own eyes: the camera IS <Picture 2>'s point of view looking at <Picture 1> standing close and turning her bare back to the lens, glancing over her shoulder with a smile while <Picture 2>'s hands slide around her waist from behind; <Picture 2>'s own body stays out of frame.",
  "Strict first-person POV shot from <Picture 1>'s own eyes: the camera IS <Picture 1>'s point of view looking at <Picture 2> lying beside her, her face turned to the lens and her hand sliding down <Picture 1>'s stomach toward her thighs; <Picture 1>'s own face and body stay out of sight.",
  "Strict first-person POV shot from <Picture 2>'s own eyes: the camera IS <Picture 2>'s point of view looking down at <Picture 1> kneeling before her with her face pressed between <Picture 2>'s thighs; only <Picture 1>'s hair under <Picture 2>'s hand shows at the bottom of the frame, and <Picture 2>'s own body remains unseen.",
  "Strict first-person POV shot from <Picture 1>'s own eyes: the camera IS <Picture 1>'s point of view looking down at <Picture 2>'s head pressing close as <Picture 2> kisses down her neck toward her breasts, <Picture 2>'s hands pulling at <Picture 1>'s hips at the bottom edge of the frame; <Picture 1>'s own face never appears in frame.",
  "Strict first-person POV shot from <Picture 2>'s own eyes: the camera IS <Picture 2>'s point of view looking at <Picture 1> standing pressed against her, one of <Picture 1>'s thighs slipped between <Picture 2>'s legs while she kisses toward the lens; <Picture 2>'s own body stays out of frame.",
];

const SOLO_EXTENSIONS: string[] = [
  'Medium shot: <Picture 1> stands completely nude in the same setting, slowly turning her body to show her shoulders, breasts, waist and hips in the light.',
  'Close-up: <Picture 1> traces her collarbone and the curve of her breast with her fingertips, lips parted, eyes fixed on the camera.',
  'Full-body shot: <Picture 1> lowers herself onto a seat with her legs crossed, then uncrosses them to reveal the inside of her thighs.',
  'Medium shot: <Picture 1> kneels on the floor and arches her back, looking over her shoulder with a teasing expression.',
  'Close-up: <Picture 1> runs her palm over her stomach and down between her thighs, teasing herself without hurrying.',
  'Over-the-shoulder shot: <Picture 1> looks back at the camera while resting on all fours, her posture emphasizing her back and buttocks.',
  'Medium shot: <Picture 1> lies on her side with one knee raised, her hand sliding from her hip to her inner thigh.',
  'Close-up: <Picture 1> closes her eyes and circles her clitoris slowly with two fingertips, breathing deeper.',
  'Medium shot: <Picture 1> spreads her legs toward the camera and lets her fingers move between her labia, hips rolling gently.',
  'Close-up: <Picture 1> glides a smooth toy along her lower lip, then lower across her chest, keeping eye contact.',
  'Medium shot: <Picture 1> kneels over a chair and lowers her hips slightly, looking back over her shoulder with a smile.',
  'Full-body shot: <Picture 1> stands in profile against a wall, one leg bent, daylight or lamplight outlining her body.',
  'Close-up: <Picture 1> squeezes her own breast and pinches her hardened nipple, letting out a soft breath.',
  'Medium shot: <Picture 1> reclines with her hips raised, one hand between her legs moving faster in circles.',
  'Close-up: <Picture 1> bites her lower lip as her thighs tense and tremble around her hand.',
  'Medium shot: <Picture 1> arches her back and throws her head back in orgasm, chest rising and falling.',
  'Close-up: <Picture 1> slides her fingers out slowly, wet and glistening, and brings them to her lips.',
  'Medium shot: <Picture 1> lies on her back, catching her breath, looking directly into the camera.',
  'Full-body shot: <Picture 1> stretches forward on her knees, shoulders low and hips high, holding the pose before looking back.',
  'Close-up: <Picture 1> cups her breast while her other hand lingers between her legs, eyes half-closed.',
  'Medium shot: <Picture 1> slowly turns toward the camera one last time, smiling softly as the light catches her skin.',
];

/**
 * 轻度主题（intensity === 'light'）专用：仅保留女性单人唯美展示。
 * 绝不包含男性、双人、插入、性交、自慰、体液等成人内容；只做电影感、氛围感的
 * 姿态/镜头/光线展示，避免旧 SOLO_EXTENSIONS 里的露骨自慰镜头污染轻度主题。
 */
export const LIGHT_DISPLAY_EXTENSIONS: string[] = [
  'Full-body beauty shot: <Picture 1> stands in the same setting and turns slowly on the spot, letting the light trace her silhouette, with a calm confident smile toward the lens.',
  'Medium shot: <Picture 1> walks a few graceful steps toward the camera, fabric swaying with each step, eyes holding the lens.',
  'Close-up: the camera glides along <Picture 1>\'s collarbone, shoulder and jawline as she tilts her head and gives a soft smile.',
  'Medium shot: <Picture 1> leans against a nearby surface, one arm raised to touch her hair, highlighting the graceful line of her neck and waist.',
  'Over-the-shoulder shot: <Picture 1> looks back over her bare shoulder toward the lens, soft light grazing her cheek.',
  'Full-body shot: <Picture 1> stretches one arm overhead and shifts her pose slowly, elegant and relaxed.',
  'Close-up: <Picture 1> closes her eyes and takes a slow breath, her lashes and lips catching the rim light.',
  'Medium shot: <Picture 1> turns in profile against a soft background, one hand resting at her waist.',
  'Low-angle full-body shot: <Picture 1> steps forward as the camera tilts upward, her confident figure towering gracefully in frame.',
  'Close-up: <Picture 1> traces the embroidered edge of her garment with her fingertips while watching the lens.',
  'Medium shot: <Picture 1> sits gracefully on a seat, one leg crossed over the other, leaning forward slightly with a playful look.',
  'Full-body shot: <Picture 1> stands in profile against a wall, one knee bent, light outlining her posture.',
  'Close-up: <Picture 1> sweeps a strand of hair behind her ear, soft eye contact and a subtle smile.',
  'Medium shot: <Picture 1> reclines on a soft surface, propped on one elbow, her free hand resting along her side.',
  'Close-up: warm light sweeps across <Picture 1>\'s cheek and parted lips as she looks into the lens.',
  'Full-body shot: <Picture 1> slowly twirls once, letting her outfit fan out around her.',
  'Medium shot: <Picture 1> rests her chin on her hand and studies the camera with bright eyes.',
  'Close-up: the lens follows a slow path from <Picture 1>\'s shoulder to her hand as she smooths the fabric.',
  'Medium shot: <Picture 1> arches her back gently in a relaxed stretch, arms extended, exuding poise.',
  'Full-body shot: <Picture 1> walks past the lens, glancing back with a warm smile as her hair moves.',
  'Medium shot: <Picture 1> turns toward the camera one last time, the light catching her skin and outfit.',
  'Close-up: <Picture 1> playfully raises one shoulder and looks up through her lashes, cheeks aglow.',
  'Full-body shot: <Picture 1> poses with one hand on her hip and the other brushing her shoulder, balanced and elegant.',
  'Medium shot: <Picture 1> sits back and lets her gaze drift toward the light, serene and luminous.',
];

const LESBIAN_EXTENSIONS: string[] = [
  'Medium shot: <Picture 1> and <Picture 2> kiss deeply, both women nude, <Picture 2> sliding a hand down <Picture 1>\'s bare back.',
  'Close-up: <Picture 1> cups <Picture 2>\'s breasts from behind while kissing her shoulder, both bodies pressed together.',
  'Medium shot: the two women lie on their sides in scissoring position, grinding their wet vulvas together in a slow tribbing rhythm.',
  'Close-up: <Picture 1> rides <Picture 2>\'s thigh, rocking her hips forward and back while they hold each other\'s gaze.',
  'Medium shot: <Picture 1> sits on her back with legs spread while <Picture 2> kneels between and licks slowly upward through her folds.',
  'Close-up: <Picture 2> sucks <Picture 1>\'s clitoris, two fingers curling inside her while <Picture 1> moans and grips her hair.',
  'Medium shot: <Picture 1> sits on <Picture 2>\'s face, grinding down while <Picture 2> holds her thighs and eats her out.',
  'Close-up: the women lie in 69 position, each mouth buried between the other\'s thighs, hips rocking in time.',
  'Medium shot: <Picture 1> straddles <Picture 2>\'s strap-on and lowers herself onto it, facing her, rolling her hips.',
  'Close-up: <Picture 2> holds <Picture 1>\'s hips and thrusts the strap-on deeper from behind while <Picture 1> arches her back.',
  'Medium shot: <Picture 1> lies on her back with her legs raised while <Picture 2> leans over her and thrusts with the strap-on in missionary rhythm.',
  'Close-up: <Picture 2> kneels behind <Picture 1>, reaches around and rubs her clit while pressing the strap-on deep into her.',
  'Medium shot: the two women stand facing each other against a wall, one thigh between the other\'s legs, kissing as they grind.',
  'Close-up: <Picture 1> opens her legs and shows <Picture 2> how she touches herself, then guides <Picture 2>\'s fingers inside her.',
  'Medium shot: the women sit face to face on a bed with legs intertwined, moving together in a slow tribbing rhythm.',
  'Close-up: <Picture 1> kisses down <Picture 2>\'s stomach and spreads her thighs with both hands, lowering her mouth to her.',
  'Medium shot: <Picture 2> rides <Picture 1>\'s mouth while <Picture 1> reaches up to massage her breasts.',
  'Close-up: <Picture 1>\'s face twists in pleasure as <Picture 2>\'s tongue and fingers bring her to a shuddering orgasm.',
  'Medium shot: both women tremble through climax together, bodies tangled, mouths open, skin shining with sweat.',
  'Close-up: <Picture 2> gently kisses <Picture 1>\'s wet inner thigh, then her lips, both of them breathing hard.',
  'Medium shot: the two women lie in each other\'s arms, nude and satisfied, looking into the camera.',
];

const ALIEN_EXTENSIONS: string[] = [
  'Medium shot: glistening tentacles coil around <Picture 1>\'s thighs and waist, parting them as she gasps and steadies herself.',
  'Close-up: a tentacle slides up <Picture 1>\'s bare stomach and traces the underside of her breast, making her shiver.',
  'Medium shot: <Picture 1> kneels while smooth tentacles wrap around her shoulders and lift her arms behind her back.',
  'Close-up: a tapered tentacle presses between <Picture 1>\'s lips and fills her mouth as she looks up with wide eyes.',
  'Medium shot: tentacles spread <Picture 1>\'s legs wide and curl around her hips while she sinks back against the creature.',
  'Close-up: a thick, glistening tentacle pushes slowly into <Picture 1>\'s vagina while another strokes her clitoris.',
  'Medium shot: <Picture 1> rides a tentacle upright with her back arched, several smaller tendrils gripping her waist and breasts.',
  'Close-up: the tentacle pulls almost out, leaving a glossy trail, then slides deep inside <Picture 1> with a wet sound.',
  'Medium shot: <Picture 1> is on all fours as two tentacles enter her from behind while she clutches the ground.',
  'Close-up: a tentacle fills <Picture 1>\'s mouth while she moans around it, eyes watering.',
  'Medium shot: <Picture 1> is lifted off the ground in the creature\'s coils, legs spread and head thrown back as it enters her.',
  'Close-up: tendrils massage <Picture 1>\'s breasts and thighs, slick with her climax.',
  'Medium shot: <Picture 1> lies back as tentacles curl around her ankles and wrists, spreading her open.',
  'Close-up: a thick tentacle stretches <Picture 1>\'s entrance while a thinner one circles her clit in quick spirals.',
  'Medium shot: <Picture 1> rocks her hips against the alien entity, her hands gripping its smooth wet surface.',
  'Close-up: <Picture 1>\'s face flushes as the tentacle pulses inside her, her lips forming a gasp.',
  'Medium shot: the creature coils tighter around <Picture 1>\'s body as their rhythm quickens and her thighs shake.',
  'Close-up: <Picture 1>\'s mouth falls open in a cry as a wave of wet contractions drains her strength.',
  'Medium shot: <Picture 1> writhes through an intense orgasm in the creature\'s grasp, toes curling.',
  'Close-up: a tentacle slips free from <Picture 1>, glistening, and she rests her head back with half-closed eyes.',
  'Medium shot: the glowing creature loosens its hold and <Picture 1> collapses onto her side, breathing hard.',
];

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const out = items.slice();
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function dialogueUnits(beatStrs: string[], fromIndex: number): string[][] {
  return beatStrs.slice(fromIndex).map((p) => {
    const out: string[] = [];
    const re = /(?:\(S[12]\)|（S[12]）)\s*[:：]?\s*<d>[\s\S]*?<\/d>|<d>[\s\S]*?<\/d>/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(p))) out.push(m[0].trim());
    return out;
  });
}

const RHYTHMS = [
  'The first strokes are slow and deep, then his pace turns harder and more urgent.',
  'Their bodies meet with a steady, driving rhythm while sweat begins to shine on their skin.',
  'He pulls back to the tip and sinks back in with a long smooth stroke, again and again.',
  'The tempo quickens into fast, forceful thrusts that make her breath break into short moans.',
  'He rocks into her at a measured pace, then surges deep and holds himself there for a beat.',
  'Their rhythm builds from soft grinding to quick slaps of skin against skin.',
  'He adjusts his angle, each thrust deeper and more deliberate than the last.',
  'They find a hungry, rolling rhythm that grows faster as the shot goes on.',
];

const REACTIONS = [
  '<Picture 1> clutches the nearest support, her lips parted, gaze hazy with tension.',
  '<Picture 1> moans out loud and arches into each thrust.',
  '<Picture 1> bites her lip and rolls her hips to meet his movements.',
  '<Picture 1> digs her fingers into his shoulder while her breath comes in shivers.',
  '<Picture 1> shudders and tightens around him, eyes fluttering closed.',
  '<Picture 1> pants softly, her body glistening with sweat as she takes the rhythm.',
];

// H3 电影摄影升级 V2：按镜头序号轮换视角/运镜与布光质感，避免全片同一种机位和“固定机位感”。
// 姿势、人物、场景与原有台词/时长限制保持不变，只升级“怎么拍”。
const CINEMATIC_MOVES = [
  'Handheld tracking camera rides the rhythm of every thrust with a subtle push-pull breathing motion, shallow depth of field.',
  'Slow dolly push-in toward the point where their bodies meet, building pressure frame by frame.',
  'Smooth half-orbit arc shot circling the couple while keeping both bodies and the slick junction in frame.',
  "Low-angle worm's-eye shot from near the floor tilted upward, 20mm wide lens, their bodies looming overhead with raw power.",
  'Over-the-shoulder shot from behind him, framing her flushed face and bouncing breasts past his shoulder.',
  'High-angle look-down shot stressing her pinned, exposed body, with dirty foreground framing through his arm or her hair at the frame edge.',
  'Slight Dutch tilt of 6 degrees with controlled urgent handheld sway timed to the hardest thrusts.',
  'Side tracking dolly moving with the slaps of skin on skin, 85mm shallow focus isolating their bodies from the background.',
];

const CINEMATIC_LIGHT = [
  'Low-key ambient light with a warm practical lamp as key light and a cool rim light tracing his muscles and the sweat on her shoulders; deliberately glossy wet highlights on skin and fluids.',
  'Dim practical bedside light pooling on their faces and the junction, deep falloff into shadow, a soft backlight creating a glowing rim on curves, sweat and slickness.',
  'Warm window or doorway spill as motivated key light, cool blue ambient fill, strong contrast and specular wet sheen on flushed skin, saliva and fluids.',
  'Low-key exposure with a single localized pool of light on faces and the wet point of contact, cool rim light outlining their moving bodies, glistening droplets and fine film grain.',
];

function cameraAt(i: number): string {
  return ['Medium shot', 'Close-up', 'Full-body shot', 'Low-angle close-up', 'Over-the-shoulder shot', 'Side-angle medium shot'][i % 6];
}

function actorFor(forced: boolean, multi: boolean): string {
  if (multi) return 'one of the men';
  return forced ? 'her captor' : 'the man';
}

function finishType(rawLast: string): 'creampie' | 'facial' | 'oral' | 'body' {
  if (/内射|中出|灌满|射进|顶进.*最深|射在.*体内|体内.*射精|深处.*射/.test(rawLast)) return 'creampie';
  if (/颜射|射在.*脸|射向.*脸|面部|嘴唇|舌头|射满.*脸|脸上/.test(rawLast)) return 'facial';
  if (/吞|咽|口爆|嘴里|口中/.test(rawLast)) return 'oral';
  return /体内|阴道里|子宫/.test(rawLast) ? 'creampie' : 'facial';
}

function finishSentence(kind: string, forced: boolean, multi: boolean): string {
  const man = actorFor(forced, multi);
  const coerced = forced ? 'without asking permission, ' : '';
  switch (kind) {
    case 'creampie':
      return `${coerced}${man} buries his penis to the hilt, growls through his teeth and releases a thick load of semen deep inside <Picture 1>'s vagina; his balls tighten as he pumps every drop into her, and milky semen starts to seep out around his shaft.`;
    case 'oral':
      return `${coerced}${man} holds <Picture 1>'s head as he thrusts between her lips and empties his balls into her mouth; thick semen pools on her tongue and spills past the corner of her lips as she swallows.`;
    case 'body':
      return `${coerced}${man} pulls out and ejaculates across <Picture 1>'s breasts and stomach, thick white streaks splashing over her heated skin as her body shudders.`;
    default:
      return `${coerced}${man} pulls out at the last second and strokes his slick cock hard, then ejaculates across <Picture 1>'s face; thick ropes of white semen splash over her cheeks, parted lips, tongue and chin as she gasps.`;
  }
}

/** Rebuild partner-sex themes with an explicit, non-repeating position program. */
function buildPartnerSequence(
  theme: SequenceTheme,
  rawPrompts: string[],
  duration: ThemeDuration,
  meta: { forced: boolean; multi: boolean; sm: boolean; outdoor: boolean },
): string[] {
  const total = SHOT_COUNT[duration];
  const normalized = rawPrompts.map(normalizeEnglishBeat);
  const openCount = Math.min(2, normalized.length, total - 3);
  const open = normalized.slice(0, openCount);
  const generatedCount = total - openCount;
  const rawTail = rawPrompts.slice(openCount);
  const unitGroups = dialogueUnits(rawTail, 0);
  const tailCount = Math.max(1, unitGroups.length);
  const unitsBySlot: string[][] = Array.from({ length: generatedCount }, () => []);
  for (let j = 0; j < unitGroups.length; j++) {
    const slot = Math.min(generatedCount - 1, Math.floor((j * generatedCount) / tailCount));
    unitsBySlot[slot].push(...unitGroups[j]);
  }

  const seed = hashString(`${theme.id}|${duration}`);
  const pool = meta.outdoor
    ? PARTNER_POSITIONS.filter((p) => p.outdoor)
    : PARTNER_POSITIONS;
  const positions = seededShuffle(pool, seed);
  const povPositions = seededShuffle(PARTNER_POV_POSITIONS, hashString(`${theme.id}|${duration}|pov`));

  const lastRaw = rawPrompts[rawPrompts.length - 1] || '';
  const endKind = finishType(lastRaw);
  const forced = meta.forced;
  const multi = meta.multi;
  const sm = meta.sm;
  const women = 'both adults are completely nude';
  const man = actorFor(forced, multi);

  const descriptors: Array<{ text: string }> = [];
  let posIndex = 0;
  let povIndex = 0;
  const nextPosition = (slot: number): string => {
    const rhythm = RHYTHMS[(seed + slot) % RHYTHMS.length];
    const reaction = REACTIONS[(seed + slot * 3) % REACTIONS.length];
    const control = forced
      ? `${man} keeps her pinned in place and sets the pace with rough, claiming thrusts; <Picture 1> whimpers and struggles beneath him, her eyes wet, her body betraying her with shivers.`
      : '';
    const extraMen = multi
      ? ` Another adult man stays close, one hand resting on his own hip, watching hungrily and waiting for his turn with her.`
      : '';
    const bdsm = sm
      ? ` Her collar and wrist cuffs remain in place, and he keeps a firm hold on her while she submits to the sensation.`
      : '';
    // 非强制双人主题：每 3 个插入镜头里第 2 个为第一人称 POV（slot % 3 === 1）。
    // 15s(6镜) 的插入位 slot 1/2 → 1 个 POV；9 镜 slot 2/3/4 → 1 个 POV（另加口交 POV）；
    // 20/30 镜则稳定得到 4 / 8 个 POV，保持「第三人称 → POV → 第三人称」节奏。
    if (!forced && slot % 3 === 1) {
      const pov = povPositions[povIndex % povPositions.length];
      povIndex += 1;
      const povText = pov.text.replace(
        /^Strict first-person POV shot([^:]*):\s*/i,
        `Strict first-person POV shot$1 with explicit hardcore penetration, ${women}: `,
      );
      return `${povText} ${rhythm} ${reaction} ${extraMen} ${bdsm} Sweat glistens on their skin; realistic bodies and fluid physics. Handheld first-person POV with breathing micro-shake and small jolts synced to every thrust, slow push-in when he drives deeper, 24mm lens with shallow focus on her eyes, lips, bouncing breasts and the wet junction; her breath and wet skin sounds close to the lens. ${CINEMATIC_LIGHT[(seed + slot * 5) % CINEMATIC_LIGHT.length]}`;
    }
    const pos = positions[posIndex % positions.length];
    posIndex += 1;
    const cam = cameraAt(slot);
    return `${cam}, explicit hardcore penetration, ${women}: ${pos.text} ${rhythm} ${control || reaction} ${extraMen} ${bdsm} Sweat glistens on their skin, realistic bodies and fluid physics. ${CINEMATIC_MOVES[(seed + slot) % CINEMATIC_MOVES.length]} ${CINEMATIC_LIGHT[(seed + slot * 3) % CINEMATIC_LIGHT.length]}`;
  };

  const undress = (): string => {
    if (forced) {
      const plural = multi ? 'they rip the remaining clothes from her body' : 'he rips the remaining clothes from her body';
      return `Medium shot with slow handheld push-in, ${plural} until she is completely nude; ${man} forces her down and holds her wrists above her head, his free hand roaming over her breasts and inner thigh as she twists and cries out. ${multi ? 'The other men close in around her.' : ''} Shallow depth of field, low-key practical light and a cool rim light on her bare skin, sweat and flushed cheeks.`;
    }
    if (sm) {
      return `Medium shot with slow orbit: ${man} unfastens her remaining outfit and removes it slowly, leaving her completely nude except for her collar and cuffs; he makes her kneel and runs his hands over her breasts, hips and thighs, taking his time. Low-key warm practical light, cool rim light, glossy wet highlights on her skin.`;
    }
    return `Medium shot, slow handheld push-in: ${man} pulls away the last of <Picture 1>'s clothes, leaving her completely nude; he grips her hips and presses his body against hers, his hands exploring her breasts and inner thighs as she sighs and leans into him. Low-key practical key light with a cool rim light tracing their bodies, wet sheen on her skin.`;
  };

  const oral = (): string => {
    if (forced) {
      return `Close-up, explicit oral sex: ${multi ? 'one of the men' : man} grips <Picture 1>'s hair and feeds his erect penis between her lips, forcing her to take more of his cock; she gags and looks up with tearful eyes while another man stands beside her with one hand on his own hip, watching hungrily. Slow push-in toward her lips with subtle handheld tremor, warm side key light and cool rim light on saliva and the slick shaft, glossy wet highlights on her tongue and his glans.`;
    }
    // 非强制主题的法式口交同样用男方第一人称 POV，确保 9 镜及以上时长至少有 2 个 POV 镜头。
    return `Strict first-person POV shot: the camera IS the man's own eyes looking down at <Picture 1> kneeling between his legs directly below the lens, her face tilted up toward the viewer as she takes his thick, erect penis into her mouth; she swirls her tongue around the glans and bobs her head down his shaft, looking straight up into the camera with watering eyes while his own face and torso never appear in frame. Handheld POV with micro-shake synced to her bobbing rhythm and his shallow breathing, slow push-in as he pushes deeper, 24mm shallow focus on her watering eyes and stretched lips; warm practical side light, cool rim light, saliva and pre-cum strands glistening.`;
  };

  const climax = (): string => {
    if (forced) {
      return `Close-up: <Picture 1>'s body arches violently as an unwanted orgasm overtakes her; her mouth falls open in a broken cry, her thighs clench and tremble around his pistoning cock, tears sliding down her flushed cheek while he refuses to slow down. Rapid handheld push-in with a 4-6 degree Dutch tilt, tight reframing from her contorted face down to the wet junction and back, controlled shake timed to his pounding, warm side key light and cool rim light on tears and sweat, glossy wet highlights.`;
    }
    return `Close-up: <Picture 1> reaches her peak and cries out, back arching, nails digging in as waves of climax make her body clench and shudder around his penis; he holds her steady and keeps moving through every spasm until she collapses, gasping. Rapid handheld push-in with a 4-6 degree Dutch tilt, intimate reframing between her ecstatic face and the wet point of contact, controlled shake synced to each spasm, warm key light and cool rim light on sweat and slick skin.`;
  };

  const finish = (): string => {
    const ahead = 'In the final explicit cumshot, ';
    const after = forced
      ? ` <Picture 1> is left trembling and marked, struggling to catch her breath.`
      : ` <Picture 1> shivers and tries to catch her breath as the camera slows and holds on the aftermath.`;
    return `${ahead}${finishSentence(endKind, forced, multi)}${after} Macro-style slow push-in on the wet point of release with shallow focus, warm side key light and cool rim light catching glossy strands and beads of sweat and fluid, controlled handheld tremble at the peak, low-key exposure and fine film grain.`;
  };

  if (generatedCount <= 4) {
    // 15s / 6 shots: 2 opening + undress + 2 diverse positions + cumshot.
    descriptors.push({ text: undress() });
    descriptors.push({ text: nextPosition(1) });
    descriptors.push({ text: nextPosition(2) });
    descriptors.push({ text: finish() });
  } else {
    // 9 / 20 / 30 shots: 2 opening + undress + oral + (total-6) positions + climax + cumshot.
    descriptors.push({ text: undress() });
    descriptors.push({ text: oral() });
    const positionCount = generatedCount - 4;
    for (let i = 0; i < positionCount; i++) {
      descriptors.push({ text: nextPosition(2 + i) });
    }
    descriptors.push({ text: climax() });
    descriptors.push({ text: finish() });
  }

  const generated = descriptors.map((d, slot) => {
    const units = unitsBySlot[slot];
    return units.length ? `${d.text} Spoken lines: ${units.join(' ')}` : d.text;
  });
  // `generatedCount` equals descriptors.length by construction; guard if source beats
  // contain fewer entries than expected.
  while (generated.length < generatedCount) generated.push(nextPosition(generated.length));
  return [...open, ...generated.slice(0, generatedCount)];
}

type StaticPovKind = 'solo' | 'lesbian' | 'alien';

/** 清理/翻译后只剩标点与 8K、HDR 之类空壳的分镜（女同情欲等主题会命中）：判为空心，用同类镜头库补齐。 */
function isHollowBeat(line: string): boolean {
  const core = line
    .replace(/<Picture \d+>/gi, '')
    .replace(/\b(?:8k|hdr|4k|hd|high-definition|stable lens|rich details)\b/gi, '')
    .replace(/[^\p{L}\p{N}]+/gu, '');
  return core.length < 12;
}

/** 去掉原分镜的机位前缀（Full-body medium shot / Medium shot / Close-up …），保留镜头内容。 */
function stripCameraPrefix(line: string): string {
  return line.replace(
    /^\s*(?:full[\s-]?body(?:\s+(?:medium|mid))?(?:[\s-]+shot)?|full body medium shot|medium shot|mid-shot|close-up(?: shot)?|low-angle close-up|over-the-shoulder shot|side-angle medium shot)\s*[,，:：]?\s*/i,
    '',
  );
}

/** 单人展示类主题：把原分镜整体改写为「观众双眼 = 摄影机」的第一人称 POV，保留原有动作与场景文案。 */
function toViewerPovShot(line: string): string {
  const body = stripCameraPrefix(line).trim();
  const sentence = body || line;
  return `Strict first-person POV shot: the camera IS the viewer's own eyes watching <Picture 1> right in front of them, while the viewer's own body stays completely out of frame — ${sentence}`;
}

/**
 * 非双人主题（单人展示 / 女同 / 异族）的 POV 注入：
 * - solo：把每 3 镜中的第 2 镜改写为观众视角 POV；
 * - lesbian：用女女 POV 镜头替换对应位置；
 * - alien：用男方双眼 POV 镜头替换对应位置（这类主题的男性主体由 <Picture 2> 锚定）。
 * 首镜和末镜保持原构图，中间按 i % 3 === 1 轮换：6 镜至少 2 个 POV、9 镜 3 个、20 镜 7 个、30 镜 10 个。
 */
function injectStaticPov(lines: string[], kind: StaticPovKind, seedKey: string): string[] {
  const out = lines.slice();
  if (out.length < 3) return out;
  const povBank = kind === 'solo'
    ? []
    : seededShuffle(
        kind === 'lesbian' ? LESBIAN_POV_SHOTS : PARTNER_POV_POSITIONS.map((p) => p.text),
        hashString(seedKey),
      );
  let povIndex = 0;
  for (let i = 1; i < out.length - 1; i++) {
    if (i % 3 !== 1) continue;
    if (kind === 'solo') {
      out[i] = toViewerPovShot(out[i]);
    } else {
      out[i] = povBank[povIndex % povBank.length];
      povIndex += 1;
    }
  }
  return out;
}

/** Non-partner themes (solo / lesbian / creature): keep original translated beats for 15/30/60; extend middle for 120/180, then inject POV shots. */
function buildExtendedStatic(rawPrompts: string[], duration: ThemeDuration, bank: string[], seedKey: string, povKind: StaticPovKind): string[] {
  const total = SHOT_COUNT[duration];
  const staticLines = rawPrompts.map(normalizeEnglishBeat).filter((line) => !isHollowBeat(line));
  const shuffled = seededShuffle(bank, hashString(seedKey));
  if (staticLines.length >= total) return injectStaticPov(staticLines.slice(0, total), povKind, `${seedKey}|pov`);
  if (staticLines.length < 2) {
    // 清理后几乎没有可用的原始分镜：整段按镜头库补齐，保证镜头数与 POV 注入照常生效。
    const lines: string[] = [];
    for (let i = 0; i < total; i++) lines.push(shuffled[i % shuffled.length]);
    return injectStaticPov(lines, povKind, `${seedKey}|pov`);
  }
  const tailCount = Math.min(2, staticLines.length - 1);
  const head = staticLines.slice(0, staticLines.length - tailCount);
  const tail = staticLines.slice(staticLines.length - tailCount);
  const need = total - staticLines.length;
  const ext: string[] = [];
  for (let i = 0; i < need; i++) ext.push(shuffled[i % shuffled.length]);
  return injectStaticPov([...head, ...ext, ...tail], povKind, `${seedKey}|pov`);
}

export type EnglishSequenceMode = 'forced-narrative' | 'partner-positions' | 'extended-static' | 'light-display';

export interface BuildEnglishSequenceArgs {
  theme: SequenceTheme;
  rawPrompts: string[];
  duration: ThemeDuration;
  isLesbian: boolean;
  isSolo: boolean;
  isAlien: boolean;
  needMale: boolean;
  /** 轻度主题（intensity === 'light'）：强制女性单人、非性爱展示序列。 */
  isLight?: boolean;
  workflowId?: string;
}

export interface EnglishSequenceResult {
  lines: string[];
  mode: EnglishSequenceMode;
  totalShots: number;
}

export function buildEnglishDurationSequence(args: BuildEnglishSequenceArgs): EnglishSequenceResult {
  const { theme, rawPrompts, duration, isLesbian, isSolo, isAlien, needMale } = args;
  const totalShots = SHOT_COUNT[duration];
  // 轻度主题永远走单人唯美展示通道：不进入双人插入体位库、不注入性爱 POV、
  // 不使用露骨自慰扩展库，也不受主题分类（户外/运动等）影响而出现男性。
  if (args.isLight) {
    const lines = buildExtendedStatic(
      rawPrompts,
      duration,
      LIGHT_DISPLAY_EXTENSIONS,
      `${theme.id}|${duration}|light`,
      'solo',
    );
    return { lines: lines.slice(0, totalShots), mode: 'light-display', totalShots };
  }
  const isPartner = needMale && !isLesbian && !isSolo && !isAlien;
  if (isPartner) {
    if (isForcedTheme(theme, rawPrompts)) {
      // V3 强制叙事是一套固定节奏的 20 镜完整剧本（180s 档为 30 镜）。
      // 30s/60s 档若仍输出旧的 9 镜简表，提交到 4 段 Chain 会被压成 3/2/2/2 镜，
      // 模型必然压缩动作并反复播放开场。这里统一按 20 镜（180s 档 30 镜）生成，
      // 由提交层配合锁定 target_segs=4 / loop_routes=2（见 DaotaiH3Panel）。
      const pace = forcedPaceFromWorkflow(args.workflowId);
      const forcedDuration = forcedDurationForWorkflow(duration, args.workflowId);
      const lines = buildForcedNarrative({ theme, rawPrompts, duration: forcedDuration, pace });
      return { lines, mode: 'forced-narrative', totalShots: lines.length };
    }
    const multi = theme.category === '多人派对' || !!theme.multiRef || /轮奸|轮辱|双男|两名|三名|多名|保镖|债主|多人|群/.test([theme.title, theme.description, rawPrompts[0] || ''].join(' '));
    const sm = theme.category === 'SM重口';
    const outdoor = theme.category === '户外野战' || /户外|野外|公园|海滩|海边|沙滩|森林|草地|天台|屋顶|街头|巷|车上|车震|车内|后座|露台|阳台/.test([theme.title, theme.description, theme.scenario].join(' '));
    const lines = buildPartnerSequence(theme, rawPrompts, duration, { forced: false, multi, sm, outdoor });
    return { lines: lines.slice(0, totalShots), mode: 'partner-positions', totalShots };
  }
  const bank = isLesbian
    ? LESBIAN_EXTENSIONS
    : isAlien
      ? ALIEN_EXTENSIONS
      : SOLO_EXTENSIONS;
  const povKind: StaticPovKind = isLesbian ? 'lesbian' : isAlien ? 'alien' : 'solo';
  const lines = buildExtendedStatic(rawPrompts, duration, bank, `${theme.id}|${duration}|${isLesbian ? 'l' : isAlien ? 'a' : 's'}`, povKind);
  return { lines: lines.slice(0, totalShots), mode: 'extended-static', totalShots };
}

export function englishShotCount(duration: ThemeDuration): number {
  return SHOT_COUNT[duration];
}
