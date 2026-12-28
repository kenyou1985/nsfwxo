import type { VideoPosePreset } from '../data/presetPoses';
import {
  H3_POSE_RECIPES,
  buildPoseShotBody,
  getPoseCamera,
  getPoseRecipe,
  resolveH3PoseKey,
  type H3PoseKey,
  type PoseShotVariant,
} from '../services/poseH3Prompt';

export type H3PovType = 'male_pov' | 'female_pov' | 'other_pov' | 'none';

export interface H3ShotDialogue {
  /** `<d>` 内正文的绝对起止（不含 `<d>` 标签和 [Chinese] 前缀） */
  textStart: number;
  textEnd: number;
  /** 去掉 [Chinese]/[English] 前缀后的纯台词 */
  text: string;
  prefix: string;
  /** 最近的说话人标记，如 S1 / S2 */
  speaker: string;
}

export interface H3ShotInfo {
  /** 1-based 顺序号（用于写回） */
  index: number;
  /** 原提示词里的 Shot 编号（可能重复或不等距） */
  shotNumber: number;
  /** 在原提示词中的起止区间 */
  start: number;
  end: number;
  /** 时间码字符串，如 00:05.500 */
  time: string;
  /** 该镜正文（含 Camera 段），不含 Shot 标题 */
  raw: string;
  /** 去掉镜头元数据后的剧情正文，用作卡片摘要 */
  summary: string;
  /** 运镜原文 */
  cameraText: string;
  /** 从运镜/正文识别出的镜头语言标签 */
  cameraTags: string[];
  /** 是否为第一人称 POV */
  isPov: boolean;
  povType: H3PovType;
  /** 识别到的姿势族；未识别为 null */
  poseKey: H3PoseKey | null;
  poseLabel: string;
  /** 本镜台词块 */
  dialogues: H3ShotDialogue[];
}

export interface PoseFilterResult {
  preset: VideoPosePreset;
  labelZh: string;
  labelEn: string;
  key: H3PoseKey;
  povKind: string;
}

export type PoseCategory = 'all' | 'oral' | '69' | 'rear' | 'missionary' | 'cowgirl' | 'standing' | 'multi' | 'other';

export const POSE_CATEGORIES: Array<{ key: PoseCategory; label: string }> = [
  { key: 'all', label: '全部' },
  { key: '69', label: '69 互舔' },
  { key: 'oral', label: '口交' },
  { key: 'rear', label: '后入' },
  { key: 'missionary', label: '传教士' },
  { key: 'cowgirl', label: '女上位' },
  { key: 'standing', label: '站立 / 抱起' },
  { key: 'multi', label: '多人' },
  { key: 'other', label: '其他' },
];

const SHOT_HEADER_RE = /^[ \t]*(?:\[\s*Shot\s*(\d+)\s*\]|【\s*镜头\s*(\d+)\s*】|镜头\s*(\d+)\s*[:：])/gmi;

interface ShotMatch {
  start: number;
  end: number;
  number: number;
  headerEnd: number;
}

function findShotMatches(prompt: string): ShotMatch[] {
  const re = new RegExp(SHOT_HEADER_RE.source, 'gmi');
  const headers: Array<{ start: number; end: number; number: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(prompt))) {
    const number = Number(m[1] || m[2] || m[3] || headers.length + 1);
    headers.push({ start: m.index, end: m.index + m[0].length, number });
  }
  return headers.map((h, i) => ({
    start: h.start,
    end: i + 1 < headers.length ? headers[i + 1].start : prompt.length,
    number: h.number,
    headerEnd: h.end,
  }));
}

function firstTimecode(text: string): string {
  const m = text.match(/(\d{1,2}:\d{2}(?:\.\d+)?)/);
  return m ? m[1] : '';
}

function extractCamera(shotRaw: string): string {
  const lower = shotRaw.toLowerCase();
  let pos = lower.lastIndexOf('[camera]');
  let skip = 8;
  if (pos < 0) {
    pos = lower.lastIndexOf('camera:');
    skip = 7;
  }
  if (pos < 0) return '';
  let text = shotRaw.slice(pos + skip).replace(/^[\s:]+/, '').trim();
  // 去掉结尾多余空行
  text = text.replace(/\s+$/, '');
  return text;
}

function detectCameraTags(cameraText: string, isPov: boolean, isFemalePov: boolean): string[] {
  const tags: string[] = [];
  const t = cameraText.toLowerCase();
  const add = (label: string) => {
    if (!tags.includes(label)) tags.push(label);
  };
  if (isPov) add(isFemalePov ? '女方 POV' : '男方 POV');
  if (/0?\.\d+\s*s\s+macro|macro close|extreme close|extreme macro|极致特写|大特写/.test(t)) add('极致特写');
  else if (/tight close|close-up|close up|特写/.test(t)) add('特写');
  if (/worm'?s[- ]eye|low[- ]angle|from below|from floor level|steeply upward|低角度|仰拍/.test(t)) add('低角度仰拍');
  if (/high[- ]angle|overhead|look(?:ing)? down|俯拍|俯视/.test(t)) add('俯拍 / 俯视');
  if (/side[- ]on|side profile|side angle|profile view|pure 90|侧身|侧面/.test(t)) add('侧身');
  if (/push[- ]in|dolly|tracking|slow push|缓推|推轨|跟随/.test(t)) add('推轨 / 缓推');
  if (/orbit|arc shot|arc around|orbiting|环绕/.test(t)) add('环绕');
  if (/handheld|micro[- ]shake|shake|手持|晃动/.test(t)) add('手持');
  if (/dutch[- ]angle|tilted frame|dutch|荷兰角/.test(t)) add('荷兰角');
  if (/over[- ]the[- ]shoulder|over the shoulder|过肩/.test(t)) add('过肩');
  if (/pulling back|pull[- ]back|wide|全景|拉远/.test(t)) add('全景 / 拉远');
  return tags;
}

const POSE_DETECTORS: Array<{ key: H3PoseKey; re: RegExp }> = [
  { key: 'sixtyNine', re: /\b69\b|sixty[-\s]?nine|mutual oral|互相口交|互舔/i },
  { key: 'pileDriver', re: /pile[- ]?driver|打桩机|倒立插入|piledriver/i },
  { key: 'wheelbarrow', re: /wheelbarrow|手推车/i },
  { key: 'butterfly', re: /butterfly|蝴蝶式|蝴蝶腿/i },
  { key: 'lotus', re: /lotus|莲花坐/i },
  { key: 'reverseCowgirl', re: /reverse cowgirl|反向女上|反向骑乘|反骑/i },
  { key: 'cowgirl', re: /cowgirl|woman on top|rides (?:him|his)|riding him|女上位|骑乘位/i },
  { key: 'missionary', re: /missionary|legs raised|传教士/i },
  { key: 'proneBone', re: /prone[- ]bone|prone[^.]{0,20}(?:lying flat|stomach)|趴在床|趴式|压入/i },
  { key: 'standingCarry', re: /suspended[^.]{0,30}carry|rear[- ]entry carry|hoisted|carrying her|full nelson|抱起[^。]{0,8}(?:抽插|插入|操)|悬空[^。]{0,8}(?:抽插|插入)|站立抱起/i },
  { key: 'multi', re: /multi[- ]?partner|group sex|multiple [^.]{0,45}(?:men|male partners|partners)|two men|three men|double penetration|two thick|群交|双男|双插|三人/i },
  { key: 'standingRear', re: /standing rear entry|standing[^.]{0,50}(?:rear|from behind)|standing bent[- ]over|扶墙[^。]{0,12}(?:后入|插)|站立后入|站立[^。]{0,8}后入/i },
  { key: 'spooning', re: /spooning|on her side|side[- ]lying|侧卧|侧位插入/i },
  { key: 'doggy', re: /doggy|doggy[- ]?style|hands and knees|all fours|bent over[^.]{0,24}(?:rear|behind|ass|hips)|后入|趴跪|翘臀后入/i },
  { key: 'cunnilingus', re: /lick(?:s|ing)?[^.]{0,35}(?:pussy|vulva|clit)|cunnilingus|eat(?:s|ing)? (?:her|the) (?:pussy|out)|舔阴|口交舔阴/i },
  { key: 'fingering', re: /finger(?:s|ing)? (?:her|the)[^.]{0,14}(?:pussy|vagina|hole)|手指插入|用手指[^。]{0,8}插/i },
  { key: 'blowjob', re: /blow[- ]?job|deep[- ]?throat|suck(?:s|ing)? (?:his|the)[^.]{0,14}(?:cock|dick|shaft|penis)|takes? (?:his|the)[^.]{0,35}(?:deep )?into her mouth|口交|深喉|吹箫|含住[^。]{0,8}阴茎/i },
  { key: 'creampieAftermath', re: /aftermath|semen slowly|leaks? out|trickle of semen|漏精|精液流出|哭泣/i },
  { key: 'climax', re: /creampie|ejaculat|comes? (?:inside|deep)|floods? her|内射|射精|灌满/i },
  { key: 'undressing', re: /undress|strip(?:s|ping)?|pulls? off (?:her|the) clothes|脱下|脱衣|剥离/i },
  { key: 'masturbation', re: /masturbat|rub(?:s|bing)? (?:her|herself)|fingers? herself|自慰|抚摸自己/i },
];

function detectPoseKey(text: string): H3PoseKey | null {
  const t = text;
  for (const d of POSE_DETECTORS) if (d.re.test(t)) return d.key;
  return null;
}

function dialogueForBlock(prompt: string, blockStart: number, blockEnd: number): H3ShotDialogue[] {
  const raw = prompt.slice(blockStart, blockEnd);
  const out: H3ShotDialogue[] = [];
  const re = /<d>([\s\S]*?)<\/d>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const innerStart = blockStart + m.index + 3;
    const innerRaw = m[1];
    const pre = innerRaw.match(/^(\[(?:Chinese|English|中文|英文)\]\s*)/i);
    const prefix = pre ? pre[1] : '';
    const text = innerRaw.slice(prefix.length);
    // 找标签前最近的说话人标记 (S1): / (S2):
    const before = raw.slice(Math.max(0, m.index - 120), m.index);
    const sp = before.match(/\((S\d+)\)\s*[:：]\s*$/i) || before.match(/\(([A-Za-z][\w -]{0,20})\)\s*[:：]\s*$/);
    out.push({
      textStart: innerStart + prefix.length,
      textEnd: innerStart + innerRaw.length,
      text,
      prefix,
      speaker: sp ? sp[1].toUpperCase() : '',
    });
  }
  return out;
}

export function parseH3Shots(prompt: string): H3ShotInfo[] {
  const matches = findShotMatches(prompt);
  return matches.map((m, idx) => {
    const rawWithHeader = prompt.slice(m.start, m.end);
    const headerEndInRaw = m.headerEnd - m.start;
    const restAfterHeader = rawWithHeader.slice(headerEndInRaw);
    // 头部后同一行可能有时码（新格式）或整段正文（旧式内联）
    const nl = restAfterHeader.indexOf('\n');
    const firstLine = nl >= 0 ? restAfterHeader.slice(0, nl) : restAfterHeader;
    const time = firstTimecode(firstLine) || firstTimecode(rawWithHeader.slice(0, 160));
    const body = restAfterHeader;

    const cameraText = extractCamera(rawWithHeader);
    const lowerBody = body.toLowerCase();
    const isPov = /\bpov\b|first[- ]person|point of view|第一人称|主观视角/.test(lowerBody + ' ' + cameraText.toLowerCase());
    let povType: H3PovType = 'none';
    if (isPov) {
      const probe = (cameraText + ' ' + body).toLowerCase();
      if (
        /her own eyes|from her (?:own )?(?:eyes|pov|perspective)|<picture 1>'?s own eyes|female pov|woman'?s pov|女性视角|女方视角|她的眼睛|her point of view/.test(
          probe,
        )
      ) {
        povType = 'female_pov';
      } else if (
        /his own eyes|from his (?:own )?(?:eyes|pov|perspective)|from the man'?s (?:own )?(?:eyes|pov|perspective)|the viewer'?s eyes|one active man'?s own eyes|active participant'?s (?:own )?eyes|male pov|man'?s pov|男方视角|他的眼睛|his point of view/.test(
          probe,
        )
      ) {
        povType = 'male_pov';
      } else {
        povType = 'other_pov';
      }
    }
    const summarySource = body
      .replace(/\[Camera\][\s\S]*$/i, '')
      .replace(/Camera:[\s\S]*$/i, '')
      .replace(/<d>[\s\S]*?<\/d>/gi, ' ')
      .replace(/^\s*\d{1,2}:\d{2}(?:\.\d+)?\s*/, '')
      .replace(/\s+/g, ' ')
      .trim();
    // 只从核心动作识别姿势，忽略后面附带的“Variation detail / Pose-specific detail”旧细节，
    // 避免旧细节里提到别的姿势导致标签错乱。
    const primaryAction = summarySource.split(/Variation detail:|Pose-specific detail \(zh\):|Specific variation|Scene:/i)[0];
    const poseKey = detectPoseKey(primaryAction);
    const poseLabel = poseKey ? H3_POSE_RECIPES[poseKey].labelZh : '';
    return {
      index: idx + 1,
      shotNumber: m.number,
      start: m.start,
      end: m.end,
      time,
      raw: body.trim(),
      summary: summarySource,
      cameraText,
      cameraTags: detectCameraTags(cameraText, isPov, povType === 'female_pov'),
      isPov,
      povType,
      poseKey,
      poseLabel,
      dialogues: dialogueForBlock(prompt, m.start, m.end),
    };
  });
}

export function hasH3ShotMarkers(prompt: string): boolean {
  return findShotMatches(prompt).length > 0;
}

function stripDialoguePrefix(inner: string): string {
  return inner.replace(/^(\[(?:Chinese|English|中文|英文)\]\s*)/i, '');
}

/**
 * 修改某一镜的某一条台词，只替换 `<d>` 内的正文，保留 [Chinese] 前缀、标签、
 * 说话人、[Camera] 和前后其它内容不变。
 * shotIndex 是 1-based 顺序号；dialogueIndex 是 0-based。
 */
export function editShotDialogue(prompt: string, shotIndex: number, dialogueIndex: number, newText: string): string {
  const block = findShotMatches(prompt)[shotIndex - 1];
  if (!block) return prompt;
  const d = dialogueForBlock(prompt, block.start, block.end)[dialogueIndex];
  if (!d) return prompt;
  const clean = newText.replace(/[\r\n]+/g, ' ').replace(/\s+$/g, '');
  return prompt.slice(0, d.textStart) + clean + prompt.slice(d.textEnd);
}

/** 供 UI 直接按绝对位置替换任意一条台词（已在编辑区编辑过的文本）。 */
export function replaceDialogueRange(prompt: string, textStart: number, textEnd: number, newText: string): string {
  if (!Number.isInteger(textStart) || !Number.isInteger(textEnd) || textStart < 0 || textEnd < textStart || textEnd > prompt.length) return prompt;
  const clean = newText.replace(/[\r\n]+/g, ' ').replace(/\s+$/g, '');
  return prompt.slice(0, textStart) + clean + prompt.slice(textEnd);
}

const PROTECT_RE = /SCENE LOCK\s*:|VOCAL LOCK\s*:|VOICE LOCK\s*:|Action continuity note|\(S\d+\)\s*[:：]|<d>|\[Camera\]|Camera\s*:/i;

function chooseVariantForPose(shot: H3ShotInfo, pose: VideoPosePreset): PoseShotVariant {
  const r = getPoseRecipe(pose);
  if (!shot.isPov) return 'normal';
  if (r.povKind === 'dual' && shot.povType === 'female_pov' && r.povAltAction) return 'povAlt';
  return 'pov';
}

function sceneLeadFrom(rawNarrative: string): string {
  const firstSentence = rawNarrative.match(/^([^.!?。！？]{12,260}[.!?])/);
  if (!firstSentence) return '';
  const s = firstSentence[1].trim();
  if (/[\u4e00-\u9fff]/.test(s)) return '';
  if (/cock|penis|pussy|vagina|naked|nude|thrust|fucking|rides|riding|kneel|spread|suck|lick|orgasm|semen|insert|stroke|pound|thrust/i.test(s)) return '';
  if (/^(?:static|slow|handheld|extreme|medium|close|low[- ]angle|high[- ]angle|camera|pov)/i.test(s)) return '';
  return s;
}

/**
 * 一键替换某一镜的性爱姿势：
 * - 保留 Shot 编号/时间码、SCENE LOCK、VOCAL LOCK、台词块及其说话人、尾部提示；
 * - 替换动作描述为 H3 姿势导演库的英文分镜级描述；
 * - 若原镜是 POV，自动应用该姿势的 POV 版本和 POV 运镜；否则用正机位版本；
 * - 更新 [Camera] 为该姿势推荐运镜。
 */
export function replaceShotPose(prompt: string, shotIndex: number, pose: VideoPosePreset): string {
  const shots = parseH3Shots(prompt);
  const shot = shots[shotIndex - 1];
  if (!shot) return prompt;
  const oldRaw = prompt.slice(shot.start, shot.end);
  const trailing = oldRaw.match(/\s*$/)![0];
  const trimmed = oldRaw.replace(/\s+$/, '');
  const variant = chooseVariantForPose(shot, pose);
  const action = buildPoseShotBody(pose, variant);
  const camera = getPoseCamera(pose, variant);

  const firstNl = trimmed.indexOf('\n');
  const headerMatch = trimmed.match(/^[ \t]*(?:\[\s*Shot\s*\d+\s*\]|【\s*镜头\s*\d+\s*】|镜头\s*\d+\s*[:：])/i);
  const headerEnd = headerMatch ? headerMatch[0].length : 0;
  const isInline = firstNl < 0 || firstNl < headerEnd;

  if (isInline) {
    // 旧式内联：[Shot 1] At 00:05, <中文 or English> Camera: ...
    const header = trimmed.slice(0, headerEnd);
    const time = shot.time || firstTimecode(trimmed.slice(headerEnd));
    const tail = time ? `At ${time}, ${action} Camera: ${camera}` : `${action} Camera: ${camera}`;
    return prompt.slice(0, shot.start) + header + tail + trailing + prompt.slice(shot.end);
  }

  const headerLine = trimmed.slice(0, firstNl);
  const body = trimmed.slice(firstNl + 1);
  const protect = body.match(PROTECT_RE);
  let narrative = protect ? body.slice(0, protect.index!) : body;
  let tail = protect ? body.slice(protect.index!) : '';
  // 如果 narrative 只包含时码（没有动作描述），直接替换空动作
  narrative = narrative.trim();
  const lead = sceneLeadFrom(narrative);

  if (lead) narrative = lead + ' ';
  else narrative = '';

  // 替换尾部 [Camera] / Camera: 段（保留其前后其它内容）
  const lowerTail = tail.toLowerCase();
  let camPos = lowerTail.lastIndexOf('[camera]');
  let camSkip = 8;
  if (camPos < 0) {
    camPos = lowerTail.lastIndexOf('camera:');
    camSkip = 7;
  }
  if (camPos >= 0) {
    const beforeCam = tail.slice(0, camPos);
    const afterCam = tail.slice(camPos + camSkip);
    const afterNl = afterCam.indexOf('\n');
    const rest = afterNl >= 0 ? afterCam.slice(afterNl) : '';
    tail = beforeCam + `[Camera] ${camera}` + rest;
  } else if (tail) {
    tail = tail.replace(/\s+$/, '') + ` [Camera] ${camera}`;
  } else {
    tail = `[Camera] ${camera}`;
  }
  const cleanTail = tail.replace(/^\s+/, '');
  const joiner = cleanTail.startsWith('[Camera]') ? '\n' : ' ';
  // 当 narrative 是保留的场景线索时，英文动作仍要完整跟在后面
  const finalBody = lead ? `${lead} ${action}${joiner}${cleanTail}` : `${action}${joiner}${cleanTail}`;
  return prompt.slice(0, shot.start) + headerLine + '\n' + finalBody + trailing + prompt.slice(shot.end);
}

const CATEGORY_MEMBERS: Record<PoseCategory, H3PoseKey[]> = {
  all: [],
  oral: ['blowjob', 'cunnilingus', 'fingering'],
  '69': ['sixtyNine'],
  rear: ['doggy', 'standingRear', 'proneBone', 'spooning', 'wheelbarrow', 'pileDriver'],
  missionary: ['missionary', 'butterfly', 'lotus', 'standingCarry'],
  cowgirl: ['cowgirl', 'reverseCowgirl'],
  standing: ['standingRear', 'standingCarry', 'wheelbarrow'],
  multi: ['multi'],
  other: ['climax', 'creampieAftermath', 'undressing', 'masturbation', 'opening', 'other'],
};

export function poseCategoryOf(pose: VideoPosePreset): PoseCategory {
  const key = resolveH3PoseKey(pose);
  for (const cat of Object.keys(CATEGORY_MEMBERS) as PoseCategory[]) {
    if (cat !== 'all' && cat !== 'other' && CATEGORY_MEMBERS[cat].includes(key)) return cat;
  }
  return CATEGORY_MEMBERS.other.includes(key) ? 'other' : 'other';
}

export function filterPosePresets(presets: VideoPosePreset[], category: PoseCategory, keyword = ''): PoseFilterResult[] {
  const kw = keyword.trim().toLowerCase();
  return presets
    .map((preset) => {
      const r = getPoseRecipe(preset);
      return { preset, labelZh: r.labelZh, labelEn: r.labelEn, key: r.key, povKind: r.povKind };
    })
    .filter((item) => {
      // 分类允许重叠（例如 standingRear 同时属于 rear / standing），直接按成员集合过滤
      if (category !== 'all' && !CATEGORY_MEMBERS[category].includes(item.key)) return false;
      if (!kw) return true;
      const p = item.preset;
      return `${p.nameZh} ${p.name} ${item.labelZh} ${item.labelEn} ${p.prompt}`.toLowerCase().includes(kw);
    });
}
