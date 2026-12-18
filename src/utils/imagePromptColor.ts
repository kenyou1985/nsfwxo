type ColorRule = { zh: string[]; en: string[]; synonyms: string[] };

const COLORS: ColorRule[] = [
  { zh: ['绿色', '深绿色', '浅绿色', '墨绿色', '军绿色', ' Green', '绿'], en: ['green'], synonyms: ['green', 'emerald', 'olive', 'lime'] },
  { zh: ['红色', '深红色', '浅红色', '暗红色', '酒红色', '正红色', '红'], en: ['red'], synonyms: ['red', 'crimson', 'scarlet', 'burgundy', 'wine', 'maroon'] },
  { zh: ['白色', '奶白色', '奶白', '乳白色', '娇白色', '象牙白', '米白色', '白'], en: ['white'], synonyms: ['white', 'ivory', 'cream', 'off-white', 'ivory-cream', 'pearl'] },
  { zh: ['黑色', '黑'], en: ['black'], synonyms: ['black', 'jet-black', 'ebony'] },
  { zh: ['蓝色', '深蓝色', '浅蓝色', '天蓝色', '海蓝色', '藏青色', '藏蓝色', '蓝'], en: ['blue'], synonyms: ['blue', 'navy', 'dark blue', 'sky blue'] },
  { zh: ['黄色', '浅黄色', '明黄色', '黄'], en: ['yellow'], synonyms: ['yellow', 'gold', 'golden'] },
  { zh: ['紫色', '深紫色', '浅紫色', '紫罗兰色', '紫'], en: ['purple'], synonyms: ['purple', 'violet', 'lavender', 'lilac'] },
  { zh: ['粉色', '浅粉色', '粉红色', '裸粉色', '玫瑰色', '粉'], en: ['pink'], synonyms: ['pink', 'rose'] },
  { zh: ['灰色', '浅灰色', '深灰色', '灰'], en: ['gray'], synonyms: ['gray', 'grey', 'silver'] },
  { zh: ['棕色', '咖啡色', '褐色', '棕'], en: ['brown'], synonyms: ['brown', 'tan', 'chocolate'] },
  { zh: ['米色', '米白', '卡其色', '卡其'], en: ['beige'], synonyms: ['beige', 'khaki', 'sand', 'oatmeal'] },
  { zh: ['橙色', '橘色', '橙'], en: ['orange'], synonyms: ['orange', 'coral'] },
  { zh: ['银色', '银白色', '银色系'], en: ['silver'], synonyms: ['silver', 'silver-white'] },
  { zh: ['金色', '金色系'], en: ['gold'], synonyms: ['gold', 'golden', 'champagne'] },
  { zh: ['酒红', '酒红色'], en: ['burgundy'], synonyms: ['burgundy', 'wine', 'maroon'] },
  { zh: ['白色系'], en: ['white'], synonyms: ['white', 'ivory', 'cream'] },
];

const GARMENTS: { zh: string[]; en: string[]; key: string }[] = [
  { key: 'loungewear', zh: ['休闲装', '休闲服', '家居服', '居家服', '便装', '居家便服'], en: ['loungewear', 'casual wear', 'homewear', 'lounge wear'] },
  { key: 'yukata', zh: ['浴衣'], en: ['yukata'] },
  { key: 'kimono', zh: ['和服'], en: ['kimono'] },
  { key: 'hanfu', zh: ['汉服'], en: ['hanfu'] },
  { key: 'qipao', zh: ['旗袍'], en: ['qipao', 'cheongsam'] },
  { key: 'robe', zh: ['浴袍', '睡袍', '长袍'], en: ['bathrobe', 'robe', 'nightgown'] },
  { key: 'towel', zh: ['浴巾'], en: ['bath towel', 'towel'] },
  { key: 'tulle', zh: ['薄纱'], en: ['sheer tulle', 'tulle', 'chiffon', 'sheer fabric', 'sheer dress'] },
  { key: 'pajamas', zh: ['睡衣', '睡裙'], en: ['pajamas', 'nightgown', 'nightdress'] },
  { key: 'uniform', zh: ['飞行服', '制服', '戏服', '套装', '职业装', '西装', '工装', '护士服', '白大褂', '女仆装', '水手服'], en: ['flight suit', 'uniform', 'costume', 'suit', 'nurse uniform', 'lab coat', 'maid outfit', 'sailor uniform'] },
  { key: 'bodysuit', zh: ['紧身衣', '连体衣', '胶衣', '紧身连体衣'], en: ['bodysuit', 'jumpsuit', 'tight top', 'catsuit'] },
  { key: 'bikini', zh: ['比基尼'], en: ['bikini'] },
  { key: 'swimsuit', zh: ['连体泳衣', '泳装', '泳衣'], en: ['swimsuit', 'swimwear', 'one-piece', 'one piece'] },
  { key: 'dress', zh: ['连衣裙', '长裙', '礼服', '婚纱', '吊带裙', '包臀裙', '百褶裙', '迷你裙', '短裙', '半身裙', '裙子', '裙'], en: ['dress', 'gown', 'skirt', 'slip dress', 'evening gown', 'wedding dress'] },
  { key: 'shirt', zh: ['衬衫', '衬衣', '上衣', 'T恤', '毛衣', '针织衫', '背心', '吊带'], en: ['shirt', 'blouse', 'top', 't-shirt', 'tshirt', 'sweater', 'tank top', 'camisole'] },
  { key: 'pants', zh: ['裤子', '长裤', '牛仔裤', '短裤', '热裤'], en: ['pants', 'trousers', 'jeans', 'shorts'] },
  { key: 'outerwear', zh: ['外套', '大衣', '夹克', '风衣', '皮衣'], en: ['jacket', 'coat', 'blazer', 'overcoat', 'trench coat', 'leather jacket'] },
  { key: 'lingerie', zh: ['内衣', '胸罩', '文胸', '胸衣', '内裤', '丁字裤', '情趣内衣'], en: ['bra', 'lingerie', 'underwear', 'panties', 'thong', 'corset'] },
  { key: 'stockings', zh: ['丝袜', '长筒袜', '连裤袜', '吊带袜', '网袜'], en: ['stockings', 'pantyhose', 'thigh-highs', 'socks', 'tights', 'mesh stockings'] },
  { key: 'shoes', zh: ['高跟鞋', '鞋子', '鞋', '靴子', '长靴', '短靴', '凉鞋', '运动鞋', '拖鞋', '木屐'], en: ['shoes', 'heels', 'high heels', 'sneakers', 'boots', 'sandals', 'slippers', 'geta', 'geta sandals'] },
  { key: 'gloves', zh: ['手套', '长手套'], en: ['gloves', 'long gloves'] },
  { key: 'hat', zh: ['帽子', '头饰'], en: ['hat', 'cap', 'headpiece'] },
  { key: 'scarf', zh: ['围巾', '丝巾', '领带', '领结', '丝带', '蝴蝶结'], en: ['scarf', 'necktie', 'tie', 'bow tie', 'ribbon'] },
  { key: 'apron', zh: ['围裙'], en: ['apron'] },
  { key: 'cape', zh: ['斗篷', '披风'], en: ['cape', 'cloak'] },
  { key: 'mask', zh: ['面具', '面罩', '口罩', '眼罩'], en: ['mask', 'face mask', 'eye patch'] },
];

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

const COLOR_MODS = ['深', '浅', '淡', '暗', '亮', '明', '艳'];

/** 把「深灰色」这类带明度修饰的颜色翻译成 dark gray / light gray，而不是统统压成 gray。 */
function englishColor(color: ColorRule, modifier: string): string {
  const base = color.en[0];
  if (!modifier) return base;
  if (modifier === '深' || modifier === '暗') return `dark ${base}`;
  if (modifier === '浅' || modifier === '淡' || modifier === '亮' || modifier === '明') return `light ${base}`;
  return base;
}

/** 在 [from,to) 窗口内找最靠后、最长的颜色词，并带上明度修饰。 */
function pickColor(text: string, from: number, to: number): { color: ColorRule; pos: number; len: number; en: string } | undefined {
  let best: { color: ColorRule; pos: number; len: number; en: string } | undefined;
  for (const color of COLORS) {
    for (const z of color.zh) {
      let pos = text.lastIndexOf(z, to - 1);
      while (pos >= 0) {
        if (pos >= from && pos + z.length <= to) {
          // 「灰色」会匹配到「深灰色」的后半段：被修饰词包住时跳过，
          // 交给更长的「深灰色」条目处理。
          const prev = text[pos - 1] || '';
          const isInsideLonger = !COLOR_MODS.includes(z[0]) && COLOR_MODS.includes(prev);
          if (!isInsideLonger) {
            const modifier = COLOR_MODS.includes(z[0]) ? z[0] : (COLOR_MODS.includes(prev) ? prev : '');
            const en = englishColor(color, modifier);
            if (!best || (pos + z.length) > (best.pos + best.len) || ((pos + z.length) === (best.pos + best.len) && z.length > best.len)) {
              best = { color, pos, len: z.length, en };
            }
          }
        }
        pos = pos > 0 ? text.lastIndexOf(z, pos - 1) : -1;
      }
    }
  }
  return best;
}

function colorInText(text: string, color: ColorRule): boolean {
  return color.zh.some((z) => text.includes(z)) || color.synonyms.some((e) => new RegExp(`\\b${e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text));
}

function garmentMentioned(text: string, garment: typeof GARMENTS[number]): boolean {
  return garment.zh.some((z) => text.includes(z)) || garment.en.some((e) => new RegExp(`\\b${e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\ /g, '[ -]')}\\b`, 'i').test(text));
}

/**
 * Keep the image prompt's garment colors consistent with the Chinese scene
 * description. This is deliberately conservative: it only rewrites an English
 * color immediately before a matching garment noun (e.g. crimson bikini ->
 * green bikini), so a black male swimsuit and a green female bikini can coexist.
 */
export function reconcileImagePromptColors(imagePrompt: string, sceneDescription?: string): string {
  if (!imagePrompt || !sceneDescription) return imagePrompt;
  let out = imagePrompt;
  for (const garment of GARMENTS) {
    const garmentMatches = garmentMentioned(sceneDescription, garment);
    if (!garmentMatches) continue;
    // Find the color immediately preceding each mention of this exact garment
    // type. Checking the whole sentence for any color would let the male's
    // black swimsuit make the female's green bikini ambiguous.
    const paired: string[] = [];
    for (const zhGarment of garment.zh) {
      let from = 0;
      while (true) {
        const gi = sceneDescription.indexOf(zhGarment, from);
        if (gi < 0) break;
        const before = sceneDescription.slice(Math.max(0, gi - 14), gi).split(/[，,。；;\n]/).pop() || '';
        // Only look after the garment up to the next clause; otherwise the next
        // character's outfit color (e.g. “内搭黑色紧身衣”) would be paired too.
        const after = sceneDescription.slice(gi + zhGarment.length, gi + zhGarment.length + 12).split(/[，,。；;\n]/)[0];
        const chosen = pickColor(sceneDescription, gi - before.length, gi)
          || COLORS.map((c) => {
            const hit = c.zh.find((z) => after.includes(z));
            return hit ? { color: c, pos: 0, len: hit.length, en: englishColor(c, COLOR_MODS.includes(hit[0]) ? hit[0] : '') } : undefined;
          }).find(Boolean);
        if (chosen) paired.push(chosen.en);
        from = gi + zhGarment.length;
      }
    }
    const unique = Array.from(new Set(paired));
    if (unique.length !== 1) continue;
    const wanted = unique[0];
    const garmentPhrase = garment.en.map((g) => g.replace(/\s+/g, '[ -]')).join('|');
    const wantSyn = COLORS.flatMap((c) => c.synonyms).sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const colorWord = `(?:${wantSyn})`;
    // Also consume a leading brightness modifier ("light gray" → "dark gray") so
    // the outline's 深灰/浅灰 distinction is never silently dropped.
    const re = new RegExp(`\\b(?:(?:light|dark|deep|pale|bright|soft|pastel|dusty|jet|royal|hot|neon|sky|forest|wine|baby)[\\s-]+)?${colorWord}(?:[\\s-]+${colorWord}){0,2}(?:[- ]?(?:colored|toned|hued))?(?=\\s+(?:[a-z0-9-]+\\s+){0,2}(?:${garmentPhrase})\\b)`, 'gi');
    out = out.replace(re, wanted);
  }
  return norm(out);
}


function nearestColorForGarment(text: string, garment: typeof GARMENTS[number]): string | undefined {
  for (const zhGarment of garment.zh) {
    const gi = text.indexOf(zhGarment);
    if (gi < 0) continue;
    const before = text.slice(Math.max(0, gi - 14), gi).split(/[，,。；;\n]/).pop() || '';
    const chosen = pickColor(text, gi - before.length, gi);
    if (chosen) return chosen.en;
  }
  return undefined;
}

// 生成 wardrobe hint 时优先使用的通用英文名，避免「制服 → flight suit」这类
// 过于具体、和画面不符的叫法。
const PREFERRED_EN_NAME: Record<string, string> = {
  uniform: 'uniform', dress: 'dress', shirt: 'shirt', pants: 'trousers',
  outerwear: 'jacket', lingerie: 'lingerie', stockings: 'stockings', shoes: 'heels',
  pajamas: 'nightgown', robe: 'robe', qipao: 'qipao', kimono: 'kimono',
  yukata: 'yukata', hanfu: 'hanfu', hat: 'hat', scarf: 'scarf', gloves: 'gloves',
  mask: 'mask', apron: 'apron', cape: 'cape', bodysuit: 'bodysuit',
  bikini: 'bikini', swimsuit: 'swimsuit', tulle: 'tulle', towel: 'towel',
  loungewear: 'loungewear',
};

function englishWardrobeParts(wardrobe: string): Map<string, string> {
  const parts = new Map<string, string>();
  if (!wardrobe) return parts;
  for (const garment of GARMENTS) {
    if (!garmentMentioned(wardrobe, garment)) continue;
    // 睡裙同时命中「睡衣」和「裙」：以睡衣为准，不要多出一条裙子。
    if (garment.key === 'dress' && (parts.has('pajamas') || parts.has('robe'))) continue;
    // 男女分开成 key：两人穿同类衣物（如都是裤子）时不能互相覆盖/剔除。
    const gi = Math.min(...garment.zh.map((z) => wardrobe.indexOf(z)).filter((i) => i >= 0));
    const around = wardrobe.slice(Math.max(0, gi - 10), gi + 12);
    const who = around.includes('男性') ? 'male-' : around.includes('女性') ? 'female-' : '';
    const key = `${who}${garment.key}`;
    const color = nearestColorForGarment(wardrobe, garment);
    const noun = PREFERRED_EN_NAME[garment.key] || garment.en[0];
    const existing = parts.get(key);
    // 同 key 保留第一个带颜色的描述；没颜色才被后来的带颜色版本替换。
    if (existing && (!color || /\S/.test(existing.split(' ')[0]))) continue;
    parts.set(key, `${color || ''} ${noun}`.trim());
  }
  return parts;
}

// Garment families: different words that describe the same piece of clothing.
// Used when deciding whether a garment in the prompt is "not in the outline".
const GARMENT_FAMILY: Record<string, string> = {
  yukata: 'traditional', kimono: 'traditional', hanfu: 'traditional', qipao: 'traditional',
  // 睡袍/浴袍/长袍 与 睡裙/睡衣 视为同一族：大纲写「睡裙」时不能把英文的 nightgown 删掉。
  robe: 'pajamas',
  dress: 'dress', skirt: 'dress',
  shirt: 'top', tulle: 'top',
  pants: 'bottom',
  outerwear: 'outer',
  lingerie: 'under', bodysuit: 'under', bikini: 'swim', swimsuit: 'swim',
  stockings: 'socks',
  shoes: 'feet',
  gloves: 'accessory', hat: 'accessory', scarf: 'accessory', mask: 'accessory',
  apron: 'accessory', cape: 'accessory',
  uniform: 'uniform', pajamas: 'pajamas',
  towel: 'towel',
};

// ── 英文侧：剔除大纲里没有的衣物 ──────────────────────────────────────────────
const _EN_COLOR_TOKEN = '(?:' + COLORS.flatMap((c) => c.synonyms).sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[ -]')).join('|') + ')';
const _EN_COLOR_MOD = '(?:light|dark|deep|pale|bright|soft|pastel|dusty|jet|royal|hot|neon|sky|forest|wine|baby)'
/**
 * Remove English garment phrases that the outline wardrobe does not contain and
 * make the outline wardrobe authoritative. The outline is extracted from the
 * current theme's script, so anything else in a panel prompt is LLM invention
 * (the "same outfit turns white / red / beige between panels" bug).
 */
function stripOffOutlineGarments(imagePrompt: string, anchor: string): string {
  const allowedKeys = new Set(Array.from(englishWardrobeParts(anchor).keys()).map((k) => k.replace(/^(?:male|female)-/, '')));
  if (allowedKeys.size === 0) return imagePrompt;
  const allowedFamilies = new Set(Array.from(allowedKeys).map((k) => GARMENT_FAMILY[k] || k));
  let out = imagePrompt;
  // Longest English garment names first so "mini skirt" is handled before "skirt".
  const allGarments = GARMENTS.flatMap((g) => g.en.map((en) => ({ key: g.key, en })))
    .sort((a, b) => b.en.length - a.en.length);
  for (const { key, en } of allGarments) {
    if (allowedKeys.has(key)) continue;
    if (allowedFamilies.has(GARMENT_FAMILY[key] || key)) continue;
    const noun = en.replace(/\s+/g, '[ -]');
    // color run (0-2 descriptors) + optional style words + garment noun
    const re = new RegExp(
      `\\b(?:(?:${_EN_COLOR_MOD}|${_EN_COLOR_TOKEN})[\\s-]+){0,3}(?:[a-z]+[\\s-]+){0,2}${noun}s?\\b`,
      'gi',
    );
    out = out.replace(re, ' ');
  }
  // 清理被删掉衣物后留下的空洞：「a woman in a, massage room」→「a woman, massage room」。
  out = out
    .replace(/(?:\b(?:in|wearing|with|of|and|a|an|the)\s+)+(?=,)/gi, '')
    .replace(/,\s*,+/g, ',');
  return norm(out.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/^[\s,;.]+/, ''));
}

function englishWardrobeHint(wardrobe: string): string {
  return Array.from(englishWardrobeParts(wardrobe).values()).join(', ');
}

/**
 * Strip storyboard/grid layout instructions from a per-panel prompt so the model
 * renders ONE frame instead of a multi-cell sheet. The outline LLM sometimes
 * emits the shared 9-grid prefix ("cinematic storyboard grid… 9 panels arranged
 * in 3×3 grid", "Panel 3:", "consistent … throughout all panels") into every
 * panel's image_prompt; submitted verbatim that produces 2-cell / 9-cell images.
 */
export function stripStoryboardLayoutText(prompt: string): string {
  if (!prompt) return prompt;
  let out = prompt;
  const patterns: Array<[RegExp, string]> = [
    [/cinematic\s+storyboard\s+grid[^,.]*[,.]?/gi, ''],
    [/storyboard\s+grid[^,.]*[,.]?/gi, ''],
    [/\b\d+\s*panels?\s+arranged\s+in\s*\d+\s*[×x]\s*\d+\s*grid,?\s*/gi, ''],
    [/\b(?:a\s+)?grid\s+of\s+\d+\s+panels[^,.]*[,.]?/gi, ''],
    [/consistent\s+([\w\s,'-]{0,80}?)\s+(?:throughout|across)\s+all\s+panels/gi, 'consistent $1 in this shot'],
    [/identical\s+([\w\s,'-]{0,80}?)\s+preserved\s+in\s+every\s+panel/gi, 'identical $1 in this shot'],
    [/preserved\s+in\s+every\s+panel/gi, 'preserved in this shot'],
    [/(?:throughout|across)\s+all\s+panels/gi, 'in this shot'],
    [/in\s+every\s+panel/gi, 'in this shot'],
    [/\b\d+[- ]panel\s+grid\b/gi, 'this shot'],
    [/\b\d+\s+panels\b/gi, 'this shot'],
    [/\bmulti-panel\b/gi, 'single panel'],
    [/\bmultiple\s+panels\b/gi, 'this shot'],
    [/\bno\s+grid\s+layout\b/gi, ''],
    [/\bstoryboard\s+split\b/gi, ''],
    [/\b(?:diptych|triptych|split[- ]screen|comic\s+strip|contact\s+sheet)\b/gi, 'single frame'],
    [/\b(?:two|three|four|2|3|4)\s+(?:separate\s+)?(?:images|frames|scenes|shots)\s+(?:side[- ]by[- ]side|in\s+one)\b/gi, 'one scene'],
    [/\b(?:left|right)\s+(?:panel|half|side)\b/gi, ''],
    [/\bside[- ]by[- ]side\s+(?:panels?|images?|frames?)\b/gi, ''],
    [/\boutput\s+layout\b[^.]*\.?/gi, ''],
    // 旧数据里已写进提示词的 meta 指令（不是画面描述），读出来时一并清掉。
    [/\bWardrobe\s+anchor\s*\(authoritative\)\s*:[^.]*\.?/gi, ''],
    [/\bKeep\s+these\s+garments\s+and\s+colors\s+consistent[^.]*\.?/gi, ''],
    [/\bdo\s+not\s+swap,\s*recolor,\s*reset,\s*or\s+add\s+any\s+other\s+garment\.?/gi, ''],
    [/^\s*Panel\s*\d+(?:\s*\(\s*row\s*\d+\s*,\s*column\s*\d+\s*\))?\s*[:：]\s*/gim, ''],
  ];
  for (const [re, rep] of patterns) out = out.replace(re, rep);
  return out.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').trim();
}

/**
 * Use the theme overview's wardrobe string as the default wardrobe source, but
 * the panel's Chinese scene description is the authoritative source for every
 * panel image prompt: its colors win over both the LLM's English prompt and the
 * theme overview, and the appended wardrobe hint is derived with the same
 * priority.
 */
export function applyThemeWardrobeAnchor(imagePrompt: string, themeWardrobe?: string, sceneDescription?: string): string {
  if (!imagePrompt) return imagePrompt;
  const anchor = (themeWardrobe || '').replace(/\s+/g, ' ').trim();
  let out = norm(stripStoryboardLayoutText(imagePrompt));
  if (anchor) {
    // 大纲服装是唯一权威：先剔除大纲里没有的衣物，再把颜色强制拉回大纲。
    // 分镜自己的中文描述不允许覆盖大纲，否则同一套衣服会一格白一格红。
    out = stripOffOutlineGarments(out, anchor);
    out = reconcileImagePromptColors(out, anchor);
  }
  out = reconcileImagePromptColors(out, sceneDescription);
  if (!anchor) return out;
  // 场景那一步之后再对齐一次大纲，场景只能补大纲没提到的衣物。
  out = reconcileImagePromptColors(out, anchor);
  // 不再往提示词里追加 "Wardrobe anchor (authoritative): ... Keep these garments..."
  // 这类说明性文字：它是给模型看的 meta 指令，不是画面描述，用户明确要求
  // 线性分镜只输出正常的图片提示词。颜色/衣物对齐已经在上面静默完成。
  return norm(out);
}
