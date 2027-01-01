// DMM 新主题（theme_586 ~ theme_598）自检：与 scripts/audit-themes.ts 同口径的规则 + 数据完整性检查
// 用法：npx tsx scripts/dmm/verify-themes.ts
import { DMM_THEMES, DMM_THEME_TRANSLATIONS } from '../../src/data/dmmThemes';
import { THEME_LIBRARY, 主题转视频提示词, 主题转视频提示词中文版 } from '../../src/data/themeLibrary';
import EN from '../../src/data/themeTranslations.json';

const durations = [15, 30, 60, 120, 180] as const;
const issues: string[] = [];
const enDict = EN as Record<string, string>;

// 1) 库注册 + 译文覆盖
for (const t of DMM_THEMES) {
  if (!THEME_LIBRARY.some((x) => x.id === t.id)) issues.push(`${t.id}: not registered in THEME_LIBRARY`);
  if (t.beat15s.length !== 6 || t.beat30s.length !== 9 || t.beat60s.length !== 9) issues.push(`${t.id}: bad beat counts`);
  if (t.beat15s.some((b, i) => b.prompt !== t.beat30s[i].prompt)) issues.push(`${t.id}: beat15s is not the prefix of beat30s`);
  if (t.beat30s.some((b, i) => b.prompt !== t.beat60s[i].prompt)) issues.push(`${t.id}: beat30s != beat60s`);
  if (new Set(t.beat30s.map((b) => b.prompt)).size !== 9) issues.push(`${t.id}: duplicate beat prompts`);
  const needEn = [t.title, t.description, t.scenario, ...t.beat30s.map((b) => b.prompt)];
  for (const zh of needEn) {
    if (!enDict[zh] || !enDict[zh].trim()) issues.push(`${t.id}: missing EN translation for "${zh.slice(0, 24)}…"`);
    if (/[\u3400-\u9fff]/.test(enDict[zh] || '')) issues.push(`${t.id}: EN translation still has Chinese for "${zh.slice(0, 24)}…"`);
  }
  // 强制类剧情词不得出现在中等强度 consensual 主题中
  const blob = [t.title, t.description, t.scenario, ...t.beat30s.slice(0, 3).map((b) => b.prompt)].join(' ');
  if (/强暴|轮奸|迷奸|下药|迷醉|绑架|拘禁|轮辱|胁迫|强行|强迫|侵犯/.test(blob)) issues.push(`${t.id}: coerced keyword detected`);
  // 必须带 DMM 溯源字段
  if (!t.source || t.source.site !== 'dmm' || !t.source.contentId || !t.source.url) issues.push(`${t.id}: missing source metadata`);
}

// 2) 每个主题 × 5 时长 的英文提示词审计（与 scripts/audit-themes.ts 同口径）
for (const t of DMM_THEMES) {
  for (const d of durations) {
    const p = 主题转视频提示词(t, d);
    const noDialogue = p.replace(/<d>[\s\S]*?<\/d>/gi, '');
    const tag = (m: string) => issues.push(`${t.id} ${d}s: ${m}`);
    if (/[\u3400-\u9fff]/.test(noDialogue)) tag('Chinese outside <d>');
    if (!p.includes('subject_definitions:') || !p.includes('retention_analysis:') || !p.includes('detailed_description:')) tag('missing sections');
    if (!p.includes('<Picture 1>')) tag('missing Picture 1');
    const defsAll = [...p.matchAll(/^<Subject (\d+)>/gm)];
    const defs = [...p.matchAll(/^<Subject (\d+)>.*?<Picture (\d+)>/gm)];
    if (defsAll.length === 0) tag('no subject definition');
    const defNums = new Set(defsAll.map((m) => Number(m[1])));
    for (const m of p.matchAll(/<Subject (\d+)>/g)) if (!defNums.has(Number(m[1]))) tag(`undefined Subject ${m[1]}`);
    const refNums = new Set(defs.map((m) => Number(m[2])));
    for (const m of p.matchAll(/<Picture (\d+)>/g)) if (!refNums.has(Number(m[1]))) tag(`undefined Picture ${m[1]}`);
    const dialogue = p.match(/<d>[\s\S]*?<\/d>/gi)?.length || 0;
    const hasMapping = /^speaker_mapping:/m.test(p);
    if (dialogue === 0 && hasMapping) tag('speaker_mapping without dialogue');
    if (hasMapping && !/speaker_mapping: \{"S1":"Chinese \(Mandarin\)_Adult_Female_Soft"\}/.test(p)) tag('bad speaker mapping');
    if ((t.category === '纯展示露出' || t.category === '女同情欲') && /\b(man|men|male|penis|cock|testicle|scrotum)\b/i.test(noDialogue)) tag('male content in female-only theme');
    if ((t.category === '纯展示露出' || t.category === '女同情欲') && /@Man\b/.test(noDialogue)) tag('@Man in female-only theme');
    // 中文版同样要能跑通（非空、含镜头标记）
    const cn = 主题转视频提示词中文版(t, d);
    if (!cn || !/Shot 1/.test(cn)) tag('Chinese prompt output broken');
  }
}

// 3) 输出摘要
console.log(JSON.stringify({
  themes: DMM_THEMES.length,
  ids: DMM_THEMES.map((t) => `${t.id} ${t.title} [${t.category}/${t.intensity}]`),
  translationEntries: Object.keys(DMM_THEME_TRANSLATIONS).length,
  issueCount: issues.length,
  issues: issues.slice(0, 80),
}, null, 2));
if (issues.length) process.exit(1);
