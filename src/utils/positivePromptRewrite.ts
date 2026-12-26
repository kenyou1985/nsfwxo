import ruleSet from './positive_prompt_rules.json';
import { H3_LIGHT_CINEMA_MARKER, upgradeH3Cinematography } from './h3Cinematography';

/**
 * 统一正向改写：把分镜/段级提示词中的否定、禁止式表达替换为正向、可执行的画面动作。
 * 规则为纯字符串替换，幂等（替换后的文案不会再命中任何规则）。
 */
const REPLACEMENTS = (ruleSet as { replacements: [string, string][] }).replacements;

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
  const hasDP = /\bdouble[-\s]penetration\b|\b(?:vaginal|anal|oral)[-\s]?(?:and|&|\+)[-\s]?(?:vaginal|anal|oral)\b|双插|轮奸|同时[^。\n]{0,12}(?:阴道|口腔|肛门)[^。\n]{0,12}(?:两根|阴茎|插入)|【体位[：:][^】]*(?:双插|轮奸|3P)/i.test(out)
    || /\b(?:one|first)\s+(?:man|penis|cock)\b[\s\S]{0,80}\b(?:vagina|pussy)\b[\s\S]{0,120}\b(?:other|second|another)\b[\s\S]{0,80}\b(?:anus|ass|throat|mouth)\b/i.test(out)
    || /\b(?:one|first)\s+(?:man|penis|cock)\b[\s\S]{0,80}\b(?:throat|mouth)\b[\s\S]{0,120}\b(?:other|second|another)\b[\s\S]{0,80}\b(?:vagina|pussy)\b/i.test(out);
  if (hasDP && !/VAGINAL \+ ORAL FORCED DEEP-THROAT/.test(out)) {
    const dpNote = 'Action continuity note — DOUBLE PENETRATION with two forms: (A) VAGINAL + ANAL — two men at once, one penis in her vagina and one penis in her anus; (B) VAGINAL + ORAL FORCED DEEP-THROAT — two men at once, one penis thrusting in her vagina while the other holds the back of her head and forces his penis deep down her throat, her nose pressed to his pelvis, her throat bulging, tears and drool running down her chin, pulled off gasping before being pushed back in. Every double-penetration shot is a strict first-person POV with her loud rhythmic moans, muffled gagging, sobbing and tearful whimpering, wet squelching and skin-slapping, heavy male groans — non_diegetic_music: natural diegetic room tone and body foley only.';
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
export function syncH3FinalPrompt(input: string, options?: { lightSafe?: boolean }): string {
  const raw = String(input || '');
  const lightSafe = options?.lightSafe === true || raw.includes(H3_LIGHT_CINEMA_MARKER);
  let out = lightSafe ? raw : positivePromptRewrite(raw);
  if (!out) return out;
  // echo / reverb 类负向词（仅英文提示）
  if (/[A-Za-z]{4,}/.test(out)) {
    out = out.replace(/\b(?:no|without|zero|never any)\s+(?:echo|echoes|echoing|reverb|reverence|reverberation|doubling|overlap(?:ping)?)\b/gi, 'clean dry single-voice sound');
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
  // 5) H3 电影摄影升级层：POV/运镜/景别/低照度湿润反光，按镜头内容自适应，幂等。
  out = upgradeH3Cinematography(out, { lightSafe });
  return out;
}
