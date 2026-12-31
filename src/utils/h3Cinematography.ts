/**
 * H3 成片摄影升级 V2（5173 端口 H3 视频提示词统一增强层）。
 *
 * 目标：在不改姿势、场景、人物、台词与时长约束的前提下，把“像静态写真”的镜头
 * 升级为有 POV 沉浸、运镜节奏、景别对比、荷兰角/低角度/过肩/前景遮挡与低照度湿润反光的
 * 成人电影镜头语言。规则为纯文本、确定性、幂等；已带标记的提示词不会重复叠加。
 */

export const H3_CINEMA_MARKER = '[H3_CINEMA_V2]';
/** 双插强制主题专用摄影层标记：逐镜 [Camera] 已由 dualGangCinematicDirectionForShot 给出，
 *  全局块只放与“逐镜自述机位”兼容的约束，不再套用通用 STYLE_BLOCK（它要求交替构图/荷兰角/虫视）。 */
export const H3_DUAL_CINEMA_MARKER = '[H3_CINEMA_V2_DUAL]';

const ADULT_RE = /\b(?:penis|cock|shaft|glans|vagina|pussy|vulva|labia|clit|clitoris|nipples?|breasts?|nude|naked|nudity|sex|sexual|penetrat\w*|thrust\w*|fuck\w*|blowjob|fellatio|oral|ejaculat\w*|orgasm\w*|semen|cumshot|creampie|anal|intercourse|fingering|finger-fuck\w*|swallow\w*|masturbat\w*)\b|性交|插入|抽动|阴茎|阴道|阴蒂|裸体|裸露|呻吟|高潮|射精|精液|口交|后入|肉棒|小穴|乳房|乳头|淫荡|做爱|舔阴/i;

const H3_STRUCTURE_RE = /detailed_description\s*:|subject_definitions\s*:|retention_analysis\s*:|overall_soundscape\s*:|(?:^|\n)\s*\[Shot\s+\d+\]/;

const STYLE_BLOCK = `${H3_CINEMA_MARKER} Cinematography direction for the whole sequence — shoot every shot like a high-budget explicit adult film, never a static photo session. Keep each shot's existing pose, location, cast, clothing state, timing and spoken lines unchanged, and upgrade only HOW it is photographed:
(1) Immersion & point of view: strict first-person POV puts the lens at the character's own eyes with handheld breathing micro-shake and small jolts synchronized to every thrust; over-the-shoulder framing looks past one person's shoulder or neck to the other's face and body; worm's-eye low angles shoot from floor level tilting upward with an 18-24mm wide lens so the bodies tower with raw force; high angles look down to stress exposure and vulnerability.
(2) Shot sizes & detail: use extreme close-ups on the point of penetration, on oral contact, and on fingers — macro lens, razor focus on stretched wet skin, fluids, saliva strands, sweat beads, muscle tension and rim-lit highlights. Across consecutive shots alternate between tight face close-ups (knitted brows, parted lips, hazy unfocused eyes, flushed wet cheeks, ecstatic or overwhelmed expressions) and extreme close-ups of the wet point of contact, so no two neighboring shots repeat the same framing.
(3) Camera motion: slow dolly push-in toward faces or the wet junction to build pressure; handheld tracking that follows the push-and-pull rhythm of the hips; a slow half-orbit arc around the couple; controlled intense handheld shake on the hardest beats without mush or motion blur — keep subjects readable. A tilt or quick reframe may move from face to junction only where the shot permits a cut; shots marked no-cuts / one continuous stay single unbroken takes.
(4) Angles & composition: Dutch tilt of 4-10 degrees during overwhelming or peak-intensity beats; dirty foreground framing through his forearm, her hair, a lifted thigh, a doorframe or a shoulder lightly occluding the frame edges for voyeuristic realism without hiding the action.
(5) Light & texture: low-key dim ambient with motivated practical sources (an existing lamp in the room, bar neon, hallway bulb, TV glow, window spill) as the warm key; a cool rim/back light outlines muscles, hips and sweat-slick shoulders; a localized pool of light falls on faces and the wet junction; deliberately glossy specular wet highlights on skin, sweat, saliva and fluids so everything looks damp and glistening; shallow depth of field, fine film grain, natural realistic anatomy and fluid physics, high dynamic range.
Rhythm across the timeline: open with slower push-ins and establishing frames, escalate camera energy, tighter lenses and stronger tilt/handheld drive as the action intensifies, and end on the most intimate close-up of faces and release. No subtitles, captions, logos or watermarks.`;

const DUAL_STYLE_BLOCK = `${H3_DUAL_CINEMA_MARKER} Cinematography direction for this two-man sequence — shoot like a high-budget explicit adult film. Each shot's own written camera line, staging and cast are authoritative:
(1) Each shot holds its stated framing, angle and camera move for the whole take: third-person and side-on shots stay third-person or side-on; macro close-ups stay macro; POV shots stay at the named POV man's stated viewpoint with his face and torso behind the camera; the quiet aftermath shows the woman alone. Each shot is one continuous take, with any orbit, Dutch tilt, worm's-eye angle or over-the-shoulder reframing appearing only where its own text states it.
(2) Perform exactly what that shot's own text describes: the opening shots are a clothed story scene; the two-man shots show only the acts, holes, shafts and positions their text names; the single-man POV shots (the pile-driver creampie and the deep-throat mouth-fuck right after it) are single-man POV with one shaft only; the last shots are quiet aftermath with the woman alone and the sex over.
(3) Visual texture inside that locked framing: low-key motivated practical key light with a cool rim light on sweat-slick skin, glossy wet highlights on skin and fluid, shallow depth of field on the stated focus, natural realistic anatomy and fluid physics, fine film grain. High dynamic range, clean frames with subtle fine film grain.`;

function isPov(t: string): boolean {
  return /\b(?:first-person pov|first person pov|strict pov|pov shot|the camera IS\b|point of view|camera is (?:the|her|his|viewer))\b/i.test(t);
}

function isLowAngle(t: string): boolean {
  return /\b(?:low-angle|low angle|worm'?s[- ]eye|from below|from near floor|tilted upward|looking up at)\b/i.test(t);
}

function isOral(t: string): boolean {
  return /\b(?:blowjob|fellatio|deep[- ]throat\w*|into her mouth|into her throat|between her lips|between her mouth|sucks? (?:his|the)|lick\w* (?:her )?(?:pussy|clit|vagina|thighs?)|cunnilingus|eating her out|mouth and tongue|kneels? between (?:her|his) (?:legs|thighs))\b/i.test(t);
}

function isJunction(t: string): boolean {
  return /\b(?:penis|cock|shaft|glans|vagina|pussy|vulva|labia|clitoris|clit|anal|anus|penetrat\w*|insert\w*|thrust\w*|pounding|pistoning|junction|point of contact|penetration point|sliding in and out|drives? (?:deep )?into|buried (?:deep )?in|enters? her|hips? (?:slap|snap|drive|pound))\b/i.test(t);
}

function isClimax(t: string): boolean {
  return /\b(?:climax|orgasm\w*|ejaculat\w*|creampie|cumshot|semen|shudder\w*|convuls\w*|spasm\w*|spurting|peak of release|unwanted peak|release[s]? deep inside|final slam|bursts? of pleasure)\b/i.test(t);
}

function isCloseUp(t: string): boolean {
  return /\b(?:extreme close-up|close-up|close up|macro|fills? the frame|filling the frame|tight on|tight shot)\b/i.test(t);
}

function isFaceBeat(t: string): boolean {
  return /\b(?:face|eyes?|lips?|mouth|expression|moans?|ecstatic|flushed|tears?|biting her lip|looks? up at (?:the )?(?:lens|camera|viewer))\b/i.test(t);
}

const GENERIC_MOVES = [
  '[Camera] Handheld tracking camera with breathing micro-shake and a subtle push-pull dolly riding the rhythm of every thrust; 35mm lens, shallow depth of field.',
  '[Camera] Slow dolly push-in toward the point where their bodies meet, tightening the frame beat by beat until the wet contact fills the lower third.',
  '[Camera] Slow half-orbit arc shot circling the couple while keeping both bodies and the slick point of contact in frame; 50mm lens, gentle parallax, background falling into bokeh.',
  "[Camera] Low worm's-eye angle from near the floor tilted upward, 20mm wide lens, their bodies looming overhead with raw power; brief controlled handheld jolt on each hardest thrust.",
  '[Camera] Over-the-shoulder framing from behind him, her flushed face, bouncing breasts and writhing body visible past his shoulder at the frame edge.',
  '[Camera] High-angle look-down shot stressing her pinned, exposed, taking-in-the-rhythm body; dirty foreground framing through his arm or strands of her hair at the frame edge, never hiding the action.',
  '[Camera] Slight Dutch tilt of 5-7 degrees with urgent controlled handheld sway timed to the thrusts; 40mm lens, shallow focus, intimate documentary energy.',
  '[Camera] Side tracking dolly moving with the slaps of skin on skin, 85mm shallow-focus lens isolating the two glistening bodies from the dark background.',
];

const LIGHT_NOTES = [
  'Lighting: low-key ambient, warm practical key from nearby lamp or spill, cool rim light tracing muscles and sweat; glossy wet highlights on skin and fluids, fine film grain.',
  'Lighting: dim motivated practical source with a localized pool of light on faces and the wet junction, deep shadows around, cool backlight glowing along curves and wet droplets.',
  'Lighting: warm side key plus cool rim/backlight, strong contrast, deliberately damp specular highlights on flushed skin, saliva and slick fluids, shallow depth of field.',
];

const SEASIDE_RE = /seaside rocks|crashing waves|wet rock ledge/i;

/** 海边夜景露天主题（theme_433）：把逐镜 [Camera] 里的室内灯光/地面措辞换成月光+礁石。 */
function coastalCamera(dir: string): string {
  return dir
    .replace(/at mattress height/gi, 'at hip height in the open air')
    .replace(/from the floor\b/gi, 'from the wet rock')
    .replace(/from floor level\b/gi, 'from rock level')
    .replace(/\bthe floor\b/gi, 'the wet rock')
    .replace(/\bfloor level\b/gi, 'rock level')
    .replace(/Warm practical side key/g, 'Cool moonlight key over the open sea, faint warm glow from the distant shore')
    .replace(/Warm practical key/g, 'Cool moonlight key over the open sea, faint warm glow from the distant shore')
    .replace(/Warm side key/g, 'Cool moonlit side key')
    .replace(/warm practical side key/gi, 'cool moonlit side key over the open sea')
    .replace(/warm practical key/gi, 'cool moonlit key over the open sea')
    .replace(/warm side key/gi, 'cool moonlit side key')
    .replace(/warm practical fill/gi, 'cool moonlit fill')
    .replace(/nearby lamp or spill/gi, 'moonlight through thin clouds and sea mist')
    .replace(/dim motivated practical source/gi, 'cool moonlit key over the open sea')
    .replace(/warm side key plus/gi, 'cool moonlit side key plus');
}

const STYLE_BLOCK_COASTAL = `${H3_CINEMA_MARKER} Cinematography direction for the whole sequence — shoot every shot like a high-budget explicit adult film, never a static photo session. Keep each shot's existing pose, location, cast, clothing state, timing and spoken lines unchanged, and upgrade only HOW it is photographed:
(1) Immersion & point of view: strict first-person POV puts the lens at the character's own eyes with handheld breathing micro-shake and small jolts synchronized to every thrust; over-the-shoulder framing looks past one person's shoulder or neck to the other's face and body; low angles shoot from the wet rock surface tilting upward with an 18-24mm wide lens so the bodies loom with raw force; high angles look down to stress exposure and vulnerability.
(2) Shot sizes & detail: use extreme close-ups on the point of penetration, on oral contact, and on fingers — macro lens, razor focus on stretched wet skin, fluids, saliva strands, sweat beads, muscle tension and rim-lit highlights. Across consecutive shots alternate between tight face close-ups (knitted brows, parted lips, hazy unfocused eyes, flushed wet cheeks, overwhelmed expressions) and extreme close-ups of the wet point of contact, so no two neighboring shots repeat the same framing.
(3) Camera motion: slow dolly push-in toward faces or the wet junction to build pressure; handheld tracking that follows the push-and-pull rhythm of the hips; a slow half-orbit arc around the couple; controlled intense handheld shake on the hardest beats without mush or motion blur — keep subjects readable. A tilt or quick reframe may move from face to junction only where the shot permits a cut; shots marked no-cuts / one continuous stay single unbroken takes.
(4) Angles & composition: Dutch tilt of 4-10 degrees during overwhelming or peak-intensity beats; dirty foreground framing through his forearm, her windblown hair, a lifted thigh or a shoulder lightly occluding the frame edges for voyeuristic realism without hiding the action.
(5) Light & texture: open-air night on the shore, all outdoors — cool blue-white moonlight through broken clouds as the key, a faint warm glow from the distant shore on the horizon, cool rim/back light outlining wet shoulders, hips and muscles, the wet rocks and crashing surf glittering around them; deliberately glossy specular wet highlights on skin, sweat, saliva and fluids so everything looks damp and glistening; shallow depth of field, fine film grain, natural realistic anatomy and fluid physics, high dynamic range.
Rhythm across the timeline: open with slower push-ins and establishing frames, escalate camera energy, tighter lenses and stronger tilt/handheld drive as the action intensifies, and end on the most intimate close-up of faces and release. No subtitles, captions, logos or watermarks.`;

/**
 * 轻度主题（intensity === 'light'）专用摄影升级层。
 * 只保留电影感/时尚大片的运镜、景别、构图与光线质感；不出现任何男性角色、
 * 插入、性交、口交、自慰、高潮或体液描写。
 */
export const H3_LIGHT_CINEMA_MARKER = '[H3_LIGHT_CINEMA_V1]';

const LIGHT_GLOW_NOTES = [
  'Lighting: soft motivated window light as the warm key, a gentle cool rim light tracing her shoulders and silhouette, creamy bokeh and fine film grain.',
  'Lighting: dim practical lamp with a muted pool of warm light on her face and collarbones, soft shadow falloff, delicate rim highlights on skin and fabric.',
  'Lighting: warm side key with a cool backlight, elegant contrast, satin sheen on healthy skin and sheer fabric, shallow depth of field.',
];

const LIGHT_STYLE_BLOCK = `${H3_LIGHT_CINEMA_MARKER} Cinematography direction for the whole sequence — shoot every shot like a high-end fashion and beauty film, never a static photo session. Keep each shot's existing pose, location, wardrobe state, timing and spoken lines unchanged, and upgrade only HOW it is captured:
(1) Immersion & angle: strict first-person POV puts the lens at the viewer's eye level with a gentle breathing sway; over-the-shoulder framing looks past her bare shoulder toward her face; worm's-eye low angles shoot from floor level with a 24mm wide lens, giving her figure an elegant, commanding presence.
(2) Shot sizes & detail: alternate full-body silhouettes, medium portraits and intimate close-ups of her eyes, lips, collarbones, jawline, fingers and fabric texture with macro-style shallow focus; let rim light catch fine skin texture and thread details, keeping the framing tasteful and graceful.
(3) Camera motion: slow dolly push-ins build poise and intimacy; a slow half-orbit arc reveals her posture and outfit in three dimensions; gentle side tracking follows her steps and turns; controlled handheld sway keeps the moment alive without becoming jittery.
(4) Angles & composition: restrained Dutch tilt of 3-6 degrees on stylish beats; dirty foreground framing through a curtain edge, doorway, flower branch or furniture edge for editorial depth; keep her face and silhouette readable.
(5) Light & texture: motivated practical light (window spill, an existing lamp, pool reflection, neon sign or candlelight) as the warm key; a cool rim light outlining her hair, shoulders and curves; soft specular sheen on healthy skin and satin fabric; shallow depth of field and fine film grain.
Rhythm across the timeline: open with slow push-ins and poised framing, build playful confidence with tighter beauty shots, arcs and gentle tilts, then finish on a warm, luminous close-up of her smile. No on-screen text, captions, logos or watermarks.`;

function lightCinematicDirectionForShot(text: string, index: number, total: number): string {
  const t = text.toLowerCase();
  const pov = isPov(t);
  const low = isLowAngle(t);
  const close = isCloseUp(t);
  const face = isFaceBeat(t);
  const glow = LIGHT_GLOW_NOTES[index % LIGHT_GLOW_NOTES.length];
  const progress = total > 1 ? index / (total - 1) : 0;
  const energy = progress > 0.72
    ? ' A graceful 4-6 degree Dutch tilt and slightly tighter framing bring confident editorial tension to the finish.'
    : progress > 0.4
      ? ' A steady arcing move and gentle parallax add poise and movement.'
      : ' A smooth, unhurried glide establishes the atmosphere.';

  if (pov) {
    return `[Camera] Strict first-person POV at eye level with gentle breathing sway and a slow push-in, 35mm lens with shallow depth of field framing <Picture 1>'s face, collarbones and expressive hands; soft practical key, cool rim light and creamy bokeh.${energy} ${glow}`;
  }
  if (low) {
    return `[Camera] Worm's-eye low-angle shot from near floor level tilted upward, 24mm wide lens, <Picture 1>'s silhouette rising gracefully against the light; slow push-in with subtle handheld drift and restrained 3-5 degree Dutch tilt. ${glow}`;
  }
  if (close && face) {
    return `[Camera] Intimate 85mm close-up on <Picture 1>'s face with gentle handheld micro-sway and slow push-in, every detail of her eyes, lips, lashes and cheekbone readable; warm practical key, cool rim light tracing her profile, soft shallow focus and fine grain. ${glow}`;
  }
  if (close) {
    return `[Camera] 100mm macro beauty close-up with slow push-in, shallow focus gliding across <Picture 1>'s collarbone, shoulder, fingers and fabric texture; soft side key and cool rim light carving delicate highlights. ${glow}`;
  }
  if (index < 3) {
    return `[Camera] Slow handheld push-in from a slightly low angle with gentle parallax and subtle breathing sway, 40mm lens, shallow depth of field; motivated practical light shaping <Picture 1>'s silhouette with a cool rim light and soft satin sheen. Fine film grain, poised cinematic atmosphere.`;
  }
  const moves = [
    '[Camera] Slow half-orbit arc gliding around <Picture 1> at mid-distance while keeping her figure and outfit in frame; 50mm lens, soft parallax, background melting into creamy bokeh.',
    '[Camera] Side-tracking dolly moving with <Picture 1>\'s steps and turns, 85mm lens with shallow focus isolating her from the softly blurred background.',
    '[Camera] Slow dolly push-in toward <Picture 1>\'s face and upper body, tightening the frame beat by beat; 50mm lens, gentle handheld float.',
    '[Camera] Slight 3-5 degree Dutch tilt with a graceful arcing drift, 35mm lens, shallow focus and intimate editorial energy.',
  ];
  return `${moves[(index + 1) % moves.length]}${energy} ${glow}`;
}

function insertLightStyleBlock(out: string): string {
  if (out.includes(H3_LIGHT_CINEMA_MARKER)) return out;
  const soundAnchor = out.search(/\n\s*overall_soundscape\s*:/i);
  if (soundAnchor >= 0) return `${out.slice(0, soundAnchor)}\n\n${LIGHT_STYLE_BLOCK}\n${out.slice(soundAnchor)}`;
  const musicAnchor = out.search(/\n\s*non_diegetic_music\s*:/i);
  if (musicAnchor >= 0) return `${out.slice(0, musicAnchor)}\n\n${LIGHT_STYLE_BLOCK}\n${out.slice(musicAnchor)}`;
  return `${out.trimEnd()}\n\n${LIGHT_STYLE_BLOCK}`;
}

/**
 * 轻度主题 H3 提示词的柔和摄影升级（确定性、幂等）。
 * 只增强时尚/唯美人像的电影质感，不触发成人向 STYLE_BLOCK 与成人镜头句。
 */
export function upgradeH3LightCinematography(input: string): string {
  const raw = String(input || '');
  if (!raw || raw.includes(H3_LIGHT_CINEMA_MARKER)) return raw;
  if (!H3_STRUCTURE_RE.test(raw)) return raw;

  const lines = raw.split('\n');
  const starts: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\[Shot\s+\d+\]/.test(lines[i])) starts.push(i);
  }
  if (starts.length === 0) return insertLightStyleBlock(raw);

  const total = starts.length;
  for (let k = 0; k < starts.length; k++) {
    const start = starts[k];
    let end = k + 1 < starts.length ? starts[k + 1] : lines.length;
    for (let j = start + 1; j < end; j++) {
      if (
        /^\s*(?:overall_soundscape|non_diegetic_music|summary|retention_analysis|subject_definitions|detailed_description)\s*[:：]/i.test(lines[j])
        || lines[j].includes(H3_LIGHT_CINEMA_MARKER)
        || lines[j].includes(H3_CINEMA_MARKER)
      ) {
        end = j;
        break;
      }
    }
    let target = start;
    for (let j = start; j < end; j++) {
      if (lines[j].trim().length > 0) target = j;
    }
    const blockText = lines.slice(start, end).join('\n');
    if (!blockText.trim()) continue;
    const dir = lightCinematicDirectionForShot(blockText, k, total);
    lines[target] = `${lines[target].trimEnd()} ${dir}`;
  }
  let out = lines.join('\n');
  out = out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  return insertLightStyleBlock(out);
}

/** 为单个 H3 镜头生成贴合的摄影指导句（确定性）。 */
export function cinematicDirectionForShot(text: string, index: number, total: number): string {
  const t = text.toLowerCase();
  const pov = isPov(t);
  const low = isLowAngle(t);
  const oral = isOral(t);
  const junction = isJunction(t);
  const climax = isClimax(t);
  const close = isCloseUp(t);
  const face = isFaceBeat(t);
  const light = LIGHT_NOTES[index % LIGHT_NOTES.length];
  const progress = total > 1 ? index / (total - 1) : 0;
  const heat = progress > 0.72 ? ' Harder, more urgent handheld shake and a 6-9 degree Dutch tilt as tension peaks.' : progress > 0.4 ? ' Steady tracking rhythm with a gentle breathing sway.' : ' Smooth controlled glide with slow push-in.';

  // 强制主题 cowgirlOral normal（女正面骑乘 + 俯身口交）：头端低位前视，黑人贴镜近景，女方骨盆/阴道与埋入的茎完整入画。
  if (/front low shot at the head end of/i.test(t)) {
    return `[Camera] Low front shot placed at the head end of the surface beside the standing Black man's hip, 28mm lens at table height tilted slightly upward and back along her body; the nude Black man stands very close to the lens in the immediate near foreground — his hip and thigh large at the frame edge, his single deep dark-brown shaft leading from his groin down toward her bowed dark-haired head — while her face, lowered eyes and lips sealed around his shaft sit at the upper-centre of the frame, and her raised hips, spread knees and wet pink vulva stretched around the white man's pale-pink buried shaft are fully visible and unobstructed at the lower-centre; the white man's bent knees lie away at the far end behind her; slow gentle push-in, shallow focus keeping both her face and the pink junction sharp, warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  // 普通轮奸（legacy 路径）新增镜头的专属运镜——必须放在通用 pov/close/oral 分支之前。
  if (/rear-view over-the-back camera in the pile-driver position/i.test(t)) {
    return `[Camera] Low rear follow shot from directly behind the man's bare heels at calf height, 24mm lens, looking forward between his spread legs; medium-wide framing opens on both of his planted bare feet and his bare buttocks, hanging testicles and dark crotch at center with the woman's folded body beneath him, then the camera slowly dollies straight forward and gently pushes in toward the point where his single shaft enters her wet pink vagina while his buttocks clench in slow strokes; subtle breathing micro-shake timed to the rhythm. Warm practical key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/cowgirl-oral pov\b/i.test(t)) {
    return `[Camera] Tight downward face-level POV from the standing man's own eyes just above her upturned face, 35mm lens with creamy shallow depth of field, slow gentle push-in; her upright face, eyes, lips and the viewer's single shaft stay sharp and centered while her shoulders, arched back and the blurred figure of the man beneath her fall into soft bokeh behind. Warm practical side key, cool rim light, wet glossy highlights on her lips and his shaft, fine film grain.`;
  }
  if (/kneels directly behind her at the edge of[\s\S]{0,700}stands two full steps away/i.test(t)) {
    return `[Camera] Locked-off medium-wide shot at hip height from a three-quarter side angle, 35mm lens, very slow gentle push-in; keep the active kneeling man directly behind her hips with his single shaft visibly entering her wet pink vagina from behind at the center of the frame, his hands reaching forward around her to her breasts and away from her hips so her buttocks and the penetration stay completely unobstructed, and her face turned back over her shoulder looking straight at him; in the background the waiting man stands two full steps back near the wall, fully visible, one hand wrapped around his own erect penis and clearly stroking it up and down in a continuous jerk-off rhythm; empty floor stays between him and the pair; no cut, no position change. Warm practical side key, cool rim light, glossy wet highlights on skin, natural skin texture, fine film grain.`;
  }
  if (/strict first-person rear-entry pov shot/i.test(t)) {
    return `[Camera] First-person doggy-style POV from the active man's own eyes just behind and slightly above her raised bare buttocks, 24mm lens, looking forward and down over her arched back; the viewer's own single thick erect penis enters from the bottom center edge and slides in and out of her wet pink vagina from behind at the lower-center foreground, her raised buttocks, spread knees and arched back filling the lower and middle frame, her lowered head and a glimpse of her face in profile beyond, and the other naked man standing two full steps back near the wall stroking his own shaft in the upper background; the viewer's own face, head, chest and arms never enter the frame; the viewer's own two hands grip her hips at the left and right frame edges; subtle handheld sway synced to each deep stroke; warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/from a front-right three-quarter angle slightly above hip height/i.test(t)) {
    return `[Camera] Locked-off front-right three-quarter medium-wide shot from slightly above hip height, 35mm lens, very slow push-in; keep all three nude performers head to toe in frame for the whole take: her lowered head on the standing man's shaft at the left, her arched back in the middle, and at the right her raised buttocks with the kneeling man on both knees on the same surface directly behind her, his single shaft visibly buried and thrusting into her from behind; both men's full bodies and both points of penetration stay unobstructed. Warm practical side key, cool rim light, glossy wet highlights on skin and fluids, fine film grain.`;
  }
  if (/third-person side-profile medium-wide shot[\s\S]{0,240}all three nude bodies from head to toe arranged left to right/i.test(t)) {
    return `[Camera] Locked-off side-profile medium-wide shot at hip height, 35mm lens, slow gentle push-in toward the joined hips while all three full nude bodies stay in frame from head to toe; both penetrations unobstructed. Warm practical side key, cool rim light, glossy wet highlights on skin and fluids, fine film grain.`;
  }

  // 强制主题 69（女下男上；女 POV：无手、男人阴茎用力抽插嘴巴；男 POV：男人双手掰开阴唇 + 舌头舔阴蒂）。
  // 单人口交打桩机式男 POV（原 69 女 POV 槽位改写）：男人头在上方看不见，舌头不出现，只有她仰起张开的脸和从顶边直插下去的阴茎。
  if (/strict first-person male pov shot in the pile-driver oral position/i.test(t)) {
    return `[Camera] Strict first-person male POV from his own eyes high above her, 24mm lens tilted steeply straight down; keep her upturned tear-streaked face and wide-open mouth large at the bottom-centre of the frame while the viewer's own single thick shaft descends from the top-centre edge deep into her mouth and throat with fast hard downward thrusts; gentle handheld jolts synced to each plunge, slow push-in on her stretched lips, saliva strings and throat bulge; his own face and torso stay behind the camera, exactly one shaft in frame; warm practical side key, cool rim light, wet glossy highlights on saliva and skin, fine film grain.`;
  }
  if (/\bwoman's first-person pov shot[\s\S]{0,140}\bin 69\b/i.test(t)) {
    return `[Camera] Wide 16mm first-person POV from her own eyes beneath him, tilted steeply upward, gentle breathing sway and subtle head-bob rhythm synced to the hard thrusts; his single thick shaft plunges from the upper centre straight down between her stretched lips at the bottom-centre foreground while above it his belly, chest and shoulders recede upward to his head bent between her own raised spread thighs at the far top, his mouth on her vulva, both oral acts readable in the same take; shallow focus on her lips and shaft, warm practical side key, cool rim light, wet highlights, natural skin texture, fine film grain.`;
  }
  if (/\bman's first-person pov shot[\s\S]{0,140}\bin 69\b/i.test(t)) {
    return `[Camera] Strict first-person POV from his own eyes as he bends over her, 28mm lens, looking forward and steeply down past his own face at her glistening wet pink vulva filling the center of the frame; her soft inner thighs frame the left and right edges, her flat belly and bare breasts recede in the upper background. His own head is clearly visible in the immediate lower foreground seen from just behind and above — short hair, back of the head, ears, neck, jawline and cheek at the lower-left and lower-centre edge — and his open mouth and long pink tongue extend out from his face right onto her vulva: his tongue visibly sticks out and licks, laps, sucks and flicks her wet pink labia and swollen clitoris in long wet strokes, saliva dripping from his tongue onto her vulva. His own two hands enter from the lower left and lower right corners to spread her labia wide apart around his tongue, fingers drawing the wet lips open around her swollen clitoris; slow gentle push-in with soft breathing sway and small rocking motion timed to her bucking hips; her vulva looks wetter and wetter with fresh saliva and her clit visibly stiffens as he licks her; near the end her thighs tremble and a clear jet of fluid squirts from her vagina toward the lens; shallow focus on her slick flushed labia, swollen clit, his tongue and his hands; his torso, groin and the rest of his body stay outside the picture below and behind the camera — only his head seen from behind with his protruding tongue, his two hands and forearms enter the frame, no second figure and no other anatomy appears; her entrance stays visibly open and nothing enters her. Warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/woman-on-bottom 69 mutual-oral position/i.test(t)) {
    return `[Camera] Locked-off side-view medium two-shot at hip height, 35mm lens with a very slow gentle push-in; the woman lies underneath on her back and the man lies prone on top facing the opposite way in one clear straight head-to-groin line, both nude bodies fully in frame with her mouth on his shaft and his mouth on her vulva unobstructed. Warm practical side key, cool rim light, glossy wet highlights on skin and saliva, natural skin texture, fine film grain.`;
  }
  if (/strict first-person standing rear three-quarter pov shot/i.test(t)) {
    return `[Camera] First-person standing rear three-quarter POV from the standing man's own eyes just behind and slightly to the left side of her raised bare buttocks, 28mm lens, angled forward past her arched back and left hip toward her face — a rear three-quarter view rather than straight behind her; the viewer's own single thick erect shaft enters from the bottom center edge and slides in and out of her wet pink vagina from behind at the lower-center foreground, her raised bare buttocks bouncing in the lower-left foreground, her arched back and shoulder rising to her lowered face in profile at the upper-center right, where the other standing man's single erect shaft slides in and out of her open mouth and her lips wrap clearly around it; the viewer's own face, head, chest and arms never enter the frame; the viewer's own hands grip her hips at the left and right frame edges; subtle handheld sway synced to each thrust; warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/dual-oral pov/i.test(t)) {
    return `[Camera] Strict first-person POV from the standing man's own eye line, 28mm lens, looking down at her face right in front of him; the bottom edge of the frame starts at the root of the viewer's single shaft, which rises from bottom center straight up into her open mouth, her lips large and centered in the foreground; nothing of the viewer's chest, belly, pecs, shoulders or arms ever enters the frame; behind her head her raised buttocks and the kneeling man's hips and shaft thrusting into her from behind stay readable in the upper background; exactly two separate shafts, never duplicated, merged or crossing; subtle breathing sway and slow push-in, shallow focus on her mouth and the foreground shaft. Warm side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  // 强制主题 69：男/女 POV 与横版侧视各自独立运镜，不能再落进旧的舔阴/口交通用分支。
  if (/single continuous male first-person pov shot[\s\S]{0,420}\bin 69\b/i.test(t) || /\b69\b/.test(t) && /tilted slightly toward his own feet/i.test(t)) {
    return `[Camera] Wide 16mm male POV from his eyes tilted slightly toward his own feet, locked for one continuous take with subtle breathing sway; deep focus keeps <Picture 1>'s mouth around his penis at the top center and her wet vulva directly above the lens in the lower-center foreground both large, sharp and readable in the same frame. Warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/single continuous female first-person pov shot[\s\S]{0,420}\bin 69\b/i.test(t) || /camera is mounted just above <Picture 1>'s forehead/i.test(t)) {
    return `[Camera] Wide 16mm forehead-mounted female POV looking steeply down along her own face and bare breasts, gentle bobbing sway synchronized with her head; deep focus keeps her own open lips stretched around the single shaft at bottom center sharp in the foreground while the man's belly and spread legs stay readable behind. Warm practical side key, cool rim light, glossy wet highlights on saliva and skin, natural skin texture, fine film grain.`;
  }
  if (/filling about half the frame height/i.test(t)) {
    return `[Camera] 24mm handheld close-range POV, camera just above <Picture 1>'s upturned face, holding her face large at about half the frame height in the center foreground with the viewer's single shaft entering from bottom center; enough depth of field to keep the second man and the other penetration clearly readable behind her; gentle breathing micro-shake and slow push-in. Warm side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/horizontal side-view medium two-shot[\s\S]{0,500}classic 69/i.test(t) || /classic 69 mutual-oral position/i.test(t) && !/first-person pov/i.test(t)) {
    return `[Camera] Locked-off side-view medium two-shot at hip height, 35mm lens with a very slow gentle push-in; both nude bodies stay fully in frame from head to toe as one clear straight head-to-groin line, with both mouths and both oral acts unobstructed. Warm practical side key, cool rim light, glossy wet highlights on skin and saliva, natural skin texture, fine film grain.`;
  }
  if (/one continuous side-profile medium-wide shot[\s\S]{0,600}showing all three nude bodies from head to toe in one clear horizontal line/i.test(t)) {
    return `[Camera] Locked-off side-profile medium-wide shot, camera exactly perpendicular at waist height, 35mm lens with a very slow gentle push-in; all three nude bodies stay fully in frame from head to toe in one clear horizontal line, the two men on opposite ends of her body with both penetrations unobstructed. Warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }

  // 单人主题新姿势 kneelStandRear（女跪臀朝镜头、男站立身后弯腰后入）：全部低角度后视，必须同时看清阴道与阴茎抽插；不能让通用 POV/低机位句把它改成别的机位或去拍脸。
  // 单人 kneelStandRear normal：v1 从男人背后拍（他背对镜头）；v4 低后角、男人站后一点斜向插入阴道。
  if (/single continuous medium-wide shot from directly behind the man's back/i.test(t)) {
    return `[Camera] Handheld camera at hip height just behind and slightly to the side of the naked man's right hip, 28mm lens, looking forward past his back toward the kneeling woman; his bare muscular back, shoulder blades, waist, raised bare buttocks and the back of his short-haired head fill the near foreground, his face never visible; ahead of him her arched back and raised bare buttocks with her stretched wet pink vagina wrapped around his dark shaft sliding in and out stay clearly visible in the gap below his groin and between her buttocks at the centre of the frame; slow gentle push-in synced to each deep stroke, subtle breathing micro-shake, shallow focus on the wet seal, warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/single continuous low-angle rear medium shot/i.test(t)) {
    return `[Camera] Low-angle rear medium shot at floor level just behind and below the kneeling woman, 35mm lens tilted slightly upward toward the joined genitals; her raised bare buttocks and spread knees fill the lower-center foreground, her arched back sloping up beyond; the naked man stands very close directly behind her, chest to her back, bending forward over her, his thick dark shaft already sunk into her wet pink vagina from behind — visible between her raised buttocks and his groin at the centre of the frame in long, slow, deep strokes, drawing back only partway and never pulling out to the tip; only his lower body from the waist down enters the top of the frame, his chest, shoulders, face and head stay above the top edge; slow push-in synced to each slow stroke, subtle breathing micro-shake, shallow focus on her stretched pink labia and the glistening shaft, warm practical side key, cool rim light, glossy wet highlights, fine film grain.`;
  }
  if (/single continuous low-angle rear close shot[\s\S]{0,140}from a low rear angle just behind and below the kneeling woman/i.test(t)) {
    return `[Camera] Low rear-angle tight close shot, 35mm lens, camera placed just behind and slightly below her raised bare buttocks at about knee height behind her, tilted slightly upward toward the penetration point; <Picture 1>'s lowered shoulders and arched back lead to her raised bare buttocks and spread kneeling knees in the lower foreground, and the penetration point with his thick shaft sliding in and out of her from behind stays clearly visible at the center of the frame. The naked man stands upright directly behind her; only his lower body enters the top of the frame — his bare thighs, hips and groin — while his chest, shoulders, face and head stay above the top edge of the frame and NEVER appear. Slow gentle push-in synchronized with each deep stroke, subtle breathing micro-shake, no cut. Warm practical side key, cool rim light, glossy wet highlights on skin and fluids, natural skin texture, fine film grain.`;
  }
  if (/single continuous low-angle full-body shot[\s\S]{0,140}from a low rear angle just behind and below the kneeling woman/i.test(t)) {
    return `[Camera] Low rear-angle full-body shot, 35mm lens, camera placed just behind and slightly below her raised bare buttocks at about knee height behind her, tilted slightly upward toward the penetration point; <Picture 1>'s lowered shoulders and arched back lead to her raised bare buttocks and spread kneeling knees in the lower-center foreground, and the wet pink folds of her vagina with his thick shaft sliding in and out of her from behind stay clearly visible at the center of the frame between her buttocks and his groin; his own straight bare legs stand planted on the floor behind her as he bends forward over her back. Slow gentle push-in synchronized with each deep stroke, subtle breathing micro-shake, no cut. Warm practical side key, cool rim light, glossy wet highlights on skin and fluids, natural skin texture, fine film grain.`;
  }
  if (/extreme low-angle close-up shot from the floor looking steeply upward/i.test(t)) {
    return `[Camera] Extreme low-angle close-up from the floor in front of her, 24mm lens tilted steeply upward along her standing legs at the junction of their bodies; <Picture 1> STANDS UPRIGHT FACING THE CAMERA, both feet planted flat at the lower left and lower right corners of the frame, her legs straight and apart, body tall and vertical (never lifted, never carried, never sitting; only her two legs and two feet, no extra limbs), her face turned down toward the lens at the top of the frame, bare breasts hanging forward; the man stands upright close behind her, his chest pressed to her back, his face hidden behind her head, his two hands reaching around to the front to firmly knead and squeeze both her bare breasts, one in each palm; from between her standing spread legs his single thick dark shaft comes in from behind, sunk to the root in her wet pink vagina, her pink labia clinging around the base of it, cream at the seal; slow gentle push-in synced to each deep stroke, subtle handheld jolt on the hardest thrusts, no cut; warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/extreme low-angle shot from the (?:floor|wet rock) directly behind <picture 1> looking upward/i.test(t)) {
    return `[Camera] Extreme low-angle shot from floor level directly behind her, 20mm wide lens tilted upward, her raised bare buttocks and the wet pink underside of her vulva with the penetration point fill the center of the frame while his thick shaft visibly slides in and out of her from behind; only his lower body — his bare legs and thighs planted behind her, his hips and groin at the top center — enters the frame, while his chest, shoulders, face and head stay above the top edge and NEVER appear; slow gentle push-in with a controlled handheld jolt on each deep stroke. Warm practical side key, cool rim light, glossy wet highlights on skin and fluids, natural skin texture, fine film grain.`;
  }
  if (/strict over-the-back pov shot from just above and behind/i.test(t)) {
    return `[Camera] Over-the-back POV mounted just above and behind the standing naked man's bare back, 24mm lens, looking forward and steeply downward along his bare muscular back and raised buttocks to the point just beyond his groin where his thick shaft is ALREADY buried to the root deep in her anus, her anal ring clinging around the base of it; the shaft never leaves her body for the whole take — no drawing out to the tip, no pulling out, no switching holes — he keeps it mostly buried and pumps slow, gentle, natural anal strokes, his hips drawing back only a short lazy distance and rolling smoothly forward again; tight close-up at the center-lower frame; the man's bare back, waist, hips and raised buttocks fill the upper and center frame while the back of his head sits above the top edge and his face, chest and arms stay out of view; her arched back and raised bare buttocks fill the lower foreground, her wet pink vagina just below staying untouched and empty; slow push-in synced to each slow stroke, subtle handheld shake; shallow focus on his shaft and her stretched anal ring, warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }

  if (/extreme low-angle close-up from behind and below at floor level[\s\S]{0,200}raised bare buttocks and her tight anus/i.test(t)) {
    return `[Camera] Extreme low-angle close-up from behind and below her raised bare buttocks, 85mm macro lens, camera placed low at floor level just behind her and tilted up toward her anus; her spread kneeling knees, raised bare buttocks and her anus — the puckered ring at the centre of her two buttocks — fill the center of the frame, with her wet pink vagina just below staying untouched and empty; only the naked man's lower body enters at the top of the frame — bare thighs, hips and groin, with his chest, shoulders, face and head above the top edge and out of view — his thick shaft ALREADY buried to the root in her anus up to his groin with his hips flush against her buttocks, the dark shaft visibly disappearing into her anal opening at the centre of the frame, drawing back only to the tip and pushing smoothly back in to the root in a natural unhurried rhythm; the shaft never hovers above her buttocks and never enters her vagina; wet highlights on the anal rim stretched around his shaft, gentle push-in synchronized to each stroke, subtle handheld micro-shake, no cut. Warm practical side key, cool rim light, glossy wet highlights on skin and fluids, natural skin texture, fine film grain.`;
  }
  // 站立后入 POV（含被规则改回来的 liftedLeg POV）：女方正常站立弯腰、双脚落地不抬腿，镜头从身后略高处看臀和抽插点，不去拍脸。
  // 站立后入（背对镜头，由 liftedLeg POV 转成 standingRear）：镜头在男人背后看他的背、他的臀部与她的臀；缓慢深深插入肛门，末尾拔出并推近扩张肛门的特写。
  // 站立后入男 POV（真第一人称）：镜头就是他的眼睛，从底边伸出他自己的阴茎插入她的阴道；不再从男人背后看，不拍肛门。
  if (/strict first-person pov shot from [^.]{0,60}own eyes[\s\S]{0,260}standing rear-entry/i.test(t)) {
    return `[Camera] Strict handheld first-person POV from the standing man's own eyes at his eye level, 24mm lens, looking forward and slightly downward over her arched back at her raised bare buttocks; the viewer's own single thick dark shaft rises from the bottom-centre edge in the lower foreground and slides deep in and out of her wet pink vagina from behind at the centre-lower frame; her lowered head and shoulders are beyond in soft focus, her raised buttocks ripple against his hips; his own face, head, shoulders and torso never enter the frame; subtle breathing micro-shake and small jolts synced to each deep stroke, slow push-in toward the wet seal, shallow focus on the dark shaft and her stretched pink labia, warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/single continuous shot from directly behind the man's back[\s\S]{0,400}\bfacing away from the lens\b/i.test(t)) {
    return `[Camera] Handheld camera at hip height directly behind the naked man's back and slightly to one side, 28mm lens, looking forward along his body at the penetration point; his bare back, shoulder blades, waist and buttocks fill the near foreground with the back of his short-haired head above them, his face never visible; ahead of him she stays on her feet bent deeply forward with her feet apart, her raised round bare buttocks pushed back against his groin just beyond his hip; his thick shaft presses her small puckered anus and sinks slowly, deliberately, inch by inch, deeper and deeper until his hips sit flush and his whole length is buried; he holds for a beat, draws slowly back and drives in again in long deep unhurried strokes; in the final beat he pulls all the way out and the camera glides smoothly forward into an extreme close-up of her bare buttocks and her stretched, gaping, dilated anus filling the frame — the dark wet rim hanging wide open, pulsing and winking slowly, a bead of clear fluid at its edge; subtle handheld breathing synced to each slow stroke, shallow focus on the stretched anal ring and his slick shaft, no cut. Warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/single continuous strict side-profile shot, no cuts, camera perpendicular to their bodies at hip height/i.test(t)) {
    return `[Camera] Locked-off strict side-profile medium-wide two-shot at hip height, 35mm lens, camera exactly perpendicular to both bodies in bright even lighting; both nude bodies stay in clear side profile facing right — she stands bent forward at the waist with her buttocks pushed back, he stands directly behind her with his shaft visibly entering her wet vagina from behind at the center of the frame; a very slow straight push-in from medium-wide to a tight side close-up of their joined hips keeps his gliding shaft, her stretched wet labia and the glossy fluid clearly readable in the center of the frame; subtle breathing micro-shake synced to each deep stroke, both stay in profile, no cut. Warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (/single continuous side-on medium-wide shot, no cuts,/i.test(t)) {
    return `[Camera] Locked-off side-on medium-wide two-shot at hip height, 35mm lens, camera perpendicular to her body; she stays bent forward in profile on her one supporting foot, his arm hooked under her other thigh lifting that knee high and wide beside her hip, his shaft visibly entering her wet vagina from behind at the center of the frame; slow gentle push-in toward the joined hips keeping the raised thigh, her lips around his shaft and the penetration clearly visible, subtle handheld sway synced to each deep stroke, no cut. Warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  // 悬空抱起 carry：女 POV 低头看自己胸口与双腿之间的交合处；低机位从后面仰拍女人下垂的臀与交合处。
  if (/first-person pov from <picture 1>'s own eyes looking down/i.test(t)) {
    return `[Camera] First-person downward POV from her own eyes, 20mm wide lens looking down along her own bare bouncing breasts, belly and lifted spread thighs at the lower sides; her lifted thighs are held open by the man's two hands cupping the back of each thigh just above the knee, and at the lower centre her own wet pink labia are stretched around his single thick dark shaft sliding in and out of her wet vagina from behind and below in deep rapid strokes, clear fluid glistening on the dark shaft; gentle head-bob and breathing sway synced to each thrust, slow push-in on the wet junction, one shaft one man only, never a pale-pink shaft; warm practical side key, cool rim light, wet glossy highlights, fine film grain.`;
  }
  if (/extreme low-angle close-up from floor level behind <picture 1>/i.test(t)) {
    return `[Camera] Extreme low-angle close-up from floor level behind her, 24mm lens tilted upward at her low-hanging bare buttocks between her raised spread thighs; the man's two hands support the back of each thigh, his single thick dark shaft drives from below straight up into her wet pink vagina at the lower-centre frame, her stretched pink labia clinging around it with cream and clear fluid at the seal; slow gentle push-in with a controlled jolt on each hardest thrust, subtle breathing micro-shake, no cut; warm practical side key, cool rim light, glossy wet highlights, natural skin texture, fine film grain.`;
  }
  if (pov) {
    if (/pile-?driver/.test(t)) {
      return `[Camera] Locked first-person POV mounted at his hips looking steeply straight down from high above her, 28mm lens, subtle breathing micro-shake and a tiny slow jolt synchronized to each deliberate deep plunge; keep her folded body, her upturned face and the ONE vertically descending penis entering from top center fully in frame; no man's body, head, chest, arms or hands enter the frame and no second shaft appears. Warm practical key, cool rim light, glossy wet highlights on skin and fluid, fine film grain.`;
    }
    // 69 互口的两个第一人称镜头运镜完全不同，不能共用同一句口交运镜：
    // 男方 POV = 躺在下方仰视她跨坐在脸上被舔阴；女方 POV = 低头俯视自己双唇含住阴茎。
    const povCunnilingus = /\b(?:cunnilingus|eating her out|eats? her out|lick(?:s|ing)? (?:her|the) (?:wet |slick |glistening |sodden |swollen )*(?:vulva|pussy|clit\w*|cunt)|lap(?:s|ping)? (?:at )?(?:her|the) (?:wet )?(?:vulva|pussy|clit\w*)|tongue (?:lap(?:s|ping)?|lick(?:s|ing)?|flick(?:s|ing)?|swirl(?:s|ing)?|strok(?:es|ing)?|work(?:s|ing)?)\\b[\\s\\S]{0,40}\\b(?:vulva|pussy|clit\\w*|cunt|labia)|(?:grind|grinds|grinding|rock|rocks|rocking|hump(?:s|ing)?|rut(?:s|ting)?)\b[\s\S]{0,40}\b(?:against|on|over|onto) (?:his|the) (?:face|mouth|tongue|beard)|press(?:es|ed|ing)? (?:her |down )*(?:wet )?(?:vulva|pussy|cunt) (?:down )*(?:against|onto|on|over|into) (?:his|the) (?:face|mouth|tongue)|mouth (?:and tongue )?(?:pressed|sealed|glued|buried|latch\w*) (?:against |on |to )?(?:her )?(?:wet )?(?:vulva|pussy|cunt|clit))/i.test(t);
    const sixtyNineMalePov = /\b69\b/.test(t) && /looking straight up|lies (?:flat )?on his back[\s\S]{0,160}looking/.test(t);
    if (povCunnilingus || sixtyNineMalePov) {
      return `[Camera] Strict upturned POV from his own eyes beneath her, 24mm lens, slow push-in on her glistening wet vulva and rocking hips filling the upper frame, her gripping hands at the frame edges, his tongue lapping in rhythm; shallow focus on her slick flushed skin, swollen clit and glossy droplets; warm practical side key, cool rim light, wet highlights, natural skin texture.`;
    }
    if (oral) {
      return `[Camera] Strict downward POV along her own body, 24mm lens, slow push-in as her stretched lips slide down the thick shaft, her bare breasts filling the lower frame, saliva strands swaying; shallow focus on the slick shaft and her working mouth, warm practical side key, cool rim light, wet highlights glistening.`;
    }
    if (climax) {
      return `[Camera] Strict handheld POV, 24mm lens, breathing micro-shake escalating into firm jolts synchronized to every thrust, slow push-in as the body arches and trembles${heat} Shallow focus on her bouncing breasts, flushed face and the wet point of contact; ${light}`;
    }
    return `[Camera] Strict handheld POV with breathing micro-shake and small jolts synchronized to each thrust, 24mm shallow-focus lens on her face, lips, bouncing breasts and the wet junction; slow push-in as the pace deepens, her breath and wet skin sounds close to the lens.${heat} ${light}`;
  }

  if (climax) {
    return `[Camera] Rapid handheld push-in with a 5-8 degree Dutch tilt, tight reframing from her overwhelmed, ecstasy-flushed face down to the wet point of contact and back; controlled shake synced to the spasms, 85mm macro-style shallow focus, glossy wet highlights on tears, sweat and slick fluids. ${light}`;
  }

  if (oral && close) {
    return `[Camera] 85mm macro slow push-in on her stretched lips and the slick shaft sliding between them, subtle handheld micro-shake in rhythm with her head; warm side key, cool rim light glinting on saliva strands, droplets and engorged wet skin. ${light}`;
  }

  if (close && junction) {
    return `[Camera] 100mm macro extreme close-up locked on the wet point of contact: slow push-in synchronized to each stroke, razor-shallow depth of field on stretched glistening skin, droplets, slick fluids and muscle tension; cool rim light carving wet highlights, warm side key, controlled micro-shake on the hardest strokes. ${light}`;
  }

  if (close && face) {
    return `[Camera] Tight handheld close-up on her face with subtle breathing tremor and slow push-in; every micro-expression readable — knitted brows, fluttering half-closed eyes, parted lips, flushed sweat-sheened cheeks, tears and saliva catching a cool rim light against low-key warm practical fill. ${light}`;
  }

  if (low) {
    return `[Camera] Worm's-eye low-angle shot from near floor level tilted upward, 20mm wide lens, their bodies towering overhead with raw power; slow push-in, controlled handheld jolt on each hardest thrust, brief 4-6 degree Dutch tilt. ${light}`;
  }

  if (junction || oral) {
    const move = GENERIC_MOVES[index % GENERIC_MOVES.length];
    return `${move}${heat} ${light}`;
  }

  // 前戏 / 开场 / 非插入展示镜头：更电影化的推近、环绕与实用光源。
  if (index < 3) {
    return `[Camera] Slow handheld push-in from a slightly low angle with gentle parallax, subtle breathing sway, 40mm lens and shallow depth of field; motivated practical light shaping her silhouette with a cool rim light and soft specular sheen on skin. Fine film grain, tense intimate atmosphere.`;
  }
  const move = GENERIC_MOVES[(index + 2) % GENERIC_MOVES.length];
  return `${move} ${light}`;
}

function insertStyleBlock(out: string, coastal = false): string {
  if (out.includes(H3_CINEMA_MARKER)) return out;
  const block = coastal ? STYLE_BLOCK_COASTAL : STYLE_BLOCK;
  const soundAnchor = out.search(/\n\s*overall_soundscape\s*:/i);
  if (soundAnchor >= 0) return `${out.slice(0, soundAnchor)}\n\n${block}\n${out.slice(soundAnchor)}`;
  const musicAnchor = out.search(/\n\s*non_diegetic_music\s*:/i);
  if (musicAnchor >= 0) return `${out.slice(0, musicAnchor)}\n\n${block}\n${out.slice(musicAnchor)}`;
  return `${out.trimEnd()}\n\n${block}`;
}

function insertDualStyleBlock(out: string): string {
  if (out.includes(H3_DUAL_CINEMA_MARKER)) return out;
  // 锚点吃掉整个空行串，块后只保留规范的两换行，保证再次 sync 时逐字节幂等。
  const tailAnchor = out.match(/\n+\s*(?:overall_soundscape|non_diegetic_music)\s*:/i);
  if (tailAnchor && tailAnchor.index !== undefined) {
    const at = tailAnchor.index + (tailAnchor[0].length - tailAnchor[0].trimStart().length);
    const before = out.slice(0, tailAnchor.index).replace(/\n+$/, '');
    const from = out.slice(at);
    return `${before}\n\n${DUAL_STYLE_BLOCK}\n\n${from}`;
  }
  return `${out.trimEnd()}\n\n${DUAL_STYLE_BLOCK}`;
}

/** 双插强制主题已有逐镜精确机位/运镜/打光；摄影层只追加与其兼容的运镜与光感，
 *  绝不把侧面双插改成 POV、把 POV 改成第三人称或引入第二/第三根阴茎。 */
function dualGangCinematicDirectionForShot(text: string, index: number, total: number): string {
  // 机位只认「这一镜正文开头的摄影前缀」，不能用通用 isPov/isLowAngle/isCloseUp 去扫整段：
  // 双插每镜都带 CAST_LOCK（含 "In a POV shot the POV actor's own face…" 样板句）与 POSE_LOCK
  // （含 "looking up at" 等字样），通用正则会把这些第三人称/特写/低机位镜头全部误判成 POV，
  // 追加 "never switch to a third-person view" 与正文机位直接冲突（2026122842841716 成片 19 镜）。
  const s = text
    .replace(/^\s*\[Shot\s+\d+\][^\n]*\n?/i, '')
    .replace(/^\s*\[H3_[A-Z0-9_]+\]\s*/i, '')
    .trimStart()
    .toLowerCase();
  // 余波两镜都带 VOCAL "after the sex has ended"；特写版不含 "No man is present" 那句 base，
  // 所以还要看独有短语 "her tear-soaked face sobs"。
  const isAftermath = s.includes('alone in this shot') || s.includes('after the sex has ended') || s.includes('her tear-soaked face sobs');
  const mode = isAftermath
    ? (/^extreme macro close-up/.test(s) ? 'aftermath-close' : 'aftermath-normal')
    : /^(?:strict male first-person pov in the pile-driver position|rear-view over-the-back camera in the pile-driver position)/.test(s)
      ? 'pile'
      : /^strict male first-person pov (?:after the pile-driver creampie|in the pile-driver mouth-fuck position)/.test(s)
        ? 'afterPileThroat'
        : /^strict first-person pov shot from the named pov man/.test(s)
          ? 'pov'
          : /^low-angle first-person pov shot/.test(s)
            ? 'front'
            : /^extreme macro close-up/.test(s)
            ? 'close'
            : /^low-angle medium shot/.test(s)
              ? 'low'
              : /^third-person frontal medium-wide/.test(s)
                ? 'frontalView'
                : /^third-person frontal medium shot/.test(s)
                  ? 'front'
                : /^third-person medium shot from a three-quarter/.test(s) || /^strict 90-degree side-on profile medium shot/.test(s)
                  ? 'normal'
                  : 'opening';
  const light = LIGHT_NOTES[index % LIGHT_NOTES.length];
  const progress = total > 1 ? index / (total - 1) : 0;
  if (mode === 'pile') {
    // 单男打桩机：后视越过男人的背/臀与前伸的阴茎看向下方的她（单人主题同款）。
    return `[Camera] Strict single-man rear-view over-the-back POV as stated: the camera hovers low directly behind the man's bare heels and looks forward past his hips between his spread legs, 28mm lens with shallow focus; his bare back, shoulders and the back of his head rise toward the top edge, his bare buttocks and heavy hanging testicles sit in the centre foreground and both bare feet are planted flat at the lower left and lower right; his own single shaft angles downward from his crotch between his thighs into her, while her upturned breasts, flat belly and open-mouthed face are visible below him between his spread thighs. Exactly one man and one shaft exist in this shot. Subtle breathing micro-shake with a tiny slow jolt on every deliberate slow plunge, slow push-in toward the wet seal where the single shaft enters her. Warm practical key, cool rim light, glossy wet highlights and fine film grain.`;
  }
  if (mode === 'pov') {
    // 单根 POV（口交/深喉的纯主观镜）正文以 "Exactly one penis is visible" 收尾：
    // 摄影层若再写 “their two separate penises and the two stated holes readable”，
    // 就会逼模型在纯主观镜头里凭空补出第二根阴茎/第二个男人（2026122830529311 的 POV 错位镜）。
    if (s.includes('exactly one penis is visible')) {
      return `[Camera] Strict handheld POV from the stated POV man's own eyes only, 24-28mm lens with shallow focus, breathing micro-shake and small jolts synchronized to each thrust; slow push-in on the stated anatomy and action. Exactly one penis is visible in this shot — only the viewer's own shaft at the bottom-centre edge; his face, head, shoulders, torso and the other man stay outside the frame, and the view remains first-person for the whole take. Warm practical key, cool rim light, wet highlights and fine film grain.`;
    }
    return `[Camera] Strict handheld POV from the stated POV man's own eyes only, 24-28mm lens with shallow focus, breathing micro-shake and small jolts synchronized to each thrust; slow push-in on the stated anatomy and action while keeping the named cast, their two separate penises and the two stated holes readable; his own face and torso stay behind the camera and the view remains first-person for the whole take. Warm practical key, cool rim light, wet highlights and fine film grain.`;
  }
  if (mode === 'afterPileThroat') {
    // 单男打桩机内射后的深喉 POV：正文已写完整，只追加兼容的 POV 运镜，绝不提第二人。
    return `[Camera] Strict single-man first-person POV, 24-28mm lens with shallow focus, breathing micro-shake and small jolts synchronized to each of his hard thrusts; slow push-in on her upturned tear-streaked face at the centre of frame as the viewer's own single semen-slick shaft descends from the top-centre edge straight down deep into her mouth and throat as she lies on her back beneath him in the piledriver position. Exactly one penis and one man exist in this shot; his face, head, shoulders and torso stay behind the camera and no second man ever enters the frame. Warm practical key, cool rim light, wet glossy highlights on skin and fluid, fine film grain.`;
  }
  if (mode === 'frontalView') {
    // 正面骑乘双插（cowgirlDp frontView）：第三人称正面机位，女面朝镜头坐直骑乘，仰躺男头朝镜头，后男直跪背后。
    return `[Camera] Low frontal three-quarter medium-wide full-body shot facing the woman directly, 28mm lens at about her seated chest height, tilted slightly upward; keep all three bodies in frame: the woman upright in cowgirl facing the camera, her face and breasts readable, her spread knees and hips centred, the lying man's head toward the camera at the bottom, and the kneeling man upright directly behind her back with both hips visible; keep both stated penetration points sharp and unobstructed; gentle handheld breathing, slow controlled push-in, subtle jolt on each bounce; warm practical key, cool rim light, wet glossy highlights, fine film grain. ${light}`;
  }
  if (mode === 'front') {
    return `[Camera] Low-angle first-person POV at floor level on the rear-right side behind the lying man's hip, 24mm lens tilted upward toward the three nude bodies, gentle handheld breathing timed to her bouncing and a slow steady push-in; keep her upright arched back, bouncing round buttocks, both men's hips and both stated penetration points readable and unobstructed in the same frame — the front shaft rising straight up from below into her wet pink VAGINA and the rear shaft entering from behind into her tight ANUS. ${light}`;
  }
  if (mode === 'close') {
    return `[Camera] 100mm macro slow push-in locked on the stated close-up details, razor-shallow depth of field on stretched wet skin, distinct shaft colours and glossy fluid, tiny controlled handheld micro-shake timed to the strokes; warm practical key with cool rim light, fine film grain. ${light}`;
  }
  if (mode === 'low') {
    return `[Camera] Low three-quarter angle at the stated low vantage, 24mm lens, slight controlled handheld sway timed to each thrust, slow push-in while keeping all three performers and both stated penetration points anatomically readable and unobstructed; warm practical key, cool rim light, wet highlights, fine film grain.`;
  }
  if (mode === 'normal') {
    const tilt = progress > 0.72 ? ' Hold the push-in steady through the final beats.' : progress > 0.4 ? ' Steady handheld sway rides the rhythm of each stroke.' : ' Smooth controlled glide with a slow push-in establishes the tableau.';
    return `[Camera] Preserve the stated third-person camera angle, three-person staging and full-body readability; slow controlled push-in with subtle thrust-synced handheld breathing, shallow depth of field keeping both stated penetration points sharp and unobstructed.${tilt} ${light}`;
  }
  if (mode === 'aftermath-normal') {
    return `[Camera] Preserve this aftermath shot's stated framing and steady slow push-in on <Picture 1> alone on the surface: locked shot, gentle handheld breathing, shallow depth of field on her tear-streaked face, heaving chest, spread trembling thighs and the fluid between them; warm practical key with cool rim light on tears and wet skin, fine film grain. Nobody else enters the frame.`;
  }
  if (mode === 'aftermath-close') {
    return `[Camera] 100mm macro slow push-in on <Picture 1>'s spread trembling thighs and the thick white fluid oozing between them, her sobbing face soft in the upper background; razor-shallow depth of field, gentle handheld breathing, warm practical key with cool rim light on glossy wet highlights, fine film grain. Nobody else enters the frame.`;
  }
  // opening（开场 3 镜：逃跑/被抓/威胁掌掴/掐到失力/抱起/扒衣）——衣着完整的剧情戏，不含插入。
  return `[Camera] Follow this opening shot's own stated framing and camera move with a slow controlled push-in and subtle handheld breathing; keep every performer's face, hands and body language sharp and readable, shallow depth of field on the key action, natural motion; warm practical key with cool rim light, fine film grain.`;
}

/**
 * 给 H3 成片提示词统一加电影摄影升级层。
 * 仅对含 H3 结构且包含成人/情色内容的提示词生效；幂等。
 */
export function upgradeH3Cinematography(input: string, options?: { lightSafe?: boolean }): string {
  const raw = String(input || '');
  if (!raw || raw.includes(H3_CINEMA_MARKER) || raw.includes(H3_DUAL_CINEMA_MARKER)) return raw;
  if (raw.includes(H3_LIGHT_CINEMA_MARKER)) return raw;
  const dualGang = raw.includes('[H3_DUAL_GANG_STAGE_V2]');
  if (options?.lightSafe) return upgradeH3LightCinematography(raw);
  if (!H3_STRUCTURE_RE.test(raw) || !ADULT_RE.test(raw)) return raw;

  const lines = raw.split('\n');
  const starts: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\[Shot\s+\d+\]/.test(lines[i])) starts.push(i);
  }
  if (starts.length === 0) return dualGang ? insertDualStyleBlock(raw) : insertStyleBlock(raw, SEASIDE_RE.test(raw));

  const total = starts.length;
  for (let k = 0; k < starts.length; k++) {
    const start = starts[k];
    let end = k + 1 < starts.length ? starts[k + 1] : lines.length;
    // 后续结构段（声音/音乐/摘要）不属于当前镜头，遇到就截断。
    for (let j = start + 1; j < end; j++) {
      if (/^\s*(?:overall_soundscape|non_diegetic_music|summary|retention_analysis|subject_definitions|detailed_description)\s*[:：]/i.test(lines[j])
        || /^\s*(?:Action continuity note\b|\[H3_[A-Z0-9_]+\])/i.test(lines[j])
        || lines[j].includes(H3_CINEMA_MARKER)) {
        end = j;
        break;
      }
    }
    // 该镜头块最后一个非空行（强制主题：时间戳头行 + 正文；其它格式：头行内联正文）。
    let target = start;
    for (let j = start; j < end; j++) {
      if (lines[j].trim().length > 0) target = j;
    }
    const blockText = lines.slice(start, end).join('\n');
    if (!blockText.trim()) continue;
    let dir = dualGang
      ? dualGangCinematicDirectionForShot(blockText, k, total)
      : cinematicDirectionForShot(blockText, k, total);
    if (!dualGang && SEASIDE_RE.test(blockText)) dir = coastalCamera(dir);
    lines[target] = `${lines[target].trimEnd()} ${dir}`;
  }
  let out = lines.join('\n');
  out = out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  return dualGang ? insertDualStyleBlock(out) : insertStyleBlock(out, SEASIDE_RE.test(raw) || SEASIDE_RE.test(out));
}
