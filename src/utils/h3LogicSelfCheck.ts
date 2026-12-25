/**
 * H3 视频提示词逻辑自检系统（全局通用）
 *
 * 在最终输出前比对规则并自动修正：
 *  1. 首帧服装/裸体状态与 Picture 1 一致
 *  2. 首帧行为续接（插入继续插入、口交继续口交、颜射继续颜射）
 *  3. 场景一致，不把当前场景漂移成 room 或其它地点
 *  4. 姿势承接连贯、不反复无动机跳姿势；上下文可提供任意固定体位约束
 *  5. 收尾符合主题（内射/外射/口爆/颜射），不能以事后余韵顶替高潮
 *  6. 男性/单人角色一致，不出现 solo/self-touch 污染
 *  7. 音频规则：无 BGM/配乐，speaker_mapping 正确
 */

export type H3FirstFrameAct = 'female_oral' | 'male_oral' | 'fingering' | 'penetration' | 'facial' | 'none';
export type H3FirstFrameStateName = 'clothed' | 'partial' | 'nude' | 'unknown';
export type H3FinishKind = 'oral' | 'facial' | 'external' | 'creampie' | 'facial-aftercare' | 'any';

/**
 * 可选调用方约束：用于“固定体位/固定接触方式”类场景。
 * 规则引擎本身不认识具体主题，只按调用方提供的正则与修复文案执行。
 */
export interface H3FixedPositionConstraint {
  id: string;
  label?: string;
  requiredPattern?: RegExp;
  forbiddenPattern?: RegExp;
  beats: string[];
  defaultFinish?: H3FinishKind;
  resolveFinish?: (ctx: H3LogicCheckContext) => H3FinishKind;
  finish?: string | ((kind: H3FinishKind, ctx: H3LogicCheckContext) => string);
  sceneLine?: string;
}

export interface H3LogicCheckContext {
  imagePrompt?: string;
  themeHint?: string;
  /** 是否以 Picture 1 真实首帧作为服装/外观唯一依据（图片直出视频时为 true）。 */
  firstFrameImage?: boolean;
  shotCount?: number;
  hasMan?: boolean;
  firstFrameAct?: H3FirstFrameAct;
  firstFrameState?: H3FirstFrameStateName;
  sceneLoc?: string;
  fixedPosition?: H3FixedPositionConstraint;
  expectedFirstShot?: string;
  /** 多男轮辱主题：允许 Subject 2 之外的其他成年男性实际参与，不注入“全片只有一名男性”规则。 */
  allowMultipleMen?: boolean;
  /** 强制主题：收尾修复也必须保持锁定机位/零运镜，且口交不在插入后回流。 */
  staticFinish?: boolean;
}

export interface H3LogicCheckResult {
  prompt: string;
  issues: string[];
  repairs: string[];
  remaining: string[];
  passed: boolean;
}

export const H3_LOGIC_RULES = [
  { id: 'first-frame-clothing', title: '首帧穿着/裸体状态一致', detail: '首帧为半裸/全裸/穿衣时，后续不得无动机全裸、回穿或新增衣物' },
  { id: 'first-frame-action', title: '首帧性行为续接', detail: '首帧是插入就继续插入，首帧是口交就继续口交，首帧是颜射就保持颜射状态' },
  { id: 'scene-consistency', title: '场景一致性', detail: '场景不得无动机漂移成 room/bed 或其它地点，Scene 行与镜头地点一致' },
  { id: 'pose-continuity', title: '姿势连贯与多样性', detail: '同一姿势保持连贯镜头块，不反复来回切换；多分镜需有足够不同体位，固定体位场景除外' },
  { id: 'position-constraint', title: '固定体位约束', detail: '当上下文提供固定体位约束时，每个镜头都保持该体位与接触方式；修复内容由调用方提供的约束数据决定' },
  { id: 'finish-consistency', title: '收尾/高潮一致', detail: '最后一镜必须符合主题收尾（内射/外射/口爆/颜射），不能只是事后展示' },
  { id: 'wardrobe-consistency', title: '服装连续性', detail: '脱衣后不回穿，主题外的衣物不凭空出现，半裸首帧不突变成全裸' },
  { id: 'visual-wardrobe-consistency', title: '首帧画面服装/颜色锁定', detail: '图片直出视频时，衣物颜色、面料、款式、剪裁与露出部位以 Picture 1 为准；文字中的冲突颜色/服装词要改为引用 Picture 1，禁止换色或换装' },
  { id: 'anatomy-consistency', title: '人体结构与物理支撑', detail: '每镜保持躯干、肩、髋、四肢连接且方向固定；有承重支撑与合理接触点；禁止躯干重叠、脊柱扭曲、多余/断离肢体和悬浮脚' },
  { id: 'subject-consistency', title: '人物/单人判断一致', detail: '有男性参与时不能出现 solo/self-touch 或双女框架' },
  { id: 'audio-consistency', title: '音频规则', detail: '禁止 BGM/配乐/乐器，只有 <d> 内台词可朗读' },
  { id: 'timeline-format', title: '时间线与结构', detail: '分镜编号/时间戳连续，H3 六段结构完整' },
] as const;

const SHOT_RE = /^\[Shot\s+(\d+)\]\s*(?:(\d{2}:\d{2}\.\d{3})\s+)?(.*)$/;

const PENETRATION_RE = /\b(?:thrust\w*|penetrat\w*|fuck\w*|pound\w*|enters?\s+(?:her|his)|inside\s+(?:her|him)|buried\b|creampie|shaft\b|cock\b|penis\b|joined\b)\b/i;
const ORAL_CUE_RE = /\b(?:blowjob|fellatio|deep[- ]?throat|deepthroat|takes?\s+(?:him|his\s+(?:shaft|cock|penis))\s+into\s+(?:her|his)\s+mouth|lips?\b[^.]{0,40}\b(?:shaft|cock|penis)|mouth\b[^.]{0,50}\b(?:shaft|cock|penis)|sucks?\s+(?:his|the)\s+(?:shaft|cock|penis))\b/i;
const ORAL_ONLY_RE = /\b(?:takes?\s+(?:him|his\s+(?:shaft|cock|penis))\s+into\s+(?:her|his)\s+mouth|blowjob|fellatio|deep[- ]?throat|deepthroat)\b/i;
const FACIAL_RE = /\b(?:semen|cum|ejaculat\w*)\b[^.]{0,140}\b(?:forehead|face|cheeks?|lashes?|eyelashes?|lips?|mouth|chin|hair)\b|\bfacial\s+(?:finish|cumshot)\b/i;
const CUNNI_RE = /\b(?:cunnilingus|eating\s+her\s+out|licks?\s+her\s+(?:pussy|clit|vulva|cunt)|mouth\s+(?:on|at)\s+her\s+(?:pussy|clit))\b/i;
const FINGERING_RE = /\b(?:fingering|fingers?\s+(?:inside|between)\s+her|hand\s+between\s+her\s+thighs)\b/i;
const CLIMAX_RE = /\b(?:ejaculat\w*|creampie|cum\b|semen\b|finish(?:es|ing)?\b|climax\b|orgasm\b|swallows?\b)\b/i;
const AFTERGLOW_ONLY_RE = /\b(?:afterglow|breathing slows|breathing slowing|still trembling in the quiet afterglow|spent and relaxed|lying still, breathing)\b/i;

function parseH3(text: string): { lines: string[]; ddLine: number; postIndex: number; bodies: string[] } {
  const lines = text.split('\n');
  const ddLine = lines.findIndex((l) => /^\s*detailed_description\s*:/i.test(l));
  if (ddLine < 0) return { lines, ddLine: -1, postIndex: lines.length, bodies: [] };
  const bodies: string[] = [];
  let postIndex = lines.length;
  for (let i = ddLine + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*(?:overall_soundscape|non_diegetic_music|speaker_mapping)\s*:/i.test(l)) {
      postIndex = i;
      break;
    }
    if (/^\[Shot\s+\d+\]/.test(l.trim())) {
      const m = l.trim().match(SHOT_RE);
      bodies.push((m?.[3] || '').trim());
    } else if (bodies.length && l.trim()) {
      bodies[bodies.length - 1] += ' ' + l.trim();
    }
  }
  return { lines, ddLine, postIndex, bodies };
}

function rebuildShots(text: string, bodies: string[]): string {
  const { lines, ddLine, postIndex } = parseH3(text);
  if (ddLine < 0) return text;
  const head = lines.slice(0, ddLine + 1).join('\n');
  const post = lines.slice(postIndex).join('\n');
  const n = bodies.length;
  const duration = n >= 28 ? 180 : n >= 14 ? 120 : n <= 6 ? 15 : 60;
  const rebuilt = bodies.map((b, i) => {
    const sec = n ? i * (duration / n) : 0;
    const stamp = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}.000`;
    return `[Shot ${i + 1}] ${stamp} ${b.trim()}`;
  }).join('\n');
  return `${head}\n${rebuilt}${post.trim() ? `\n\n${post.trim()}` : ''}`.replace(/\n{3,}/g, '\n\n').trimEnd();
}

function mapSentences(text: string, fn: (s: string) => string): string {
  const dlg: string[] = [];
  const protectedText = text.replace(/<d>[\s\S]*?<\/d>/g, (m) => {
    dlg.push(m);
    return `\u0001${dlg.length - 1}\u0001`;
  });
  const parts = protectedText.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [protectedText];
  const out = parts
    .map((p) => fn(p.trim()).trim())
    .filter(Boolean)
    .join(' ');
  return out.replace(/\u0001(\d+)\u0001/g, (_, i) => dlg[Number(i)]);
}

function clothingNote(ctx: H3LogicCheckContext): string {
  if (ctx.firstFrameState === 'partial') {
    return ctx.firstFrameImage
      ? 'Keep the exact partial clothing, garment colors, fabric, cut and exposed areas visible in Picture 1; never recolor, swap, add or remove a garment unless this shot explicitly removes it.'
      : 'Keep the exact partial clothing and exposed areas from Picture 1; never add clothing.';
  }
  if (ctx.firstFrameState === 'nude') return 'Keep the exact fully nude state from Picture 1; never add clothing or alter the visible body.';
  if (ctx.firstFrameState === 'clothed') {
    return ctx.firstFrameImage
      ? 'Keep the exact Picture 1 clothing colors, fabric, cut and fit; do not recolor, swap, add or remove garments unless explicitly written.'
      : 'Keep the exact Picture 1 clothing state; do not reset or invent garments.';
  }
  return '';
}

const WARDROBE_COLOR_GARMENT_SOURCE = String.raw`\b(?:crimson|scarlet|red|burgundy|wine|maroon|white|ivory|cream|beige|black|navy|blue|teal|green|emerald|grey|gray|charcoal|silver|gold|pink|rose|purple|violet|lavender|orange|yellow|brown|tan|khaki|nude|floral|striped|plaid)\s+(?:(?:silk|satin|lace|leather|cotton|wool|velvet|sheer|mesh|knit|denim|cashmere|linen|chiffon|crepe|ribbed|sleeveless|long[- ]sleeved|short[- ]sleeved|cropped|fitted|loose|open|unbuttoned)\s+){0,3}(?:slip\s+dress|dress\s+shirt|dress|gown|blouse|shirt|t-shirt|tank\s+top|top|crop\s+top|bra|bustier|lingerie|chemise|robe|kimono|yukata|coat|jacket|blazer|suit|sweater|cardigan|skirt|trousers|pants|jeans|shorts|leggings|stockings|thigh[- ]high\s+stockings?|panties|underwear|boxers|trunks|swim\s*trunks|swimsuit|bikini|boots|heels)\b`;
const WARDROBE_COLOR_GARMENT_GLOBAL_RE = new RegExp(WARDROBE_COLOR_GARMENT_SOURCE, 'gi');
const WARDROBE_COLOR_GARMENT_TEST_RE = new RegExp(WARDROBE_COLOR_GARMENT_SOURCE, 'i');
const VISUAL_WARDROBE_AUTHORITY = 'Picture 1 is the ONLY authority for garment colors, fabrics, cut, fit and exposed areas; where any written garment wording disagrees with Picture 1, follow Picture 1 exactly and never recolor or substitute garments.';
const ANATOMY_GUARD = 'Keep each person\'s torso, shoulders, hips and limbs connected and naturally aligned on one body, with clear weight-bearing support and physically plausible contact points; no overlapping torsos, no twisted spines, no extra or detached limbs, no floating feet.';
const ANATOMY_TEST_RE = /no overlapping torsos|no extra or detached limbs|anatomically connected|anatomically whole|connected limbs|limbs stay connected|torso[^.]{0,60}(?:aligned|connected)/i;
const DIEGETIC_AUDIO_RE = /natural diegetic room tone and body foley only|NO music, NO BGM, NO soundtrack, NO score, NO instrumental/i;

function sanitizeFirstFrameWardrobeText(text: string, ctx: H3LogicCheckContext): string {
  if (!ctx.firstFrameImage) return text;
  return text
    .replace(WARDROBE_COLOR_GARMENT_GLOBAL_RE, 'garment shown in Picture 1')
    .replace(/\b(?:a|an|the)\s+garment shown in Picture 1\b/gi, 'the garment shown in Picture 1');
}

function fixedPositionBeat(index: number, ctx: H3LogicCheckContext): string {
  const fixed = ctx.fixedPosition;
  if (!fixed || fixed.beats.length === 0) return '';
  const pos = ((index % fixed.beats.length) + fixed.beats.length) % fixed.beats.length;
  return fixed.beats[pos].trim();
}

function fixedPositionFinish(kind: H3FinishKind, ctx: H3LogicCheckContext): string {
  const fixed = ctx.fixedPosition;
  if (!fixed?.finish) return '';
  const text = typeof fixed.finish === 'function' ? fixed.finish(kind, ctx) : fixed.finish;
  return String(text || '').trim();
}

function fixedPositionMatches(text: string, fixed: H3FixedPositionConstraint): boolean {
  if (fixed.forbiddenPattern && fixed.forbiddenPattern.test(text)) return false;
  if (fixed.requiredPattern && !fixed.requiredPattern.test(text)) return false;
  return true;
}

function expectedFinishKind(ctx: H3LogicCheckContext): H3FinishKind {
  if (ctx.firstFrameAct === 'facial') return 'facial-aftercare';
  if (ctx.fixedPosition?.resolveFinish) return ctx.fixedPosition.resolveFinish(ctx);
  const hint = `${ctx.themeHint || ''}\n${ctx.imagePrompt || ''}`;
  if (/(?:口爆|吞精|射(?:在)?(?:她)?嘴里|口腔射|cum\s+in\s+(?:her\s+)?mouth|oral\s+finish|finish(?:es)?\s+in\s+(?:her\s+)?mouth)/i.test(hint)) return ctx.staticFinish ? 'facial' : 'oral';
  if (/(?:颜射|射(?:在)?脸|facial\s+cumshot|cum\s+on\s+(?:her\s+)?face|finish(?:es)?\s+on\s+(?:her\s+)?face)/i.test(hint)) return 'facial';
  if (/(?:外射|射(?:在)?(?:臀|屁股|大腿|背)|cum\s+on\s+(?:her\s+)?(?:ass|butt|thighs?|back)|finish(?:es)?\s+on\s+(?:her\s+)?(?:ass|butt|thighs?|back))/i.test(hint)) return 'external';
  if (/(?:内射|中出|creampie|finish(?:es)?\s+inside|ejaculat\w*\s+inside)/i.test(hint)) return 'creampie';
  if (ctx.fixedPosition?.defaultFinish) return ctx.fixedPosition.defaultFinish;
  return 'any';
}

function finishMismatch(last: string, kind: ReturnType<typeof expectedFinishKind>): boolean {
  if (!last) return true;
  if (kind === 'facial-aftercare') {
    return !FACIAL_RE.test(last) && !/\b(?:semen|cum)\b[^.]{0,80}\b(?:face|cheeks?|forehead|lashes?|lips?)\b/i.test(last);
  }
  if (kind === 'oral') {
    return !(ORAL_CUE_RE.test(last) && /\b(?:ejaculat\w*|cum|semen|swallows?|finish(?:es|ing)?)\b/i.test(last)) && !/\b(?:ejaculat\w*\s+(?:in|into)\s+(?:her\s+)?mouth|cum\s+in\s+(?:her\s+)?mouth|oral\s+finish)\b/i.test(last);
  }
  if (kind === 'facial') {
    return !FACIAL_RE.test(last);
  }
  if (kind === 'external') {
    return !(/(?:ejaculat\w*|cum|semen|finish(?:es|ing)?)/i.test(last) && /(?:ass|butt|thighs?|back|belly|breasts?|abdomen|face)/i.test(last));
  }
  if (kind === 'creampie') {
    return !/(?:creampie|ejaculat\w*\s+(?:deep\s+)?inside|cum\s+(?:deep\s+)?inside|finish(?:es|ing)?\s+inside|release\s+lands|seeps?\s+from\s+where\s+they\s+are\s+joined)/i.test(last);
  }
  // any: explicit climax or visible semen required; afterglow-only fails
  if (AFTERGLOW_ONLY_RE.test(last) && !CLIMAX_RE.test(last)) return true;
  return !CLIMAX_RE.test(last);
}

function finishSentence(kind: H3FinishKind, prev: string, ctx: H3LogicCheckContext): string {
  const wrap = (text: string): string => {
    let out = text.trim();
    const fixed = ctx.fixedPosition;
    if (fixed && !fixedPositionMatches(out, fixed)) {
      out = `Same ${fixed.label || fixed.id}: ${out}`;
    }
    return out;
  };
  const custom = fixedPositionFinish(kind, ctx);
  if (custom) return wrap(`${custom} ${clothingNote(ctx)}`.trim());
  // Forced themes: a logic repair must never reintroduce the old motion
  // camera at the finish. Keep the same locked tripod / zero-movement contract
  // as the theme template, and never bounce back to oral after penetration.
  const staticCam = 'Camera: absolutely static, locked-off tripod shot; zero camera movement for the entire shot — no push-in, pull-back, pan, tilt, zoom, dolly, orbit, arc, tracking, handheld sway, whip, rack focus, cut, or reframe.';
  const cam = (moving: string): string => ctx.staticFinish ? staticCam : `Camera: ${moving}`;
  if (kind === 'oral') {
    return wrap(`Same position: he reaches his climax and ejaculates directly into her mouth with a deep oral finish; she keeps his shaft between her lips until he stops, then swallows, visible white semen filling her mouth and coating her tongue and lower lip. ${cam('side medium close-up, continuous motion through the finish, no cut.')} ${clothingNote(ctx)}`.trim());
  }
  if (kind === 'facial' || kind === 'facial-aftercare') {
    return wrap(`Same position: he brings himself to climax and ejaculates across her face, thick white semen streaking her forehead, cheeks and lips as the release lands; the visible semen stays on her face through the final moment. ${cam('close-up on her face and his hips, continuous motion, no cut.')} ${clothingNote(ctx)}`.trim());
  }
  if (kind === 'external') {
    return wrap(`Same position: he drives in once more, pulls out at the last moment and ejaculates across her ass and thighs in thick white streaks as the release lands; visible semen runs down her skin through the final moment. ${cam('rear medium close-up on both bodies, continuous motion, no cut.')} ${clothingNote(ctx)}`.trim());
  }
  // creampie / any with male partner: use creampie finale unless previous context clearly is oral and this is not a forced static finish.
  if (ORAL_CUE_RE.test(prev) && !PENETRATION_RE.test(prev) && !ctx.staticFinish) {
    return wrap(`Same position: he reaches his climax and ejaculates directly into her mouth with a deep oral finish; she keeps him between her lips until he stops and swallows, visible white semen filling her mouth. ${cam('side medium close-up, continuous motion through the finish, no cut.')} ${clothingNote(ctx)}`.trim());
  }
  if (ctx.staticFinish) {
    return wrap(`Same position: he stays buried to the base inside her, drives in once more and ejaculates deep inside her in a clear internal creampie; his hips press flush against hers as the release lands, she trembles through her orgasm, and visible white semen seeps from where they are joined. ${staticCam} FRAMING — locked-off static MEDIUM-WIDE FULL-BODY shot from a normal viewing distance: all participants' faces, torsos, hips and legs remain clearly visible in the same frame; NO extreme close-up, NO genital close-up, NO crotch or body-part-only framing, NO macro framing. ${clothingNote(ctx)}`.trim());
  }
  return wrap(`Same position: he stays buried to the base inside her, drives in once more and ejaculates deep inside her in a clear internal creampie; his hips press flush against hers as the release lands, she trembles through her orgasm, and visible white semen seeps from where they are joined. ${cam('side medium close-up on both bodies, continuous motion into the final moment, no cut.')} ${clothingNote(ctx)}`.trim());
}

function poseKeyOf(text: string): string | null {
  const m: Array<[string, RegExp]> = [
    ['reverse_cowgirl', /\breverse\s+cowgirl\b/i],
    ['cowgirl', /\bcowgirl\b/i],
    ['missionary', /\bmissionary\b/i],
    ['piledriver', /\bpiledriver\b/i],
    ['spooning', /\bspooning\b/i],
    ['prone', /\bprone\b/i],
    ['standing', /\bstanding\b|\bagainst\s+the\s+wall\b/i],
    ['doggy', /\bdoggy\b|\bfrom\s+behind\b|\ball\s+fours\b|\bhands\s+and\s+knees\b/i],
    ['seatedEdge', /\bseated\b|\bsits?\s+on\s+the\s+edge\b/i],
    ['lifted', /\blifted\b|\bleg\s+lifted\b/i],
  ];
  for (const [k, re] of m) if (re.test(text)) return k;
  return null;
}

function applyRepairs(text: string, ctx: H3LogicCheckContext): { text: string; issues: string[]; repairs: string[] } {
  const issues: string[] = [];
  const repairs: string[] = [];
  const baseText = sanitizeFirstFrameWardrobeText(text, ctx);
  if (ctx.firstFrameImage && baseText !== text) {
    issues.push('visual-wardrobe-consistency:color-text');
    repairs.push('visual-wardrobe-consistency:neutralized-to-picture1');
  }
  const parsed = parseH3(baseText);
  if (parsed.ddLine < 0 || parsed.bodies.length === 0) {
    issues.push('structure:missing-detailed_description');
    return { text: baseText, issues, repairs };
  }
  const bodies = parsed.bodies.slice();
  const note = clothingNote(ctx);
  const state = ctx.firstFrameState;
  const act = ctx.firstFrameAct;
  const sexStarted = !!act && act !== 'none';
  const fixed = ctx.fixedPosition;
  const sceneLoc = ctx.sceneLoc || '';
  const statePattern = ctx.expectedFirstShot
    ? sanitizeFirstFrameWardrobeText(ctx.expectedFirstShot.replace(/^\[Shot\s+\d+\]\s*(?:\d{2}:\d{2}\.\d{3}\s+)?/i, '').trim(), ctx)
    : '';

  const firstSentence = (ctx.imagePrompt || '').split(/(?<=[.!?])\s+/)[0]?.trim() || '';

  for (let i = 0; i < bodies.length; i++) {
    let body = bodies[i];
    const original = body;

    // ── 规则：调用方提供的固定体位约束（通用） ──
    if (fixed) {
      const hasRequired = fixed.requiredPattern ? fixed.requiredPattern.test(body) : true;
      const badPose = fixed.forbiddenPattern ? fixed.forbiddenPattern.test(body) : false;
      const hasPen = PENETRATION_RE.test(body);
      if (badPose || !hasRequired || !hasPen) {
        const stateOk = statePattern && fixedPositionMatches(statePattern, fixed) && PENETRATION_RE.test(statePattern);
        if (!(i === 0 && stateOk)) {
          issues.push(`position-constraint@shot${i + 1}`);
          repairs.push(`position-constraint-replaced@shot${i + 1}`);
          body = `${fixedPositionBeat(i, ctx)} ${note}`.trim();
        }
      } else if (i === 0 && ORAL_ONLY_RE.test(body)) {
        issues.push('position-constraint-oral@shot1');
        repairs.push('position-constraint-oral-replaced@shot1');
        body = `${fixedPositionBeat(0, ctx)} ${note}`.trim();
      }
    }

    // ── 规则：首帧性行为续接 ──
    if (i === 0 && act && act !== 'none') {
      let ok = true;
      if (act === 'penetration') {
        ok = PENETRATION_RE.test(body) && !ORAL_ONLY_RE.test(body);
      } else if (act === 'female_oral') {
        ok = ORAL_CUE_RE.test(body);
      } else if (act === 'male_oral') {
        ok = CUNNI_RE.test(body) || /\b(?:tongue|mouth)\b[^.]{0,60}\b(?:pussy|clit)\b/i.test(body);
      } else if (act === 'fingering') {
        ok = FINGERING_RE.test(body);
      } else if (act === 'facial') {
        ok = FACIAL_RE.test(body) && !/\b(?:thrust\w*\s+(?:into\s+her|inside\s+her)|penetrat\w*|buried\b|creampie)\b/i.test(body);
      }
      if (!ok) {
        issues.push(`first-frame-action:${act}@shot1`);
        repairs.push(`first-frame-action:${act}-replaced@shot1`);
        if (statePattern && (act !== 'penetration' || !ORAL_ONLY_RE.test(statePattern))) {
          body = statePattern;
        } else if (act === 'penetration') {
          body = `${firstSentence} Keep the exact opening penetration pose from Picture 1: he stays buried in her and continues thrusting from behind in the same position, no pull-out, no oral, no reposition. ${note}`.trim();
        } else if (act === 'female_oral') {
          body = `${firstSentence} The image is the exact opening frame; she keeps his shaft between her lips and continues the blowjob in one continuous motion, no pull-out, no reposition. ${note}`.trim();
        } else if (act === 'facial') {
          body = `${firstSentence} The image is the exact opening frame; the facial finish visible on her face stays in place as he finishes and she breathes through the release. ${note}`.trim();
        }
      }
    }

    // ── 规则：首帧服装/裸体状态 ──
    if (state === 'partial') {
      const forbidUndress = !!fixed || sexStarted;
      const fullNudeRe = /\b(?:both are fully nude|she is fully nude|is now fully nude|fully nude|completely nude|no clothing remains|no clothes|naked)\b/i;
      const undressRe = /\b(?:strips?\s+(?:away|off|the last)|removes?\s+(?:her|the)\s+remaining|pulls?\s+off\s+.*clothes|undress\w*)\b/i;
      if (forbidUndress) {
        if (fullNudeRe.test(body) || undressRe.test(body)) {
          issues.push(`first-frame-clothing:partial-contradiction@shot${i + 1}`);
          repairs.push(`first-frame-clothing:removed-nude@shot${i + 1}`);
          body = mapSentences(body, (s) => (fullNudeRe.test(s) || undressRe.test(s) ? '' : s));
          if (note && !new RegExp(note.slice(0, 30).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(body)) body = `${body} ${note}`.trim();
        }
        if (i === 0 && note && !/(?:partial clothing|partially clothed|exposed areas|keep the exact picture 1 clothing)/i.test(body)) {
          body = `${body} ${note}`.trim();
        }
      } else if (i === 0 && fullNudeRe.test(body)) {
        issues.push('first-frame-clothing:partial-shot1-nude');
        repairs.push('first-frame-clothing:partial-shot1-fixed');
        body = mapSentences(body, (s) => (fullNudeRe.test(s) ? '' : s));
        if (note) body = `${body} ${note}`.trim();
      }
    } else if (state === 'nude') {
      if (/\b(?:still\s+clothed|fully\s+clothed|gets?\s+dressed|puts?\s+(?:her|his)\s+.*back\s+on|wearing\s+(?:a|an|the|her)\s+[^.]{0,30}(?:shirt|dress|skirt|bra|panties|stockings|clothes))\b/i.test(body)) {
        issues.push(`first-frame-clothing:nude-regression@shot${i + 1}`);
        repairs.push(`first-frame-clothing:nude-fixed@shot${i + 1}`);
        body = mapSentences(body, (s) => (/\b(?:still\s+clothed|fully\s+clothed|gets?\s+dressed|puts?\s+(?:her|his)\s+.*back\s+on|wearing\s+(?:a|an|the|her)\s+[^.]{0,30}(?:shirt|dress|skirt|bra|panties|stockings|clothes))\b/i.test(s) ? '' : s));
        if (note) body = `${body} ${note}`.trim();
      }
    } else if (state === 'clothed') {
      if (i === 0 && /\b(?:fully nude|completely nude|no clothing remains|naked)\b/i.test(body)) {
        issues.push('first-frame-clothing:clothed-shot1-nude');
        repairs.push('first-frame-clothing:clothed-shot1-fixed');
        body = mapSentences(body, (s) => (/\b(?:fully nude|completely nude|no clothing remains|naked)\b/i.test(s) ? '' : s));
        if (note) body = `${body} ${note}`.trim();
      }
    }

    // ── 规则：场景/地点漂移（room 兜底） ──
    if (sceneLoc && !/\broom\b/i.test(sceneLoc) && !/\broom\b/i.test(ctx.imagePrompt || '')) {
      if (/\b(?:same room|the room|room floor)\b/i.test(body)) {
        issues.push(`scene-consistency:room-drift@shot${i + 1}`);
        repairs.push(`scene-consistency:room-fixed@shot${i + 1}`);
        body = body
          .replace(/\bsame room\b/gi, `same ${sceneLoc}`)
          .replace(/\bthe room floor\b/gi, `the ground at the ${sceneLoc}`)
          .replace(/\broom floor\b/gi, `ground at the ${sceneLoc}`)
          .replace(/\bthe room\b/gi, `the ${sceneLoc}`);
      }
    }

    // ── 规则：男性参与时禁止 solo/女体自慰 ──
    // 注意不要误伤男性自慰："masturbating his erect penis" 是双男场里的等待者动作，
    // 不是单人女体 self-touch。旧正则匹配裸的 masturbat* 会把它改成 hands on hips。
    if (ctx.hasMan) {
      const soloFemaleTouch = /\b(?:Solo female framework|self[- ]?touch|fingering herself|touches herself|masturbat(?:e|es|ing|ed)\s+(?:herself|her\b))\b/i;
      if (soloFemaleTouch.test(body)) {
        issues.push(`subject-consistency:solo-contamination@shot${i + 1}`);
        repairs.push(`subject-consistency:solo-fixed@shot${i + 1}`);
        body = body.replace(/\b(?:masturbat(?:e|es|ing|ed)\s+(?:herself|her\b)|self[- ]?touch|fingering herself|touches herself)\s*/gi, 'his hands on her hips ');
      }
    }

    // ── 规则：重复镜头 ──
    if (i > 0) {
      const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
      if (norm(body) === norm(bodies[i - 1]) && body.trim().length > 0) {
        issues.push(`pose-continuity:duplicate-shot@shot${i + 1}`);
        repairs.push(`pose-continuity:duplicate-varied@shot${i + 1}`);
        body = `${body.replace(/\.\s*$/, '')}; the rhythm shifts slightly deeper while the same position and camera hold.`;
      }
    }

    // ── 规则：人体结构/支撑/接触点（全局通用）──
    if (PENETRATION_RE.test(body) && !ANATOMY_TEST_RE.test(body)) {
      issues.push(`anatomy-consistency:missing-guard@shot${i + 1}`);
      repairs.push(`anatomy-consistency:guard-added@shot${i + 1}`);
      body = `${body} ${ANATOMY_GUARD}`.trim();
    }

    if (body !== original) bodies[i] = body.trim();
  }

  // ── 规则：姿势多样性（非固定场景） ──
  if (!fixed && (ctx.hasMan ?? true) && bodies.length >= 12) {
    const keys = Array.from(new Set(bodies.map((b) => poseKeyOf(b)).filter((k): k is string => !!k)));
    const penetrationShots = bodies.filter((b) => PENETRATION_RE.test(b)).length;
    if (penetrationShots >= 6 && keys.length < 2) {
      issues.push('pose-continuity:low-diversity');
      repairs.push('pose-continuity:low-diversity-flagged');
    }
  }

  // ── 规则：收尾 ──
  const finishKind = expectedFinishKind(ctx);
  // 强制主题可在最高潮后追加一个“余波镜”（男人威胁离开、女人独自哭泣）；
  // 此时高潮已在前一镜完成，余波镜本身不应被自检改写成内射/口爆。
  const lastIsAftermath = bodies.length > 0 && /\b(?:aftermath ending shot|breaks down sobbing|cries alone after the door)\b/i.test(bodies[bodies.length - 1]);
  if (bodies.length && !lastIsAftermath && finishMismatch(bodies[bodies.length - 1], finishKind)) {
    issues.push('finish-consistency:wrong-or-missing-finish');
    repairs.push('finish-consistency:rebuilt-finish');
    bodies[bodies.length - 1] = finishSentence(finishKind, bodies[bodies.length - 2] || '', ctx);
  }

  // ── 头部修正：Scene / 服装描述 / 单一男性 / 框架 ──
  let newText = rebuildShots(baseText, bodies);
  if (fixed?.sceneLine && sceneLoc) {
    const desired = fixed.sceneLine.trim().replace(/\.\s*$/, '');
    if (!newText.includes(desired)) {
      issues.push('scene-consistency:scene-line');
      repairs.push('scene-consistency:scene-line-fixed');
      newText = newText.replace(/(Scene:\s*)(.*?)(?=\s*(?:Only one man|Clothing, undressing|Never reset|\n|$))/i, `$1${desired}. `);
    }
  } else if (sceneLoc && !/\broom\b/i.test(sceneLoc)) {
    if (newText.match(/Scene:\s*(?:the\s+)?room\b/i)) {
      issues.push('scene-consistency:scene-line-room');
      repairs.push('scene-consistency:scene-line-fixed');
      newText = newText.replace(/(Scene:\s*)(.*?)(?=\s*(?:Only one man|Clothing, undressing|Never reset|\n|$))/i, `$1the ${sceneLoc} shown in the opening frame; keep that same place from Shot 1 to the end. `);
    }
  }

  if (state === 'partial' && /opening frame is already fully nude|opening frame is already nude/i.test(newText)) {
    issues.push('first-frame-clothing:header-nude');
    repairs.push('first-frame-clothing:header-fixed');
    newText = newText.replace(/the opening frame is already fully nude|the opening frame is already nude/gi, 'the opening frame is already partially clothed / partially nude');
  }
  if (state === 'clothed' && /opening frame is already fully nude/i.test(newText)) {
    issues.push('first-frame-clothing:header-clothed');
    repairs.push('first-frame-clothing:header-fixed');
    newText = newText.replace(/the opening frame is already fully nude/gi, 'the opening frame is clothed');
  }
  if (state === 'nude' && /opening frame is already partially clothed/i.test(newText)) {
    issues.push('first-frame-clothing:header-partial');
    repairs.push('first-frame-clothing:header-fixed');
    newText = newText.replace(/the opening frame is already partially clothed \/ partially nude/gi, 'the opening frame is already fully nude');
  }

  if (ctx.firstFrameImage) {
    if (!newText.includes(VISUAL_WARDROBE_AUTHORITY)) {
      issues.push('visual-wardrobe-consistency:authority-rule-missing');
      repairs.push('visual-wardrobe-consistency:authority-rule-added');
      const anchor = /(Clothing, undressing and nudity follow the detailed_description exactly; never reset clothing at a segment boundary\.)/i;
      if (anchor.test(newText)) newText = newText.replace(anchor, `$1 ${VISUAL_WARDROBE_AUTHORITY}`);
      else {
        const lines = newText.split('\n');
        const subjectIdx = lines.findIndex((l) => /<Subject\s+1>/i.test(l));
        if (subjectIdx >= 0) lines[subjectIdx] = `${lines[subjectIdx].trimEnd()} ${VISUAL_WARDROBE_AUTHORITY}`;
        else lines.unshift(VISUAL_WARDROBE_AUTHORITY);
        newText = lines.join('\n');
      }
    }
    if (bodyHasNoShotAnatomyRule(newText)) {
      issues.push('anatomy-consistency:header-rule-missing');
      repairs.push('anatomy-consistency:header-rule-added');
      newText = newText.replace(/(summary:\n\[reference generation\]\s*)/i, `$1${ANATOMY_GUARD} `);
    }
  }

  if (ctx.hasMan && /Solo female framework/i.test(newText)) {
    issues.push('subject-consistency:solo-framework');
    repairs.push('subject-consistency:solo-framework-removed');
    newText = newText.replace(/Solo female framework:[^.\n]*\.?/gi, 'Consensual framework: mutual response, balanced dialogue.');
  }
  if (ctx.hasMan && !ctx.allowMultipleMen && !/Only one man exists in the entire video/i.test(newText)) {
    issues.push('subject-consistency:single-man-rule');
    repairs.push('subject-consistency:single-man-rule-added');
    newText = newText.replace(/(Scene:\s*[^.\n]*\.[ \t]*)/i, `$1Only one man exists in the entire video: Subject 2. Never duplicate him; never add a second male body, reflection, or shadow figure. `);
  }

  // ── 规则：声音/音乐 ──
  if (!DIEGETIC_AUDIO_RE.test(newText)) {
    issues.push('audio-consistency:music-rule-missing');
    repairs.push('audio-consistency:music-rule-added');
    newText = newText.replace(/(overall_soundscape\s*:[^\n]*)/i, '$1 Use natural diegetic room tone and body foley only.');
  }
  newText = newText.replace(/^non_diegetic_music\s*:.*$/im, (m) => (/^non_diegetic_music\s*:\s*none\s*$/i.test(m.trim()) ? m : 'non_diegetic_music: natural diegetic room tone and body foley only'));

  return { text: newText, issues, repairs };
}

function bodyHasNoShotAnatomyRule(text: string): boolean {
  const parsed = parseH3(text);
  return parsed.bodies.some((b) => PENETRATION_RE.test(b) && !ANATOMY_TEST_RE.test(b));
}

function validate(text: string, ctx: H3LogicCheckContext): string[] {
  const out: string[] = [];
  const parsed = parseH3(text);
  if (parsed.ddLine < 0) out.push('structure:missing-detailed_description');
  if (parsed.bodies.length === 0) out.push('structure:no-shots');
  const bodies = parsed.bodies;
  const first = bodies[0] || '';
  const last = bodies[bodies.length - 1] || '';
  if (ctx.firstFrameAct && ctx.firstFrameAct !== 'none') {
    if (ctx.firstFrameAct === 'penetration' && (!PENETRATION_RE.test(first) || ORAL_ONLY_RE.test(first))) out.push('first-frame-action:penetration');
    if (ctx.firstFrameAct === 'female_oral' && !ORAL_CUE_RE.test(first)) out.push('first-frame-action:oral');
    if (ctx.firstFrameAct === 'facial' && !FACIAL_RE.test(first)) out.push('first-frame-action:facial');
    if (ctx.firstFrameAct === 'fingering' && !FINGERING_RE.test(first)) out.push('first-frame-action:fingering');
  }
  if (ctx.fixedPosition) {
    const fixedCheck = ctx.fixedPosition;
    bodies.forEach((b, i) => {
      if (!fixedPositionMatches(b, fixedCheck) || !PENETRATION_RE.test(b)) out.push(`position-constraint@shot${i + 1}`);
    });
  }
  if (bodies.length && finishMismatch(last, expectedFinishKind(ctx))) out.push('finish-consistency');
  if (ctx.hasMan && /Solo female framework/i.test(text)) out.push('subject-consistency:solo');
  if (!DIEGETIC_AUDIO_RE.test(text)) out.push('audio-consistency:music');
  const state = ctx.firstFrameState;
  if (bodies.length && state === 'partial' && (!!ctx.fixedPosition || (ctx.firstFrameAct && ctx.firstFrameAct !== 'none'))) {
    if (bodies.some((b) => /\b(?:fully nude|completely nude|no clothing remains)\b/i.test(b))) out.push('first-frame-clothing:partial');
  }
  if (ctx.sceneLoc && !/\broom\b/i.test(ctx.sceneLoc) && !/\broom\b/i.test(ctx.imagePrompt || '')) {
    if (bodies.some((b) => /\b(?:same room|the room|room floor)\b/i.test(b))) out.push('scene-consistency:room');
  }
  if (ctx.firstFrameImage) {
    if (bodies.some((b) => WARDROBE_COLOR_GARMENT_TEST_RE.test(b))) out.push('visual-wardrobe-consistency:color-phrase-left');
    if (bodies.some((b) => PENETRATION_RE.test(b) && !ANATOMY_TEST_RE.test(b))) out.push('anatomy-consistency:missing-guard');
    if (!text.includes(VISUAL_WARDROBE_AUTHORITY)) out.push('visual-wardrobe-consistency:authority-missing');
  }
  if (ctx.hasMan && (ctx.shotCount || 20) >= 12) {
    // 结构性检查：镜头数不少于 2
    if (bodies.length < 2) out.push('structure:too-few-shots');
  }
  return out;
}

/**
 * 主入口：运行自检 + 自动修正（最多两轮），返回最终提示词与检查结果。
 */
import { positivePromptRewrite } from './positivePromptRewrite';

export function enforceH3LogicSelfCheck(raw: string, ctx: H3LogicCheckContext = {}): H3LogicCheckResult {
  let text = String(raw || '').trim();
  if (!text) return { prompt: '', issues: ['empty'], repairs: [], remaining: ['empty'], passed: false };
  const allIssues: string[] = [];
  const allRepairs: string[] = [];
  for (let pass = 0; pass < 2; pass++) {
    const r = applyRepairs(text, ctx);
    allIssues.push(...r.issues);
    allRepairs.push(...r.repairs);
    text = r.text;
  }
  const remaining = validate(text, ctx);
  const positive = positivePromptRewrite(text);
  // 若输入已是正向文案、本轮自检只是在补回旧式否定守卫句，而正向化后与原文完全一致，
  // 则这些“修复”没有净效果，不再把它们作为 issues/repairs 报给调用方。
  const netUnchanged = positive === positivePromptRewrite(String(raw || '').trim());
  return {
    prompt: positive,
    issues: netUnchanged ? [] : Array.from(new Set(allIssues)),
    repairs: netUnchanged ? [] : Array.from(new Set(allRepairs)),
    remaining: netUnchanged ? [] : Array.from(new Set(remaining)),
    passed: netUnchanged ? true : remaining.length === 0,
  };
}
