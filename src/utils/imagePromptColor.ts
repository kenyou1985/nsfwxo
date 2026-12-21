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
  { key: 'loungewear', zh: ['休闲装', '休闲服', '家居服', '居家服', '便装', '居家便服', '宽松服装', '宽松衣裤', '宽松便装'], en: ['loungewear', 'casual wear', 'homewear', 'lounge wear', 'loose clothing', 'loose clothes'] },
  { key: 'dancewear', zh: ['舞蹈服', '练功服', '体操服', '芭蕾舞裙', '芭蕾舞衣', '舞蹈衣', '紧身舞蹈服', '舞裙', '芭蕾服'], en: ['leotard', 'dancewear', 'dance bodysuit', 'unitard', 'tutu', 'ballet outfit'] },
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

// ── 性别归属：同一件衣物男女各有一套时不能互相覆盖 ────────────────────────────
type Person = 'woman' | 'man' | 'unknown';

const PERSON_RE: Array<[Person, RegExp]> = [
  ['woman', /\b(?:woman|women|she|her|female|girl|wife|girlfriend|lady|bride)\b|女性|女人|女子|她|女孩|女友|妻子|女主|女方|女[\u4e00-\u9fff]{0,3}(?=穿|着|身|被|的|在)/g],
  ['man', /\b(?:man|men|he|his|him|male|guy|boyfriend|husband|instructor|photographer)\b|男性|男人|男子|他|男伴|男友|丈夫|男主|男方|教练|男[\u4e00-\u9fff]{0,3}(?=穿|着|身|被|的|在)/g],
];

/** 找离 pos 最近的人物指代，判定这段衣物属于谁。只在同一子句内找，避免跨人串味。 */
function nearestPerson(text: string, pos: number): Person {
  // 先切出 pos 所在的子句（按标点分段），只在子句内匹配人物。
  let start = 0;
  let end = text.length;
  for (let i = pos - 1; i >= 0; i--) {
    if (/[，,。；;、\n]/.test(text[i])) { start = i + 1; break; }
  }
  for (let i = pos; i < text.length; i++) {
    if (/[，,。；;、\n]/.test(text[i])) { end = i; break; }
  }
  const clause = text.slice(start, end);
  const localPos = pos - start;
  let best = Number.POSITIVE_INFINITY;
  let who: Person = 'unknown';
  for (const [kind, re] of PERSON_RE) {
    for (const m of clause.matchAll(new RegExp(re.source, 'gi'))) {
      const center = (m.index ?? 0) + m[0].length / 2;
      const d = Math.abs(center - localPos);
      if (d < best) { best = d; who = kind; }
    }
  }
  return best <= 120 ? who : 'unknown';
}

/** 取衣物前的颜色描述；「深色夹克」这种没有具体色相的说法也保留明度。 */
function pickDescriptor(text: string, from: number, to: number): string | undefined {
  const chosen = pickColor(text, from, to);
  if (chosen) {
    // 颜色和衣物之间若夹着另一件衣物，说明这个颜色属于别人（如「浅粉色内衣 男性：深色夹克」）。
    const gap = text.slice(chosen.pos + chosen.len, to);
    const otherGarment = GARMENTS.some((g) =>
      !g.en.includes(chosen.color.en[0]) &&
      (g.zh.some((z) => gap.includes(z)) || g.en.some((e) => new RegExp(`\\b${e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(gap))),
    );
    if (!otherGarment) return chosen.en;
  }
  const win = text.slice(Math.max(0, from), Math.max(0, to));
  if (/(?:深色|暗色|深沉的|暗沉的|暗色系|墨色)/.test(win)) return 'dark';
  if (/(?:浅色|淡色|亮色|浅淡|素色)/.test(win)) return 'light';
  return undefined;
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
  const wantSyn = COLORS.flatMap((c) => c.synonyms).sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const anyColorRun = new RegExp(
    `\\b(?:(?:light|dark|deep|pale|bright|soft|pastel|dusty|jet|royal|hot|neon|sky|forest|wine|baby)[\\s-]+)?(?:${wantSyn})(?:[\\s-]+(?:${wantSyn})){0,2}(?:[- ]?(?:colored|toned|hued))?`,
    'gi',
  );
  for (const garment of GARMENTS) {
    const garmentMatches = garmentMentioned(sceneDescription, garment);
    if (!garmentMatches) continue;
    // 同一件衣物可能男女各穿一套：按“属于谁”分组，避免两人的颜色互相覆盖。
    // 只取紧挨在衣物词前面的颜色描述（含「深色/浅色」这类没有具体色相的说法）。
    const paired = new Map<string, Set<string>>();
    for (const zhGarment of garment.zh) {
      let from = 0;
      while (true) {
        const gi = sceneDescription.indexOf(zhGarment, from);
        if (gi < 0) break;
        const before = sceneDescription.slice(Math.max(0, gi - 14), gi).split(/[，,。；;\n]/).pop() || '';
        const after = sceneDescription.slice(gi + zhGarment.length, gi + zhGarment.length + 12).split(/[，,。；;\n]/)[0];
        const chosen = pickDescriptor(sceneDescription, gi - before.length, gi)
          || COLORS.map((c) => {
            const hit = c.zh.find((z) => after.includes(z));
            return hit ? englishColor(c, COLOR_MODS.includes(hit[0]) ? hit[0] : '') : undefined;
          }).find(Boolean);
        if (chosen) {
          const who = nearestPerson(sceneDescription, gi);
          const key = who === 'unknown' ? '_' : who;
          if (!paired.has(key)) paired.set(key, new Set());
          paired.get(key)!.add(chosen);
        }
        from = gi + zhGarment.length;
      }
    }
    if (paired.size === 0) continue;
    // 有性别归属时按人分别纠正；都没有归属时退回全局唯一色。
    const groups = Array.from(paired.entries());
    const global = new Set(groups.flatMap(([, s]) => Array.from(s)));
    const wantedList: Array<{ color: string; owner: string }> = groups.length === 1 && global.size === 1
      ? [{ color: Array.from(global)[0], owner: groups[0][0] }]
      : groups.filter(([, s]) => s.size === 1).map(([owner, s]) => ({ color: Array.from(s)[0], owner }));
    const garmentPhrase = garment.en.map((g) => g.replace(/\s+/g, '[ -]')).join('|');
    // 衣物前允许 0-2 个修饰词，但它们不能是颜色词：否则
    // 「pink silk dress … dark gray jacket」会把深灰夹克的颜色改到粉色裙子上。
    const garmentLookahead = new RegExp(`\\s+(?:(?!${_EN_COLOR_TOKEN}\\b)(?!${_EN_COLOR_MOD}\\b)[a-z0-9-]+\\s+){0,2}(?:${garmentPhrase})\\b`, 'i');
    for (const { color: wanted, owner } of wantedList) {
      const modifierOnly = wanted === 'dark' || wanted === 'light';
      // 每次只改一处，避免把另一人的同款衣物也一起改色。
      let guard = 0;
      while (guard++ < 6) {
        let done = false;
        out = out.replace(anyColorRun, (m, offset: number) => {
          if (done) return m;
          // 只在同一子句内找衣物：否则「white fluorescent lighting. black catsuit」
          // 会把灯光改成黑色（颜色和衣物跨句被当成了同一件）。
          const rest = out.slice(offset + m.length).split(/[.;!?。；！？\n]/)[0];
          if (!garmentLookahead.test(rest)) return m;
          // 颜色必须属于同一个人：「深灰夹克」的深灰不能改到「粉色丝裙」上。
          if (owner !== 'unknown') {
            const who = nearestPerson(out, offset);
            if (who !== 'unknown' && who !== owner) return m;
          }
          done = true;
          if (!modifierOnly) return wanted;
          // 只有明度修饰时：保留原有色相但换掉明度，避免出现 "dark white"。
          const words = m.trim().split(/[\s-]+/);
          const hue = words.find((w) => !/^(?:light|dark|deep|pale|bright|soft|pastel|dusty|jet|royal|hot|neon|sky|forest|wine|baby|colored|toned|hued)$/i.test(w));
          if (!hue) return wanted;
          // 白色/浅色系跟「深色」冲突，直接换成纯修饰，别拼出 "dark white"。
          if (/^(?:white|ivory|cream|pearl|off-white|ivory-cream)$/i.test(hue)) return wanted;
          return `${wanted} ${hue}`;
        });
        if (!done) break;
      }
    }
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

/**
 * 从同一主题的全部分镜描述里汇总人物服装，按「性别 + 衣物品类」多数表决。
 * 单个分镜被 LLM 写错颜色（大纲深色夹克 → 某格白色）时，多数票仍是正确颜色，
 * 不会让一格错色覆盖整套服装。
 */
export function deriveWardrobeFromPanels(sceneTexts: string[]): string {
  const votes = new Map<string, Map<string, number>>();
  const zhNoun = new Map<string, string>();
  for (const text of sceneTexts) {
    if (!text) continue;
    for (const garment of GARMENTS) {
      for (const zhGarment of garment.zh) {
        let from = 0;
        while (true) {
          const gi = text.indexOf(zhGarment, from);
          if (gi < 0) break;
          const before = text.slice(Math.max(0, gi - 14), gi).split(/[，,。；;\n]/).pop() || '';
          const chosen = pickDescriptor(text, gi - before.length, gi);
          if (chosen) {
            const who = nearestPerson(text, gi);
            const key = `${who}|${garment.key}`;
            if (!votes.has(key)) votes.set(key, new Map());
            const bucket = votes.get(key)!;
            bucket.set(chosen, (bucket.get(chosen) || 0) + 1);
            if (!zhNoun.has(key)) zhNoun.set(key, zhGarment);
          }
          from = gi + zhGarment.length;
        }
      }
    }
  }
  // 英文颜色/明度 → 中文，保证输出的是可直接解析的中文服装串。
  const colorZh = (en: string): string => {
    if (en === 'dark') return '深色';
    if (en === 'light') return '浅色';
    for (const c of COLORS) {
      if (c.en.some((e) => en === e || en.endsWith(` ${e}`))) {
        const mod = en.startsWith('dark ') ? '深' : en.startsWith('light ') ? '浅' : '';
        return `${mod}${c.zh.find((z) => !COLOR_MODS.includes(z[0])) || c.zh[0]}`;
      }
    }
    return en;
  };
  const pick = (who: string): string[] => {
    const items: string[] = [];
    for (const [key, bucket] of votes) {
      const [owner] = key.split('|');
      if (owner !== who) continue;
      const winner = Array.from(bucket.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!winner) continue;
      items.push(`${colorZh(winner)}${zhNoun.get(key) || ''}`);
    }
    return items;
  };
  const female = pick('woman');
  const male = pick('man');
  const parts: string[] = [];
  if (female.length) parts.push(`女性：${female.join('、')}`);
  if (male.length) parts.push(`男性：${male.join('、')}`);
  return parts.join('  ');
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
  loungewear: 'loungewear', dancewear: 'leotard',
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
// 只允许「颜色 + 少量款式词」做前缀：之前用 [a-z]+ 会把
// "so the suit parts" 里的 "so the" 一起吃进匹配，删衣物时把句子主干也删了。
const _EN_STYLE_WORD = '(?:tight|sleek|glossy|sheer|lace|leather|latex|silk|satin|skimpy|short|long|mini|high|low|form-fitting)';
// 单独出现、且前面是 "the" 的泛称，多半是在回指前面那件衣服（"so the suit parts"）。
const GENERIC_ANAPHOR_RE = /^(?:suit|outfit|garment|clothing|dress|uniform|top|bottom)s?$/i;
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
      `\\b(?:(?:${_EN_COLOR_MOD}|${_EN_COLOR_TOKEN})[\\s-]+){0,3}(?:${_EN_STYLE_WORD}[\\s-]+){0,2}${noun}s?\\b`,
      'gi',
    );
    out = out.replace(re, (...args) => {
      const match = args[0] as string;
      const offset = args[args.length - 2] as number;
      // 命中词可能是某个「允许保留」的更长衣物的组成部分：
      // "the suit parts" 里的 suit 属于允许的 catsuit，不能删（否则句子变成 "the chest parts"）。
      const before = out.slice(Math.max(0, offset - 24), offset);
      const after = out.slice(offset + match.length, offset + match.length + 24);
      const insideAllowed = Array.from(allowedKeys).some((k) => k.length > key.length && (
        new RegExp(`${k}\\s*$`, 'i').test(before) || new RegExp(`^\\s*${k}`, 'i').test(after)
      ));
      if (insideAllowed) return match;
      // 泛称回指：同一句里前面已经写过允许保留的衣物（"black catsuit ... so the suit parts"），
      // 这里的 suit 是在指那件紧身衣，删掉会把句子主干一起删掉。
      const sentenceStart = Math.max(
        ...['.', ';', '!', '?', '。', '；', '！', '？', '\n'].map((ch) => out.lastIndexOf(ch, offset - 1)),
        -1,
      ) + 1;
      const head = out.slice(sentenceStart, offset).toLowerCase();
      const bareAnaphor = GENERIC_ANAPHOR_RE.test(match.trim())
        && /\bthe\s*$/i.test(before)
        && Array.from(allowedKeys).some((k) =>
          GARMENTS.find((g) => g.key === k)?.en.some((n) => head.includes(n.toLowerCase())),
        );
      if (bareAnaphor) return match;
      return ' ';
    });
  }
  // 清理被删掉衣物后留下的空洞：「a woman in a, massage room」→「a woman, massage room」。
  out = out
    .replace(/(?:\b(?:in|wearing|with|of|and|a|an|the)\s+)+(?=,)/gi, '')
    .replace(/,\s*,+/g, ',');
  // 删完衣物后残留的悬空短语：「she adjusts her cap」→「she adjusts her [.]」，
  // 「the man is still wearing his shirt」→「the man is still wearing his」。
  out = out
    .split(/(?<=[,;.])\s+/)
    .filter((clause) => !/\b(?:is|are|remains?|stays?)\s+(?:still\s+)?(?:wearing|in|dressed\s+in)\s*(?:his|her|their|the|a|an)?\s*[,.;]?\s*$/i.test(clause))
    .join(' ')
    .replace(/\b(wearing|wears|in|dons|dressed in|clad in)\s+(?:his|her|their|the|a|an)\b(?=[,.;]|$)/gi, '')
    .replace(/\b(his|her|their)\b(?=\s*[,.;]|$)/gi, '')
    .replace(/,\s*(?=[.;])/g, '')
    .replace(/,\s*(?=[A-Z][a-z])/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .replace(/[,;]\s*$/, '');
  return norm(out.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/^[\s,;.]+/, ''));
}

function englishWardrobeHint(wardrobe: string): string {
  return Array.from(englishWardrobeParts(wardrobe).values()).join(', ');
}

/**
 * 拆分「颜色 + 衣物」：'dark gray loungewear' → { color: 'dark gray', noun: 'loungewear' }。
 * 颜色可能带明度修饰（dark/light…），按词逐个判断。
 */
function splitWardrobePart(part: string): { color: string; noun: string } {
  const words = part.trim().split(/\s+/).filter(Boolean);
  const MODS = /^(?:light|dark|deep|pale|bright|soft|pastel|dusty|jet|royal|hot|neon|sky|forest|wine|baby)$/i;
  let i = 0;
  while (i < words.length - 1) {
    const w = words[i].toLowerCase();
    const isColor = MODS.test(w) || COLORS.some((c) => c.synonyms.some((s) => s.toLowerCase() === w));
    if (!isColor) break;
    i++;
  }
  return { color: words.slice(0, i).join(' '), noun: words.slice(i).join(' ') };
}

/**
 * 大纲里写明了颜色的衣物，必须真的出现在图片提示词里。
 * reconcileImagePromptColors 只能改写「已有颜色」的衣物短语；当提示词只写了
 * “the woman's clothing” 这种泛称、或者干脆没提这件衣服时，模型就自由发挥，
 * 同一套衣服在不同分镜里变成粉色 / 白色 / 米色。这里补上缺失的颜色和品类。
 */
export function enforceWardrobeColors(imagePrompt: string, wardrobe: string): string {
  if (!imagePrompt || !wardrobe) return imagePrompt;
  const parts = englishWardrobeParts(wardrobe);
  if (parts.size === 0) return imagePrompt;
  // 已经写明全裸的人不要再补衣服：否则会出现「全裸的男性审讯官…穿着深灰色便装」。
  const bothNude = /\bboth\b[^.;]{0,24}\b(?:fully\s+)?nude\b|\b(?:two|both)\s+(?:people|characters)\b[^.;]{0,20}\bnude\b/i.test(imagePrompt);
  const nudeState = (who: 'male' | 'female'): boolean => {
    if (bothNude) return true;
    const person = who === 'male' ? '(?:male|man|men|he|his|him)' : '(?:female|woman|women|she|her)';
    return new RegExp(`(?:the\\s+)?(?:adult\\s+|fully\\s+)?${person}\\b[^.;]{0,40}?\\b(?:fully\\s+|completely\\s+)?(?:nude|naked|topless)\\b`, 'i').test(imagePrompt)
      || new RegExp(`\\b(?:fully\\s+|completely\\s+)?(?:nude|naked)\\s+(?:adult\\s+)?${person}\\b`, 'i').test(imagePrompt);
  };
  let out = imagePrompt;
  const missing: string[] = [];
  for (const [key, part] of parts) {
    if (key.startsWith('male-') && nudeState('male')) continue;
    if (key.startsWith('female-') && nudeState('female')) continue;
    const { color, noun } = splitWardrobePart(part);
    if (!color || !noun) continue;
    const baseKey = key.replace(/^(?:male|female)-/, '');
    const own = GARMENTS.find((g) => g.key === baseKey);
    const family = GARMENT_FAMILY[baseKey] || baseKey;
    // 同一件衣物的不同叫法（catsuit / bodysuit / jumpsuit）都算已存在：
    // 否则提示词里已经有 "black catsuit" 时还会再补一条 "black bodysuit"，
    // 模型会当成两件衣服，或者把「拉链拉开露出皮肤」写得更混乱。
    // 先匹配同一衣物品类，找不到再退到同族（dress / skirt、robe / pajamas）。
    const ownNouns = own?.en || [];
    const familyNouns = GARMENTS.filter((g) => (GARMENT_FAMILY[g.key] || g.key) === family).flatMap((g) => g.en);
    const lower = out.toLowerCase();
    const findFirst = (names: string[]) => names
      .map((n) => ({ n, i: lower.indexOf(n.toLowerCase()) }))
      .filter((x) => x.i >= 0)
      .sort((a, b) => a.i - b.i)[0];
    const hit = findFirst(ownNouns) || findFirst(familyNouns);
    if (hit) {
      // 颜色可能出现在「black tight infiltration catsuit」这样隔了好几个修饰词的位置，
      // 只在紧邻 24 字符内判断会重复插入 "black"。回看到子句起点。
      const clauseStart = Math.max(
        ...['.', ',', ';', '，', '。', '；', '\n'].map((ch) => lower.lastIndexOf(ch, hit.i - 1)),
        -1,
      ) + 1;
      const before = lower.slice(clauseStart, hit.i);
      const hue = color.split(/\s+/).pop()!.toLowerCase();
      // 颜色在同一子句里已经修饰过这件衣物就不动；否则补上。
      if (!new RegExp(`\\b${hue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(before)) {
        out = `${out.slice(0, hit.i)}${color} ${out.slice(hit.i)}`;
      }
      continue;
    }
    missing.push(`${color} ${noun}`);
  }
  if (missing.length) {
    const phrase = missing.join(' and ');
    const generic = /\b(?:clothing|clothes|outfit|attire|garments?)\b/i;
    if (generic.test(out)) {
      let first = true;
      out = out.replace(new RegExp(generic.source, 'gi'), () => {
        if (first) { first = false; return phrase; }
        return '';
      });
    } else if (/\bwearing\b/i.test(out)) {
      out = out.replace(/\bwearing\b/i, (m) => `${m} ${phrase},`);
    } else {
      out = `${out.replace(/[,\s]+$/, '')}, wearing ${phrase}`;
    }
  }
  return norm(out.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1'));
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
 * 服装状态是描述性说明，不是画面：同一段里已经写「全裸 / 露出皮肤 / 拉开衣服」，
 * 又补一句「still wearing ...」会让 krea2 / moss 在裸体和穿衣之间摇摆
 * （典型：画面全裸，提示词却写着“仍穿着未拉开的紧身衣”）。
 * 这里只在确有冲突时删掉那句状态说明，正常的前戏穿衣描述不受影响。
 */
const EXPOSED_STATE_RE = /\b(?:fully|completely)\s+nude\b|\bnaked\b|\btopless\b|\bbare[- ](?:breasts?|chest|skin)\b|\bbreasts?\s+(?:are\s+)?(?:bare|exposed)\b|\bexposed\s+(?:breasts?|chest|skin)\b|\b(?:suit|dress|shirt|top|robe|gown|uniform|bodysuit|catsuit|jacket)\s+(?:parts?|opens?|opened|splits?|split)\b|\breveals?\b[^.;]{0,40}?\b(?:skin|chest|breasts?|nipples?)\b/i;
const STILL_WEARING_RE = /\b(?:still|remains?|keeps?)\s+(?:wearing|in)\b|\bstays?\s+(?:fully\s+)?dressed\b|\bis\s+still\s+(?:fully\s+)?dressed\b/i;
const OPENING_GARMENT_RE = /\b(?:unzipping|unzipped|opening|opened|parted|parting|pulled[- ]down|slipping off|half[- ]removed|torn)\b/i;

export function stripContradictoryClothingState(prompt: string): string {
  if (!prompt) return prompt;
  const sentences = prompt.split(/(?<=[.!?。！？])\s+/);
  const exposed = new Set<Person>();
  const out: string[] = [];
  for (const sentence of sentences) {
    if (EXPOSED_STATE_RE.test(sentence)) {
      const re = new RegExp(EXPOSED_STATE_RE.source, 'gi');
      for (const m of sentence.matchAll(re)) exposed.add(nearestPerson(sentence, m.index ?? 0));
    }
    if (!STILL_WEARING_RE.test(sentence)) { out.push(sentence); continue; }
    // 按子句处理：只删掉自相矛盾的那一句状态说明。
    const clauses = sentence.split(/(?<=[,;，；])\s*/);
    const kept = clauses.filter((clause) => {
      if (!STILL_WEARING_RE.test(clause)) return true;
      const at = clause.search(STILL_WEARING_RE);
      const who = nearestPerson(clause, at);
      // 1) 描述的是正在被解开/脱下的衣服 → 无论人物都矛盾
      if (OPENING_GARMENT_RE.test(clause.slice(at))) return false;
      // 2) 同一人（或全局的「两人都裸露」）已经写成裸露状态 → 矛盾
      if (exposed.has(who) || exposed.has('unknown')) return false;
      return true;
    });
    if (kept.length === 0) continue;
    let joined = kept.map((c) => c.trim()).join(' ')
      .replace(/\s{2,}/g, ' ').trim();
    // 删掉的是句尾子句时，前一句会留下悬空的逗号：「tense, Medium close-up」
    if (kept.length < clauses.length && /[,;，；]$/.test(joined)) {
      joined = joined.replace(/[,;，；]+$/, '.').replace(/^([a-z])/, (m) => m.toUpperCase());
    }
    if (joined) out.push(joined);
  }
  return norm(out.join(' ').replace(/\s+([,.;])/g, '$1'));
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
  // 先解决自相矛盾的服装状态（“已裸露” + “仍穿着”），再做颜色/衣物对齐，
  // 否则被删掉的那件衣服还会被 enforceWardrobeColors 重新补回去。
  out = stripContradictoryClothingState(out);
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
  // 大纲写明的颜色如果提示词里根本没有，补进去（避免模型自由发挥换色）。
  out = enforceWardrobeColors(out, anchor);
  // 不再往提示词里追加 "Wardrobe anchor (authoritative): ... Keep these garments..."
  // 这类说明性文字：它是给模型看的 meta 指令，不是画面描述，用户明确要求
  // 线性分镜只输出正常的图片提示词。颜色/衣物对齐已经在上面静默完成。
  return norm(out);
}
