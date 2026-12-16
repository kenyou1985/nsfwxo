import themeTranslations from '../data/themeTranslations.json';

type ThemeLike = {
  id: string;
  title: string;
  category: string;
  multiRef: boolean;
  description: string;
  scenario: string;
  beat15s: { shotNumber: number; prompt: string }[];
  beat30s: { shotNumber: number; prompt: string }[];
  beat60s: { shotNumber: number; prompt: string }[];
};

const EN = themeTranslations as Record<string, string>;

const ENGLISH_STYLE_NOISE = /(?:^|,\s*)(?:8K|HDR|4K|ultra[-\s]?high[-\s]?definition|high[-\s]?definition(?:\s*8K)?|rich details|stable camera|stable lens|cinematic 8K)(?=\s*(?:,|$))/gi;

export function translateThemeToEnglish(text: string): string {
  if (!text) return '';
  const direct = EN[text];
  if (direct) return direct;
  // The theme data has a few strings that are built with escaped newlines or
  // surrounding whitespace. Try the normalized key before leaving Chinese.
  const normalized = text.trim();
  const hit = EN[normalized];
  return hit || normalized;
}

export function hasChinese(text: string): boolean {
  return /[\u3400-\u9fff]/.test(text);
}

function protectDialogues(text: string, fn: (s: string) => string): string {
  const parts: string[] = [];
  const out = text.replace(/<d>[\s\S]*?<\/d>/gi, (m) => {
    parts.push(m);
    return `\u0000${parts.length - 1}\u0000`;
  });
  return fn(out).replace(/\u0000(\d+)\u0000/g, (_, i) => parts[Number(i)]);
}

export function stripChineseOutsideDialogues(text: string): string {
  return protectDialogues(text, (s) => s.replace(/[\u3400-\u9fff]+/g, ' '));
}

export function normalizeEnglishBeat(text: string): string {
  let s = translateThemeToEnglish(text);
  s = s
    .replace(/^(?:(?:close-up|close up|medium|full-body|wide|low-angle|high-angle)\s+shot|close-up|close up),\s*(?=(?:close-up|close up|medium|full-body|wide|low-angle|high-angle)\s+shot|close-up|close up)/i, '')
    .replace(/@女主/g, '@Woman')
    .replace(/@男主/g, '@Man')
    .replace(/@女二/g, '@Woman 2')
    .replace(/@场景/g, '@Scene')
    .replace(ENGLISH_STYLE_NOISE, '')
    .replace(/[，；]+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/(?:,\s*){2,}/g, ', ')
    .trim();
  // Keep Chinese only inside <d>...</d>. Translation data normally covers every
  // beat, but this protects against an incomplete cache after future theme edits.
  s = stripChineseOutsideDialogues(s);
  return s;
}

export function englishThemeText(text: string): string {
  return translateThemeToEnglish(text);
}

export function countThemeDialogues(prompt: string): number {
  return (prompt.match(/<d>[\s\S]*?<\/d>/gi) || []).length;
}

export { hasChinese as containsChinese };
