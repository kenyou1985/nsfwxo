/**
 * Duration-aware English shot builder for theme H3 prompts.
 *
 * Duration is the source of truth for the shot count:
 *   15s → 6 shots, 30s → 9, 60s → 9, 120s → 20, 180s → 30.
 *
 * For themes that feature a man and a woman, every penetration shot is rebuilt
 * from an explicit position program so that a 9-shot prompt never repeats the
 * same insertion position three times and a 180s prompt uses 24 distinct
 * positions. Non-partner themes keep their original translated shots and get
 * category-appropriate middle extensions for 120s / 180s.
 *
 * Dialogues (<d>...</d>) from the source beats are preserved once and attached
 * to the generated slots; the overall_soundscape rule in the caller still
 * asks every <d> line to be spoken exactly once.
 */
import { normalizeEnglishBeat } from './themeH3English';
import { buildForcedNarrative, isForcedTheme } from './themeForcedEnglish';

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

const SHOT_COUNT: Record<ThemeDuration, number> = { 15: 6, 30: 9, 60: 9, 120: 20, 180: 30 };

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

  const lastRaw = rawPrompts[rawPrompts.length - 1] || '';
  const endKind = finishType(lastRaw);
  const forced = meta.forced;
  const multi = meta.multi;
  const sm = meta.sm;
  const women = 'both adults are completely nude';
  const man = actorFor(forced, multi);

  const descriptors: Array<{ text: string }> = [];
  let posIndex = 0;
  const nextPosition = (slot: number): string => {
    const pos = positions[posIndex % positions.length];
    posIndex += 1;
    const cam = cameraAt(slot);
    const rhythm = RHYTHMS[(seed + slot) % RHYTHMS.length];
    const reaction = REACTIONS[(seed + slot * 3) % REACTIONS.length];
    const control = forced
      ? `${man} keeps her pinned in place and sets the pace with rough, claiming thrusts; <Picture 1> whimpers and struggles beneath him, her eyes wet, her body betraying her with shivers.`
      : '';
    const extraMen = multi
      ? ` Another adult man stays close, watching and stroking himself while waiting for his turn with her.`
      : '';
    const bdsm = sm
      ? ` Her collar and wrist cuffs remain in place, and he keeps a firm hold on her while she submits to the sensation.`
      : '';
    return `${cam}, explicit hardcore penetration, ${women}: ${pos.text} ${rhythm} ${control || reaction} ${extraMen} ${bdsm} Sweat glistens on their skin under the same lighting as Shot 1; realistic bodies, natural motion, locked-off cinematic camera.`;
  };

  const undress = (): string => {
    if (forced) {
      const plural = multi ? 'they rip the remaining clothes from her body' : 'he rips the remaining clothes from her body';
      return `Medium shot, ${plural} until she is completely nude; ${man} forces her down and holds her wrists above her head, his free hand roaming over her breasts and inner thigh as she twists and cries out. ${multi ? 'The other men close in around her.' : ''}`;
    }
    if (sm) {
      return `Medium shot: ${man} unfastens her remaining outfit and removes it slowly, leaving her completely nude except for her collar and cuffs; he makes her kneel and runs his hands over her breasts, hips and thighs, taking his time.`;
    }
    return `Medium shot: ${man} pulls away the last of <Picture 1>'s clothes, leaving her completely nude; he grips her hips and presses his body against hers, his hands exploring her breasts and inner thighs as she sighs and leans into him.`;
  };

  const oral = (): string => {
    if (forced) {
      return `Close-up, explicit oral sex: ${multi ? 'one of the men' : man} grips <Picture 1>'s hair and feeds his erect penis between her lips, forcing her to take more of his cock; she gags and looks up with tearful eyes while another man strokes himself beside her.`;
    }
    return `Close-up, explicit oral sex: <Picture 1> kneels between his legs and takes his thick, erect penis into her mouth, swirling her tongue around the glans before bobbing her head down his shaft, looking up at him with watering eyes while he strokes her hair.`;
  };

  const climax = (): string => {
    if (forced) {
      return `Close-up: <Picture 1>'s body arches violently as an unwanted orgasm overtakes her; her mouth falls open in a broken cry, her thighs clench and tremble around his pistoning cock, tears sliding down her flushed cheek while he refuses to slow down.`;
    }
    return `Close-up: <Picture 1> reaches her peak and cries out, back arching, nails digging in as waves of climax make her body clench and shudder around his penis; he holds her steady and keeps moving through every spasm until she collapses, gasping.`;
  };

  const finish = (): string => {
    const ahead = 'In the final explicit cumshot, ';
    const after = forced
      ? ` <Picture 1> is left trembling and marked, struggling to catch her breath.`
      : ` <Picture 1> shivers and tries to catch her breath as the camera slows and holds on the aftermath.`;
    return `${ahead}${finishSentence(endKind, forced, multi)}${after}`;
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

/** Non-partner themes (solo / lesbian / creature): keep original translated beats for 15/30/60; extend middle for 120/180. */
function buildExtendedStatic(rawPrompts: string[], duration: ThemeDuration, bank: string[], seedKey: string): string[] {
  const total = SHOT_COUNT[duration];
  const staticLines = rawPrompts.map(normalizeEnglishBeat);
  if (staticLines.length >= total) return staticLines.slice(0, total);
  if (staticLines.length < 2) return staticLines;
  const tailCount = Math.min(2, staticLines.length - 1);
  const head = staticLines.slice(0, staticLines.length - tailCount);
  const tail = staticLines.slice(staticLines.length - tailCount);
  const need = total - staticLines.length;
  const shuffled = seededShuffle(bank, hashString(seedKey));
  const ext: string[] = [];
  for (let i = 0; i < need; i++) ext.push(shuffled[i % shuffled.length]);
  return [...head, ...ext, ...tail];
}

export type EnglishSequenceMode = 'forced-narrative' | 'partner-positions' | 'extended-static';

export interface BuildEnglishSequenceArgs {
  theme: SequenceTheme;
  rawPrompts: string[];
  duration: ThemeDuration;
  isLesbian: boolean;
  isSolo: boolean;
  isAlien: boolean;
  needMale: boolean;
}

export interface EnglishSequenceResult {
  lines: string[];
  mode: EnglishSequenceMode;
  totalShots: number;
}

export function buildEnglishDurationSequence(args: BuildEnglishSequenceArgs): EnglishSequenceResult {
  const { theme, rawPrompts, duration, isLesbian, isSolo, isAlien, needMale } = args;
  const totalShots = SHOT_COUNT[duration];
  const isPartner = needMale && !isLesbian && !isSolo && !isAlien;
  if (isPartner) {
    if (isForcedTheme(theme, rawPrompts)) {
      const lines = buildForcedNarrative({ theme, rawPrompts, duration });
      return { lines: lines.slice(0, totalShots), mode: 'forced-narrative', totalShots };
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
  const lines = buildExtendedStatic(rawPrompts, duration, bank, `${theme.id}|${duration}|${isLesbian ? 'l' : isAlien ? 'a' : 's'}`);
  return { lines: lines.slice(0, totalShots), mode: 'extended-static', totalShots };
}

export function englishShotCount(duration: ThemeDuration): number {
  return SHOT_COUNT[duration];
}
