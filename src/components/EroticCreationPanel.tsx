import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles, Loader2, Play, Copy, Check, X, ChevronDown, ChevronUp, Video, Wand2, Settings2, Clock, Hash, Brain, Film, ListOrdered, Image as ImageIcon, Layers } from 'lucide-react';
import { streamGenerateH3DnaPrompt, type ImageDnaResult } from '../services/promptApi';
import { ImageDnaPanel } from './ImageDnaPanel';
import { SeriesWorkbench } from './SeriesWorkbench';
import { compressDataUrlIfNeeded, isHeicDataUrl } from '../utils/imagePreprocess';
import { H3_DNA_SCENE_LOCK_ANCHOR } from '../utils/h3FirstFrameConstraint';
import { normalizeEroticFlow } from '../utils/eroticPromptFlow';

// ──────────────────────────────────────────────────────────────────────────────
// 共享「情色创作模式」面板
// ──────────────────────────────────────────────────────────────────────────────
//
// 三个图生视频页面（MiniMaxH3 / 长视频 v1.1 / 长视频 V2）共用同一套 UI + 逻辑。
// 父页面负责：
//   1. 维护 `images` / `prompt` / DNA / 情色模式开关 / 方向 / 时长 / 条数 等状态
//   2. 上传/选择参考图、提交任务、保存历史
// 本组件负责：
//   - 渲染 3 个 Skill 触发器（3 分钟成人短片 / 10 集成人短剧 / 自定义主题系列）+ 时长/条数快捷按钮
//   - 调 Grok-4.6 流式生成 H3 提示词
//   - 渲染结果卡片（每条提示词可：编辑 / 复制 / 使用 / 一键生成 / 发送到长视频）
// 父组件只需传入状态和回调即可复用本组件，无需关心流式通信细节。
//
// 默认模型：Grok-4.6（由后端 /api/prompt/generate/h3-dna/stream 固定）。
// ──────────────────────────────────────────────────────────────────────────────

/** 视频时长选项（秒） */
export type EroticDuration = 15 | 30 | 60 | 120 | 180 | 240;
/** 创作方向 */
export type EroticLevel = 'soft' | 'normal' | 'sm' | 'rape' | 'gangbang';
/** 单条补充信息模式 */
export type SupplementaryMode = 'unified' | 'individual';

/** 通用图片描述（兼容所有页面的图片格式） */
export interface EroticImageRef {
  path: string;
  preview: string;
}

/** Skill 触发器（一键套用时长 + 条数 + 用户提示词） */
export interface SkillPreset {
  id: string;
  /** 触发器展示名（中文短） */
  label: string;
  /** 触发器副标题（最长 20 字） */
  hint: string;
  /** 图标（lucide-react） */
  icon: React.ReactNode;
  /** 套用时长（秒） */
  duration: EroticDuration;
  /** 套用条数 */
  count: number;
  /** 套用的方向 */
  level: EroticLevel;
  /** 套用到 prompt 输入框的内容（用户可继续编辑） */
  userHint: string;
  /** 套用后是否自动开始生成（默认 false） */
  autoStart?: boolean;
}

/** 3 个 Skill 触发器（来自 adult-short-film-from-image SKILL，去重后保留） */
export const SKILL_PRESETS: SkillPreset[] = [
  {
    id: '3min-short-film',
    label: '3 分钟成人短片',
    hint: '用图片写一个 3 分钟成人小短片',
    icon: <Film size={12} />,
    duration: 180,
    count: 1,
    level: 'normal',
    userHint: '根据这张参考图生成 3 分钟成人短片：严格锁定参考图 DNA 场景，按主文案自动识别单人/多人、自愿/非自愿并匹配统一框架；完整起承转合与 5 阶段（开场-前戏-中段-高潮-收尾）全部展开，真实描写剧情动作与性爱，衣着随阶段推进。',
  },
  {
    id: '10-episode-series',
    label: '10 集成人短剧',
    hint: '根据照片设计 10 集成人短剧',
    icon: <ListOrdered size={12} />,
    duration: 60,
    count: 10,
    level: 'normal',
    userHint: '根据这张照片设计 10 集成人短剧的大纲与每集分镜（每集 60s）；每集独立成段、剧情连贯递进，严格锁定 DNA 场景；每集按主文案自动识别单人/多人、自愿/非自愿并套用统一 H3 框架。',
  },
  {
    id: 'custom-theme',
    label: '自定义主题系列',
    hint: '输入完整新主题，生成系列脚本',
    icon: <Wand2 size={12} />,
    duration: 60,
    count: 3,
    level: 'normal',
    userHint: '请根据下方输入的完整主题生成系列大纲与每集分镜（每集 60s），每集独立成段、剧情连贯递进；严格锁定参考图 DNA 场景，根据主题自动识别单人/多人、自愿/非自愿/强奸/轮奸并套用统一框架，主体符合参考图角色外观。',
  },
];

/** 时长选项（与后端 schema 同步） */
export const DURATION_OPTIONS: { value: EroticDuration; label: string; sub: string }[] = [
  { value: 15,  label: '15秒',  sub: '短' },
  { value: 30,  label: '30秒',  sub: '中' },
  { value: 60,  label: '1分钟', sub: '标准' },
  { value: 120, label: '2分钟', sub: '长' },
  { value: 180, label: '3分钟', sub: '完整' },
  { value: 240, label: '4分钟', sub: '加长' },
];

/** 条数选项（与后端 schema 同步：1-30） */
export const COUNT_OPTIONS = [
  { value: 3,  label: '3条' },
  { value: 5,  label: '5条' },
  { value: 10, label: '10条' },
  { value: 20, label: '20条' },
  { value: 30, label: '30条' },
] as const;

/** 创作方向（与后端 Literal 同步） */
const LEVEL_OPTIONS: { value: EroticLevel; label: string; gradient: string; hint: string }[] = [
  { value: 'soft',   label: '纯情色', gradient: 'from-pink-400 to-rose-400',  hint: '单人自慰/自摸/情色展示，无男性、无插入、无射精' },
  { value: 'normal', label: '带性爱', gradient: 'from-rose-400 to-red-400',   hint: '默认一男一女自愿；按文案自动识别单人/多人/强制，真实插入+射精收尾' },
  { value: 'sm',     label: 'SM重口味', gradient: 'from-red-400 to-orange-400', hint: '自愿 BDSM；道具与支撑仅限 DNA 场景内，按阶段推进' },
  { value: 'rape',   label: '强奸', gradient: 'from-rose-500 to-fuchsia-500', hint: '单人非自愿强制：威胁、暴力制服、强迫脱衣/口交/插入，1男1女' },
  { value: 'gangbang', label: '轮奸（多人强制）', gradient: 'from-fuchsia-500 to-purple-500', hint: '两名男性+一名女性（双男全程参与、一黑一白），威胁+暴力制服+轮辱' },
];

// ─── 单条结果卡片 ───────────────────────────────────────────────────────────

export interface EroticPromptCardProps {
  index: number;
  prompt: string;
  duration: EroticDuration;
  imagePreview?: string;
  imagePath?: string;
  onUse: (prompt: string) => void;
  onSendToLongVideo?: (prompt: string) => void;
  onSendToLongVideoV2?: (prompt: string) => void;
  onGenerateVideo: (prompt: string) => void;
  onSuccess?: (msg: string) => void;
  onError?: (msg: string) => void;
}


// 情色创作生成的 H3 提示词缺少说话人标签与 speaker_mapping → 统一补齐，避免火星语。
const _MALE_CMD = /(?:不要出声|不许出声|乖乖听话|乖乖含住|乖乖坐上去|夹紧|张嘴|把嘴张开|跪下|含住|含深|含到底|吞进去|别动|站好|继续含|转过来|腿抬好|别停|坐上去|抬头|看镜头|我操死你|操死你|小骚货|骚货|闭嘴|弄死|老实点|再叫|按住|不许叫|不准叫|欠干|欠操|操烂|别逼我|自找的|给我含|给我趴|撑好|翘起来|求我)/;
const _FEMALE_PLEA = /(?:求求你|放过|不要|疼|轻点|停|别这样|别插|我怕|别碰)/;

/** 一镜一主动作：只保留最后一个“人物+动作”句 + 状态句 + 台词句。 */
function oneActionShot(line: string): string {
  const pm = line.match(/^(\[Shot\s+\d+\]\s*\d{2}:\d{2}\.\d{3})\s*/);
  const prefix = pm ? pm[1] : '';
  const body = prefix ? line.slice(pm![0].length) : line;
  const parts = body.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (parts.length <= 2) return line;
  const isAction = (x: string) => /\b(?:he|she|his|her|man|woman)\b/i.test(x) && /\b\w+(?:s|ed|ing)\b/.test(x);
  const isState = (x: string) => /^(?:Fully clothed|Both are fully nude|Clothing|No clothing|She is|He is fully)/i.test(x);
  let last = -1;
  for (let i = 0; i < parts.length; i++) if (isAction(parts[i])) last = i;
  if (last < 0) return line;
  return `${prefix} ${parts.filter((x, i) => i === last || isState(x) || /<d>/.test(x)).join(' ')}`.trim();
}


/** 逐镜状态：不用 [State] 元标签，直接把状态写成 shot 正文的一句自然语言。 */
function addShotStateLines(text: string): string {
  const chunks = text.split(/(?=\[Shot\s+\d+\])/);
  let female = 'dressed';
  let male = 'dressed';
  let inserted = false;
  return chunks.map((chunk) => {
    if (!/^\[Shot\s+\d+\]/.test(chunk)) return chunk;
    const body = chunk;
    // 进入本镜时的状态先记下：本镜自己的脱衣/插入不能写成“已经 nude / 已经插入”。
    const enteringFemale = female;
    const enteringMale = male;
    const enteringInserted = inserted;
    // 性别必须分开判定，避免 “he is fully nude” 把女性也标成全裸
    const femaleFully = /她[^。]{0,30}(全裸|赤裸|裸体)|<Picture 1>[^.\n]{0,30}(fully nude|completely nude|naked|top naked)|she[^.\n]{0,30}(fully nude|completely nude|naked)|her[^.\n]{0,20}(nude|bare body)|下身(完全)?裸|泳裤[^。]{0,12}(褪|膝弯)|panties[^.]{0,12}(down|knees)|dress[^.]{0,12}ankles/i.test(body);
    const femalePartial = /乳房[^。]{0,20}(裸露|露出)|上身赤裸|her[^.\n]{0,20}bare breasts|breasts[^.]{0,12}(bare|exposed)|topless|dress[^.]{0,12}(waist|knees|ankles)|skirt[^.]{0,12}(waist|knees)|straps?[^.]{0,12}(down|off)/i.test(body);
    if (/still (?:fully )?dressed|pants still on|shirt still on|top still on/i.test(body) && !/fully nude/i.test(body)) female = '初始着装';
    else if (/pants (?:at the|around the) (?:knees|ankles)|shirt (?:at|around) the waist/i.test(body)) female = '半裸';
    else if (femaleFully) female = '全裸';
    else if (femalePartial) female = '半裸';
    const maleFully = /男性[^。]{0,12}全裸|他[^。]{0,12}全裸|男性全裸|<Picture 2>[^.\n]{0,24}(fully nude|completely nude|naked)|(?:fully nude|completely nude|naked)[^.\n]{0,20}<Picture 2>|(?:strips?|stripped|gets?|is)[^.\n]{0,40}until fully nude|\bhe\b[^.\n]{0,20}(fully nude|completely nude|naked)|his[^.\n]{0,15}(erect penis|hard cock)|(?:erect|hard|throbbing)[^.\n]{0,12}(?:penis|cock)/i.test(body);
    if (maleFully) male = '全裸';
    // 只有“阴茎插入”才算 intercourse；手指/道具插入不算
    if (/(?:penis|cock|阴茎)[^.]{0,24}(?:insert|penetrat|enter|插入)|(?:insert|penetrat|插入)[^.]{0,24}(?:penis|cock|阴茎)|inside her vagina|buried[^.]{0,20}(?:cock|penis)|骑乘|后入|传教士|cowgirl|missionary|doggy/i.test(body)) {
      inserted = true;
      // 已插入即视为性交状态，避免后续镜头再出现“still dressed”触发重复脱衣
      female = '全裸';
      male = '全裸';
    }
    if (/口交|深喉|含住[^。]{0,10}阴茎|oral/i.test(body)) {
      if (female === 'dressed') female = '半裸';
    }
    // 只用英文状态句，且每个 shot 只保留一条；中文提示词也统一英文状态，避免中英各一份
    const _shes = enteringInserted ? 'fully nude'
      : enteringFemale === '全裸' ? 'fully nude'
      : enteringFemale === '半裸' ? 'partially nude (topless / lower clothing may remain)' : 'still dressed';
    const _hes = enteringInserted ? 'fully nude' : enteringMale === '全裸' ? 'fully nude' : 'still dressed';
    const state = `Current state at this shot: she is ${_shes}; he is ${_hes}${enteringInserted ? '; intercourse is already in progress' : ''}.`;
    let cleaned = body
      .replace(/\[State\][^\n]*\n?/g, '')
      .replace(/Current state at this shot:[^\n]*\n?/gi, '')
      .replace(/当前状态：[^\n]*\n?/g, '');
    // 防空镜：只剩时间戳/台词/状态时，补一句连续动作，避免模型生成空段或重复上一镜
    const _content = cleaned.replace(/^\[Shot\s+\d+\]\s*\d{2}:\d{2}\.\d{3}\s*/,'').replace(/<d>[\s\S]*?<\/d>/g,'').trim();
    if (_content.length < 35) {
      cleaned = cleaned.replace(/\s*$/, ' The same continuous action carries over from the previous shot without resetting position or repeating the entrance.');
    }
    return cleaned.replace(/^(\[Shot\s+\d+\]\s*\d{2}:\d{2}\.\d{3}\s*)\n?/, `$1\n${state}\n`);
  }).join('');
}


/** 插入姿势连续性 + 数量要求 + 高潮潮水特写。
 * 允许多个姿势，但禁止 A→B→A 来回跳；姿势变化必须是转身/起身即可完成的连贯切换。
 * <=60s 至少 2 个插入姿势；60-120s 至少 3 个。 */
function enforcePositionContinuity(text: string): string {
  const posDefs: Array<[RegExp, string]> = [
    [/reverse cowgirl/i, 'reverse cowgirl'],
    [/cowgirl/i, 'cowgirl'],
    [/missionary/i, 'missionary'],
    [/doggy|from behind/i, 'doggy'],
    [/standing/i, 'standing'],
    [/spoon/i, 'spoon'],
    [/lotus/i, 'lotus'],
  ];
  const chunks = text.split(/(?=\[Shot\s+\d+\])/);
  // 总时长：取最后一个时间戳
  const stamps = [...text.matchAll(/\[Shot\s+\d+\]\s*(\d{2}):(\d{2})\.(\d{3})/g)];
  const totalSec = stamps.length ? Number(stamps[stamps.length - 1][1]) * 60 + Number(stamps[stamps.length - 1][2]) : 120;
  const needPos = totalSec > 60 ? 3 : 2;

  const insertIdx: number[] = [];
  const seq: string[] = [];
  chunks.forEach((c, i) => {
    if (!/^\[Shot\s+\d+\]/.test(c)) return;
    if (/插入|penetrat|inside her|buried|impale|fuck/i.test(c)) {
      insertIdx.push(i);
      const hit = posDefs.find(([re]) => re.test(c));
      seq.push(hit ? hit[1] : '');
    }
  });
  // 去 A→B→A：出现过的姿势若与上一个不同但之前出现过，强制保持上一个
  for (let i = 1; i < seq.length; i++) {
    if (seq[i] && seq[i] !== seq[i - 1] && seq.slice(0, i).includes(seq[i])) {
      seq[i] = seq[i - 1];
    }
  }
  // 只有镜头正文明确写“转身/换姿势”才允许改变；否则沿用上一姿势，避免反骑乘里突然写 doggy
  for (let i = 1; i < seq.length; i++) {
    const c = chunks[insertIdx[i]] || '';
    const transition = /reposition|turns? (?:over|around|onto)|switches?|changes? position|moves? (?:into|onto)|起身|转身|翻身|换姿势|改成/i.test(c);
    if (seq[i] && seq[i] !== seq[i - 1] && !transition) seq[i] = seq[i - 1];
  }
  const distinct = [...new Set(seq.filter(Boolean))];
  const out = [...chunks];
  insertIdx.forEach((ci, k) => {
    let c = out[ci];
    const target = seq[k];
    if (target) {
      for (const [re, name] of posDefs) {
        if (name !== target && re.test(c)) c = c.replace(re, target);
      }
      if (!new RegExp(target.replace(' ', '\\s+'), 'i').test(c)) {
        c = c.replace(/^(\[Shot\s+\d+\]\s*\d{2}:\d{2}\.\d{3}\s*)/, `$1\nShe repositions smoothly into ${target} without breaking the action. `);
      }
    }
    out[ci] = c;
  });
  const insertBeforeSoundscape = (chunk: string, sentence: string) => {
    const idx = chunk.search(/overall_soundscape\s*:/i);
    if (idx >= 0) return chunk.slice(0, idx) + sentence + '\n' + chunk.slice(idx);
    return chunk.replace(/\s*$/, ' ' + sentence);
  };
  // 潮吹只保留 2 处：中段一次 + 收尾高潮一次，避免每个镜头都喷
  const shotIdx = out.map((c, i) => (/^\[Shot\s+\d+\]/.test(c) ? i : -1)).filter(i => i >= 0);
  const orgasmIdx = shotIdx.filter(i => /orgasm|climax|高潮/i.test(out[i]));
  const picked: number[] = [];
  if (orgasmIdx.length) {
    const last = orgasmIdx[orgasmIdx.length - 1];
    const mid = orgasmIdx.find(i => i !== last && shotIdx.indexOf(i) >= Math.floor(shotIdx.length * 0.35) && shotIdx.indexOf(last) - shotIdx.indexOf(i) >= 3);
    if (mid !== undefined) picked.push(mid);
    picked.push(last);
  } else if (shotIdx.length >= 3) {
    picked.push(shotIdx[shotIdx.length - 2]);
  }
  [...new Set(picked)].slice(0, 2).forEach((i) => {
    out[i] = insertBeforeSoundscape(out[i], 'A clear jet of squirt sprays from her vulva, captured in an explicit close-up on the gushing fluid.');
  });
  return out.join('').replace(/reverse\s+reverse\s+cowgirl/gi, 'reverse cowgirl');
}


/** SM 逻辑：控制扇打次数；锁定第一次进入的孔道，避免肛门/阴道来回跳。 */
function enforceSmConsistency(text: string): string {
  const chunks = text.split(/(?=\[Shot\s+\d+\])/);
  let impact = 0;
  let orifice = '';
  const analRe = /\b(anal|anus|肛)\b/i;
  const vagRe = /\b(vagina|vaginal|阴道)\b/i;
  return chunks.map((chunk) => {
    if (!/^\[Shot\s+\d+\]/.test(chunk)) return chunk;
    let out = chunk;
    // 扇打/拍打最多 2 次，其余删除
    const hit = /spank|slap|掌掴|扇脸|拍打[^。]*(臀|脸)|open[- ]palm/i.test(out);
    if (hit) {
      impact += 1;
      if (impact > 2) {
        out = out.replace(/[^.]*?(spank|slap|掌掴|扇脸|open[- ]palm)[^.]*\./gi, '');
      }
    }
    // 插入镜头必须有身体接触，防止“对着空气抽插”
    if (/thrust|penetrat|inside her|rear-entry|(?:missionary|cowgirl|doggy)[^.]{0,20}(?:position|pose|riding|fuck)|(?:penis|cock)[^.]{0,30}(?:inside|enter|buried)/i.test(out)) {
      const hasContact = /(?:penis|cock)[^.\n]{0,60}(?:inside|in her|sheath|buried|stretch)|(?:vagina|anus)[^.\n]{0,40}(?:grip|clench|stretch|around)/i.test(out);
      if (!hasContact) {
        const hole = orifice === 'anal' ? 'anus' : 'vagina';
        const sentence = ` His erect penis stays fully sheathed inside her ${hole}, pelvis flush to pelvis with no visible gap.`;
        const si = out.search(/overall_soundscape\s*:/i);
        out = si >= 0 ? out.slice(0, si) + sentence + '\n' + out.slice(si) : out.replace(/\s*$/, sentence);
      }
    }
    // 孔道锁定：第一次 anal 后，后续 vagina 改成 anus；反之亦然
    if (!orifice && analRe.test(out)) orifice = 'anal';
    else if (!orifice && vagRe.test(out)) orifice = 'vaginal';
    if (orifice === 'anal') out = out.replace(/\b(vagina|vaginal)\b/gi, 'anus').replace(/阴道/g, '肛门');
    if (orifice === 'vaginal') out = out.replace(/\b(anal|anus)\b/gi, 'vagina').replace(/肛门/g, '阴道');
    return out;
  }).join('');
}



/** SM 道具必须在男主入场后才出现；入场前删除道具句。 */
function enforcePropGating(text: string): string {
  const chunks = text.split(/(?=\[Shot\s+\d+\])/);
  let maleAt = -1;
  chunks.forEach((c, i) => {
    if (i === 0 || !/^\[Shot\s+\d+\]/.test(c)) return;
    if (maleAt < 0 && /<Picture 2>|\bthe man\b|male partner|man enters|he enters/i.test(c)) maleAt = i;
  });
  if (maleAt < 1) return text;
  const propRe = /[^.]*?(nipple clamp|shibari|rope harness|body harness|ball gag|blindfold|spreader bar|leather cuff|wrist cuff)[^.]*\./gi;
  return chunks.map((c, i) => (i < maleAt ? c.replace(propRe, '') : c)).join('');
}


export function normalizeEroticPrompt(raw: string): string {
  let p = String(raw || '');
  if (!p) return p;
  p = p.replace(/(?:\(S[12]\):\s*)?<d>([\s\S]*?)<\/d>/g, (m, inner, offset) => {
    let body = String(inner);
    if (!/^\s*\[/.test(body)) body = `[Chinese] ${body}`;
    // 男性脏话统一成指定台词
    body = body.replace(/我操死你(?!，小骚货)/g, '我操死你，小骚货');
    const txt = body.replace(/^\s*\[[^\]]+\]\s*/, '').trim();
    // 男命令优先：明确命令词 → S2，即使句子里含“不要”（不要出声/不要动）。
    const isMale = _MALE_CMD.test(txt);
    const isFemale = !isMale && _FEMALE_PLEA.test(txt);
    // 句前主语优先：他/男性/男人 → S2；她/女性/女人 → S1
    const before = String(p).slice(Math.max(0, Number(offset) - 30), Number(offset));
    const subjMale = /(他|男性|男人)[^。！？\n]{0,12}[。：:]?\s*$/.test(before) || /他(?:说|道|命令|低吼|开口|问)/.test(before);
    const subjFemale = /(她|女性|女人)[^。！？\n]{0,12}[。：:]?\s*$/.test(before) || /她(?:说|道|哀求|哭|开口|问)/.test(before);
    const existing = m.match(/\(S[12]\)/)?.[0];
    const who = subjMale ? 'S2' : subjFemale ? 'S1' : isMale ? 'S2' : isFemale ? 'S1' : (existing ? existing.slice(1, -1) : 'S1');
    return `(${who}): <d>${body}</d>`;
  });
  // H3 DNA Unified V2：分镜/时间戳/角色/阶段/台词已由后端 V2 框架严格锁定，
  // 不能再套旧的单动作/单说话人/末镜强制射精等收敛逻辑，否则会破坏 26 镜结构与多人/强迫剧情。
  if (/\[H3_DNA_V2\]|\[Shot\s+\d+\]\s*At\s+\d{2}:\d{2}\.\d{3}/.test(p)) {
    p = p.replace(/speaker_mapping\s*:\s*\{[^}]*\}/, 'speaker_mapping: {"S1":"Chinese (Mandarin)_Adult_Female_Soft","S2":"Chinese (Mandarin)_Adult_Male_Low"}');
    if (!/^speaker_mapping\s*:/m.test(p)) {
      p = `${p.trimEnd()}\n\nspeaker_mapping: {"S1":"Chinese (Mandarin)_Adult_Female_Soft","S2":"Chinese (Mandarin)_Adult_Male_Low"}`;
    }
    return p;
  }
  // 一镜一说话人：同一镜头内多句台词只保留一句（优先男命令 S2）
  p = p.replace(/(\[Shot\s+\d+\][\s\S]*?)(?=\n\[Shot\s+\d+\]|\noverall_soundscape|$)/g, (block) => {
    const ds = [...block.matchAll(/\(S[12]\):\s*<d>[\s\S]*?<\/d>/g)];
    if (ds.length <= 1) return block;
    const keep = ds.find((d) => /^\(S2\)/.test(d[0])) || ds[0];
    let out = block;
    for (const d of ds) if (d[0] !== keep[0]) out = out.replace(d[0], '');
    return out.replace(/[ \t]{2,}/g, ' ').replace(/\s+\n/g, '\n');
  });

  // 一镜一主动作 + 禁止转身：去掉 then 链，turns/spins 改为 repositions/moves
  p = p.split('\n').map((line) => {
    if (!/^\[Shot\s+\d+\]/.test(line.trim())) return line;
    let s2 = line
      .replace(/\bturns?\s+her\s+back\s+to\b/gi, 'repositions with her back to')
      .replace(/\bturns?\s+her\s+to\s+face\b/gi, 'repositions her to face')
      .replace(/\bturns?\s+around\b/gi, 'repositions')
      .replace(/\bturns?\s+to\b/gi, 'repositions toward')
      .replace(/\bspins?\b/gi, 'moves')
      // 去掉“then”后的第二个动作（保留第一个动作 + 状态句）
      .replace(/\b(?:He|She|The man|The woman)\s+then\s+[^.]*\./gi, '')
      .replace(/\s*(?:;|,)?\s*(?:and\s+)?then\s+[^.]*\./gi, '.')
      // 去掉元叙述（不是画面）
      .replace(/\bThis is the (?:single|only) ejaculation[^.]*\./gi, '')
      .replace(/\bFirst insertion of[^.]*\./gi, '')
      .replace(/\bNo change of position[^.]*\./gi, '');
    s2 = s2.replace(/[ \t]{2,}/g, ' ').replace(/\.\s*\./g, '.');
    return oneActionShot(s2);
  }).join('\n');

  // 全局台词去重：同一句 <d> 只保留第一次，后续镜头删除，避免重复朗读
  {
    const seen = new Set<string>();
    p = p.split('\n').map((line) => {
      const mm = line.match(/\(S[12]\):\s*<d>([\s\S]*?)<\/d>/);
      if (!mm) return line;
      const key = mm[1].replace(/^\s*\[[^\]]+\]\s*/, '').trim();
      if (!key) return line;
      if (seen.has(key)) return line.replace(/\(S[12]\):\s*<d>[\s\S]*?<\/d>/, '').replace(/[ \t]{2,}/g, ' ').trim();
      seen.add(key);
      return line;
    }).join('\n');
  }
  // 去掉模板套话与“承接上一镜”字样
  p = p.replace(/^.*视频总时长[^\n]*分镜[^\n]*$/gm, '');
  p = p.replace(/^视频采用真实感[^\n]*$/gm, '');
  p = p.replace(/承接上一镜[^。\n]*[。，,]?/g, '');
  p = p.replace(/Continuing from the previous shot,?\s*/gi, '');
  p = p.replace(/Continuing (?:the|from the)[^.]*\.\s*/gi, '');
  p = p.replace(/^\s*\d{2,3}\s*seconds,\s*\d+\s*shots[^\n]*$/gmi, '');
  p = p.replace(/\[State\][^\n]*\n?/g, '');
  // summary 里“only 单一姿势”会直接限制模型，改成允许连贯换位
  p = p.replace(/Main insertive pose is ([^.]+?) only\./gi, 'Insertive sequence starts in $1, then transitions smoothly into another position with a clear body turn.');
  p = p.replace(/main insertive pose is ([^.]+?) only/gi, 'insertive sequence starts in $1, then transitions smoothly into another position');
  p = p.replace(/still only this one position[^.]*\.?/gi, '');
  p = p.replace(/only this one position[^.]*\.?/gi, '');
  p = enforcePropGating(p);
  p = enforceSmConsistency(p);
  p = enforcePositionContinuity(p);
  // 收尾必须有明确射精：内射 / 颜射 / 口爆 / 臀部射精，四选一
  {
    const chunks = p.split(/(?=\[Shot\s+\d+\])/);
    let lastShot = -1;
    for (let i = 0; i < chunks.length; i++) if (/^\[Shot\s+\d+\]/.test(chunks[i])) lastShot = i;
    if (lastShot >= 0) {
      const hasCum = /creampie|facial|ejaculat|射精|颜射|口爆|体内射精|臀部射精|cumshot/i.test(chunks[lastShot]);
      if (!hasCum) {
        const body = chunks[lastShot];
        const ending = /mouth|oral|throat|口|嘴/i.test(body)
          ? ' He ejaculates thick semen into her open mouth and across her lips for the only cumshot of the film.'
          : /vagina|inside her|penetrat/i.test(body)
            ? ' He ejaculates deep inside her vagina for the only creampie of the film, thick semen overflowing the junction.'
            : ' He ejaculates thick semen onto her buttocks for the only visible cumshot of the film.';
        const _i = body.search(/overall_soundscape\s*:/i);
        chunks[lastShot] = _i >= 0 ? body.slice(0, _i) + ending + '\n' + body.slice(_i) : body.replace(/\s*$/, ending);
      }
    }
    p = chunks.join('');
  }
  p = addShotStateLines(p);

  // 主体定义统一：若只有 <Picture 1> 没有 <Subject 1>，补成 <Subject 1> 是 <Picture 1>
  if (/^subject_definitions\s*:/m.test(p) && !/<Subject\s+1>/.test(p)) {
    p = p.replace(/^<Picture\s+1>\s*是/m, '<Subject 1> 是 <Picture 1>');
  }
  // speaker_mapping 统一为 S1/S2，避免中文键导致配音错位
  p = p.replace(/speaker_mapping\s*:\s*\{[^}]*\}/, 'speaker_mapping: {"S1":"Chinese (Mandarin)_Adult_Female_Soft","S2":"Chinese (Mandarin)_Adult_Male_Low"}');
  if (!/^speaker_mapping\s*:/m.test(p)) {
    p = `${p.trimEnd()}\n\nspeaker_mapping: {"S1":"Chinese (Mandarin)_Adult_Female_Soft","S2":"Chinese (Mandarin)_Adult_Male_Low"}`;
  }
  // 最后做一次流程收敛：重复脱衣、状态句错位、多次射精、火星语 token 等
  p = normalizeEroticFlow(p);
  return p;
}

function EroticPromptCard({
  index,
  prompt,
  duration,
  imagePreview,
  imagePath,
  onUse,
  onSendToLongVideo,
  onSendToLongVideoV2,
  onGenerateVideo,
  onSuccess,
  onError,
}: EroticPromptCardProps) {
  const [editingPrompt, setEditingPrompt] = useState(prompt);
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState('');
  const genTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isEditing) setEditingPrompt(prompt);
    setCollapsed(true);
  }, [prompt, isEditing]);

  const handleCopy = async () => {
    const textToCopy = editingPrompt || prompt;
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = textToCopy;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch {
        return false;
      }
    };
    try {
      let ok = false;
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(textToCopy);
          ok = true;
        } catch {
          ok = fallback();
        }
      } else {
        ok = fallback();
      }
      if (!ok) throw new Error('copy failed');
      setCopied(true);
      onSuccess?.('提示词已复制');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('[EroticPromptCard] 复制失败', err);
      onError?.('复制失败，请手动选择文本复制');
    }
  };

  // 生成完成后，任务列表广播结果，卡片按提示词匹配显示预览视频
  useEffect(() => {
    const handler = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      if (typeof d.prompt === 'string' && d.prompt.trim() === prompt.trim() && d.videoUrl) {
        setVideoUrl(d.videoUrl);
        setGenerating(false);
        if (genTimerRef.current) { window.clearTimeout(genTimerRef.current); genTimerRef.current = null; }
      }
    };
    const failHandler = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      if (typeof d.prompt === 'string' && d.prompt.trim() === prompt.trim()) {
        setGenerating(false);
        if (genTimerRef.current) { window.clearTimeout(genTimerRef.current); genTimerRef.current = null; }
      }
    };
    const startedHandler = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      if (typeof d.prompt === 'string' && d.prompt.trim() === prompt.trim() && d.taskId) setActiveTaskId(String(d.taskId));
    };
    window.addEventListener('nsfwxo:daotai-started', startedHandler);
    window.addEventListener('nsfwxo:daotai-finished', handler);
    window.addEventListener('nsfwxo:daotai-failed', failHandler);
    return () => {
      window.removeEventListener('nsfwxo:daotai-started', startedHandler);
      window.removeEventListener('nsfwxo:daotai-finished', handler);
      window.removeEventListener('nsfwxo:daotai-failed', failHandler);
      if (genTimerRef.current) window.clearTimeout(genTimerRef.current);
    };
  }, [prompt]);

  const handleCancelVideo = async () => {
    try {
      await fetch('/api/daotai/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: activeTaskId, prompt: editingPrompt }),
      });
    } catch {
      // ignore
    }
    setGenerating(false);
    setActiveTaskId('');
    if (genTimerRef.current) { window.clearTimeout(genTimerRef.current); genTimerRef.current = null; }
  };

  const handleGenerateVideo = () => {
    if (generating) return;
    setGenerating(true);
    onGenerateVideo(editingPrompt);
    // 兜底：10 分钟未返回结果则恢复按钮
    genTimerRef.current = window.setTimeout(() => setGenerating(false), 10 * 60 * 1000);
  };

  return (
    <div className="rounded-xl border border-pink-200 bg-white overflow-hidden">
      {/* 折叠态：单行紧凑菜单 */}
      <div
        onClick={() => setCollapsed(c => !c)}
        className="flex items-center justify-between gap-2 px-3 py-2 bg-gradient-to-r from-pink-50 to-rose-50 cursor-pointer hover:from-pink-100 hover:to-rose-100 transition-colors"
        role="button"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="flex-shrink-0 flex items-center justify-center w-5 h-5 rounded-full bg-pink-500 text-white text-[10px] font-bold">
            {index + 1}
          </span>
          <span className="text-[10px] font-medium text-pink-600 truncate min-w-0">
            {duration >= 120 ? `${duration / 60}分钟` : `${duration}秒`} · {editingPrompt.slice(0, 28).replace(/\n/g, ' ')}{editingPrompt.length > 28 ? '...' : ''}
          </span>
        </div>
        <div className="flex items-center gap-0.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          {onSendToLongVideo && (
            <button
              onClick={() => onSendToLongVideo(editingPrompt)}
              title="发送至长视频 v1.1"
              className="flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-violet-100 text-violet-600 text-[9px] font-medium hover:bg-violet-200 transition-colors"
            >
              <Video size={9} />
              长视频
            </button>
          )}
          {onSendToLongVideoV2 && (
            <button
              onClick={() => onSendToLongVideoV2(editingPrompt)}
              title="发送至长视频 V2"
              className="flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-cyan-100 text-cyan-600 text-[9px] font-medium hover:bg-cyan-200 transition-colors"
            >
              <Video size={9} />
              长视频V2
            </button>
          )}
          <button
            onClick={() => onUse(editingPrompt)}
            title="应用到下方视频提示词"
            className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-emerald-500 text-white text-[10px] font-bold hover:bg-emerald-600 transition-colors"
          >
            <Check size={10} />
            应用
          </button>
          <button
            onClick={generating ? handleCancelVideo : handleGenerateVideo}
            title={generating ? '取消本次生视频任务' : '一键生成视频'}
            className={`flex items-center gap-0.5 px-2 py-1 rounded-lg text-white text-[10px] font-bold transition-opacity shadow-sm ${
              generating ? 'bg-rose-600 hover:bg-rose-700' : 'bg-gradient-to-r from-rose-500 to-pink-500 hover:opacity-90'
            }`}
          >
            {generating ? <X size={10} /> : <Play size={10} />}
            {generating ? '取消' : '生成视频'}
          </button>
          <button
            onClick={handleCopy}
            title={copied ? '已复制' : '复制提示词到剪贴板'}
            className={`flex items-center gap-0.5 px-1.5 py-1 rounded-lg text-[9px] font-medium transition-colors ${
              copied
                ? 'bg-emerald-500 text-white'
                : 'bg-white/80 text-pink-600 border border-pink-200 hover:bg-white'
            }`}
          >
            {copied ? <><Check size={9} />已复制</> : <><Copy size={9} />复制</>}
          </button>
          {collapsed ? (
            <ChevronDown size={14} className="text-pink-500 ml-0.5" />
          ) : (
            <ChevronUp size={14} className="text-pink-500 ml-0.5" />
          )}
        </div>
      </div>

      {/* 展开态：完整提示词 + 全部操作按钮 */}
      {!collapsed && (
        <>
          <div className="px-3 py-2">
            {isEditing ? (
              <textarea
                value={editingPrompt}
                onChange={(e) => setEditingPrompt(e.target.value)}
                className="w-full min-h-[80px] p-2 rounded-lg border border-amber-300 bg-amber-50 text-[10px] text-text-primary resize-y focus:outline-none focus:ring-2 focus:ring-amber-400"
                placeholder="编辑提示词内容..."
              />
            ) : (
              <p className="text-[10px] text-text-primary leading-relaxed whitespace-pre-wrap">
                {editingPrompt}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 px-3 pb-2 flex-wrap">
            <button
              onClick={() => {
                if (isEditing) {
                  onUse(editingPrompt);
                  setIsEditing(false);
                } else {
                  setIsEditing(true);
                }
              }}
              className={`px-2 py-0.5 rounded-lg text-[9px] font-medium transition-colors ${
                isEditing
                  ? 'bg-amber-500 text-white'
                  : 'bg-amber-100 text-amber-600 hover:bg-amber-200'
              }`}
            >
              {isEditing ? '✓ 确认' : '✎ 编辑'}
            </button>
            <button
              onClick={handleCopy}
              title="复制提示词到剪贴板"
              className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-medium transition-colors ${
                copied
                  ? 'bg-emerald-100 text-emerald-600'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {copied ? <><Check size={9} /> 已复制</> : <><Copy size={9} /> 复制</>}
            </button>
            <button
              onClick={() => onUse(editingPrompt)}
              className="px-2 py-0.5 rounded-lg bg-pink-100 text-pink-600 text-[9px] font-medium hover:bg-pink-200 transition-colors"
            >
              使用
            </button>
            {onSendToLongVideo && (
              <button
                onClick={() => onSendToLongVideo(editingPrompt)}
                className="px-2 py-0.5 rounded-lg bg-violet-100 text-violet-600 text-[9px] font-medium hover:bg-violet-200 transition-colors"
              >
                长视频
              </button>
            )}
            {onSendToLongVideoV2 && (
              <button
                onClick={() => onSendToLongVideoV2(editingPrompt)}
                className="px-2 py-0.5 rounded-lg bg-cyan-100 text-cyan-600 text-[9px] font-medium hover:bg-cyan-200 transition-colors"
              >
                长视频V2
              </button>
            )}
            {imagePreview && (
              <div className="ml-auto flex items-center gap-1 text-[9px] text-pink-400/60">
                <ImageIcon size={9} />
                参考图1
              </div>
            )}
          </div>
          {videoUrl && (
            <div className="px-3 pb-3">
              <video src={videoUrl} controls className="w-full rounded-lg border border-pink-200 bg-black" />
              <div className="mt-1 text-[9px] text-pink-500">已生成视频预览</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── 主组件：EroticCreationPanel ──────────────────────────────────────────────

export interface EroticCreationPanelProps {
  // ── 图片 & 用户提示词（来自父页面） ──────────────────────────────────────
  /** 已上传的参考图列表（取首张作为视频首帧） */
  images: EroticImageRef[];
  /** 用户提示词（用于 userHint） */
  prompt: string;
  /** 整体禁用（提交中、生成中、初始化时） */
  disabled?: boolean;

  // ── 状态值（受控） ─────────────────────────────────────────────────────────
  eroticMode: boolean;
  setEroticMode: (v: boolean) => void;
  eroticLevel: EroticLevel;
  setEroticLevel: (v: EroticLevel) => void;
  duration: EroticDuration;
  setDuration: (v: EroticDuration) => void;
  eroticCount: number;
  setEroticCount: (v: number) => void;

  // ── 补充信息（姿势/道具/场景元素） ────────────────────────────────────────
  supplementary: string;
  setSupplementary: (v: string) => void;
  supplementaryMode: SupplementaryMode;
  setSupplementaryMode: (v: SupplementaryMode) => void;
  supplementaryItems: string[];
  setSupplementaryItems: React.Dispatch<React.SetStateAction<string[]>>;

  // ── DNA 提取结果（由父页面 useEffect 自动提取，本组件只读） ────────────────
  imageDna: ImageDnaResult | null;
  dnaLoading: boolean;
  dnaError: string | null;
  onReExtract: () => void;
  /** 来自 ImageDnaPanel 的"插入为参考图"回调（必须实现） */
  onInsertClothingAsReference: (dataUrl: string, clothingName: string) => void;

  // ── 单条结果回调 ───────────────────────────────────────────────────────────
  /** 点击「使用」按钮：把这条提示词写入父页面的 prompt 输入框 */
  onUsePrompt: (prompt: string, idx: number) => void;
  /** 点击「生成视频」：父页面用这条提示词构建节点并提交任务 */
  onGenerateVideo: (prompt: string, idx: number) => void;
  /** 系列资产生成/上传成功：自动填入父页面参考图槽（不触发 DNA 重提取） */
  onAssetToRef?: (dataUrl: string, name: string) => void;
  /** 「发送到长视频 v1.1」（可选，仅 ImageToVideoPage 注入） */
  onSendToLongVideo?: (prompt: string) => void;
  /** 「发送到长视频 V2」（可选，仅 ImageToVideoPage 注入） */
  onSendToLongVideoV2?: (prompt: string) => void;
  /** 「自定义主题」Skill 触发后，把用户输入的完整主题写回父页面的 prompt 输入框（可选） */
  onSetPrompt?: (prompt: string) => void;
  onPromptsChange?: (prompts: string[]) => void;

  // ── 错误/成功反馈 ──────────────────────────────────────────────────────────
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;

  // ── 标识 ──────────────────────────────────────────────────────────────────
  /** 父页面名称（用于 toast/debug 区分） */
  panelName?: string;
  /** 当前时长超出当前模型硬上限时显示的提示信息（可选）
   *  例如：「V2 当前上限 60s，2 分钟/3 分钟可能生成失败」 */
  durationLimitHint?: string;
}

/**
 * 共享的情色创作模式面板。
 *
 * 工作流：
 *  1. 用户上传参考图（父页面管理）→ 自动触发 DNA 提取（父页面 useEffect）
 *  2. 用户打开情色创作模式开关 → 选择创作方向 / 时长 / 条数
 *  3. 用户点击「分析参考图生成提示词」→ 本组件调后端流式生成 → 实时显示结果
 *  4. 用户对每条结果：编辑 / 复制 / 使用 / 一键生成 / 发送到长视频
 */
export function EroticCreationPanel({
  images,
  prompt,
  disabled = false,
  eroticMode,
  setEroticMode,
  eroticLevel,
  setEroticLevel,
  duration,
  setDuration,
  eroticCount,
  setEroticCount,
  supplementary,
  setSupplementary,
  supplementaryMode,
  setSupplementaryMode,
  supplementaryItems,
  setSupplementaryItems,
  imageDna,
  dnaLoading,
  dnaError,
  onReExtract,
  onInsertClothingAsReference,
  onUsePrompt,
  onGenerateVideo,
  onAssetToRef,
  onSendToLongVideo,
  onSendToLongVideoV2,
  onSetPrompt,
  onPromptsChange,
  onError,
  onSuccess,
  panelName = 'Erotic',
  durationLimitHint,
}: EroticCreationPanelProps) {
  // ── 内部状态：分析中、结果列表 ────────────────────────────────────────────
  const [eroticAnalyzing, setEroticAnalyzing] = useState(false);
  const [eroticPrompts, setEroticPrompts] = useState<string[]>([]);
  useEffect(() => {
    const list = eroticPrompts.filter(p => p && !p.startsWith('[生成失败'));
    if (list.length) onPromptsChange?.(list);
  }, [eroticPrompts, onPromptsChange]);
  // ── 自定义主题文本 + 当前激活的 Skill ID ─────────────────────────────────
  const [customThemeText, setCustomThemeText] = useState<string>('');
  const [activeSkillId, setActiveSkillId] = useState<string | null>(null);

  // 当前激活 Skill 的 userHint（供系列工作台使用：10 集 / 自定义主题的系列主题）
  const activePresetUserHint = SKILL_PRESETS.find(p => p.id === activeSkillId)?.userHint ?? '';

  // ── 当 count 变化时，同步补充项数组长度 ──────────────────────────────────
  useEffect(() => {
    setSupplementaryItems((prev) => {
      if (prev.length === eroticCount) return prev;
      if (prev.length < eroticCount) {
        return [...prev, ...Array(eroticCount - prev.length).fill('')];
      }
      return prev.slice(0, eroticCount);
    });
  }, [eroticCount, setSupplementaryItems]);

  // ── 套用 Skill 触发器 ──────────────────────────────────────────────────────
  const applySkillPreset = useCallback(
    (preset: SkillPreset) => {
      setDuration(preset.duration);
      setEroticCount(preset.count);
      // 不覆盖用户已选择的情色方向（强奸/轮奸/软色情等硬选择）；预设里的 level 仅作默认值
      // 自定义主题系列：显示文本输入区，等待用户输入完整主题后点「应用主题」写回父页面
      if (preset.id === 'custom-theme') {
        setActiveSkillId(preset.id);
        onSuccess(`已选择「${preset.label}」，请在下方输入完整主题内容（${preset.duration >= 120 ? `${preset.duration / 60}分钟` : `${preset.duration}秒`} × ${preset.count}条）`);
      } else {
        setActiveSkillId(null);
        onSuccess(`已套用「${preset.label}」：${preset.duration >= 120 ? `${preset.duration / 60}分钟` : `${preset.duration}秒`} × ${preset.count}条`);
      }
    },
    [setDuration, setEroticCount, setEroticLevel, onSuccess],
  );

  // ── 应用自定义主题：把用户输入的主题文本 + Skill 模板拼成完整 prompt ───────
  const applyCustomTheme = useCallback(() => {
    const themeText = customThemeText.trim();
    if (!themeText) {
      onError('请先输入完整的主题内容');
      return;
    }
    const preset = SKILL_PRESETS.find(p => p.id === 'custom-theme');
    if (!preset) return;
    // 把主题文本嵌入 Skill 模板，生成完整提示词
    const composed = `${preset.userHint}\n\n【完整主题】\n${themeText}\n\n要求：严格按照上述主题生成系列大纲与每集分镜，主体外观严格遵循参考图，每集独立成段且剧情连贯递进。`;
    if (onSetPrompt) {
      onSetPrompt(composed);
      onSuccess(`已应用自定义主题：${themeText.slice(0, 20)}${themeText.length > 20 ? '...' : ''}`);
      setActiveSkillId(null);
      setCustomThemeText('');
    } else {
      onError('当前页面未实现 onSetPrompt 回调，无法应用自定义主题');
    }
  }, [customThemeText, onSetPrompt, onSuccess, onError]);

  // ── 取消自定义主题输入 ─────────────────────────────────────────────────────
  const cancelCustomTheme = useCallback(() => {
    setActiveSkillId(null);
    setCustomThemeText('');
  }, []);

  // ── 流式生成：结合 DNA + 用户提示词 + 补充信息 + 多样性约束 ─────────────
  const handleEroticAnalyze = useCallback(async () => {
    const uploadedImages = images.filter(img => img.path && img.path !== 'None');
    if (uploadedImages.length === 0) {
      onError('请先上传至少一张参考图');
      return;
    }
    if (!imageDna) {
      onError('请等待 DNA 提取完成');
      return;
    }
    setEroticAnalyzing(true);

    // ── 图片 base64 转换 ──────────────────────────────────────────────────
    const firstImage = uploadedImages[0];
    let imageDataUrl = firstImage.path;
    if (firstImage.path.startsWith('blob:') || firstImage.path.startsWith('http')) {
      try {
        const resp = await fetch(firstImage.path);
        const blob = await resp.blob();
        imageDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      } catch { /* use original path */ }
    }
    try {
      imageDataUrl = await compressDataUrlIfNeeded(imageDataUrl);
      if (isHeicDataUrl(imageDataUrl)) {
        throw new Error(
          '检测到 HEIC/HEIF 格式图片。Safari canvas 无法解码此格式，AI 也无法识别。\n' +
          '请在 iPhone 设置 → 相机 → 格式中改为"兼容性最佳"（自动转 JPEG），然后重新上传图片。',
        );
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : '图片预处理失败');
      setEroticAnalyzing(false);
      return;
    }

    // ── 用户提示词 + 补充信息 ──────────────────────────────────────────────
    const userHintRaw = prompt.trim() || undefined;
    const supplementaryRaw = supplementary.trim() || undefined;

    const hasUnifiedSupplementary = supplementaryMode === 'unified' && (supplementaryRaw || '').trim().length > 0;
    const hasIndividualSupplementary = supplementaryMode === 'individual' && supplementaryItems.some(s => s.trim().length > 0);

    const UNIFIED_SUPPLEMENTARY_REQUIREMENT = hasUnifiedSupplementary
      ? `\n\n【用户自定义补充信息 - 必须严格遵守】\n${supplementaryRaw}\n要求：补充内容里如果包含剧情/事件（例如裙底偷拍、跟踪、威胁、偷情被发现），必须按主题自动识别它的阶段，分配到对应分镜的实际动作链中，不能只当背景或一句旁白；补充里提到的姿势/道具/事件必须实际执行并可见。但不得改变 DNA 场景与演员锁、不得引入 DNA 场景外的新房间/新家具/新场景、不得自行增加或减少男性人数、不得改变自动判定的自愿/强制方向。`
      : '';

    const INDIVIDUAL_SUPPLEMENTARY_REQUIREMENT = hasIndividualSupplementary
      ? (() => {
          const lines = supplementaryItems
            .map((item, idx) => item.trim().length > 0 ? `  - 提示词 #${idx + 1}：${item.trim()}` : null)
            .filter(Boolean)
            .join('\n');
          return `\n\n【逐条自定义补充信息 - 必须严格遵守】\n${lines}\n要求：每一项必须出现在对应编号的提示词中；若该项是剧情/事件（如裙底偷拍、偷情被发现），必须按主题自动识别其阶段并作为对应分镜的实际动作推进，不能只当背景；补充里提到的姿势/道具必须实际执行并可见。不得改变 DNA 场景与演员锁、不得引入场景外的新房间/新家具/新场景、不得增减男性人数或改变自动判定的自愿/强制方向。`;
        })()
      : '';

    // ── 多样性约束（仅 count ≥ 2 时启用，避免单条空约束）──────────────────
    const DIVERSITY_CONSTRAINT = eroticCount >= 2
      ? `\n\n【多样性约束 - 必须严格执行】
1. 每条提示词必须保留同一 DNA 场景、同一演员阵容和同一自动判定的创作方向；只在允许阶段与主题库稳定体位集合内，变化机位角度、动作节奏、威胁/哀求台词的措辞与强度，不可更换场景/人数/肤色组合。
2. 高潮规则严格按自动分级：纯情色 soft 全程无男性、无插入、无射精；带性爱 normal（单男或多人自愿）与 SM 在末 1–2 镜收尾（单男一次射精、多人自愿双方均射精）；强制 rape/gangbang 以男性/多名男性射精与女性抗拒哭泣收尾，禁止写成女性享受或自愿高潮；女同主题无男性、以双方高潮收尾。
3. 参与者人数/性别组合与自愿/强制性质均由主文案自动识别并套用对应框架，不得自行增加/减少分镜、合并镜头、转场或新增角色。`
      : '';

    // ── H3 DNA 统一框架：参考图即 DNA 首帧与场景锁，全程不得转场/漂移 ─────────────────────
    const anchorBlock = H3_DNA_SCENE_LOCK_ANCHOR;
    const anchorSep = anchorBlock ? '\n\n' : '';
    let userHint: string | undefined;
    if (userHintRaw) {
      userHint = `${anchorBlock}${anchorSep}${userHintRaw}${UNIFIED_SUPPLEMENTARY_REQUIREMENT}${INDIVIDUAL_SUPPLEMENTARY_REQUIREMENT}${DIVERSITY_CONSTRAINT}`;
    } else if (hasUnifiedSupplementary) {
      userHint = `${anchorBlock}${anchorSep}【用户自定义补充信息】\n${supplementaryRaw}${DIVERSITY_CONSTRAINT}`;
    } else if (hasIndividualSupplementary) {
      userHint = `${anchorBlock}${anchorSep}${INDIVIDUAL_SUPPLEMENTARY_REQUIREMENT}${DIVERSITY_CONSTRAINT}`;
    } else if (anchorBlock) {
      userHint = anchorBlock;
    }

    const count = eroticCount;
    // 交给后端的纯用户主题文本：只含主文案+用户补充，不含框架指令锚点（避免“强奸/轮奸/多人”教学词造成误判）
    const themeTextForClassify = [
      userHintRaw,
      hasUnifiedSupplementary ? supplementaryRaw : '',
      hasIndividualSupplementary ? supplementaryItems.join('\n') : '',
    ].filter((s): s is string => !!s && s.trim().length > 0).join('\n').trim() || undefined;
    setEroticPrompts(Array(count).fill(''));

    const accumulated: Record<number, string> = {};
    const t0 = performance.now();
    console.log(`[${panelName}] handleEroticAnalyze start`, {
      duration, count, level: eroticLevel, hasUserHint: !!userHintRaw, hasSupp: hasUnifiedSupplementary || hasIndividualSupplementary,
    });

    await streamGenerateH3DnaPrompt(
      {
        imageUrl: imageDataUrl,
        dna: imageDna,
        eroticLevel,
        duration: duration as 15 | 30 | 60 | 120 | 180 | 240,
        userHint,
        themeText: themeTextForClassify,
        count,
      },
      {
        onStart: ({ index }) => { accumulated[index] = ''; },
        onDelta: ({ index, text }) => {
          accumulated[index] = (accumulated[index] ?? '') + text;
          setEroticPrompts(prev => {
            const updated = [...prev];
            while (updated.length <= index) updated.push('');
            updated[index] = accumulated[index] ?? '';
            return updated;
          });
        },
        onEnd: ({ index, prompt: p }) => {
          const fixed = normalizeEroticPrompt(p);
          accumulated[index] = fixed;
          setEroticPrompts(prev => {
            const updated = [...prev];
            while (updated.length <= index) updated.push('');
            updated[index] = fixed;
            return updated;
          });
        },
        onError: ({ index, message }) => {
          console.error(`[${panelName}] H3 stream prompt #${index + 1} failed:`, message);
          accumulated[index] = `[生成失败 #${index + 1}: ${message}]`;
          setEroticPrompts(prev => {
            const updated = [...prev];
            while (updated.length <= index) updated.push('');
            updated[index] = accumulated[index] ?? '';
            return updated;
          });
        },
        onDone: ({ successful, total }) => {
          setEroticAnalyzing(false);
          const first = Object.values(accumulated).map(normalizeEroticPrompt).find(p => p && !p.startsWith('[生成失败'));
          if (first) onUsePrompt(first, 0);
          const elapsedMs = Math.round(performance.now() - t0);
          if (successful > 0) {
            onSuccess(`已生成 ${successful}/${total} 条 H3 提示词 (${elapsedMs}ms)`);
          } else {
            onError('H3 提示词生成全部失败，请重试');
          }
        },
      },
    );
  }, [
    images, imageDna, eroticLevel, duration, eroticCount, prompt, supplementary, supplementaryMode, supplementaryItems,
    onError, onSuccess, onUsePrompt, panelName,
  ]);

  // ── 套用 Skill 触发器 + 自动开始 ─────────────────────────────────────────
  const applyPresetAndGenerate = useCallback(async (preset: SkillPreset) => {
    applySkillPreset(preset);
    // 通知父页面更新 prompt（通过临时把 userHint 写回去）
    // 这里不直接修改父页面的 prompt（受控），而是依赖后续的 prop 同步
    // 为简化：直接调用 onUsePrompt 的反向方法 — 但父页面需要自己处理
    // 所以这里只设置内部状态，prompt 通过 prop 传入
  }, [applySkillPreset]);

  // ── 触发器：把 userHint 写回父页面的 prompt ─────────────────────────────
  // 通过 onUsePrompt 的反向调用 + 父页面预订阅：这里用一个特殊的回调
  // 实际实现：父页面传入 onSkillPresetApply 回调时由父页面同步 prompt
  // 当前实现：先设值，再触发 handleEroticAnalyze

  // ── 渲染：开关行（始终可见） ──────────────────────────────────────────────
  return (
    <div className="rounded-xl bg-gradient-to-r from-pink-500/5 via-rose-500/5 to-red-500/5 border border-pink-200/50">
      {/* 开关 + Grok-4.6 模型标识 */}
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Sparkles size={14} className="text-pink-500" />
          <span className="text-xs font-medium text-text-primary">情色创作模式</span>
          <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-400 to-orange-500 text-white text-[9px] font-bold shadow-sm">
            <Brain size={9} />
            Grok-4.6
          </span>
          <span className="text-[10px] text-text-tertiary hidden md:inline">NSFW 内容默认启用最强模型</span>
        </div>
        <button
          onClick={() => setEroticMode(!eroticMode)}
          className={`w-10 h-5 rounded-full transition-colors relative flex-shrink-0 ${eroticMode ? 'bg-pink-500' : 'bg-text-tertiary'}`}
          disabled={disabled || eroticAnalyzing}
        >
          <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${eroticMode ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </button>
      </div>

      {(eroticMode || eroticPrompts.length > 0) && (
        <div className="space-y-3 px-3 pb-3">
          <div className={eroticMode ? 'space-y-3' : 'hidden'}>
          {/* ── 创作方向（5 个） ─────────────────────────────────────── */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] text-text-tertiary flex-shrink-0 inline-flex items-center gap-1">
              <Settings2 size={10} />
              创作方向：
            </span>
            {LEVEL_OPTIONS.map(({ value, label, gradient, hint }) => (
              <button
                key={value}
                onClick={() => setEroticLevel(value)}
                disabled={disabled || eroticAnalyzing}
                title={hint}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold bg-gradient-to-r ${gradient} text-white transition-all hover:opacity-90 disabled:opacity-50 ${
                  eroticLevel === value
                    ? 'ring-2 ring-yellow-300 shadow-md scale-105'
                    : 'opacity-60'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* ── 时长（6 档：15s/30s/1分钟/2分钟/3分钟/4分钟） ───────────────── */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] text-text-tertiary flex-shrink-0 inline-flex items-center gap-1">
              <Clock size={10} />
              视频时长：
            </span>
            {DURATION_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setDuration(opt.value)}
                disabled={disabled || eroticAnalyzing}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all hover:opacity-90 disabled:opacity-50 ${
                  duration === opt.value
                    ? 'bg-pink-500 text-white ring-2 ring-pink-300 shadow-sm'
                    : 'bg-pink-500/30 text-pink-300/80 hover:bg-pink-500/40'
                }`}
                title={opt.sub}
              >
                {opt.label}
              </button>
            ))}
            {durationLimitHint && (duration === 120 || duration === 180 || duration === 240) && (
              <span className="text-[9px] text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                {durationLimitHint}
              </span>
            )}
          </div>

          {/* ── 条数（5 档：3/5/10/20/30） ───────────────────────────── */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] text-text-tertiary flex-shrink-0 inline-flex items-center gap-1">
              <Hash size={10} />
              生成条数：
            </span>
            {COUNT_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setEroticCount(opt.value)}
                disabled={disabled || eroticAnalyzing}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all hover:opacity-90 disabled:opacity-50 ${
                  eroticCount === opt.value
                    ? 'bg-rose-500 text-white ring-2 ring-rose-300 shadow-sm'
                    : 'bg-rose-500/30 text-rose-300/80 hover:bg-rose-500/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* ── Skill 触发器（3 个一键按钮 + 自定义主题输入区） ─────────── */}
          <div className="rounded-lg bg-white/60 border border-pink-200/60 p-2.5">
            <div className="flex items-center gap-1.5 mb-2">
              <Layers size={11} className="text-pink-500" />
              <span className="text-[10px] font-semibold text-pink-700">Skill 一键触发</span>
              <span className="text-[9px] text-pink-400/70">（点击套用时长+条数+方向）</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {SKILL_PRESETS.map(preset => (
                <div key={preset.id}>
                  <SkillPresetButton
                    preset={preset}
                    disabled={disabled || eroticAnalyzing}
                    active={activeSkillId === preset.id}
                    onClick={() => applySkillPreset(preset)}
                  />
                  {/* 自定义主题：激活后展开文本输入区 */}
                  {preset.id === 'custom-theme' && activeSkillId === preset.id && (
                    <div className="mt-1.5 ml-1 rounded-lg border border-pink-300 bg-pink-50/70 p-2.5 space-y-2 animate-fade-in">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold text-pink-700">输入完整主题（将作为脚本生成依据）</span>
                        <button
                          onClick={cancelCustomTheme}
                          className="w-5 h-5 rounded-full bg-pink-200 text-pink-700 hover:bg-pink-300 flex items-center justify-center transition-colors"
                          title="取消"
                        >
                          <X size={11} />
                        </button>
                      </div>
                      <textarea
                        value={customThemeText}
                        onChange={(e) => setCustomThemeText(e.target.value)}
                        disabled={disabled || eroticAnalyzing}
                        rows={3}
                        placeholder="例：禁欲系女家教到学生家中补课，从最初保持距离的紧张拘谨，到被学生出其不意挑逗后渐渐沦陷，发生禁忌师生关系。每集独立成段且剧情连贯递进。"
                        className="w-full px-2.5 py-2 rounded-md text-[10px] border border-pink-300 bg-white focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-400 resize-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          onClick={applyCustomTheme}
                          disabled={disabled || eroticAnalyzing || !customThemeText.trim()}
                          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-gradient-to-r from-pink-500 to-rose-500 text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
                        >
                          <Wand2 size={11} />
                          应用主题并生成 {eroticCount} 条提示词
                        </button>
                      </div>
                      <p className="text-[9px] text-pink-500/80 leading-relaxed">
                        主题将自动套用为系列剧本的核心设定，并按下方「生成条数」配置的数量生成独立的 H3 提示词（默认 3 条）
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* ── DNA 面板 ───────────────────────────────────────────── */}
          <ImageDnaPanel
            dna={imageDna}
            loading={dnaLoading}
            error={dnaError}
            imageUrl={images[0]?.path || images[0]?.preview || undefined}
            additionalImageUrls={images.slice(1, 6).map(img => img.preview || img.path).filter(Boolean)}
            onReExtract={onReExtract}
            onInsertAsReference={onInsertClothingAsReference}
            supplementary={supplementary}
            onSupplementaryChange={setSupplementary}
            supplementaryMode={supplementaryMode}
            onSupplementaryModeChange={setSupplementaryMode}
            supplementaryItems={supplementaryItems}
            onSupplementaryItemsChange={setSupplementaryItems}
            eroticCount={eroticCount}
          />

          {/* ── 分析按钮 ──────────────────────────────────────────── */}
          <button
            onClick={handleEroticAnalyze}
            disabled={
              disabled || eroticAnalyzing ||
              images.filter(img => img.path && img.path !== 'None').length === 0 ||
              dnaLoading || !imageDna
            }
            title={
              disabled ? '正在提交中，请稍候'
              : eroticAnalyzing ? '正在生成中，请稍候'
              : images.filter(img => img.path && img.path !== 'None').length === 0 ? '请先上传参考图'
              : dnaLoading ? 'DNA 提取中，请稍候'
              : !imageDna ? '请等待 DNA 提取完成'
              : '点击让 Grok-4.6 分析参考图并生成 H3 提示词'
            }
            className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
              eroticAnalyzing
                ? 'bg-pink-500/50 text-white/70 cursor-not-allowed'
                : (!imageDna || dnaLoading)
                ? 'bg-pink-500/30 text-white/50 cursor-not-allowed'
                : 'bg-gradient-to-r from-pink-500 via-rose-500 to-red-500 text-white hover:opacity-90 shadow-md'
            }`}
          >
            {eroticAnalyzing ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>分析中，请稍候...</span>
              </>
            ) : (
              <>
                <Sparkles size={14} />
                <span>分析参考图生成提示词（{eroticCount} 条 · {duration >= 120 ? `${duration / 60}分钟` : `${duration}秒`}）</span>
              </>
            )}
          </button>
          <p className="text-[10px] text-pink-400/80 leading-relaxed">
            将自动分析第一张参考图（DNA 提取）→ 结合选定方向与补充信息 → Grok-4.6 流式生成 H3 格式提示词
          </p>

          {/* ── 系列工作台（大纲 + 脚本 + 角色/场景/道具资产） ─────────── */}
          <SeriesWorkbench
            images={images}
            imageDna={imageDna}
            eroticLevel={eroticLevel}
            duration={duration}
            count={eroticCount}
            userHint={activePresetUserHint}
            onError={onError}
            onSuccess={onSuccess}
            onUsePrompt={(promptText, idx) => onUsePrompt(promptText, idx)}
            onGenerateVideo={(promptText, idx) => onGenerateVideo(promptText, idx)}
            onAssetToRef={onAssetToRef}
          />

          </div>
          {/* ── 结果展示区（关闭情色模式后仍保留） ──────────────────── */}
          {eroticPrompts.length > 0 && (
            <div className="pt-3 border-t border-pink-200/40">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-pink-600">✦ 已生成 {eroticPrompts.length} 条提示词</span>
                  {eroticAnalyzing && <Loader2 size={11} className="animate-spin text-pink-500" />}
                </div>
                <span className="text-[9px] text-pink-400/60">点击「生成视频」可一键提交任务</span>
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
                {eroticPrompts.map((p, idx) => (
                  <EroticPromptCard
                    key={idx}
                    index={idx}
                    prompt={p}
                    duration={duration}
                    imagePreview={images[0]?.preview || ''}
                    imagePath={images[0]?.path || ''}
                    onUse={(promptText) => onUsePrompt(promptText, idx)}
                    onSendToLongVideo={onSendToLongVideo}
                    onSendToLongVideoV2={onSendToLongVideoV2}
                    onGenerateVideo={(promptText) => onGenerateVideo(promptText, idx)}
                    onSuccess={onSuccess}
                    onError={onError}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── 子组件：Skill 触发器按钮 ───────────────────────────────────────────────

function SkillPresetButton({
  preset,
  disabled,
  active,
  onClick,
}: {
  preset: SkillPreset;
  disabled: boolean;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={preset.hint}
      className={`group flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border transition-all disabled:opacity-50 disabled:cursor-not-allowed text-left ${
        active
          ? 'bg-gradient-to-r from-pink-100 to-rose-100 border-pink-500 ring-2 ring-pink-400/60 shadow-sm'
          : 'bg-white border-pink-200/80 hover:border-pink-400 hover:bg-pink-50'
      }`}
    >
      <span className="flex-shrink-0 w-6 h-6 rounded-md bg-gradient-to-br from-pink-500 to-rose-500 text-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
        {preset.icon}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-[11px] font-bold text-pink-700 truncate">{preset.label}</div>
        <div className="text-[9px] text-pink-400/80 truncate">{preset.hint}</div>
      </div>
      <div className="flex items-center gap-1 flex-shrink-0">
        <span className="px-1.5 py-0.5 rounded bg-pink-100 text-pink-600 text-[9px] font-medium">
          {preset.duration >= 120 ? `${preset.duration / 60}分钟` : `${preset.duration}秒`}
        </span>
        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-600 text-[9px] font-medium">
          ×{preset.count}
        </span>
      </div>
    </button>
  );
}

// ─── 子组件：补充信息编辑 ───────────────────────────────────────────────────

function SupplementarySection({
  disabled,
  mode,
  setMode,
  supplementary,
  setSupplementary,
  supplementaryItems,
  setSupplementaryItems,
  count,
}: {
  disabled: boolean;
  mode: SupplementaryMode;
  setMode: (m: SupplementaryMode) => void;
  supplementary: string;
  setSupplementary: (v: string) => void;
  supplementaryItems: string[];
  setSupplementaryItems: React.Dispatch<React.SetStateAction<string[]>>;
  count: number;
}) {
  return (
    <div className="rounded-lg bg-white/60 border border-pink-200/60 p-2.5">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="text-[10px] font-semibold text-pink-700 inline-flex items-center gap-1">
          <Wand2 size={10} />
          补充姿势/道具/场景
        </span>
        <div className="flex bg-pink-100/60 rounded-md p-0.5 ml-auto">
          {(['unified', 'individual'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              disabled={disabled}
              className={`px-2 py-0.5 rounded text-[9px] font-medium transition-all ${
                mode === m
                  ? 'bg-white text-pink-600 shadow-sm'
                  : 'text-pink-500/70 hover:text-pink-700'
              }`}
            >
              {m === 'unified' ? '统一' : '逐条'}
            </button>
          ))}
        </div>
      </div>
      {mode === 'unified' ? (
        <textarea
          value={supplementary}
          onChange={(e) => setSupplementary(e.target.value)}
          disabled={disabled}
          rows={2}
          placeholder="例：女上位 + 沙发 + 窗外夜景（所有提示词必须出现）"
          className="w-full px-2 py-1.5 rounded-md text-[10px] border border-pink-200/80 bg-white focus:outline-none focus:border-pink-400 resize-none"
        />
      ) : (
        <div className="space-y-1 max-h-32 overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
          {Array.from({ length: count }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <span className="flex-shrink-0 w-5 h-5 rounded-full bg-pink-500 text-white text-[9px] font-bold flex items-center justify-center">
                {idx + 1}
              </span>
              <input
                type="text"
                value={supplementaryItems[idx] ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  setSupplementaryItems(prev => {
                    const next = [...prev];
                    while (next.length <= idx) next.push('');
                    next[idx] = v;
                    return next;
                  });
                }}
                disabled={disabled}
                placeholder={`#${idx + 1} 的姿势/道具/场景（可选）`}
                className="flex-1 px-2 py-1 rounded-md text-[10px] border border-pink-200/80 bg-white focus:outline-none focus:border-pink-400"
              />
            </div>
          ))}
        </div>
      )}
      <p className="text-[9px] text-pink-400/70 mt-1.5 leading-relaxed">
        {mode === 'unified'
          ? '所有提示词共用同一份补充（姿势/道具/场景元素必须出现）'
          : `每条提示词独立指定（#1 = 提示词 1，#2 = 提示词 2，…共 ${count} 条）`}
      </p>
    </div>
  );
}
