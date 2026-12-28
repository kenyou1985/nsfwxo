/**
 * 智能扩写（生视频）→ 从图生视频的「主题预设库」里匹配相关主题，
 * 把主题的镜头/姿势递进作为参考注入剧本扩写。
 *
 * 只在用户点击生成视频提示词时按需动态加载 themeLibrary（该文件较大），
 * 不影响页面首屏加载与内存。参考只做灵感，不覆盖用户原始设定；
 * 所有角色默认成年人（18+）。
 */

export interface ExpandThemePoseReference {
  titles: string[];
  block: string;
}

interface ThemeLike {
  id: string;
  title: string;
  category?: string;
  description?: string;
  scenario?: string;
  japaneseKeywords?: string[];
  beat30s?: { shotNumber: number; scene: string; prompt: string }[];
  beat60s?: { shotNumber: number; scene: string; prompt: string }[];
}

const STOP_BIGRAMS = new Set([
  '一个', '女人', '男人', '然后', '进行', '各种', '旁边', '起来', '开始', '自己', '身体', '女人', '女性',
  '男人', '男性', '他们', '她们', '一起', '非常', '开始', '慢慢', '最后', '同时', '并且', '因为', '所以',
  '这个', '那个', '不是', '没有', '可以', '已经', '还是', '就是', '什么', '怎么', '之后', '之前',
]);

function normalize(text: string): string {
  return String(text || '').toLowerCase().replace(/\s+/g, '');
}

function bigrams(text: string): Set<string> {
  const s = normalize(text).replace(/[^\u4e00-\u9fa5a-z0-9]/g, '');
  const out = new Set<string>();
  for (let i = 0; i < s.length - 1; i++) {
    const bg = s.slice(i, i + 2);
    if (!STOP_BIGRAMS.has(bg)) out.add(bg);
  }
  return out;
}

function stripDialogueAndCues(text: string): string {
  return String(text || '')
    .replace(/\(S\d\)\s*[:：]\s*<d>[\s\S]*?<\/d>/gi, ' ')
    .replace(/<d>[\s\S]*?<\/d>/gi, ' ')
    .replace(/<Picture\s*\d+>/gi, '她')
    .replace(/8K|HDR|无打码|电影级光影|电影级质感|电影质感/gi, '')
    .replace(/[，,]\s*[，,]/g, '，')
    .replace(/\s+/g, ' ')
    .trim();
}

function shorten(text: string, max = 64): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max).replace(/[，,；;\s]+$/, '')}…`;
}

function scoreTheme(query: Set<string>, theme: ThemeLike): number {
  const title = normalize(theme.title);
  const titleBg = bigrams(theme.title);
  const descBg = bigrams(`${theme.description || ''} ${theme.scenario || ''}`);
  const kwBg = bigrams((theme.japaneseKeywords || []).join(' '));
  let titleHits = 0;
  let bodyHits = 0;
  let kwHits = 0;
  for (const bg of query) {
    if (titleBg.has(bg)) titleHits += 1;
    else if (descBg.has(bg)) bodyHits += 1;
    if (kwBg.has(bg)) kwHits += 1;
    if (bg.length === 2 && title.includes(bg)) titleHits = Math.max(titleHits, 1);
  }
  return titleHits * 8 + bodyHits * 2 + kwHits;
}

/**
 * 从主题库匹配 1-2 个与输入最相关的主题，生成一段紧凑的「姿势/镜头递进参考」文本。
 * 若没有足够相关的主题，返回 null（不强制注入无关内容）。
 */
export async function buildExpandThemePoseReference(input: string): Promise<ExpandThemePoseReference | null> {
  const raw = String(input || '').trim();
  if (!raw) return null;
  const query = bigrams(raw);
  if (query.size === 0) return null;

  const mod = await import('../data/themeLibrary');
  const library = ((mod as unknown as { THEME_LIBRARY?: ThemeLike[] }).THEME_LIBRARY || []) as ThemeLike[];
  if (!library.length) return null;

  const scored = library
    .map((theme) => ({ theme, score: scoreTheme(query, theme) }))
    .filter((x) => x.score >= 8)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return null;

  const picked: { theme: ThemeLike; score: number }[] = [scored[0]];
  const second = scored.slice(1).find((x) => x.theme.category !== scored[0].theme.category && x.score >= Math.max(8, scored[0].score * 0.45));
  if (second) picked.push(second);

  const sections = picked.map(({ theme }) => {
    const beats = (theme.beat60s && theme.beat60s.length ? theme.beat60s : theme.beat30s) || [];
    const beatLines = beats.slice(0, 8).map((b) => {
      const clean = shorten(stripDialogueAndCues(b.prompt), 58);
      return `  ${b.shotNumber}. ${b.scene || '镜头'}：${clean}`;
    });
    return `《${theme.title}》${theme.category ? `（${theme.category}）` : ''}\n${beatLines.join('\n')}`;
  });

  const block = [
    '',
    '[图生视频主题预设库 · 姿势与镜头递进参考]',
    '以下主题仅用于借鉴姿势切换、动作递进和镜头节奏，让成片姿势更有层次与变化。',
    '必须严格服从用户原始设定、人物、地点与情节；所有角色均为18岁以上成年人。',
    '若参考主题中的动作与用户要求不符，不要强行加入或替换用户的动作、服装状态和结局。',
    ...sections,
  ].join('\n');

  return {
    titles: picked.map((x) => x.theme.title),
    block,
  };
}
