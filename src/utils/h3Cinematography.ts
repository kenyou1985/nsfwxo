/**
 * H3 成片摄影升级 V2（5173 端口 H3 视频提示词统一增强层）。
 *
 * 目标：在不改姿势、场景、人物、台词与时长约束的前提下，把“像静态写真”的镜头
 * 升级为有 POV 沉浸、运镜节奏、景别对比、荷兰角/低角度/过肩/前景遮挡与低照度湿润反光的
 * 成人电影镜头语言。规则为纯文本、确定性、幂等；已带标记的提示词不会重复叠加。
 */

export const H3_CINEMA_MARKER = '[H3_CINEMA_V2]';

const ADULT_RE = /\b(?:penis|cock|shaft|glans|vagina|pussy|vulva|labia|clit|clitoris|nipples?|breasts?|nude|naked|nudity|sex|sexual|penetrat\w*|thrust\w*|fuck\w*|blowjob|fellatio|oral|ejaculat\w*|orgasm\w*|semen|cumshot|creampie|anal|intercourse|fingering|finger-fuck\w*|swallow\w*|masturbat\w*)\b|性交|插入|抽动|阴茎|阴道|阴蒂|裸体|裸露|呻吟|高潮|射精|精液|口交|后入|肉棒|小穴|乳房|乳头|淫荡|做爱|舔阴/i;

const H3_STRUCTURE_RE = /detailed_description\s*:|subject_definitions\s*:|retention_analysis\s*:|overall_soundscape\s*:|(?:^|\n)\s*\[Shot\s+\d+\]/;

const STYLE_BLOCK = `${H3_CINEMA_MARKER} Cinematography direction for the whole sequence — shoot every shot like a high-budget explicit adult film, never a static photo session. Keep each shot's existing pose, location, cast, clothing state, timing and spoken lines unchanged, and upgrade only HOW it is photographed:
(1) Immersion & point of view: strict first-person POV puts the lens at the character's own eyes with handheld breathing micro-shake and small jolts synchronized to every thrust; over-the-shoulder framing looks past one person's shoulder or neck to the other's face and body; worm's-eye low angles shoot from floor or bed level tilting upward with an 18-24mm wide lens so the bodies tower with raw force; high angles look down to stress exposure and vulnerability.
(2) Shot sizes & detail: use extreme close-ups on the point of penetration, on oral contact, and on fingers — macro lens, razor focus on stretched wet skin, fluids, saliva strands, sweat beads, muscle tension and rim-lit highlights. Across consecutive shots alternate between tight face close-ups (knitted brows, parted lips, hazy unfocused eyes, flushed wet cheeks, ecstatic or overwhelmed expressions) and extreme close-ups of the wet point of contact, so no two neighboring shots repeat the same framing.
(3) Camera motion: slow dolly push-in toward faces or the wet junction to build pressure; handheld tracking that follows the push-and-pull rhythm of the hips; a slow half-orbit arc around the couple; controlled intense handheld shake on the hardest beats without mush or motion blur — keep subjects readable. A tilt or quick reframe may move from face to junction only where the shot permits a cut; shots marked no-cuts / one continuous stay single unbroken takes.
(4) Angles & composition: Dutch tilt of 4-10 degrees during overwhelming or peak-intensity beats; dirty foreground framing through his forearm, her hair, a lifted thigh, a doorframe or a shoulder lightly occluding the frame edges for voyeuristic realism without hiding the action.
(5) Light & texture: low-key dim ambient with motivated practical sources (bedside lamp, bar neon, hallway bulb, TV glow, window spill) as the warm key; a cool rim/back light outlines muscles, hips and sweat-slick shoulders; a localized pool of light falls on faces and the wet junction; deliberately glossy specular wet highlights on skin, sweat, saliva and fluids so everything looks damp and glistening; shallow depth of field, fine film grain, natural realistic anatomy and fluid physics, high dynamic range.
Rhythm across the timeline: open with slower push-ins and establishing frames, escalate camera energy, tighter lenses and stronger tilt/handheld drive as the action intensifies, and end on the most intimate close-up of faces and release. No subtitles, captions, logos or watermarks.`;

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
(5) Light & texture: motivated practical light (window spill, bedside lamp, pool reflection, neon sign or candlelight) as the warm key; a cool rim light outlining her hair, shoulders and curves; soft specular sheen on healthy skin and satin fabric; shallow depth of field and fine film grain.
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

  if (pov) {
    if (oral) {
      return `[Camera] Strict handheld POV with micro-shake synced to her bobbing rhythm and his shallow breathing, slow push-in as he pushes deeper; 24mm lens, shallow focus on her watering eyes and stretched lips; warm practical side key, cool rim light, saliva strands glistening.`;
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

function insertStyleBlock(out: string): string {
  if (out.includes(H3_CINEMA_MARKER)) return out;
  const soundAnchor = out.search(/\n\s*overall_soundscape\s*:/i);
  if (soundAnchor >= 0) return `${out.slice(0, soundAnchor)}\n\n${STYLE_BLOCK}\n${out.slice(soundAnchor)}`;
  const musicAnchor = out.search(/\n\s*non_diegetic_music\s*:/i);
  if (musicAnchor >= 0) return `${out.slice(0, musicAnchor)}\n\n${STYLE_BLOCK}\n${out.slice(musicAnchor)}`;
  return `${out.trimEnd()}\n\n${STYLE_BLOCK}`;
}

/**
 * 给 H3 成片提示词统一加电影摄影升级层。
 * 仅对含 H3 结构且包含成人/情色内容的提示词生效；幂等。
 */
export function upgradeH3Cinematography(input: string, options?: { lightSafe?: boolean }): string {
  const raw = String(input || '');
  if (!raw || raw.includes(H3_CINEMA_MARKER)) return raw;
  if (raw.includes(H3_LIGHT_CINEMA_MARKER)) return raw;
  if (options?.lightSafe) return upgradeH3LightCinematography(raw);
  if (!H3_STRUCTURE_RE.test(raw) || !ADULT_RE.test(raw)) return raw;

  const lines = raw.split('\n');
  const starts: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\[Shot\s+\d+\]/.test(lines[i])) starts.push(i);
  }
  if (starts.length === 0) return insertStyleBlock(raw);

  const total = starts.length;
  for (let k = 0; k < starts.length; k++) {
    const start = starts[k];
    let end = k + 1 < starts.length ? starts[k + 1] : lines.length;
    // 后续结构段（声音/音乐/摘要）不属于当前镜头，遇到就截断。
    for (let j = start + 1; j < end; j++) {
      if (/^\s*(?:overall_soundscape|non_diegetic_music|summary|retention_analysis|subject_definitions|detailed_description)\s*[:：]/i.test(lines[j]) || lines[j].includes(H3_CINEMA_MARKER)) {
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
    const dir = cinematicDirectionForShot(blockText, k, total);
    lines[target] = `${lines[target].trimEnd()} ${dir}`;
  }
  let out = lines.join('\n');
  out = out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  return insertStyleBlock(out);
}
