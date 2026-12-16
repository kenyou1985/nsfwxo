import { THEME_LIBRARY, 主题转视频提示词 } from '../src/data/themeLibrary';

const issues: string[] = [];
let checked = 0;
const durations = [15, 30, 60, 120, 180] as const;
for (const t of THEME_LIBRARY) {
  for (const d of durations) {
    const p = 主题转视频提示词(t, d);
    checked++;
    const noDialogue = p.replace(/<d>[\s\S]*?<\/d>/gi, '');
    if (/[\u3400-\u9fff]/.test(noDialogue)) issues.push(`${t.id} ${d}s: Chinese outside <d>`);
    if (!p.includes('subject_definitions:') || !p.includes('retention_analysis:') || !p.includes('detailed_description:')) issues.push(`${t.id} ${d}s: missing sections`);
    if (!p.includes('<Picture 1>')) issues.push(`${t.id} ${d}s: missing Picture 1`);
    const defsAll = [...p.matchAll(/^<Subject (\d+)>/gm)];
    const defs = [...p.matchAll(/^<Subject (\d+)>.*?<Picture (\d+)>/gm)];
    if (defsAll.length === 0) issues.push(`${t.id} ${d}s: no subject definition`);
    const defNums = new Set(defsAll.map(m => Number(m[1])));
    for (const m of p.matchAll(/<Subject (\d+)>/g)) if (!defNums.has(Number(m[1]))) issues.push(`${t.id} ${d}s: undefined Subject ${m[1]}`);
    const refNums = new Set(defs.map(m => Number(m[2])));
    for (const m of p.matchAll(/<Picture (\d+)>/g)) if (!refNums.has(Number(m[1]))) issues.push(`${t.id} ${d}s: undefined Picture ${m[1]}`);
    const dialogue = p.match(/<d>[\s\S]*?<\/d>/gi)?.length || 0;
    const hasMapping = /^speaker_mapping:/m.test(p);
    if (dialogue === 0 && hasMapping) issues.push(`${t.id} ${d}s: speaker_mapping without dialogue`);
    if (hasMapping && !/speaker_mapping: \{"S1":"Chinese \(Mandarin\)_Adult_Female_Soft"\}/.test(p)) issues.push(`${t.id} ${d}s: bad speaker mapping`);
    if ((t.category === '纯展示露出' || t.category === '女同情欲') && /\b(man|men|male|penis|cock|testicle|scrotum)\b/i.test(noDialogue)) issues.push(`${t.id} ${d}s: male content in female-only theme`);
    if (t.category === '纯展示露出' && /@Man\b/.test(noDialogue)) issues.push(`${t.id} ${d}s: @Man in solo theme`);
    if (t.category === '女同情欲' && /@Man\b/.test(noDialogue)) issues.push(`${t.id} ${d}s: @Man in lesbian theme`);
  }
}

const counts: Record<string, number> = {};
for (const t of THEME_LIBRARY) counts[t.category] = (counts[t.category] || 0) + 1;
console.log(JSON.stringify({ themes: THEME_LIBRARY.length, checked, categories: counts, issueCount: issues.length, issues: issues.slice(0, 80) }, null, 2));
