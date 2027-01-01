// 把 DMM 新主题的中文→英文译文合并进 src/data/themeTranslations.json
// 用法：npx tsx scripts/dmm/merge-theme-translations.ts
// 说明：themeTranslations.json 是「一行一对 key/value」的 JSON 字典（含大量语料，不整体 re-stringify 以免产生巨型 diff）。
//       本脚本按行追加/更新，保证新增主题的中文原文都有对应英文译文。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DMM_THEME_TRANSLATIONS } from '../../src/data/dmmThemes';

const here = path.dirname(fileURLToPath(import.meta.url));
const jsonPath = path.resolve(here, '../../src/data/themeTranslations.json');

const raw = fs.readFileSync(jsonPath, 'utf-8');
const dict = JSON.parse(raw) as Record<string, string>;

const added: string[] = [];
const updated: string[] = [];
for (const [k, v] of Object.entries(DMM_THEME_TRANSLATIONS)) {
  if (typeof dict[k] === 'string' && dict[k].trim()) {
    if (dict[k] !== v) {
      updated.push(k);
      dict[k] = v;
    }
  } else {
    added.push(k);
    dict[k] = v;
  }
}

if (added.length || updated.length) {
  // 保留既有文本，按原格式（一行一对）写回：先以合并后的 dict 拼行
  const keys = Object.keys(dict);
  const lines = keys.map((k, i) => {
    const line = `${JSON.stringify(k)}: ${JSON.stringify(dict[k])}`;
    return i < keys.length - 1 ? line + ',' : line;
  });
  fs.writeFileSync(jsonPath, '{\n' + lines.join('\n') + '\n}\n', 'utf-8');
}

// 自检
const after = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as Record<string, string>;
let missing = 0;
for (const k of Object.keys(DMM_THEME_TRANSLATIONS)) {
  if (!after[k] || !after[k].trim()) missing++;
}
console.log(`themeTranslations.json: total=${Object.keys(after).length}, added=${added.length}, updated=${updated.length}, missing=${missing}`);
if (missing > 0) {
  console.error('仍有缺失译文：', Object.keys(DMM_THEME_TRANSLATIONS).filter((k) => !after[k] || !after[k].trim()).slice(0, 10));
  process.exit(1);
}
