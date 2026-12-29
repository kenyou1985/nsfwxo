import { syncH3FinalPrompt } from './positivePromptRewrite';

export const EXPAND_VIDEO_SHOT_COUNT = 26;
export const EXPAND_VIDEO_PLANNED_SECONDS = 120;
export const EXPAND_PIKA15_WORKFLOW_ID = '2137036636148441089';
export const EXPAND_PIKA30_WORKFLOW_ID = '2137047039325614081';

export interface ExpandVideoAutoParams {
  duration: number;
  resolution: number;
  shotsPerSeg: number;
  targetSegs: number;
  loopRoutes: number;
}

/** 将 120 秒拆成主题预设库使用的 8 个短片段（3,3,3,3,4,3,3,4 镜）。 */
const CLIP_BREAKS = [3, 6, 9, 12, 16, 19, 22, 26];

function formatTimestamp(index: number, total: number, plannedSeconds: number): string {
  const sec = total > 0 ? (index * plannedSeconds) / total : 0;
  const mm = Math.floor(sec / 60);
  const ss = Math.floor(sec % 60);
  const ms = Math.round((sec - Math.floor(sec)) * 1000);
  // 避免 59.9995 进位异常
  let finalSec = sec;
  let stampMs = Math.floor(finalSec * 1000 + 1e-6) % 1000;
  let stampS = Math.floor(finalSec) % 60;
  let stampM = Math.floor(finalSec / 60);
  if (ms >= 1000) {
    finalSec += 0.001;
    stampMs = 0;
    stampS = Math.floor(finalSec) % 60;
    stampM = Math.floor(finalSec / 60);
  }
  void mm; void ss;
  return `${String(stampM).padStart(2, '0')}:${String(stampS).padStart(2, '0')}.${String(stampMs).padStart(3, '0')}`;
}

interface ParsedShot {
  body: string;
}

function parseDetailedShots(detailedSection: string): ParsedShot[] {
  const lines = String(detailedSection || '').split(/\r?\n/);
  const shots: ParsedShot[] = [];
  let current: ParsedShot | null = null;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = line.match(/^\[Shot\s+(\d+)\]\s*(.*)$/i);
    if (m) {
      if (current) shots.push(current);
      let body = (m[2] || '').trim();
      body = body.replace(/^\d{1,2}:\d{2}(?:[.:]\d{1,3})?\s*/, '').trim();
      current = { body };
      continue;
    }
    if (!current) continue;
    if (/^(?:overall_soundscape|non_diegetic_music|speaker_mapping)\s*[:：]/i.test(line)) break;
    if (/^\[H3_[A-Z0-9_]+\]/i.test(line)) continue;
    current.body = current.body ? `${current.body} ${line}` : line;
  }
  if (current) shots.push(current);
  return shots;
}

function getSection(text: string, name: string, nextNames: string[]): string {
  const startRe = new RegExp(`^${name}\\s*[:：]\\s*$`, 'im');
  const startMatch = startRe.exec(text);
  if (!startMatch) return '';
  const start = startMatch.index + startMatch[0].length;
  const rest = text.slice(start);
  let end = rest.length;
  for (const next of nextNames) {
    const m = new RegExp(`^\\s*${next}\\s*[:：]`, 'im').exec(rest);
    if (m && m.index < end) end = m.index;
  }
  return rest.slice(0, end).trim();
}

const POV_RE = /\b(?:first[- ]person\s+POV|POV\b|point[- ]of[- ]view|from (?:his|her|the man's|the woman's) own eyes)\b/i;

/**
 * 将智能扩写生成的标准 H3 提示词整理为与「图生视频 → 主题预设库」一致的 120s / 26 镜模板：
 * - summary 写入 [H3_COMPACT_V5] / [H3_PACE:pika15_26] / [planned_seconds:120]
 * - detailed_description 使用导演分镜说明 + 双行 `[Shot N] MM:SS.mmm\n正文` 结构
 * - 不强制注入第一人称 POV；只有主题剧本本身写了 POV 的镜头才保留
 * - 经由 syncH3FinalPrompt 整理对白与空白，但不追加默认性爱镜头或 [H3_CINEMA_V2] 成人摄影方向
 * - 保留原世界观、对白、角色定义、声音和说话人映射
 */
export function finalizeExpandThemePrompt(rawPrompt: string, opts: { topic?: string; plannedSeconds?: number } = {}): string {
  const raw = String(rawPrompt || '').trim();
  if (!raw) return raw;
  const plannedSeconds = opts.plannedSeconds || EXPAND_VIDEO_PLANNED_SECONDS;
  const hasMan = /<Subject\s*2>/i.test(raw);
  const subjectSection = getSection(raw, 'subject_definitions', ['summary']);
  const retentionSection = getSection(raw, 'retention_analysis', ['detailed_description']);
  const detailedSection = getSection(raw, 'detailed_description', ['overall_soundscape', 'non_diegetic_music', 'speaker_mapping']);
  const overallMatch = raw.match(/(?:^|\n)\s*overall_soundscape\s*[:：][\s\S]*$/im);
  const tail = overallMatch ? overallMatch[0].replace(/^\n+/, '') : '';
  let shots = parseDetailedShots(detailedSection);
  if (shots.length === 0) {
    // 兜底：parse 整段 raw 中所有 [Shot N] 行（例如 detailed_description 缺失标题）
    shots = parseDetailedShots(raw);
  }
  if (shots.length === 0) return raw;
  // 如果超出 26，保留前 26 个；不足时保留实际数量，不伪造镜头内容（由生成侧重试保证 26）。
  const total = Math.min(shots.length, EXPAND_VIDEO_SHOT_COUNT);
  shots = shots.slice(0, total);
  const hasPov = shots.some((s) => POV_RE.test(s.body));
  const hasExplicit = /\b(?:erect penis|wet vagina|penetrat\w*|thrust\w*|vagina|penis|clitoris|fellatio|blowjob|deepthroat|deep-throat|creampie|naked|nude|cowgirl|doggy|missionary|pile[- ]?driver|sixty[- ]nine|69)\b/i.test(raw);

  const subjectLine = hasMan ? '<Subject 1> and <Subject 2>' : '<Subject 1>';
  const clipHint = total === 26 ? '1-3, 4-6, 7-9, 10-12, 13-16, 17-19, 20-22, 23-26' : 'sequential clip groups';
  // 图生视频主题库的 head 约定：[reference generation] ...; themed as "<主题>"; 这是 V5 分段渲染
  // 识别并替换“整片概要”为“本 clip 概要”的锚点。之前 finalize 丢掉 themed as，V5 只好保留整片
  // 概要行 + 追加自己的 clip 句，导致每个片段重复播报 summary，且真正的剧情/体位被通用描述盖住。
  const topicLabel = String(opts.topic || '')
    .replace(/["\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  const storyDigest = shots
    .slice(0, 2)
    .map((s) => s.body
      .replace(/^\[Shot\s+\d+\][^\n]*/i, ' ')
      .replace(/\(S[12]\):\s*<d>[\s\S]*?<\/d>/gi, ' ')
      .replace(/<d>[\s\S]*?<\/d>/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim())
    .filter(Boolean)
    .join(' ')
    .slice(0, 360);
  const summary = [
    `[H3_COMPACT_V5] [H3_PACE:pika15_${total}] [planned_seconds:${plannedSeconds}]`,
    `[reference generation] ${subjectLine}; themed as "${topicLabel || 'the written screenplay'}". ${storyDigest ? `Story opening: ${storyDigest}. ` : ''}${total} distinct shots over ${plannedSeconds} seconds in strict forward order, across 8 short clips (${clipHint}). This summary is a silent generation brief, never spoken or narrated. Each shot is one new beat; clothing state, cast, specific written acts and location follow the detailed_description continuously and purely in theme order.${hasPov ? ' Preserve the strict first-person POV shots written in the shot texts; alternate male and female POV where both appear, and keep the POV camera-holder\'s face and head out of frame.' : ' Objective third-person coverage; no first-person POV unless a shot text explicitly calls for it.'}`,
  ].join('\n');

  const directorPlan = hasExplicit
    ? `Director's coverage plan: across the ${total} shots alternate wide establishing, medium two-shot, over-the-shoulder, motivated tracking, reaction close-ups and explicit detail inserts; keep each clip on one continuous position/beat and vary camera size and angle within the clip.${hasPov ? ' Preserve every strict first-person POV shot written in the shot texts; where both cast members appear, alternate male and female POV, and never show the POV camera-holder\'s face or head (only their own hands, forearms, abdomen or penis at the frame edge).' : ''}`
    : `Director's shot plan: establish geography with wide/medium coverage, then alternate close-ups and motivated inserts; use motivated camera movement (push-in, tracking, controlled handheld sway) and deliberate angles/composition only where the shot text motivates them.${hasPov ? ' Preserve the first-person POV only on the shots whose own text explicitly requests it.' : ' Keep objective third-person coverage: do not invent first-person POV or body-visible POV unless the shot text explicitly requests it.'}`;

  const directorIntro = [
    '[ABSOLUTE OUTPUT CONSTRAINT] No subtitles, captions, on-screen text, typography, logos or watermarks; dialogue is audio only.',
    '[Opening constraint] The first frame begins directly in Shot 1; no static reference freeze-frame.',
    `Cinematic photorealistic live-action footage of fictional adults. Opening exactly on the first-frame state written in Shot 1; every shot keeps the same cast, location, costume continuity and props as its shot text. ${directorPlan} ${hasExplicit ? 'Render the written nudity, anatomy and sexual acts exactly as written, in natural full detail, with no censorship, no fade-out and no substituted clothing.' : 'Keep the written wardrobe and action exactly as written; do not invent nudity or acts.'} Do not read or narrate the summary field. ${total} shots are played in strict forward order, each shot is one new beat; no static reference freeze-frame.`,
  ].join('\n');

  const shotLines = shots.map((s, i) => {
    const stamp = formatTimestamp(i, total, plannedSeconds);
    // 去掉剧本原始 SHOT 标题残留的时间戳/时间段（如 “0:04-0:08 |”），避免双行模板出现两套时间
    let body = s.body
      .replace(/\b\d{1,2}:\d{2}(?:[.:]\d{1,3})?\s*(?:[-–~]\s*\d{1,2}:\d{2}(?:[.:]\d{1,3})?)?\s*\|?\s*/g, ' ')
      .replace(/\s+/g, ' ').trim();
    if (!/[.!?…"]$/.test(body)) body += '.';
    return `[Shot ${i + 1}] ${stamp}\n${body}`;
  }).join('\n');

  const rebuilt = [
    'subject_definitions:',
    subjectSection || (hasMan ? '<Subject 1> is @Woman <Picture 1> — the adult woman. Preserve her face, hairstyle, hair colour and body proportions in every shot.\n<Subject 2> is @Man — the adult man. Preserve his face, hairstyle, build and identity in every shot.' : '<Subject 1> is @Woman <Picture 1> — the adult woman. Preserve her face, hairstyle, hair colour and body proportions in every shot.'),
    '',
    'summary:',
    summary,
    '',
    'retention_analysis:',
    retentionSection || '<Subject 1> <Picture 1>: fully_preserved — face, hairstyle, hair colour and body proportions stay consistent in every shot.\nScene: fully_preserved — same location, lighting and props across all shots.',
    '',
    'detailed_description:',
    directorIntro,
    shotLines,
    '',
    tail || 'overall_soundscape: Location ambience, fabric friction, breathing and the physical sounds implied by the written actions; dialogue only from the <d> tags; no music, no narration.\nnon_diegetic_music: None',
  ].join('\n');

  const synced = syncH3FinalPrompt(rebuilt, { skipCinematography: true, skipPositiveRewrite: true });
  return synced.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * 解析智能扩写生成的 H3 prompt 中的主题节奏标记，给出与图生视频相同的
 * Pika 分段/并发/每段分镜自动匹配参数。
 * - Pika15s + [H3_COMPACT_V5]/[H3_PACE:pika15_26]/[planned_seconds:120]
 *   → duration 15, target_segs 8, loop_routes 8, shots_per_seg ceil(26/8)=4
 * - pika30s → duration 30, resolution 0.2，同样 8 段 / 8 并发 / 每段 4 镜
 */
export function getExpandVideoAutoParams(workflowId: string, prompt: string): ExpandVideoAutoParams | null {
  const isPika15 = workflowId === EXPAND_PIKA15_WORKFLOW_ID;
  const isPika30 = workflowId === EXPAND_PIKA30_WORKFLOW_ID;
  if (!isPika15 && !isPika30) return null;
  const text = String(prompt || '');
  const matches = text.match(/\[Shot\s+\d+\]/g) || [];
  let shots = matches.length;
  const paceMatch = text.match(/\[H3_PACE:(?:pika15|chain30)_(\d+)\]/i);
  if (paceMatch && Number(paceMatch[1]) > 0) shots = Number(paceMatch[1]);
  if (shots <= 0) return null;
  const plannedMatch = text.match(/\[planned_seconds:(\d+)\]/i);
  const plannedSeconds = plannedMatch && Number(plannedMatch[1]) > 0
    ? Number(plannedMatch[1])
    : (shots >= 26 ? 120 : shots >= 18 ? 120 : shots >= 10 ? 60 : 30);
  const targetSegs = Math.min(16, Math.max(1, Math.round(plannedSeconds / 15)));
  const shotsPerSeg = Math.min(4, Math.max(1, Math.ceil(shots / targetSegs)));
  return {
    duration: isPika30 ? 30 : 15,
    resolution: isPika30 ? 0.2 : 0.5,
    shotsPerSeg,
    targetSegs,
    loopRoutes: targetSegs,
  };
}

export function countScriptShots(script: string): number {
  const text = String(script || '');
  // 兼容 Markdown 标题/加粗/列表前缀：`SHOT 1:`、`**SHOT 1:**`、`### SHOT 1`、`- SHOT 1`
  const headings = text.match(/^[ \t]*(?:[-*+]|\d+\.)?\s*(?:#{1,4}\s*)?(?:\*\*|__)?SHOT\s+\d+\b/gim) || [];
  if (headings.length) return headings.length;
  const shots = text.match(/\[Shot\s+\d+\]/g) || [];
  return shots.length;
}
