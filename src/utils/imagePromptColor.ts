type ColorRule = { zh: string[]; en: string[]; synonyms: string[] };

const COLORS: ColorRule[] = [
  { zh: ['绿色', ' Green', '绿'], en: ['green'], synonyms: ['green', 'emerald', 'olive', 'lime'] },
  { zh: ['红色', '红'], en: ['red'], synonyms: ['red', 'crimson', 'scarlet', 'burgundy', 'wine', 'maroon'] },
  { zh: ['白色', '白'], en: ['white'], synonyms: ['white', 'ivory', 'cream', 'off-white'] },
  { zh: ['黑色', '黑'], en: ['black'], synonyms: ['black', 'jet-black', 'ebony'] },
  { zh: ['蓝色', '蓝'], en: ['blue'], synonyms: ['blue', 'navy', 'dark blue', 'sky blue'] },
  { zh: ['黄色', '黄'], en: ['yellow'], synonyms: ['yellow', 'gold', 'golden'] },
  { zh: ['紫色', '紫'], en: ['purple'], synonyms: ['purple', 'violet', 'lavender'] },
  { zh: ['粉色', '粉'], en: ['pink'], synonyms: ['pink', 'rose'] },
  { zh: ['灰色', '灰'], en: ['gray'], synonyms: ['gray', 'grey', 'silver'] },
  { zh: ['棕色', '棕'], en: ['brown'], synonyms: ['brown', 'tan', 'chocolate'] },
  { zh: ['米色', '米白'], en: ['beige'], synonyms: ['beige', 'khaki', 'sand'] },
  { zh: ['橙色', '橙'], en: ['orange'], synonyms: ['orange'] },
];

const GARMENTS: { zh: string[]; en: string[]; key: string }[] = [
  { key: 'uniform', zh: ['飞行服', '制服', '戏服', '套装'], en: ['flight suit', 'uniform', 'costume'] },
  { key: 'bodysuit', zh: ['紧身衣', '连体衣'], en: ['bodysuit', 'jumpsuit', 'tight top'] },
  { key: 'bikini', zh: ['比基尼'], en: ['bikini'] },
  { key: 'swimsuit', zh: ['连体泳衣', '泳装', '泳衣'], en: ['swimsuit', 'swimwear', 'one-piece', 'one piece'] },
  { key: 'dress', zh: ['连衣裙', '长裙', '礼服', '裙'], en: ['dress', 'gown', 'skirt'] },
  { key: 'shirt', zh: ['衬衫', '衬衣', '上衣', 'T恤'], en: ['shirt', 'blouse', 'top', 't-shirt', 'tshirt'] },
  { key: 'pants', zh: ['裤子', '长裤', '牛仔裤', '短裤'], en: ['pants', 'trousers', 'jeans', 'shorts'] },
  { key: 'outerwear', zh: ['外套', '大衣', '夹克', '风衣'], en: ['jacket', 'coat', 'blazer', 'overcoat'] },
  { key: 'lingerie', zh: ['内衣', '胸罩', '文胸'], en: ['bra', 'lingerie', 'underwear'] },
  { key: 'shoes', zh: ['高跟鞋', '鞋子', '鞋'], en: ['shoes', 'heels', 'sneakers'] },
  { key: 'hat', zh: ['帽子'], en: ['hat', 'cap'] },
];

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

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
    const paired: ColorRule[] = [];
    for (const zhGarment of garment.zh) {
      let from = 0;
      while (true) {
        const gi = sceneDescription.indexOf(zhGarment, from);
        if (gi < 0) break;
        const before = sceneDescription.slice(Math.max(0, gi - 14), gi).split(/[，,。；;\n]/).pop() || '';
        // Only look after the garment up to the next clause; otherwise the next
        // character's outfit color (e.g. “内搭黑色紧身衣”) would be paired too.
        const after = sceneDescription.slice(gi + zhGarment.length, gi + zhGarment.length + 12).split(/[，,。；;\n]/)[0];
        let chosen: { color: ColorRule; pos: number } | undefined;
        for (const color of COLORS) {
          for (const z of color.zh) {
            const pos = before.lastIndexOf(z);
            if (pos >= 0 && (!chosen || pos > chosen.pos)) chosen = { color, pos };
          }
        }
        if (!chosen) {
          for (const color of COLORS) {
            for (const z of color.zh) {
              if (after.includes(z)) { chosen = { color, pos: 0 }; break; }
            }
            if (chosen) break;
          }
        }
        if (chosen) paired.push(chosen.color);
        from = gi + zhGarment.length;
      }
    }
    const unique = Array.from(new Set(paired));
    if (unique.length !== 1) continue;
    const wanted = unique[0].en[0];
    const garmentPhrase = garment.en.map((g) => g.replace(/\s+/g, '[ -]')).join('|');
    const colorSyn = COLORS.flatMap((c) => c.synonyms).sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const colorWord = `(?:${colorSyn})`;
    // Replace the whole color run (“deep olive green”) so chained color words do
    // not leave a duplicate (“deep green green”). Only 0-2 descriptors may sit
    // between the color and the garment.
    const re = new RegExp(`\\b${colorWord}(?:[\\s-]+${colorWord}){0,2}(?=\\s+(?:[a-z0-9-]+\\s+){0,2}(?:${garmentPhrase})\\b)`, 'gi');
    out = out.replace(re, wanted);
  }
  return norm(out);
}


function nearestColorForGarment(text: string, garment: typeof GARMENTS[number]): ColorRule | undefined {
  for (const zhGarment of garment.zh) {
    const gi = text.indexOf(zhGarment);
    if (gi < 0) continue;
    const before = text.slice(Math.max(0, gi - 14), gi).split(/[，,。；;\n]/).pop() || '';
    let chosen: { color: ColorRule; pos: number } | undefined;
    for (const color of COLORS) {
      for (const z of color.zh) {
        const pos = before.lastIndexOf(z);
        if (pos >= 0 && (!chosen || pos > chosen.pos)) chosen = { color, pos };
      }
    }
    if (chosen) return chosen.color;
  }
  return undefined;
}

function englishWardrobeHint(wardrobe: string): string {
  const parts: string[] = [];
  for (const garment of GARMENTS) {
    if (!garmentMentioned(wardrobe, garment)) continue;
    const color = nearestColorForGarment(wardrobe, garment);
    parts.push(`${color?.en[0] || ''} ${garment.en[0]}`.trim());
  }
  return parts.join(', ');
}

/**
 * Use the theme overview's wardrobe string as the authoritative source for
 * every panel image prompt. The panel scene description can drift (e.g. one
 * panel says olive flight suit while the theme says blue), so theme-level
 * colors win, and the exact wardrobe anchor is appended for identity/style.
 */
export function applyThemeWardrobeAnchor(imagePrompt: string, themeWardrobe?: string, sceneDescription?: string): string {
  if (!imagePrompt) return imagePrompt;
  let out = reconcileImagePromptColors(imagePrompt, sceneDescription);
  const anchor = (themeWardrobe || '').replace(/\s+/g, ' ').trim();
  if (!anchor) return out;
  out = reconcileImagePromptColors(out, anchor);
  const hint = englishWardrobeHint(anchor) || anchor;
  if (!/\bwardrobe anchor\b/i.test(out)) {
    out = `${out} Wardrobe anchor (authoritative): ${hint}. Keep these garments and colors consistent across all panels; do not swap, recolor, or reset them.`;
  }
  return out;
}
