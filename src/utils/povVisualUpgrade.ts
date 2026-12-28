/**
 * POV 视觉画面升级（V12 同步版）
 *
 * 把情色创作的「严格第一人称 POV 分镜 + VOCAL LOCK」同步到前端所有 H3 视频提示词出口：
 *  - 线性分镜（buildPanelH3Prompt / assembleH3Prompt / generateH3Prompt）
 *  - 九宫格分镜（buildGridH3VideoPrompt / buildGridCellH3Prompt）
 *  - 智能扩写（buildH3FromScript）与随机抽卡（同样走 buildH3FromScript）
 *
 * 只处理含 `[Shot N]` 分镜行、且内容为成人露骨的提示词；普通内容原样返回。
 * 幂等：已有足够 POV 的提示词不会重复改写。
 *
 * 规则与后端 `_H3_POV_VOCAL_BLOCK` 对齐：
 *  - 女性 POV：`Strict first-person POV shot from <Subject 1>'s own eyes looking down past her own bare breasts...`（她自己的脸不入画）
 *  - 男性 POV：`Strict first-person POV shot from <Subject 2>'s own eyes looking down at his own hands...`（他自己的脸、头、肩不入画）
 *  - 每个前戏/插入/口交/高潮镜头保持响亮淫叫 + 喘息 + 哭泣抽噎
 *  - 时长越长 POV 分镜越多：<=60s 至少 2 个，<=120s 4 个，<=180s 6 个，>180s 8 个
 */

import { positivePromptRewrite } from './positivePromptRewrite';

export interface PovUpgradeOptions {
  /** 视频时长（秒）；决定 POV 分镜数量要求 */
  duration?: number;
  /** 强制按成人露骨提示词处理（即使自动检测未命中） */
  force?: boolean;
  /** 轮奸/多男场景（允许出现 Subject 2 / Subject 3 男性） */
  gangbang?: boolean;
}

/** 按视频时长计算需要的第一人称 POV 分镜数量 */
export function durationPovRequirement(duration?: number): number {
  const d = Number(duration) || 60;
  if (d <= 60) return 2;
  if (d <= 120) return 4;
  if (d <= 180) return 6;
  return 8;
}

const EXPLICIT_RE = /\b(?:penis|erect(?:ion)?|cock|dick|vagina|pussy|clitoris|clit|penetrat\w*|thrust\w*|cunnilingus|blowjob|fellatio|oral sex|deep[- ]?throat\w*|creampie|cumshot|ejaculat\w*|semen|cum|nipples?|bare breasts|naked|nude|nudity|buttocks|anal|sphincter|double penetration|intercourse|riding|straddl\w*|impal\w*|bounce[ds]? on|spreading her (?:legs|thighs)|fingers? (?:inside|into) her|fuck\w*)\b/i;

const SHOT_LINE_RE = /^(\s*\[Shot\s+\d+\]\s*(?:At\s+[\d:.]+\s*,?\s*)?)(.*)$/i;

const FEMALE_POV_PHRASE =
  "Strict first-person POV shot from <Subject 1>'s own eyes looking down past her own bare breasts, belly and thighs; her own face, head, shoulders and mouth never enter frame. ";

const MALE_POV_PHRASE =
  "Strict first-person POV shot from <Subject 2>'s own eyes looking down at his own hands and abdomen and at her body ahead of him; his own face, head and shoulders never enter frame. ";

const VOCAL_TAILS = [
  ' She is loudly vocal throughout — continuous rhythmic moans ("ah… ah… oh…"), sharp gasps, broken sobbing and tearful whimpering; never silent.',
  ' She cries out in loud rhythmic moans ("ah… aah… oh!"), gasping between sobs, tears streaming as she whimpers and pleads.',
  ' Her loud rhythmic moans, wet squelching and skin-slapping fill the moment; she sobs and whimpers helplessly, never silent.',
  ' Continuous high-pitched moans ("ah… ah…"), wincing gasps, wet sounds and tearful sobbing; her voice never stops.',
];

const VOCAL_TEXT_RE = /moan|gasp|sobb|whimper|scream|plead|crying|呻吟|淫叫|喘息|抽噎|哭泣|呜咽/i;

function povKind(line: string): 'female' | 'male' | null {
  // 只看镜头正文（截掉 overall_soundscape / 连续性备注，避免备注里的 "POV" 被误判成已存在的 POV 镜头）
  const core = line.split(/Action continuity note|overall_soundscape\s*:/i)[0];
  if (!/\bPOV\b/i.test(core)) return null;
  if (!/(?:first[- ]person|own eyes|looking down|eyes)/i.test(core)) return null;
  if (/<(?:Subject|Picture)\s*2>|his own|man's own|from the man|male POV/i.test(core)) return 'male';
  if (/<(?:Subject|Picture)\s*1>|her own|woman's own|female POV/i.test(core)) return 'female';
  return null;
}

function explicitScore(line: string): number {
  let s = 0;
  if (/penetrat|thrust|fuck|intercourse|impal|straddl|ride|bouncing|shaft|pounding/i.test(line)) s += 3;
  if (/vagina|pussy|penis|cock|anal|ass|breast|nipple|suck|lick|oral|blowjob|fellatio|fingers?|squirt|creampie|ejaculat|cum\b|clitoris|clit/i.test(line)) s += 2;
  if (/climax|orgasm|scream|wince|crying|tears/i.test(line)) s += 1;
  return s;
}

function stripFraming(body: string): string {
  let out = body.trim();
  // 去掉与第一人称 POV 矛盾的开头机位句（只剥离开头一小段，不伤后续动作描述）
  out = out.replace(/^(?:(?:camera(?: movement)?|shot size|angle|framing|lens|focus)\s*[:：][^.]{0,160}\.\s*)+/i, '');
  out = out.replace(/^(?:(?:wide|medium|extreme close-up|close-up|full-body|over-the-shoulder|handheld|static|locked-off|two-shot|low-angle|high-angle)\b[^.]{0,120}\.\s*)+/i, '');
  return out;
}

/** 双插/轮奸语境：两种双插形态（阴道+肛门 / 阴道+口腔强制深喉）都必须有严格第一人称 POV */
function isDoublePenetrationText(text: string): boolean {
  return /\bdouble[-\s]penetration\b|\b(?:vaginal|anal|oral)[-\s]?(?:and|&|\+)[-\s]?(?:vaginal|anal|oral)\b|双插|轮奸|3P/i.test(text)
    || /\b(?:one|first)\s+(?:man|penis|cock)\b[\s\S]{0,80}\b(?:vagina|pussy)\b[\s\S]{0,120}\b(?:other|second|another)\b[\s\S]{0,80}\b(?:anus|ass|throat|mouth)\b/i.test(text)
    || /\b(?:one|first)\s+(?:man|penis|cock)\b[\s\S]{0,80}\b(?:throat|mouth)\b[\s\S]{0,120}\b(?:other|second|another)\b[\s\S]{0,80}\b(?:vagina|pussy)\b/i.test(text);
}

/**
 * 对一条 H3 视频提示词应用 POV 视觉画面升级。
 * 非 `[Shot N]` 结构、或非露骨内容的提示词原样返回。
 */
export function applyPovVisualUpgrade(input: string, options: PovUpgradeOptions = {}): string {
  const src = String(input ?? '');
  if (!src.trim()) return src;
  // 双插强制主题的逐镜机位、POV归属、角色分配和插入形态已精确写死；通用 POV 补全层不得再改写。
  if (src.includes('[H3_DUAL_GANG_STAGE_V2]')) return src;
  const lines = src.split('\n');
  const shotLines: number[] = [];
  lines.forEach((line, idx) => {
    if (/^\s*\[Shot\s+\d+\]/i.test(line)) shotLines.push(idx);
  });
  if (!shotLines.length) return src;
  if (!options.force && !EXPLICIT_RE.test(src)) return src;

  const hasDP = isDoublePenetrationText(src);
  const hasMale = Boolean(options.gangbang) || hasDP
    || /<Subject\s*2>|<Picture\s*2>|(?:^|[^A-Za-z])(?:man|men|male|guy|boyfriend|husband|his|him|he)(?=[^A-Za-z]|$)/i.test(src);

  let femalePov = 0;
  let malePov = 0;
  for (const idx of shotLines) {
    const k = povKind(lines[idx]);
    if (k === 'female') femalePov += 1;
    else if (k === 'male') malePov += 1;
  }

  // 至少留 1 个非 POV 镜头保持空间/人物关系交代（镜头数 >=3 时）
  const maxAllowed = shotLines.length >= 3 ? shotLines.length - 1 : Math.max(1, shotLines.length);
  const need = Math.min(durationPovRequirement(options.duration), Math.max(1, maxAllowed));
  const targetFemale = Math.ceil(need / 2);
  const targetMale = hasMale ? Math.floor(need / 2) : 0;
  let wantFemale = Math.max(0, targetFemale - femalePov);
  let wantMale = Math.max(0, targetMale - malePov);

  const isPovLine = (line: string) => povKind(line) !== null || /\bPOV\b/i.test(line);
  const candidates = shotLines
    .filter((i) => !isPovLine(lines[i]))
    .sort((a, b) => {
      const diff = explicitScore(lines[b]) - explicitScore(lines[a]);
      if (diff !== 0) return diff;
      // 同等露骨时优先中间镜头（首镜多用于建立场景）
      const mid = shotLines.length / 2;
      return Math.abs(a - mid) - Math.abs(b - mid);
    });

  let tailIdx = (femalePov + malePov) % VOCAL_TAILS.length;
  let changedShots = false;
  const rewrite = (lineIdx: number, kind: 'female' | 'male') => {
    const m = lines[lineIdx].match(SHOT_LINE_RE);
    if (!m) return;
    const prefix = m[1];
    const body = stripFraming(m[2] || '');
    const phrase = kind === 'female' ? FEMALE_POV_PHRASE : MALE_POV_PHRASE;
    const tail = VOCAL_TEXT_RE.test(body) ? '' : VOCAL_TAILS[tailIdx++ % VOCAL_TAILS.length];
    lines[lineIdx] = `${prefix}${phrase}${body}${tail}`;
    changedShots = true;
  };

  while ((wantFemale > 0 || wantMale > 0) && candidates.length) {
    const idx = candidates.shift() as number;
    // 交替分配，避免 POV 扎堆；没有男角时全部为女性 POV
    if (hasMale && wantMale > 0 && (wantFemale === 0 || malePov <= femalePov)) {
      rewrite(idx, 'male');
      malePov += 1;
      wantMale -= 1;
    } else if (wantFemale > 0) {
      rewrite(idx, 'female');
      femalePov += 1;
      wantFemale -= 1;
    } else if (wantMale > 0) {
      rewrite(idx, 'male');
      malePov += 1;
      wantMale -= 1;
    }
  }

  // 镜头数不足或 POV 数量不够时，补挂同动作的第一人称 POV 分镜（保持镜头编号连续），
  // 保证每个露骨提示词至少达到 durationPovRequirement 的 POV 数量，且男女 POV 都有。
  const extraNeed = Math.max(durationPovRequirement(options.duration), 2) - (femalePov + malePov);
  if (extraNeed > 0 && shotLines.length) {
    const masterIdx = [...shotLines].sort((a, b) => explicitScore(lines[b]) - explicitScore(lines[a]))[0];
    const masterLine = lines[masterIdx] || '';
    const masterMatch = masterLine.match(SHOT_LINE_RE);
    const masterBody = stripFraming(masterMatch ? (masterMatch[2] || '') : masterLine)
      .split(/Action continuity note|overall_soundscape\s*:/i)[0]
      .trim();
    const maxNum = Math.max(...shotLines.map((i) => Number((lines[i].match(/^\s*\[Shot\s+(\d+)\]/i) || [])[1] || 0)), 0);
    const soundIdx = lines.findIndex((l) => /^\s*overall_soundscape\s*:/i.test(l));
    const added: string[] = [];
    for (let k = 0; k < Math.min(extraNeed, 6); k += 1) {
      const needMaleNow = hasMale && malePov < targetMale;
      const kind: 'female' | 'male' = needMaleNow || (hasMale && femalePov >= targetFemale && malePov <= femalePov) ? 'male' : 'female';
      const phrase = kind === 'female' ? FEMALE_POV_PHRASE : MALE_POV_PHRASE;
      const tail = VOCAL_TEXT_RE.test(masterBody) ? '' : VOCAL_TAILS[(femalePov + malePov + k) % VOCAL_TAILS.length];
      // 去掉 master 文案里已有的 POV 前缀，避免「POV 再 POV」叠加
      const cleanBody = masterBody.replace(/^Strict first-person POV shot[\s\S]*?never enter frame\.\s*/i, '');
      added.push(`[Shot ${maxNum + 1 + k}] ${phrase}${cleanBody}${tail}`);
      if (kind === 'female') femalePov += 1; else malePov += 1;
    }
    if (added.length) {
      if (soundIdx >= 0) lines.splice(soundIdx, 0, ...added);
      else lines.push(...added);
      changedShots = true;
    }
  }

  let out = lines.join('\n');

  // VOCAL LOCK：整体声音层补充响亮淫叫 / 喘息 / 哭泣抽噎 / 湿声 / 拍打声
  const sexSound = changedShots || /penetrat|thrust|sex|intercourse|oral|vagina|penis/i.test(src)
    ? 'loud rhythmic female moans (ah… ah… oh…), sharp gasps, broken sobbing and tearful whimpering, wet squelching and skin-slapping sounds during penetration, heavy male groans'
    : 'loud rhythmic female moans (ah… ah… oh…), sharp gasps, broken sobbing and tearful whimpering';
  const MUSIC_FINAL = 'non_diegetic_music: natural diegetic room tone and body foley only';
  const hasMusicField = (text: string) => /non_diegetic_music\s*:/i.test(text);
  const soundIdx = lines.findIndex((l) => /^\s*overall_soundscape\s*:/i.test(l));
  if (soundIdx >= 0) {
    const inline = lines[soundIdx];
    const colon = inline.indexOf(':');
    const val = colon >= 0 ? inline.slice(colon + 1) : inline;
    if (!VOCAL_TEXT_RE.test(val)) {
      lines[soundIdx] = `${inline.replace(/\s*$/, '')}; ${sexSound}.`;
    }
    lines[soundIdx] = lines[soundIdx].replace(/non_diegetic_music\s*:\s*None\.?/i, `${MUSIC_FINAL}.`);
    out = lines.join('\n');
  } else if (out.includes('overall_soundscape:')) {
    // 单行形式：overall_soundscape: ... 与镜头同段
    out = out.replace(/overall_soundscape:([^\n]*)/i, (m, val: string) => {
      const next = VOCAL_TEXT_RE.test(val) ? m : `overall_soundscape:${val.trimEnd()}; ${sexSound}.`;
      return next.replace(/non_diegetic_music\s*:\s*None\.?/i, `${MUSIC_FINAL}.`);
    });
  } else {
    out = `${out.trimEnd()}\noverall_soundscape: ${sexSound}.`;
  }
  // 音频层：无音乐，只保留现场收音/身体拟音（与 positive_prompt_rules.json 同一口径、幂等）
  out = out.replace(/non_diegetic_music\s*:\s*None\.?/gi, `${MUSIC_FINAL}.`);
  if (!hasMusicField(out)) out = `${out.trimEnd()}\n${MUSIC_FINAL}.`;

  // 双插/轮奸提示词补全两种双插形态说明 + POV 要求（与 positivePromptRewrite 同源、幂等）。
  if (changedShots || hasDP) out = positivePromptRewrite(out);

  return out;
}
