import ruleSet from './positive_prompt_rules.json';
import { H3_LIGHT_CINEMA_MARKER, upgradeH3Cinematography } from './h3Cinematography';

/**
 * 统一正向改写：把分镜/段级提示词中的否定、禁止式表达替换为正向、可执行的画面动作。
 * 规则为纯字符串替换，幂等（替换后的文案不会再命中任何规则）。
 */
const REPLACEMENTS = (ruleSet as { replacements: [string, string][] }).replacements;

/** 双插强制主题的逐镜自洽注记锚点（幂等判重；同时被 h3Cinematography/povVisualUpgrade 识别为
 *  "Action continuity note" 段，不会被当作镜头正文）。 */
const DUAL_DP_NOTE_ANCHOR = 'Action continuity note — each shot is self-contained';

/**
 * 判断正则在文本中是否存在「肯定语境」的命中：命中点所在分句（以 . ; ! ? 换行 或 — 分隔）
 * 内若已出现否定词（no/not/never/without/zero/avoid/forbid/prohibit/禁止/不得/不要…），则视为否定描述。
 */
function affirmativeHit(text: string, re: RegExp): boolean {
  const rx = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
  const NEG = /\b(?:no|not|never|without|zero|none|avoid\w*|forbid\w*|prohibit\w*|exclude\w*|ban\w*|neither|nor)\b|禁止|严禁|不得|不许|不要|不能|不准|没有|不带|无需|无须|绝不|拒绝|杜绝|避免/i;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(text))) {
    const beforeRaw = text.slice(Math.max(0, m.index - 160), m.index);
    const cut = Math.max(
      beforeRaw.lastIndexOf('.'),
      beforeRaw.lastIndexOf(';'),
      beforeRaw.lastIndexOf('!'),
      beforeRaw.lastIndexOf('?'),
      beforeRaw.lastIndexOf('\n'),
      beforeRaw.lastIndexOf('—'),
    );
    const before = cut >= 0 ? beforeRaw.slice(cut + 1) : beforeRaw;
    if (!NEG.test(before)) return true;
    if (m.index === rx.lastIndex) rx.lastIndex++; // 防零宽匹配死循环
  }
  return false;
}

export function positivePromptRewrite(input: string): string {
  let out = String(input || '');
  if (!out) return out;
  // 轻度主题已经标记为柔和展示通道：跳过成人向正向改写与双插补全。
  if (out.includes(H3_LIGHT_CINEMA_MARKER)) return out;
  for (const [from, to] of REPLACEMENTS) {
    if (from && out.includes(from)) out = out.split(from).join(to);
  }
  // 全局成人双插镜头政策（V13）：保留「阴道+肛门」双插，同时强制包含「一男插阴道 + 一男插嘴巴强制深喉」形态；
  // 两种双插都必须有严格第一人称 POV 分镜（POV 由 applyPovVisualUpgrade 补齐）并保持响亮淫叫/干呕/哭泣。
  // 放在所有模式输出统一收口处：情色DNA / 智能扩写 / 随机抽卡 / 九宫格 / 线性分镜 / 强制主题全部生效。
  const dualStage = out.includes('[H3_DUAL_GANG_STAGE_V2]');
  // 只认「肯定语境」里的双插描述：否定句（no/never/without…double penetration、轮奸主题里
  // “绝对不得出现第二根阴茎/双插”这类安全锁）以及「轮奸 ≠ 双插」的标题词都绝不能触发全局双插政策。
  // 旧逻辑用整串正则，阴性约束里的 double penetration 也会命中，导致所有 强奸/轮奸 主题都被强插
  // 含 non_diegetic_music: 标签的 DP 注记，进而污染分段音频与 69 运镜（详见 h3Cinematography）。
  const hasDP = dualStage
    || affirmativeHit(out, /\bdouble[-\s]penetration\b|\b(?:vaginal|anal|oral)[-\s]?(?:and|&|\+)[-\s]?(?:vaginal|anal|oral)\b|双插|同时[^。\n]{0,12}(?:阴道|口腔|肛门)[^。\n]{0,12}(?:两根|阴茎|插入)|【体位[：:][^】]*(?:双插|轮奸|3P)/i)
    || affirmativeHit(out, /\b(?:one|first)\s+(?:man|penis|cock)\b[\s\S]{0,80}\b(?:vagina|pussy)\b[\s\S]{0,120}\b(?:other|second|another)\b[\s\S]{0,80}\b(?:anus|ass|throat|mouth)\b/i)
    || affirmativeHit(out, /\b(?:one|first)\s+(?:man|penis|cock)\b[\s\S]{0,80}\b(?:throat|mouth)\b[\s\S]{0,120}\b(?:other|second|another)\b[\s\S]{0,80}\b(?:vagina|pussy)\b/i);
  const dpAlready = out.includes('Action continuity note — DOUBLE PENETRATION with two forms') || out.includes(DUAL_DP_NOTE_ANCHOR);
  if (hasDP && !dpAlready) {
    // 双插强制主题（[H3_DUAL_GANG_STAGE_V2]）的逐镜文案已经自带完整动作/插入形态/摄影机位：
    // 开场 3 镜是穿衣剧情、打桩机是单男单根、最后两镜是无男性的静默余波。
    // 这里绝不能套用通用“两种形态（A 阴道+肛门 / B 阴道+口交）”的大段描述，否则会把
    // “同一镜里必须有两个人两根阴茎”硬塞进开场、特写与余波镜，造成动作/机位错位。
    const dpNote = dualStage
      ? `${DUAL_DP_NOTE_ANCHOR}: perform only the act(s), cast assignment, camera framing and penetration form explicitly written in that shot's own text — the opening shots are clothed story beats, the two-man shots show the acts, holes and shafts their text names, the single-man POV shots (the pile-driver creampie and the deep-throat mouth-fuck right after it) are single-man POV with one shaft only, and the final shots are quiet aftermath with the woman alone. Each of the two real penises appears exactly where that shot's own text places it.`
      : `Action continuity note — DOUBLE PENETRATION with two forms: (A) VAGINAL + ANAL — two men at once, one penis in her vagina and one penis in her anus; (B) VAGINAL + ORAL FORCED DEEP-THROAT — two men at once, one penis thrusting in her vagina while the other holds the back of her head and forces his penis deep down her throat, her nose pressed to his pelvis, her throat bulging, tears and drool running down her chin, pulled off gasping before being pushed back in. Every double-penetration shot is a strict first-person POV with her loud rhythmic moans, muffled gagging, sobbing and tearful whimpering, wet squelching and skin-slapping, heavy male groans, over natural diegetic room tone and body foley only.`;
    const soundAnchor = out.search(/\n\s*overall_soundscape\s*:/i);
    // 单独成段（不并入镜头行），避免被 POV 检测误认/破坏镜头行结构
    const headerAnchor = out.search(/\n\s*overall_soundscape\s*:/i);
    if (soundAnchor >= 0 || headerAnchor >= 0) {
      out = `${out.slice(0, soundAnchor)}\n${dpNote}${out.slice(soundAnchor)}`;
    } else {
      out = `${out.trimEnd()}\n${dpNote}`;
    }
  }
  return out;
}


/**
 * 所有 H3 提示词出口（情色DNA / 智能扩写 / 随机抽卡 / 九宫格 / 线性分镜 / 主题直出）的统一收口：
 * 1) 先做正向改写（把否定/禁止式表达改为正向动作）；
 * 2) 清掉英文提示中残留的负向音频词（echo/reverb/echoing 等），改为干净干声描述；
 * 3) 同一提示词内重复出现的 <d>…</d> 台词只保留第一遍（H3 会把重复台词念两遍）；
 * 4) 清理因去重留下的空说话人壳 (S1): / (S2): 行。
 * 幂等：重复调用结果不变。
 */
export function syncH3FinalPrompt(input: string, options?: {
  lightSafe?: boolean;
  /** 故事分镜（智能扩写）模式：跳过“双插/性爱”正向补全和成人摄影升级，避免给当前主题注入未写的内容。 */
  skipCinematography?: boolean;
  skipPositiveRewrite?: boolean;
}): string {
  const raw = String(input || '');
  // H3 DNA Unified V2：26 镜/时间戳/角色与台词已由统一框架锁定，全局正向改写、
  // 双插注入、台词去重与摄影升级都不能再动，否则会改变分镜数、合并/删改对话或破坏强迫剧情。
  if (/\[H3_DNA_V2\]|\[Shot\s+\d+\]\s*At\s+\d{2}:\d{2}\.\d{3}/.test(raw)) return raw;
  const lightSafe = options?.lightSafe === true || raw.includes(H3_LIGHT_CINEMA_MARKER);
  let out = (lightSafe || options?.skipPositiveRewrite) ? raw : positivePromptRewrite(raw);
  if (!out) return out;
  // echo / reverb 类负向词（仅英文提示）
  if (/[A-Za-z]{4,}/.test(out)) {
    out = out
      .replace(/\b(?:no|without|zero|never any)\s+(?:echo|echoes|echoing|reverb|reverence|reverberation|doubling)\b/gi, 'clean dry single-voice sound')
      // 只改音频语境下的 overlap；不能把解剖约束 "no overlapping torsos" 误改成 "clean dry single-voice sound torsos"
      .replace(/\bno\s+overlap(?:ping)?\s+(?:of\s+)?(?:voice|voices|speech|audio|sound|dialogue|lines|tracks?)\b/gi, 'clean dry single-voice sound');
    out = out.replace(/\b(?:echoing|echoey|reverberant|reverberating)\s+(?:voice|voices|sound|audio|speech)\b/gi, 'clean dry single-voice sound');
  }
  // 重复台词去重（全提示词范围，精确到去空白小写）
  const seen = new Set<string>();
  out = out.replace(/<d>([\s\S]*?)<\/d>/g, (m, inner: string) => {
    const key = String(inner || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!key) return m;
    if (seen.has(key)) return '';
    seen.add(key);
    return m;
  });
  // 清掉因去重变空的说话人壳
  out = out.replace(/(?:^|\n)[ \t]*\(S\d+\):\s*(?=\n|\[Shot|$)/g, (x) => (x.startsWith('\n') ? '\n' : ''));
  out = out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  // 5) H3 电影摄影升级层：旧强制主题、双插强制主题与其它 H3 提示词统一生效；
  //    upgradeH3Cinematography 幂等，并对双插/旧强制主题选择兼容的逐镜 [Camera] 与光感句。
  if (!options?.skipCinematography) {
    out = upgradeH3Cinematography(out, { lightSafe });
  }
  return out;
}
