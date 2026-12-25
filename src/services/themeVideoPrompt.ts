import type { GridPanel } from './storage';
import { syncH3FinalPrompt } from '../utils/positivePromptRewrite';
import { applyPovVisualUpgrade } from '../utils/povVisualUpgrade';
import { computePanelShotCount, buildPanelDurationExtras } from '../utils/eroticDurationBeats';

export const cleanPanelText = (value: unknown): string =>
  String(value || '')
    .replace(/\[ANCHOR:[^\]]*\]/gi, '')
    .replace(/cinematic storyboard grid[^.]*\.?/gi, '')
    .replace(/\b\d+\s*panels?[^.]*\.?/gi, '')
    .replace(/3\s*[x×]\s*3[^.]*\.?/gi, '')
    .replace(/\bvertical (?:full-body )?(?:front |rear )?(?:wide |medium )?shot[^.]*\.?/gi, '')
    .replace(/unique camera angle and pose[^.]*\.?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

export const formatTime = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const secs = whole % 60;
  const millis = Math.round((seconds - whole) * 1000);
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
};

const containsCjk = (value: string): boolean => /[\u3400-\u9fff]/.test(value);

const genericImagePrompt = /^SHOT\s+\d+\s+[—-]\s+(?:WIDE|MEDIUM|CLOSE FACE|CONTACT|REAR|OVER-THE-SHOULDER|SIDE|HIGH|LOW)[^.]*$/i;
const actionWords = /\b(?:kiss(?:es|ing)?|touch(?:es|ing)?|caress(?:es|ing)?|hold(?:s|ing)?|embrace|penetrat\w*|thrust\w*|oral|lick\w*|strip\w*|undress\w*|remove\w*|climb\w*|kneel\w*|sit\w*|ride|lying|stand\w*|look\w*|smile\w*|moan\w*|climax\w*|ejaculat\w*|foreplay|sex|intercourse)\b/i;

const isDetailedImagePrompt = (image: string): boolean => {
  if (!image || containsCjk(image)) return false;
  if (genericImagePrompt.test(image)) return false;
  return actionWords.test(image) || image.split(/\s+/).length > 8;
};

const panelContext = (panel: Partial<GridPanel>): string => `${cleanPanelText(panel.scene_description)} ${cleanPanelText(panel.image_prompt)}`;

// 九宫格视频提示词也遵循线性分镜规则：严格按每格自身剧情和首帧衣着状态生成，
// 不再按格子序号强制裸体/升级尺度。
export const buildPanelBeats = (panel: Partial<GridPanel>, index: number, total: number): [string, string, string] =>
  buildLinearPanelBeats(panel, index, total);

// ── Linear storyboard per-panel beats ────────────────────────────────
// Grid and linear video prompts both follow the panel's own plot and the
// first-frame state. Index-based choreography must never inject nudity/sex into
// early clothed panels.
const LINEAR_PENETRATION_PATTERN = /(插入|抽插|内射|交合|性交|做爱|抽送|后入|骑乘位|女上位|传教士|啪啪|进入她|贯穿她|顶入|挺入|插进|深入她|\b(?:penetrat(?:e|es|ed|ing|ion)|intercourse|creampie|fuck(?:ing|ed|s)?|vaginal sex|anal sex|cowgirl|reverse cowgirl|missionary(?: position)?|doggy[- ]style|rear[- ]entry|spooning|enters? (?:her|him)|inside (?:her|him) (?:vagina|pussy|ass|body)|thrust(?:s|ing|ed)? (?:into|inside|deep)|thrust(?:s|ing|ed)? (?:his |the )?(?:penis|cock|hips|pelvis|body)? ?(?:deep(?:ly)? )?(?:into|inside) (?:her|his|the) (?:vagina|pussy|anus|ass|mouth|throat)|rhythmic thrust(?:s|ing)?|riding (?:him|his))\b)/i;
const LINEAR_ORAL_PATTERN = /(口交|口爆|吹箫|舔阴|舔弄下面|吞精|深喉|含住.{0,24}(?:性器|阴茎|吞吐|吮吸)|\b(?:blowjob|fellatio|cunnilingus|deepthroat|deep[- ]throat|oral sex|takes? (?:his|the|a) (?:\w+\s+){0,3}(?:shaft|penis|cock) into her mouth|mouth around (?:his|the|a) (?:\w+\s+){0,3}(?:shaft|penis|cock)|lips sealed around (?:it|him|his shaft)|throat working around (?:him|it)|nose (?:meets|pressing into) his pelvis)\b)/i;
const LINEAR_INTIMATE_PATTERN = /(亲吻|接吻|吻|拥抱|爱抚|抚摸|前戏|挑逗|脱衣|解衣|褪下|\b(?:kiss(?:es|ing|ed)?|embrace|caress(?:es|ing)?|foreplay|grope|fondle|lick(?:s|ing)?|undress(?:ed|ing)?|strip(?:ping|ped)?|nude|naked|topless|nudity|bare breasts|bare skin|takes? off|slips? off|pulls? off|remove[sd]? (?:her|his|the) (?:clothes|shirt|dress|bra|panties|underwear|pants|skirt|top))\b)/i;

const stripLinearNegations = (text: string): string => text
  .replace(/\b(?:no|without|never|not)\s+(?:any\s+)?(?:penetration|insertion|intercourse|sex(?:ual)?(?:\s+\w+)?|oral(?:\s+sex)?|nudity|nude|undress\w*|clothing removal)\b/gi, ' ')
  .replace(/(?:无|没有|不|未|禁止|避免|无需|不需要)(?:任何)?(?:插入|抽插|内射|性交|做爱|口交|裸体|全裸|脱衣|露点|情色|性内容)/g, ' ');

export const detectLinearPanelAct = (panel: Partial<GridPanel>): { explicit: boolean; oral: boolean } => {
  const raw = `${cleanPanelText(panel.scene_description)} ${cleanPanelText(panel.image_prompt)}`;
  const cleaned = stripLinearNegations(raw);
  const oral = LINEAR_ORAL_PATTERN.test(cleaned);
  // A backend/12-grid pose marker is an explicit insertion lock by itself.
  const hasPoseMarker = /【体位[：:][^】]+】/.test(String(panel.scene_description || ''));
  const explicit = oral || hasPoseMarker || LINEAR_PENETRATION_PATTERN.test(cleaned);
  return { explicit, oral };
};

export const isLinearPanelExplicit = (panel: Partial<GridPanel>): boolean => detectLinearPanelAct(panel).explicit;

export type LinearSexPosition =
  | 'cowgirl'
  | 'reverse_cowgirl'
  | 'missionary'
  | 'doggy'
  | 'spooning'
  | 'standing'
  | 'seated'
  | 'prone'
  | 'generic';

/**
 * Read the explicit position category from the panel itself. A backend pose
 * marker (【体位：…】) wins; otherwise classify the combined scene/image text.
 * Specific standing/seated forms are checked before generic rear/cowgirl forms.
 */
export const detectLinearSexPosition = (panel: Partial<GridPanel>): LinearSexPosition => {
  const raw = `${String(panel.scene_description || '')} ${String(panel.image_prompt || '')}`;
  const marker = raw.match(/【体位[：:]\s*([^】]+)】/);
  if (marker) {
    const m = marker[1];
    if (/反向女上位|reverse/i.test(m)) return 'reverse_cowgirl';
    if (/侧卧|侧躺|侧入|spoon/i.test(m)) return 'spooning';
    if (/传教士|missionary/i.test(m)) return 'missionary';
    if (/站立|standing/i.test(m)) return 'standing';
    if (/坐姿|抱姿|莲花|seated|lotus/i.test(m)) return 'seated';
    if (/女上位|骑乘|骑在|cowgirl/i.test(m)) return 'cowgirl';
    if (/后入|doggy|rear/i.test(m)) return 'doggy';
  }
  const ctx = stripLinearNegations(`${cleanPanelText(panel.scene_description)} ${cleanPanelText(panel.image_prompt)}`);
  if (/\breverse[- ]cowgirl\b|反向女上位/i.test(ctx)) return 'reverse_cowgirl';
  if (/\b(?:spooning|side[- ]lying|lying on (?:their|her) side|side[- ]by[- ]side)\b|侧卧|侧躺|侧入/i.test(ctx)) return 'spooning';
  if (/\bmissionary(?: position)?\b|传教士/i.test(ctx)) return 'missionary';
  if (/\b(?:lotus|seated (?:sex|embrace|position)|sitting on (?:his|the man'?s) lap|woman (?:sitting|straddling) on (?:his|the man'?s) lap|on his lap facing)\b|坐姿|抱姿|莲花坐/i.test(ctx)) return 'seated';
  if (/\bstanding\b|站立|站着|扶墙站立/i.test(ctx) && /\b(?:behind|rear[- ]entry|from behind|bent|brac(?:e|ing)|wall|surface|furniture)\b|后入|扶|撑|支撑/i.test(ctx)) return 'standing';
  if (/\bprone[- ]bone\b|俯卧|趴着被压/i.test(ctx)) return 'prone';
  if (/\b(?:cowgirl|woman on top|riding (?:him|his)|straddling (?:him|his lap))\b|女上位|骑乘位|骑在.{0,10}身上|跨坐/i.test(ctx)) return 'cowgirl';
  if (/\b(?:doggy(?:[- ]style)?|all fours|hands and knees|rear[- ]entry|from behind)\b|后入|跪趴|双手双膝/i.test(ctx)) return 'doggy';
  return 'generic';
};

const cutPromptWords = (text: string, max: number): string => {
  if (text.length <= max) return text.trim();
  const slice = text.slice(0, max);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice;
  return cut.replace(/[,.;:\s]+$/, '').trim();
};

export type Wardrobe = 'clothed' | 'nude' | 'unknown';

const PERSON_TOKENS = {
  woman: /\b(?:woman|women|she|her|female|girl|wife|girlfriend)\b|女人|女性|女子|她|女孩|女友|妻子/i,
  man: /\b(?:man|men|he|his|him|male|guy|boyfriend|husband|master|instructor|photographer)\b|男人|男性|男子|他|男伴|男友|丈夫|师傅|绳师/i,
};
const NUDE_CUE = /\b(?:nude|naked|topless|undressed|fully exposed|bare breasts|bare chest|bare skin|stripped|no clothes|without clothes)\b|全裸|赤裸|裸体|一丝不挂|脱光|裸露/i;
const CLOTHED_CUE = /\b(?:wearing|wears|dressed|clothed|clothes (?:still )?on|lingerie|dress|shirt|skirt|bra|panties|underwear|suit|blouse|uniform|stockings|bikini|swimsuit|swimwear|swim trunks|trunks|one-piece|jersey|hoodie|sweatshirt|sweater|leotard|bodysuit|tights|briefs|towel|kimono|yukata|qipao|cheongsam|hanfu|apron|cardigan|polo|tracksuit|coat|jacket|pants|shorts|gown|robe)\b|穿(?:着|上|了)?|衣着|衣衫|裙|裤|上衣|袜|高跟鞋|内衣|胸罩|内裤|比基尼|泳衣|泳装|泳裤|外套|衬衫|运动服|帽衫|卫衣|球衣|连体衣|旗袍|汉服|和服|围裙/i;

/**
 * 逐人判断首帧衣着状态：段落里谁穿、谁裸。
 * 按逗号/句号切成最小片段，再按「状态词离谁最近」归属，
 * 避免「女穿裙、男全裸」在同一句里被一起判成穿着。
 */
export const detectWardrobe = (text: string): { woman: Wardrobe; man: Wardrobe } => {
  const out: { woman: Wardrobe; man: Wardrobe } = { woman: 'unknown', man: 'unknown' };
  const src = String(text || '');
  // 每个衣着词只归给同一子句里离它最近的人；跨子句汇总时裸体优先于穿着。
  // 「女人穿蓝色吊带裙…为男人口交，男人站立全裸」→ 女人：穿着、男人：全裸。
  const clothed = { woman: false, man: false };
  const nude = { woman: false, man: false };
  const orphan: Wardrobe[] = [];
  const cueRe = new RegExp(`${NUDE_CUE.source}|${CLOTHED_CUE.source}`, 'gi');
  for (const clause of src.split(/[,，、;；.。\n]+/)) {
    const cues: Array<{ at: number; state: Wardrobe }> = [];
    for (const m of clause.matchAll(cueRe)) {
      cues.push({ at: m.index ?? 0, state: new RegExp(NUDE_CUE.source, 'i').test(m[0]) ? 'nude' : 'clothed' });
    }
    if (!cues.length) continue;
    const positions = {
      woman: [...clause.matchAll(new RegExp(PERSON_TOKENS.woman.source, 'gi'))].map((m) => m.index ?? 0),
      man: [...clause.matchAll(new RegExp(PERSON_TOKENS.man.source, 'gi'))].map((m) => m.index ?? 0),
    };
    for (const c of cues) {
      let owner: 'woman' | 'man' | null = null;
      let bestD = Infinity;
      for (const who of ['woman', 'man'] as const) {
        for (const p of positions[who]) {
          const d = Math.abs(c.at - p);
          if (d < bestD) { bestD = d; owner = who; }
        }
      }
      if (!owner) {
        // 「两人全裸」「双方赤裸」「they are naked」这类共用主语没有具体人名，
        // 衣着词不能丢：记下来，最后归给场景里出现的人。
        orphan.push(c.state);
        continue;
      }
      if (c.state === 'nude') nude[owner] = true;
      else clothed[owner] = true;
    }
  }
  // 共用主语的衣着线索：只归给还没有明确衣着状态的人，裸体优先。
  if (orphan.length) {
    const present: Array<'woman' | 'man'> = [];
    if (PERSON_TOKENS.woman.test(src)) present.push('woman');
    if (PERSON_TOKENS.man.test(src)) present.push('man');
    for (const who of present) {
      if (nude[who] || clothed[who]) continue;
      if (orphan.includes('nude')) nude[who] = true;
      else clothed[who] = true;
    }
  }
  for (const who of ['woman', 'man'] as const) {
    out[who] = nude[who] ? 'nude' : clothed[who] ? 'clothed' : 'unknown';
  }
  // 单人场景：衣着词所在子句里没出现人物指代时（例如「白色和服配深红腰带」独立成句），
  // 只要全文只提到一个人，就把衣着线索归给这个人，否则会误判成 unknown。
  if (out.woman === 'unknown' && out.man === 'unknown') {
    const onlyWoman = PERSON_TOKENS.woman.test(src) && !PERSON_TOKENS.man.test(src);
    const onlyMan = PERSON_TOKENS.man.test(src) && !PERSON_TOKENS.woman.test(src);
    const nudeAny = new RegExp(NUDE_CUE.source, 'i').test(src);
    const clothedAny = new RegExp(CLOTHED_CUE.source, 'i').test(src);
    const state: Wardrobe = nudeAny ? 'nude' : clothedAny ? 'clothed' : 'unknown';
    if (onlyWoman) out.woman = state;
    if (onlyMan) out.man = state;
  }
  return out;
};

// 只描述「外观」，不把 nudity / undress 这些词写进提示词：早期分镜全是穿着状态，
// 写「裸体状态」「脱衣状态」会让视频模型把注意力放到裸体上，反而提前脱衣。
export const wardrobeWord = (state: Wardrobe, fallback: string): string =>
  state === 'nude' ? 'appearance' : state === 'clothed' ? 'clothing state' : fallback;

// 非情色阶段的主题对白：只看本格文本里的道具/活动，不按主题名写死分支。
// 顺序 = 优先级：越具体的主题场景越靠前；`door`/`room`/`car` 这类泛词单独用
// `\b` 精确匹配，避免 "lounge room metal doors" 命中收房租、"subway car" 命中
// 汽车主题，导致所有主题都说同一句兜底台词。
const TOPIC_DIALOGUE: Array<[RegExp, { s1?: string; s2?: string }]> = [
  [/camera|photograph\w*|photo shoot|lens|flash\w*|softbox|tripod|studio backdrop|拍摄|拍照|相机|镜头|闪光|摄影/i, { s2: '看镜头，别动。', s1: '这个角度可以吗？' }],
  [/rope|shibari|bondage|harness|绳|绑/i, { s2: '手放好，别挣。', s1: '有点紧……' }],
  [/\brent\b|\blandlord\b|\btenant\b|\blease\b|\bdeposit\b|房租|房东|房客|租金|押金/i, { s2: '说好的房租呢？', s1: '再宽限几天……' }],
  [/subway|train|bus|elevator|carriage|地铁|列车|车厢|公交|电梯/i, { s2: '别出声。', s1: '……嗯。' }],
  [/\bcar\b|driving|steering wheel|汽车|开车|方向盘/i, { s2: '下车，跟我走。', s1: '这是哪儿……' }],
  [/office|desk|boss|interview|clinic|doctor|办公室|老板|面试|诊所|医生/i, { s2: '坐下，把材料给我。', s1: '好的，先生。' }],
  [/water|pool|hottub|jacuzzi|rain|shower|泳池|温泉|淋浴/i, { s2: '过来。', s1: '水有点凉……' }],
];

// 没有明确贴合主题的台词时返回空字符串：宁可不出台词，也不要为了出声硬塞
// 一句不相干的兜底对白（曾经所有主题都说「说好的房租呢？」）。
export const plotDialogueLine = (context: string, phase: 'open' | 'mid', hasMan: boolean): string => {
  const hit = TOPIC_DIALOGUE.find(([re]) => re.test(context));
  if (!hit) return '';
  const lines = hit[1];
  const line = phase === 'open'
    ? (hasMan ? (lines.s2 || lines.s1) : (lines.s1 || lines.s2))
    : (lines.s1 || lines.s2);
  if (!line) return '';
  const who: 'S1' | 'S2' = hasMan && phase === 'open' && lines.s2 ? 'S2' : 'S1';
  return `(${who}): <d>${line}</d>`;
};

type DialoguePhase = 'open' | 'mid' | 'peak';

// 视频提示词台词库：按阶段与说话人轮换，避免每格都重复同一句。
// 只在本格已经进入对应行为时才由 dialogueFor / oralDialogueFor 选取。
const WOMAN_DIALOGUE: Record<DialoguePhase, readonly string[]> = {
  open: [
    '你轻一点……', '好痒……', '我想要了……', '别急……先摸摸我……', '轻点进来……',
    '嗯……好烫……', '慢一点……我还没准备好……', '你可以再近一点……', '进来吧……温柔点……',
    '先亲我……', '手别停……', '我有点湿了……', '别逗我了……', '好想要……',
    '快点……但别太用力……', '我想要你……', '再靠近一点……', '别停……继续摸……',
  ],
  mid: [
    '好舒服……', '再深一点……', '慢一点……', '不要停……', '就这样……',
    '嗯……好深……', '抱紧我……', '我快受不了了……', '再进来一点……', '好暖……',
    '别松开我……', '看着我的眼睛……', '我好喜欢你这样……', '再靠近一点……',
  ],
  peak: [
    '我去了……', '我不行了……', '啊……不行了……', '我要到了……',
    '别停……我要去了……', '好舒服……我不行了……', '啊……去了……',
    '太深了……', '我到了……', '抱紧我……', '一起……我也要去……',
    '啊……真的好舒服……',
  ],
};

const MAN_DIALOGUE: Record<DialoguePhase, readonly string[]> = {
  open: [
    '看我……', '别怕，放松……', '抬起头……', '这么紧张？',
    '叫出来……', '乖，听话……', '看着我的眼睛……', '放松一点……',
  ],
  mid: [
    '叫出来。', '舒服吗？', '夹紧点……', '看着我……', '别躲……',
    '腰抬起来……', '让我听听你的声音……', '很紧……', '别怕……',
    '再靠近我一点……',
  ],
  peak: [
    '我要射了……', '都给你……', '一起……', '别动……', '我要到了……',
    '抱紧我……', '跟我一起……', '好紧……我忍不住了……', '看着我……',
  ],
};

const ORAL_MUFFLED_DIALOGUE: readonly string[] = [
  '唔……', '嗯唔……', '唔……别停……', '唔嗯……好深……', '唔……含不住……',
  '嗯……唔唔……', '唔……慢点……', '唔……要呛到了……', '唔嗯……还要……', '唔……好大……',
  '唔……再深一点……', '嗯嗯……唔……', '唔……顶到了……', '唔……我快不能呼吸了……',
  '唔嗯……嘴巴好酸……', '唔……你动轻一点……', '唔……好烫……', '嗯唔……唔……',
];

const MAN_ORAL_DIALOGUE: readonly string[] = [
  '含住，别躲。', '看着我。', '慢一点。', '用舌头。', '吸紧一点……',
  '别急……', '再深一点。', '对，就是这里……',
  '要射了，接着……', '全咽下去……',
];

const WOMAN_LICK_DIALOGUE: readonly string[] = [
  '好痒……', '啊……不要停……', '就那里……', '舔到了……', '嗯……好舒服……',
  '别停……继续……', '再深一点……', '啊……要去了……', '腿都软了……', '好烫……',
  '嗯……再往上一点……', '别离开……继续……', '要受不了了……',
];
const MAN_LICK_DIALOGUE: readonly string[] = [
  '别动。', '看着我。', '把腿分开。', '别夹这么紧。',
  '叫出来。', '舒服就出声。', '腰塌下去。', '放松……',
];

const COERCIVE_WOMAN_DIALOGUE: Record<DialoguePhase, readonly string[]> = {
  open: [
    '求你……别这样……', '放开我……', '别碰我……', '不要……求你……', '你弄疼我了……', '等等……求你了……',
  ],
  mid: [
    '我错了……我听话……', '轻一点……求你……', '别这样……我受不了……', '求你别太用力……',
    '我不敢了……', '慢一点……求你……',
  ],
  peak: [
    '要去了……求你停下……', '不行了……别继续……', '我受不了了……求你……', '别……我要到了……',
    '求你……慢一点……', '啊……我不行了……',
  ],
};

const COERCIVE_MAN_DIALOGUE: Record<DialoguePhase, readonly string[]> = {
  open: ['别动，听话。', '老实点。', '再跑试试。', '乖一点。', '把嘴闭上。', '别让我说第二遍。'],
  mid: ['再乱动就别怪我不客气。', '自己受着。', '别出声。', '把腿张开。', '听话，别让我动手。', '看你还敢不敢躲。'],
  peak: ['自己受着。', '受着，别停。', '叫出来。', '全都接着。', '别挣扎了。', '给我忍着。'],
};

const STYLE_NOISE_RE = /\b(?:8k|4k|hdr|uhd|ultra[-\s]?high[-\s]?definition|high[-\s]?definition|rich details?|photorealistic|hyper[-\s]?realistic|film grain|cinematic lighting|stable camera|stable lens|shallow depth of field|depth of field|sharp focus|masterpiece|best quality)\b/gi;

const SHOT_BOILERPLATE_RE = /^\s*(?:vertical\s+)?(?:(?:full[-\s]?body|medium|wide|close[-\s]?up|extreme close[-\s]?up|low[-\s]?angle|high[-\s]?angle|three[-\s]?quarter|over[-\s]?the[-\s]?shoulder|rear|side|front|pov|macro|bird['’]?s?[-\s]?eye|top[-\s]?down)\s*(?:shot|view|angle)?\s*[,，:：-]\s*)+/i;

const englishOnly = (value: string): string =>
  String(value || '')
    .replace(/<d>[\s\S]*?<\/d>/gi, ' ')
    .replace(/[\u3400-\u9fff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// 通用动作词表：只做「中文动作 → 英文动作」的语义映射，不含任何主题/地点/服装专用分支。
// 分镜文本是中文时，旧逻辑直接丢弃 → 每一镜都退化成 "continue the same action" 的空洞提示词。
const ZH_ACTION_MAP: Array<[RegExp, string]> = [
  [/舌吻|深吻|激吻|热吻|湿吻/, 'kissing hard, tongues sliding together'],
  [/接吻|亲吻|吻住|吻着|吻她|吻他|吻/, 'kissing'],
  [/拥抱|搂抱|抱住|搂住|紧抱/, 'holding each other close, bodies pressed together'],
  [/爱抚|抚摸|摩挲|揉捏|揉搓|抚弄/, 'caressing'],
  [/胸部|乳房|双乳|胸脯|胸/, 'breasts'],
  [/乳头/, 'nipples'],
  [/臀部|屁股|翘臀|臀瓣|臀/, 'buttocks'],
  [/大腿|腿根|双腿|腿部/, 'thighs'],
  [/腰部|腰肢|细腰|腰/, 'waist'],
  [/脖颈|脖子|颈部|颈/, 'neck'],
  [/肩膀|肩带|双肩/, 'shoulders'],
  [/头发|发丝/, 'hair'],
  [/脱衣|脱掉|脱下|褪下|解衣|解开|扯下|拉下|滑落|剥去|除去/, 'clothes sliding off'],
  [/半脱|衣衫不整|半裸/, 'half undressed'],
  [/全裸|赤裸|裸体|一丝不挂/, 'fully nude'],
  [/内衣|胸罩|文胸/, 'bra'],
  [/内裤/, 'panties'],
  [/裙子|长裙|短裙/, 'skirt'],
  [/衬衫|上衣/, 'top'],
  [/插入|插进|进入|挺入|顶入|贯穿|没入/, 'penetrating'],
  [/抽插|抽送|进出|挺动|耸动/, 'thrusting in and out'],
  [/后入|背后|从后面|趴着|跪着/, 'from behind'],
  [/骑乘|女上|观音坐莲|跨坐/, 'riding on top'],
  [/传教士|仰躺|躺在下面/, 'missionary'],
  [/口交|吹箫|含住|吮吸|吞吐|舔弄性器/, 'oral sex, lips around the shaft'],
  [/舔阴|舔下面|舔私处/, 'licking her vulva'],
  [/自慰|手淫|揉阴蒂/, 'masturbating'],
  [/内射|射在里面|注入体内/, 'ejaculating inside'],
  [/射精|颜射|射在|喷洒/, 'ejaculating'],
  [/呻吟|娇喘|喘息|浪叫/, 'moaning, breathing hard'],
  [/高潮|痉挛|颤抖/, 'climaxing'],
  [/挤压|贴紧|摩擦/, 'pressing and rubbing together'],
];

const translateZhAction = (text: string): string => {
  const hits: Array<{ at: number; en: string }> = [];
  for (const [re, en] of ZH_ACTION_MAP) {
    const m = text.match(re);
    if (m && m.index !== undefined) hits.push({ at: m.index, en });
  }
  hits.sort((a, b) => a.at - b.at);
  const out: string[] = [];
  for (const h of hits) if (!out.includes(h.en)) out.push(h.en);
  return out.join(', ');
};

const tidyActionEnglish = (value: string): string => {
  let out = String(value || '').replace(STYLE_NOISE_RE, ' ');
  // 衣着描述不进动作子句：它由 subject/wardrobe 段单独约束，重复注入会被模型当成指令而提前脱衣。
  out = out.replace(/\b(?:fully |completely |totally )?(?:nude|naked|topless|undressed)\b|\b(?:no|without) clothes\b/gi, ' ');
  // 去掉模板式的说明性文字：这些描述不是动作，会让 H3 把注意力放到裸体/自慰选项上。
  out = out.replace(/\bor\s+a\s+mutual\s+69[\s\S]*?\)\s*;?/gi, ' ');
  out = out.replace(/\boral\s+beat\s+close-?up\b/gi, ' ');
  out = out.replace(/\bsame\s+[a-z/\s-]{0,24}state\s+as\s+the\s+adjacent\s+panels\b/gi, ' ');
  out = out.replace(/\bno\s+insertion\b/gi, ' ');
  // 元指令（不是画面内容）：不要交给 H3 念。
  out = out.replace(/\b(?:never|do not|don't)\s+(?:pull out|withdraw)[^.;]*[.;]?/gi, ' ');
  out = out.replace(/\bdo not switch to[^.;]*[.;]?/gi, ' ');
  out = out.replace(/\bevery person (?:matches|keeps)[^.;]*[.;]?/gi, ' ');
  out = out.replace(/\bwardrobe lock for this panel only:[^.]*\.?/gi, ' ');
  out = out.replace(/\bfinal panel:\s*/gi, ' ');
  out = out.replace(/\([^)]*\)/g, ' ');
  out = out.replace(SHOT_BOILERPLATE_RE, '');
  out = out.replace(/\s*[,;]\s*(?=[,;])/g, '').replace(/^[\s,;.:-]+|[\s,;.:-]+$/g, '');
  return out.replace(/\s+/g, ' ').trim();
};

const OUTFIT_EN_RE = /\b(?:(?:black|white|red|blue|green|pink|purple|grey|gray|brown|beige|cream|ivory|gold|silver|navy|wine|burgundy|dark|light|sheer|translucent|lacy|silk|satin|mesh|velvet|leather)\s+){1,4}(?:robe|dress|gown|top|blouse|shirt|skirt|pants|shorts|lingerie|bra|panties|stockings?|kimono|yukata|hanfu|qipao|cheongsam|bodysuit|leotard|swimsuit|bikini|uniform|coat|jacket|sweater|hoodie|corset|slip|camisole|nightgown)\b/gi;
const OUTFIT_ZH_RE = /(?:(?:黑色|白色|红色|蓝色|绿色|粉色|紫色|灰色|棕色|米色|金色|银色|深色|浅色|半透明|薄纱|蕾丝|丝绸|真丝|宽松|紧身){1,3})(?:长袍|睡袍|浴袍|浴衣|和服|旗袍|汉服|连衣裙|长裙|短裙|裙子|上衣|衬衫|T恤|吊带衫|吊带裙|吊带|背心|内衣|胸罩|文胸|内裤|丝袜|连裤袜|紧身衣|连体衣|泳衣|制服|外套|大衣|风衣|长裤|短裤|牛仔裤)/g;

const stripGridPrefixOnly = (value: unknown): string =>
  String(value || '')
    .replace(/\[ANCHOR:[^\]]*\]/gi, ' ')
    .replace(/^\s*Panel\s*\d+(?:\s*\([^)]*\))?\s*[:：]\s*/i, ' ')
    .trim();

/** 提取首帧人物服装的颜色+品类，专门防止视频首帧把黑袍改成白袍。 */
export const extractOutfitAnchor = (panel: Partial<GridPanel>): string => {
  const take = (text: string): string[] => {
    const out: string[] = [];
    for (const source of [text.matchAll(new RegExp(OUTFIT_EN_RE.source, 'gi')), text.matchAll(new RegExp(OUTFIT_ZH_RE.source, 'g'))]) {
      for (const m of source) {
        const token = String(m[0] || '').replace(/\s+/g, ' ').trim();
        if (token && !out.some((x) => x.toLowerCase() === token.toLowerCase())) out.push(token);
      }
    }
    return out;
  };
  const rawImage = stripGridPrefixOnly(panel.image_prompt);
  const rawScene = stripGridPrefixOnly(panel.scene_description);
  let hits = take(rawImage);
  if (!hits.length) hits = take(rawScene);
  return hits.slice(0, 3).join('; ');
};

/** 首帧画面锚点：把该格图片提示词中的姿势、构图、服装与场景带给 H3，避免首帧漂移。 */
export const extractFirstFrameVisual = (panel: Partial<GridPanel>): string => {
  const rawImage = stripGridPrefixOnly(panel.image_prompt);
  const rawScene = stripGridPrefixOnly(panel.scene_description);
  const source = (rawImage || rawScene).replace(/\s+/g, ' ').trim();
  if (!source) return '';
  const en = englishOnly(source);
  const asciiWords = (en.match(/[A-Za-z]{2,}/g) || []).length;
  const visual = asciiWords >= 3 ? en : source;
  const clauses = visual.match(/[^.!;]+[.!;]?/g) || [visual];
  let out = '';
  for (const clause of clauses) {
    const trimmed = clause.trim();
    if (!trimmed) continue;
    if (!out) {
      out = cutPromptWords(trimmed, 240);
      if (trimmed.length > 240) break;
      continue;
    }
    if ((out + ' ' + trimmed).length > 240) break;
    out += ' ' + trimmed;
  }
  return out.replace(/[\s,;.:-]+$/g, '').trim();
};

const extractLinearAction = (panel: Partial<GridPanel>): string => {
  const scene = cleanPanelText(panel.scene_description);
  const image = cleanPanelText(panel.image_prompt);
  const parts: string[] = [];
  const enWords = (t: string) => (t.match(/[A-Za-z]{2,}/g) || []).length;
  const push = (text: string, max: number) => {
    const t = cutPromptWords(tidyActionEnglish(text), max);
    if (t && enWords(t) >= 3 && !parts.includes(t)) parts.push(t);
  };
  const enImage = englishOnly(image);
  if (enImage && !genericImagePrompt.test(enImage)) push(enImage, 420);
  const enScene = englishOnly(scene);
  if (enScene && enWords(enScene) >= 4) push(enScene, 240);
  // 中文动作只在去掉否定词后翻译，避免「尚未插入」被翻成 penetrating。
  const zh = translateZhAction(stripLinearNegations(`${scene} ${image}`));
  if (zh) push(zh, 220);
  return cutPromptWords(parts.join(', '), 620);
};

/**
 * 线性分镜专用：严格按该分镜自己的剧情与首帧状态生成 3 个连续 beat。
 * 不按分镜序号强制升级尺度，不自动注入任何脱衣/裸体/性行为描述——
 * 只有分镜自身文本明确写出性行为时才进入显式分支，其余保持原动作与衣着状态。
 */
export const buildLinearPanelBeats = (
  panel: Partial<GridPanel>,
  index: number,
  total: number,
  options: { honorPanelAct?: boolean } = {},
): [string, string, string] => {
  const context = panelContext(panel);
  const cleanedContext = stripLinearNegations(context);
  const act = detectLinearPanelAct(panel);
  const action = extractLinearAction(panel).replace(/[.。;；]+$/, '');
  // 线性分镜：每格剧情来自当前主题剧本，不套用九宫格的固定格位模板。
  // 九宫格（不传 honorPanelAct）保持原有按格位编排的设计。
  const isFixedFourthPanel = !options.honorPanelAct && (total === 9 || total === 12) && index === 3;
  const isFixedFifthPanel = !options.honorPanelAct && (total === 9 || total === 12) && index === 4;
  let outfitAnchor = extractOutfitAnchor(panel);
  const firstFrameVisual = extractFirstFrameVisual(panel);
  const firstFrameLock = (lead = '') =>
    `${lead}Begin exactly on the <Picture 1> first frame${firstFrameVisual ? `: ${firstFrameVisual}.` : '.'} ` +
    `Keep the exact camera angle, framing, pose and body positions${outfitAnchor ? ` and the exact outfit colors (${outfitAnchor})` : ' and the exact outfit colors'} from <Picture 1>; ` +
    `hold this first-frame appearance before any motion and never restyle, recolor or swap the outfit. `;
  const isLast = index === total - 1;
  const hasMan = /\b(man|male|his|him|he)\b|男人|男性|男主|男伴|他/i.test(cleanedContext)
    // 典型场景里会出现的男性指代（husband / partner / boyfriend…），
    // 否则「丈夫的手指」这类句子会被判成单人场景。
    || /\b(?:husband|boyfriend|partner|lover|client|instructor|coach|trainer|stranger|groom)\b|丈夫|男友|男伴|教练|丈夫/i.test(cleanedContext)
    || isFixedFourthPanel
    || isFixedFifthPanel;
  const twoWomen = /两女|两个女人|女同|\btwo\s+(?:adult\s+)?(?:asian\s+)?women\b|\blesbian\b/i.test(cleanedContext);
  // 两名女性：都是女声，动作互相配合，不能被写成「她对自己的身体」。
  const woman2 = 'the second adult woman';
  const partner2 = hasMan ? 'the adult man' : twoWomen ? woman2 : 'her partner';
  const solo = !hasMan && !twoWomen;
  const woman = 'the adult woman';
  const man = 'the adult man';
  const partner = hasMan ? man : twoWomen ? woman2 : 'her partner';
  // 只保留极简的连续性要求；不再堆叠 "no reset / no frozen still / no cut" 之类的否定说明。
  const noReset = '';
  // 动作本身就是要演的画面；去掉面板文本里的英文描述，它只是参考图里已有的内容，
  // 重复一遍会让模型在同一镜头里塞两套动作。
  const actionClause = '';
  // 剧情冲突信号：绑架/跟踪/追逐/审讯等有明确剧情的主题，开场要演剧情而不是空镜。
  const plotTension = /绑架|绑走|跟踪|尾随|追逐|逃跑|逃|追|强行|掳|劫|挟持|审问|审讯|威胁|强迫|制伏|按住|拖走|捂嘴|蒙眼|堵嘴|绑住|绑起|kidnap|stalk|chase|run(?:s|ning)? away|flee|drag(?:s|ged)?|grab(?:s|bed)?|threat|coerc|interrogat|restrain|gag|blindfold|tie (?:her|him) up/i.test(cleanedContext);
  const wardrobe = detectWardrobe(cleanedContext);
  const womanClothed = wardrobe.woman === 'clothed';
  const manClothed = wardrobe.man === 'clothed';
  const womanNude = wardrobe.woman === 'nude';
  const manNude = wardrobe.man === 'nude';
  const womanState = wardrobeWord(wardrobe.woman, 'wardrobe shown in the first frame');
  const manState = wardrobeWord(wardrobe.man, 'wardrobe shown in the first frame');
  // 首帧衣着只在 subject_definitions / retention_analysis 里约束；
  // detailed_description 里不再重复「每个人都完全匹配第一帧…」这类说明性文字。
  const firstFrameRule = '';
  // 衣着一致性由 subject_definitions / retention_analysis 约束，
  // detailed_description 里不再重复「保持首帧服装」这类说明性文字。
  const wardrobeLock = '';
  const stateRule = '';
  // 前三格是铺垫：只要本格剧情本身还没有明确性行为，就保持首帧衣着，
  // 只做贴近、抚摸与呼吸加深，脱衣留到冲突之后、剧情推进时再发生。
  const earlyBuildUp = index <= 2 && !act.explicit && !act.oral;
  const earlyRule = '';

  const transitions = [
    'shift the angle of the hips and drive in deeper from the same position, the body adjusting around the shaft',
    'lift her hips, stack a hand under them and thrust at a steeper angle, her knees rising',
    'draw her upright against his chest and sink into a slower, deeper rhythm, back arched',
    'roll onto the side without separating, one leg hooked over his hip, and keep thrusting',
  ];
  // 体位轮换：同一段里必须换到不同姿势，按分镜序号错开，避免每格都是同一个角度。
  const positionRotation = ['doggy-style rear entry', 'missionary', 'seated embrace', 'side-lying spooning', 'standing rear entry', 'cowgirl'];
  const rotatedPosition = positionRotation[index % positionRotation.length];
  const nextPosition = positionRotation[(index + 1) % positionRotation.length];
  // 脱衣后不回穿：本格衣着状态是从前面格子延续的，首帧已经是裸体/半裸时，
  // 不能再用 outfitAnchor 把衣服写回去（第 12 镜又穿上衣服的根因）。
  const undressedCarry = womanNude || manNude;
  if (undressedCarry) outfitAnchor = '';
  const transition = transitions[index % transitions.length];
  // 结尾必须保持插入状态：内射后不拔出，精液从交合处溢出。
  const climaxInserted = `he thrusts deep one last time and ejaculates inside her while staying fully inserted, semen visibly overflowing from the joined point in close-up, her body convulsing on him`;
  // 台词：按剧情阶段与是否胁迫选择，男性命令/威胁归 S2，女性求饶/回应归 S1，高潮说骚话。
  const coerciveScene = /强迫|强制|威胁|逼|压制|不肯|挣扎|反抗|forc(e|ed|ing)|threat|coerc|resist|struggl|pins? her|drags? her|orders? her/i.test(cleanedContext);
  // 台词频率：每格最多 1 句（收尾格 2 句）。动作优先，避免整段都在说话，
  // 也避免同一条 shot 里男女同时开口导致声线错位。say 是唯一的台词出口，
  // 预算在这里统一扣减，固定节拍、口交、舔阴等所有台词都受同一约束。
  let dialogueBudget = index === total - 1 ? 2 : 1;
  // 本格剧本里已经写好的台词（如「说：手放好，别挣。」）必须原样进 H3，
  // 不能被随机台词库替换：描述和视频脚本要对得上。只取第一句，说话人按上下文判断。
  // 惰性求值：只有真正需要台词的 beat 才取，避免占掉预算却没用上。
  let scriptedLineCache: string | null = null;
  const scriptedLine = (): string => {
    if (scriptedLineCache !== null) return scriptedLineCache;
    scriptedLineCache = '';
    // 只在中文剧本描述里找台词，英文图片提示词里的引语不算（会被截成标点残片）。
    const zhSource = cleanPanelText(panel.scene_description);
    const m = zhSource.match(/(?:说|说道|低声说|轻声说|开口)[:：]?\s*[“"「『]([^”"」』]{1,60})[”"」』]/);
    if (!m) return scriptedLineCache;
    const line = m[1].trim();
    if (!line) return scriptedLineCache;
    const near = zhSource.slice(Math.max(0, (m.index ?? 0) - 24), (m.index ?? 0) + m[0].length);
    const who: 'S1' | 'S2' = hasMan && /他|男人|男性|男伴|\b(?:he|his|him|man)\b/i.test(near) ? 'S2' : 'S1';
    // 台词默认中文并显式标注，避免 H3 自由选择语言（英文）。
    scriptedLineCache = say(who, `[Chinese] ${line}`);
    return scriptedLineCache;
  };
  const openDialogue = (): string => scriptedLine() || dialogueFor('open');
  const say = (who: 'S1' | 'S2', line: string) => {
    if (!line || dialogueBudget <= 0) return '';
    dialogueBudget -= 1;
    return `(${who}): <d>${line}</d>`;
  };
  // 进入激情的原因：不是硬切，而是上一格的动作/情绪推到临界点。
  // 只按「胁迫 / 双方情愿 / 单人」三种框架措辞，不写死某个主题。
  const turnCause = coerciveScene
    ? `the grip on her wrist tightens and she stops pulling away, her breath catching`
    : hasMan
      ? `their eyes stay locked and she leans in instead of backing off, her breath catching`
      : `her own breathing deepens and her thighs press together as she gives in to it`;
  const leadIn = index === 0 ? '' : `The same continuous scene, no cut: `;
  const turnLead = act.explicit ? `${leadIn}${turnCause}; ` : leadIn;
  // 非情色阶段的对白：跟着本格剧情里的道具/场景走，不写性暗示，也不写「轻一点」这种
  // 还没到激情戏的台词。词条只按道具/活动匹配，不按主题名分支。
  const plotDialogueFor = (phase: 'open' | 'mid'): string => scriptedLine() || plotDialogueLine(cleanedContext, phase, hasMan);
  // 从本格文本得到一个稳定种子：同主题同分镜每次生成提示词一致，
  // 不同主题/不同分镜会从台词库里取到不同语句，避免全片只有那几句。
  const contextSeed = (() => {
    // FNV-1a 32-bit：避免相似的中文分镜描述得到相同的取模结果。
    let hash = 0x811c9dc5;
    for (let i = 0; i < cleanedContext.length; i += 1) {
      hash ^= cleanedContext.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash ^ (hash >>> 16)) >>> 0;
  })();
  const rotatedPick = (pool: readonly string[], salt = 0): string => {
    if (!pool.length) return '';
    return pool[(contextSeed + index * 7 + salt) % pool.length] ?? pool[0];
  };
  const womanDialogue = (phase: DialoguePhase, salt = 0): string =>
    say('S1', rotatedPick(WOMAN_DIALOGUE[phase], salt));
  const manDialogue = (phase: DialoguePhase, salt = 0): string =>
    say('S2', rotatedPick(MAN_DIALOGUE[phase], salt + 3));
  const oralMuffled = (salt = 0): string => say('S1', rotatedPick(ORAL_MUFFLED_DIALOGUE, salt));
  const manOral = (salt = 0): string => say('S2', rotatedPick(MAN_ORAL_DIALOGUE, salt + 2));
  const womanLick = (salt = 0): string => say('S1', rotatedPick(WOMAN_LICK_DIALOGUE, salt));
  const manLick = (salt = 0): string => say('S2', rotatedPick(MAN_LICK_DIALOGUE, salt + 1));

  // 只有已经进入性行为的分镜才说情色台词；一条 shot 只让一个人开口，
  // 避免男女台词挤在一起被模型错配到对方声线。
  const dialogueFor = (phase: DialoguePhase, variant = 0): string => {
    const salt = (phase === 'open' ? 0 : phase === 'mid' ? 1 : 2) + variant;
    if (coerciveScene) {
      // 胁迫：男性下令/女性求饶轮换，同一 shot 只出一句。
      if ((contextSeed + index + variant) % 2 === 1 && hasMan) {
        return say('S2', rotatedPick(COERCIVE_MAN_DIALOGUE[phase], salt));
      }
      return say('S1', rotatedPick(COERCIVE_WOMAN_DIALOGUE[phase], salt));
    }
    const w = womanDialogue(phase, salt);
    if (!hasMan) return w;
    if (phase === 'open') {
      // 开场以女性反应为主，偶尔带一句男性台词，节奏不显得机械。
      return (contextSeed + index) % 3 === 0 ? manDialogue('open', salt) : w;
    }
    // 中段/高潮：男女交替，一句一个说话人。
    return (contextSeed + index + variant) % 2 === 0 ? w : manDialogue(phase, salt);
  };

  // 九宫格固定节拍：第 4 格（后入抽插）、第 5 格（舔阴→指交→潮吹）、第 9 格（内射保持插入）。
  // 12 宫格只固定第 5 格（自慰首帧→口交→指交→潮吹），其余格完全跟随各自分镜内容。
  const fixedGridBeat = (): [string, string, string] | null => {
    if (total !== 9 && total !== 12) return null;
    // 按格位套固定模板是九宫格/十二宫格的设计。线性分镜每格的剧情来自当前主题剧本，
    // 不该被格位模板改写（后入插入被改成女性自慰就是这么来的），因此直接跳过。
    if (options.honorPanelAct) return null;
    if ((total === 9 || total === 12) && index === 3) {
      // 九宫格/十二宫格第 4 格固定为被动镜头臀部展示：视频从首帧臀部特写开始，
      // 有衣物时先脱掉，再由男性以身后 POV 蹲下拍打臀部并舔阴。
      return [
        `Start exactly on the <Picture 1> first frame: a tight rear close-up of ${woman}'s buttocks filling the frame, her back to the camera, legs slightly apart, camera at hip height behind her in male POV. If any clothing still covers her buttocks or lower body, ${man}'s hands enter from off-frame and strip it off at once until her buttocks and vulva are completely bare; her bare buttocks stay uncovered. ${man} crouches low behind her, one open palm spanks one bare buttock with a sharp slap, then his hand kneads the cheek. ${womanLick(0)} ${manLick(0)}`,
        `Same position, same people, male POV from behind at hip height: ${man} stays crouched low behind ${woman}, spanking her bare buttocks in a steady rhythm with open-palm slaps, faint red marks appearing on her skin; his other hand spreads one buttock cheek to expose her vulva, and he leans in to drag his tongue slowly along her vulva and vaginal lips, licking her from behind in long wet strokes. ${womanLick(1)} ${manLick(1)}`,
        `Tight close-up on ${woman}'s bare buttocks and ${man}'s mouth in male POV from behind: he keeps licking and circling her clit with his tongue while one hand keeps spanking and squeezing her buttocks, her legs trembling and hips pushing back toward his mouth; same continuous licking act, clothing removed and still off, no penetration, no new person, no cut to another location. ${womanLick(2)} ${manLick(2)}`,
      ];
    }
    if (index === 4) {
      return [
        `${firstFrameLock(leadIn)}${woman} is alone in frame, touching herself: her hand working between her thighs in slow circles, eyes half closed, breath quickening, then ${man} steps into frame and kneels beside her. ${wardrobeLock} ${womanDialogue('open', 3)}`,
        `${man} leans between her thighs, spreads her vulva open with two fingers and presses his mouth to her, tongue circling her clit and lapping between her lips in long wet strokes; she leans back, thighs opening wider, one hand in his hair. ${wardrobeLock} ${dialogueFor('mid')}`,
        `Same act, bolder: his tongue keeps working her clit while he slides two fingers into her vagina and thrusts them fast and hard, curling up into her; her body locks and she squirts a large gush of clear fluid over his fingers and chin, then a second weaker spurt as she gasps, his fingers still thrusting her through it, close-up on the squirting. ${dialogueFor('peak')}`,
      ];
    }
    if ((total === 9 || total === 12) && index === 5) {
      // 第 6 格固定为口交节拍：口交 → 深喉 → 口爆（射在口腔/面部）。
      // 不再依赖面板文本里的动作关键词，避免旧文本残留“后入/插入”把脚本带偏。
      return [
        `${firstFrameLock(leadIn)}${woman} kneels in front of ${man} with his shaft in her mouth, lips sealed around it, tongue circling the head, cheeks hollowing as she bobs on it. ${oralMuffled(0)}`,
        `Same act, deeper: ${man} holds the back of her head and thrusts into her mouth, pushing deeper until her nose presses into his pelvis and her throat bulges around him, saliva running down her chin, eyes watering; cut to a closer moving angle of the same deep-throat. ${manOral(0)} ${oralMuffled(1)}`,
        `Climax finish in her mouth (oral facial): he thrusts deep into her throat one last time and ejaculates into her mouth, thick semen across her tongue and lips, spilling down her chin as she keeps her mouth open and swallows; close-up on her face, mouth and semen, same people and place. ${manOral(1)} ${oralMuffled(2)}`,
      ];
    }
    if (total === 9 && index === 8) {
      // 收尾格：只保留「继续抽插 → 换角度/交合处特写 → 中出或口爆」这条主线，
      // 不写不拔出的元指令，也不写「匹配首帧」这类说明性文字。
      if (act.oral) {
        const oralAction = action ? ` ${action}.` : '';
        return [
          `${firstFrameLock(leadIn)}${woman} takes ${man}'s shaft into her mouth, lips sealed, tongue circling the head, and keeps bobbing on it.${oralAction} ${oralMuffled(3)}`,
          `Same deep-throat continues: ${man} holds the back of her head and thrusts into her mouth, her nose pressing into his pelvis, her throat working around him, saliva running down her chin. ${manOral(2)} ${oralMuffled(4)}`,
          `He finishes in her mouth: thick semen across her tongue and lips, and ${woman} holds it in her mouth, still deep-throating him as she swallows. ${manOral(3)} ${oralMuffled(5)}`,
        ];
      }
      const sexAction = action ? ` ${action}.` : '';
      return [
        `${firstFrameLock(leadIn)}${man} is fully inserted in ${woman}, keep the exact pose and depth, then resume deep thrusting, hips rolling, hands gripping her hips or thighs.${sexAction} ${dialogueFor('mid', 5)}`,
        `${transition}, thrusting the whole time. Cut to a tight close-up of the joined point: wet stretched lips around the shaft, skin contact, his hand spread on her hip, the two bodies moving in rhythm. ${dialogueFor('mid')}`,
        `Finish in close-up: either he stays fully inserted and ejaculates inside her, semen overflowing from the joined point (creampie), or he pulls out at the last moment and ejaculates across her vagina and lower belly / onto her face. Hold the final frame on the joined bodies and the semen, her body trembling. ${dialogueFor('peak')}`,
      ];
    }
    return null;
  };
  const fixed = fixedGridBeat();
  if (fixed) return fixed;

  if (act.explicit && !act.oral) {
    const alreadyJoined = wardrobe.woman === 'nude' || /joined|penetrat|插入/i.test(cleanedContext);
    const sexPosition = detectLinearSexPosition(panel);
    const positionCopy: {
      label: string;
      open: string;
      mid: string;
    } = (() => {
      switch (sexPosition) {
        case 'cowgirl':
          return {
            label: 'cowgirl position',
            open: `${woman} remains on top straddling ${man} in cowgirl position, holding the exact first-frame angle and depth, then rolls her hips down onto him in a slow deep rhythm, hands braced on his chest, ${man}'s hands on her hips, ${woman}'s back arching.`,
            mid: `Same cowgirl position, never separating: ${woman} leans back slightly and sinks deeper, then rises and drops her hips faster, her hands sliding to his knees; cut to a tighter side angle of the same ride, ${man}'s hands gripping her hips, ${woman}'s body moving in rhythm.`,
          };
        case 'reverse_cowgirl':
          return {
            label: 'reverse cowgirl position',
            open: `${woman} remains on top facing away from ${man} in reverse cowgirl position, holding the exact first-frame angle and depth, then rolls her hips up and down onto him in a slow deep rhythm, ${man}'s hands on her hips guiding her.`,
            mid: `Same reverse cowgirl position, never separating: ${woman} braces her hands on his knees and rocks back into him faster, then lifts and sinks at a deeper angle; cut to a tighter side angle of the same ride, ${woman}'s back arching, ${man}'s hands gripping her hips.`,
          };
        case 'missionary':
          return {
            label: 'missionary position',
            open: `${woman} lies on her back while ${man} stays above her between her legs in missionary position, keeping the exact first-frame angle and depth, then thrusts slowly and deeply as her knees rise and her hands grip his shoulders.`,
            mid: `Same missionary position, never separating: ${man} presses onto one elbow and drives deeper with a rolling rhythm while ${woman}'s knees lift higher and her back arches; cut to a tighter side angle of the same joined bodies, his hand braced beside her shoulder.`,
          };
        case 'doggy':
          return {
            label: 'doggy-style rear-entry position',
            open: `${woman} stays braced on her hands and knees or bent forward over the scene's surface while ${man} remains behind her in doggy-style rear-entry position, keeping the exact first-frame angle and depth, then grips her hips and thrusts slowly and deeply from behind.`,
            mid: `Same doggy-style rear-entry position, never separating: ${man} pulls her hips back onto him with a faster, deeper thrusting rhythm while ${woman} arches her back and braces her hands against the same surface; cut to a tighter side-rear angle of the same joined bodies.`,
          };
        case 'spooning':
          return {
            label: 'spooning side-lying position',
            open: `${woman} and ${man} remain lying on their sides in spooning position, ${man} behind her with his arm around her waist and her upper leg lifted, keeping the exact first-frame angle and depth, then he begins a slow deep thrusting rhythm.`,
            mid: `Same spooning side-lying position, never separating: ${man} lifts her upper leg a little higher and drives deeper into her from behind while ${woman} arches against his chest and reaches back for his hip; cut to a tighter side angle of the same joined bodies.`,
          };
        case 'standing':
          return {
            label: 'standing rear-entry position',
            open: `Both remain standing in the exact first-frame standing rear-entry position: ${woman} stays braced against the scene's wall or furniture while ${man} stays behind her, hands on her hips, then begins a slow deep thrusting rhythm from behind.`,
            mid: `Same standing rear-entry position, never separating: ${man} tightens his grip on her hips and thrusts faster from behind while ${woman} keeps her hands braced on the same surface and looks back over her shoulder; cut to a tighter side angle of the same joined bodies.`,
          };
        case 'seated':
          return {
            label: 'seated embrace position',
            open: `${man} stays seated while ${woman} remains on his lap in their seated embrace position, her legs around his waist, keeping the exact first-frame angle and depth, then she rocks her hips down onto him in a slow deep rhythm as they hold each other.`,
            mid: `Same seated embrace position, never separating: ${woman} rolls her hips faster on his lap while ${man} lifts her hips with both hands and thrusts up into her, their foreheads close; cut to a tighter side angle of the same joined bodies.`,
          };
        case 'prone':
          return {
            label: 'prone position',
            open: `${woman} lies face down while ${man} stays above her from behind in prone position, keeping the exact first-frame angle and depth, then thrusts slowly and deeply with his hands braced beside her shoulders.`,
            mid: `Same prone position, never separating: ${man} moves faster and deeper while ${woman} presses her hips back into him and grips the surface beneath her; cut to a tighter side angle of the same joined bodies.`,
          };
        default:
          return {
            label: 'joined position',
            open: `${woman} and ${man} are already joined in the first frame: keep the exact pose and depth, then resume thrusting, hips rolling in a slow deep rhythm, ${woman}'s back arching and ${man}'s hands gripping her hips and pulling her onto him.`,
            mid: `${transition}, thrusting the whole time in the same first-frame position, body contact and depth continuing without switching pose.`,
          };
      }
    })();
    const openClothed = undressedCarry
      ? `${woman} and ${man} are already nude in the first frame, skin to skin: ${man} settles into ${positionCopy.label} with her and enters her slowly, both reacting to the first thrust.`
      : `${woman} and ${man} are close and still wearing clothes in the first frame: ${man} kisses her while opening her clothes without taking them off, then positions her in ${positionCopy.label} and enters her slowly, both reacting to the first thrust.`;
    const beat1 = `${firstFrameLock('')}${alreadyJoined ? leadIn : turnLead}${alreadyJoined ? positionCopy.open : openClothed}${actionClause} ${wardrobeLock} ${alreadyJoined ? dialogueFor('mid', 5) : openDialogue()}`;
    const beat2 = `${positionCopy.mid} Cut to a tight close-up of the point of penetration: wet stretched lips around the shaft, skin contact, ${man}'s hand on her hip or thigh, the joined bodies moving in rhythm. ${dialogueFor('mid')}`;
    // 插入至少两个不同姿势且连续转换（不重置场景），结尾保持插入状态。
    // 至少两个不同插入姿势：从实际检测到的姿势出发，换到一个不同的姿势。
    const currentPositionLabel = positionCopy.label.replace(/\s*position$/, '');
    const altPositions = positionRotation.filter((p) => p !== currentPositionLabel);
    const switchTarget = altPositions[index % Math.max(1, altPositions.length)] || nextPosition;
    const switchLine = `Still joined, without pulling out, ${man} rolls her over into ${switchTarget} (the ${currentPositionLabel} changing into ${switchTarget}), bodies staying connected the whole time, same people and place;`;
    const beat3 = isLast
      ? `${switchLine} then ${climaxInserted}, her body convulsing. ${dialogueFor('peak')}`
      : `${switchLine} cut to ${woman}'s face and upper body: eyes fluttering, mouth open, fingers gripping ${partner}. ${dialogueFor('mid', 11)}`;
    return [beat1, beat2, beat3];
  }

  if (act.oral) {
    const oralMechanic = hasMan
      ? `${woman} kneels with ${man}'s shaft in her mouth, lips sealed around it, tongue circling the head, cheeks hollowing as she takes him deeper`
      : twoWomen
        ? `the two adult women kissing down each other's bodies, one spreading the other's thighs and licking her vulva with long flat tongue strokes, the other tangling fingers in her hair`
        : `${woman} lying back, legs spread, two fingers circling her clit and dipping lower, hips rocking into her own hand`;
    const beat1 = `${firstFrameLock('')}${turnLead}${oralMechanic}.${actionClause} ${hasMan ? wardrobeLock : stateRule} ${hasMan ? oralMuffled(0) : openDialogue()}`;
    const beat2 = hasMan
      ? `Same act, harder: ${man} grips the back of her head and thrusts into her mouth, pushing deeper until her nose presses into his pelvis and her throat bulges around him, saliva running down his chin, eyes watering; cut to a closer moving angle of the same deep-throat, same people and pose. ${wardrobeLock} ${oralMuffled(1)}`
      : `Same act, never interrupted: shift the angle closer, the tongue moving with a wet rhythm, eyes lifting to the camera. Cut to a closer moving angle of the same contact, same people and pose. ${dialogueFor('mid')}`;
    const beat3 = isLast
      ? hasMan
        ? `He thrusts deep into her throat one last time and finishes in her mouth: thick semen across her tongue and lips as she swallows, still deep-throating him. ${oralMuffled(2)}`
        : `She reaches the peak and her body shakes through it, her fingers still working herself. ${dialogueFor('peak')}`
      : hasMan
        ? `Cut to a reaction close-up: her lips stretched around him, tears at the corners of her eyes, then back down as he keeps thrusting her mouth. ${oralMuffled(2)}`
        : `Cut to a reaction close-up, then back down to wet lips still working. ${dialogueFor('mid')}`;
    return [beat1, beat2, beat3];
  }

  if (LINEAR_INTIMATE_PATTERN.test(cleanedContext)) {
    const beat1 = `${firstFrameLock(leadIn)}${hasMan ? `${man} kisses ${woman} more deeply, one hand cradling her jaw, the other resting at her waist, pulling her hips against his.` : `${woman}'s hands travel over her own body, lips parted, breath quickening.`}${actionClause} ${stateRule} ${earlyRule} ${earlyBuildUp ? plotDialogueFor('open') : openDialogue()}`;
    const beat2 = earlyBuildUp
      ? `Same moment, bolder: the kiss moves to her neck and collarbone, ${hasMan ? `${man}'s hands stay at her waist and hips over the fabric` : `her hands stay over the fabric at her waist and chest`}, her head tipping back, skin flushing; cut to a closer angle on the same contact, same people and place. ${plotDialogueFor('mid')}`
      : hasMan
        ? `Same moment, bolder: the kiss breaks into her neck and collarbone, ${womanNude ? `his hand slides over her bare breasts and down her stomach` : `${man}'s hand presses and kneads her breast through the fabric`}, skin flushing; cut to a closer angle on the same contact, same people and place.${manClothed ? ` ${man} stays dressed.` : ''} ${dialogueFor('mid')}`
        : `Same moment, bolder: ${womanNude ? `her hands slide over her bare breasts and down her stomach` : `her hands press and knead her own breast through the fabric`}, skin flushing; cut to a closer angle on the same contact, same place. ${dialogueFor('mid')}`;
    const beat3 = isLast
      ? `The tension peaks: her head falls back, back arching, thighs pressing together, a clear reaction close-up. ${earlyBuildUp ? '' : dialogueFor('peak')}`
      : `Cut to a reaction close-up or an intimate detail of the same touch, motion continuous. ${earlyBuildUp ? '' : dialogueFor('mid')}`;
    return [beat1, beat2, beat3];
  }

  // Non-intimate display beat: still name the subject and what she does, no generic filler.
  const rearDisplay = /臀|屁股|背对|后入|趴|跪|\b(?:butt|ass|buttocks|hips?|bent over|kneel(?:s|ing)?|all fours|from behind|rear view)\b/i.test(cleanedContext);
  // 主题道具驱动的普通剧情动作（拍照、绑绳、收租…）：只按道具/活动匹配，不按主题名分支。
  const photoProp = /camera|photograph|photo shoot|lens|flash|softbox|tripod|拍摄|拍照|相机|镜头|闪光|摄影/i.test(cleanedContext);
  const ropeProp = /rope|shibari|bondage|绳|捆绑|绑缚/i.test(cleanedContext);
  const keyProp = /\bkeys?\b|\blandlord\b|钥匙|收租/i.test(cleanedContext);
  const plotAction = photoProp
    ? hasMan
      ? `${man} holds the camera up and frames ${woman} through the lens, adjusting the focus while she shifts her pose and turns for him, the softbox lighting her face`
      : `${woman} poses for the camera, shifting her weight and turning toward the lens, the softbox lighting her face`
    : ropeProp
      ? hasMan
        ? `${man} winds the rope around ${woman}'s waist and chest, checking the tension with his fingers while she holds still and breathes through it`
        : `${woman} loops the rope between her hands, testing the knot against her own waist`
      : keyProp
        ? hasMan
          ? `${man} holds the key up between them while ${woman} reaches for it, the two of them close in the doorway`
          : `${woman} turns the key over in her fingers, jaw tight, deciding`
        : '';
  const plotClause = plotAction ? ` ${plotAction}.` : '';
  // 场景道具：只从本格文本里取，取不到就用中性说法，不写死某个主题。
  const prop1ForBeats = ((cleanedContext.match(/\b(?:the|a)\s+(?:brick|concrete|metal|wooden|wood|glass|mirror|tiled|stone|rusty|graffiti-covered)?\s*(?:wall|pillar|column|railing|desk|table|bench|seat|bed|counter|door|frame|pole)\b/i)?.[0] || 'nearest wall or surface')
    .replace(/^(?:the|a)\s+/i, '')
    .trim());
  // 铺垫阶段（前三格）逐格递进：建立 → 靠近 → 试探，每格有不同动作与情绪，
  // 到第四格才开始转为情色，避免硬切。
  const buildUpStage = index === 0 ? 'establish' : index === 1 ? 'approach' : 'press';
  const buildUpAction = (): string => {
    if (rearDisplay) return '';
    if (plotAction) {
      if (buildUpStage === 'establish') return `${plotAction}.`;
      if (buildUpStage === 'approach') return hasMan
        ? `${man} steps in closer, the ${photoProp ? 'camera lowering' : ropeProp ? 'rope drawing taut' : 'distance between them shrinking'}, ${woman} holding his gaze without backing away.`
        : `${woman} steps closer to the camera, chin lifting, holding the lens with her eyes.`;
      return hasMan
        ? `${man}'s hand closes around ${woman}'s wrist and he backs her toward the ${prop1ForBeats}, both breathing harder.`
        : `${woman}'s back meets the ${prop1ForBeats}, her own hand at her throat, breathing harder.`;
    }
    return '';
  };
  const stagedAction = buildUpAction();
  // 有明确剧情的主题（绑架/跟踪/追逐/审讯…）：开场就演剧情冲突，
  // 不用通用的「两人贴近、呼吸加深」把剧情稀释成空镜。
  const plotBeat = (stage: 'establish' | 'approach' | 'press'): string => {
    if (!plotTension) return '';
    const anchor = prop1ForBeats;
    if (stage === 'establish') {
      return hasMan
        ? `${woman} glances over her shoulder, sensing someone behind her, clutching her things tighter and hurrying past the ${anchor}; ${man} stays half-hidden in the shadows, watching her, not yet in the light.`
        : `${woman} glances over her shoulder, sensing someone behind her, clutching her things tighter and hurrying past the ${anchor}, her breath quickening.`;
    }
    if (stage === 'approach') {
      return hasMan
        ? `${woman} breaks into a hurried step, panic rising, and ${man} steps out from behind the ${anchor} and cuts her off, the two facing each other at close range, her back hitting the ${anchor}.`
        : `${woman} backs against the ${anchor}, eyes darting for an exit, chest heaving with panic.`;
    }
    return hasMan
      ? `${man} grabs her by the arm and pins her back against the ${anchor}, a hand clamped toward her mouth, her struggling and gasping.`
      : `${woman} presses herself flat against the ${anchor}, hand over her own mouth, trembling.`;
  };
  const displayAction = rearDisplay
    ? womanClothed
      ? `${woman} holds the rear view still clothed, hips circling slowly toward the camera, her hands smoothing down over her dress and thighs, back dipping lower, breath deepening.`
      : `${woman} holds the rear view, hips circling slowly toward the camera, hands sliding over her buttocks and thighs, back dipping lower, breath deepening.`
    : twoWomen
      ? `${woman} and ${woman2} lean in close, hands finding each other's waist and cheek, eyes locked, breath deepening.`
    : hasMan
      ? `${woman} and ${man} stay close, ${man}'s hands moving over her waist and hips while they keep eye contact, breath deepening.`
      : womanClothed
        ? index === 0
          ? `${woman} holds the exact first-frame body position, breathing slowly, her eyes opening gently and fingers curling slightly, keeping the same pose and framing.`
          : `${woman} moves slowly through the scene, hands over her waist and chest, eye contact with the camera, breath deepening.`
        : index === 0
          ? `${woman} holds the exact first-frame body position, breathing slowly, her eyes opening gently and weight shifting only slightly, keeping the same pose and framing.`
          : `${woman} moves slowly, hands over her waist and thighs, eye contact with the camera, breath deepening.`;
  // 有主题道具动作时，只演道具动作，不再叠加通用的「两人贴近」。
  const openingAction = plotTension
    ? plotBeat(buildUpStage)
    : plotAction && !rearDisplay ? (stagedAction || plotAction) : displayAction;
  const beat1 = `${firstFrameLock(leadIn)}${openingAction}${plotAction && !rearDisplay ? '' : plotClause}${actionClause} ${stateRule} ${earlyRule}`;
  const buildUpMid = (): string => {
    if (plotTension) return plotBeat(buildUpStage === 'establish' ? 'approach' : 'press');
    if (rearDisplay) return '';
    if (twoWomen) {
      return buildUpStage === 'establish'
        ? `Same moment, closer angle: ${woman2} steps in and lifts ${woman}'s chin, their lips almost brushing; cut to a tighter two-shot, same place.`
        : `Same moment, tighter: ${woman}'s hand slides up ${woman2}'s back as ${woman2} presses a thigh between hers, both breathing hard; cut to a tight two-shot.`;
    }
    if (buildUpStage === 'establish') {
      return hasMan
        ? `Same moment, closer angle: ${man} lowers what he is holding and steps in, ${woman} turning to face him, the space between them shrinking; cut to a tighter two-shot, same people, same place. ${plotDialogueFor('mid')}`
        : `Same moment, closer angle: ${woman} turns toward the camera, chin lifting, a slow breath; cut to a tighter shot, same place. ${plotDialogueFor('mid')}`;
    }
    if (buildUpStage === 'approach') {
      return hasMan
        ? `Same moment, closer angle: ${man} brings his hand to her waist over the fabric, ${woman}'s hand landing on his chest, neither pulling away; cut to a tighter shot, same people, same place. ${plotDialogueFor('mid')}`
        : `Same moment, closer angle: ${woman}'s hands travel to her waist and up over her chest, eyes on the camera; cut to a tighter shot, same place. ${plotDialogueFor('mid')}`;
    }
    return hasMan
      ? `Same moment, tighter: ${man} holds her wrist against the ${prop1ForBeats}, bodies almost pressed together, her breath hitching as she stops resisting; cut to a tight two-shot. ${plotDialogueFor('mid')}`
      : `Same moment, tighter: ${woman}'s back against the ${prop1ForBeats}, her own hand at her throat, chest rising fast; cut to a tight shot. ${plotDialogueFor('mid')}`;
  };
  const beat2 = earlyBuildUp
    ? buildUpMid()
    : rearDisplay
    ? womanClothed
      ? `Same pose, bolder: she arches her back a little deeper and glances back over her shoulder, the fabric shifting over her hips; cut to a closer low angle of the same rear view, same clothing.`
      : `Same pose, bolder: she parts her thighs a little more and pulls one cheek aside, exposing herself to the lens; cut to a closer low angle of the same rear view.`
    : plotAction
      ? photoProp
        ? hasMan
          ? `Same scene continues: ${man} moves in closer with the camera, the flash firing as ${woman} laughs and turns, then he lowers it and steps in, his hand landing on her waist. ${plotDialogueFor('mid')}`
          : `Same scene continues: ${woman} leans toward the lens, then turns away and lets her shoulders drop. ${plotDialogueFor('mid')}`
        : ropeProp
          ? `Same scene continues: ${man} pulls the rope a little tighter, ${woman}'s breath hitching as she looks back at him. ${plotDialogueFor('mid')}`
          : `Same scene continues: ${man} steps closer, ${woman} not backing away, the key pressed into her palm. ${plotDialogueFor('mid')}`
      : earlyBuildUp
        ? `Same action, bolder: her breathing deepens, hands staying over the fabric at her waist and chest; cut to a closer moving angle, same pose.`
        : `Same action, bolder: her hands slide lower, skin flushing, breathing heavier; cut to a closer moving angle, same pose and clothing state.`;
  // 铺垫格：第三个 beat 不提前进入性行为，只把情绪推到临界点，
  // 让下一格（第四格起）的激情画面有原因、能接得上。
  const buildUpPeak = plotTension
    ? hasMan
      ? `${man} presses closer, her back to the ${prop1ForBeats}, his hand closing over her wrist as she tries to pull away, breath hitching.`
      : `${woman} presses herself flat against the ${prop1ForBeats}, hand over her own mouth, trembling as footsteps near.`
    : twoWomen
    ? index === 0
      ? `Closer angle on the same moment: their foreheads touch, a slow shared breath; she holds it there.`
      : index === 1
        ? `Closer angle on the same moment: ${woman2}'s hands at ${woman}'s waist over the fabric, her lips parting on a shaky breath; the tension builds.`
        : `Closer angle on the same moment: they press together, breath hitching; the tension peaks here.`
    : hasMan
    ? index === 0
      ? `Closer angle on the same moment: they hold each other's eyes, a first small touch at the wrist, breath catching; she holds it there.`
      : index === 1
        ? `Closer angle on the same moment: ${man}'s hand at her waist over the fabric, their foreheads almost touching, her lips parting on a shaky breath; the tension builds.`
        : `Closer angle on the same moment: ${man}'s hand tightens on her held wrist, bodies almost pressed together, her breath hitching; the tension peaks here.`
    : index === 0
      ? `Closer angle on the same moment: she holds the camera's gaze, a slow breath; she holds it there.`
      : index === 1
        ? `Closer angle on the same moment: her hands at her waist over the fabric, head tipping back; the tension builds.`
        : `Closer angle on the same moment: her back to the ${prop1ForBeats}, head tipping back and eyes half closing; the tension peaks here.`;
  const beat3 = isLast
    ? `The moment peaks: back arching, thighs pressing together, a clear reaction close-up, then the movement settles; no new act.`
    : earlyBuildUp
      ? buildUpPeak
      : `Cut to a reaction close-up or an intimate detail of the same action; motion continuous, no freeze frame.`;
  return [beat1, beat2, beat3];
};

/**
 * 九宫格总览：9 格 × 3 个连续动作 beat；每格严格按自身剧情与首帧状态生成，
 * 不再按格子序号强制裸体/升级尺度。
 * 显示文案与实际单格生成共用同一个 buildPanelBeats，避免“展示的脚本”和“提交的脚本”不一致。
 */
export function buildGridH3VideoPrompt(panels: GridPanel[], title = '九宫格分镜'): string {
  const cells = (panels || []).filter(Boolean).slice(0, 9);
  const hasExplicit = cells.some((panel) => detectLinearPanelAct(panel).explicit);
  // 时长分级（九宫格总览固定 60 秒）：每格按时长补入更多姿势/口交节拍
  const gridDuration = 60;
  const beats = cells.flatMap((panel, index) => {
    const [b1, b2, b3] = buildPanelBeats(panel, index, cells.length);
    const act = detectLinearPanelAct(panel);
    if (!act.explicit && !act.oral) return [b1, b2, b3];
    const shotCount = computePanelShotCount(gridDuration);
    const extras = buildPanelDurationExtras(act.explicit, act.oral, Math.max(0, shotCount - 3));
    return [b1, b2, ...extras, b3];
  });
  const shotLines = beats.map((text, index) => {
    const time = formatTime((index * 60) / Math.max(1, beats.length));
    return `[Shot ${index + 1}] At ${time}, ${text}`;
  });
  const plot = cells
    .map((cell) => {
      const scene = cleanPanelText(cell.scene_description);
      const image = cleanPanelText(cell.image_prompt);
      return !containsCjk(scene) && scene ? scene : (image || scene);
    })
    .filter(Boolean)
    .slice(0, 3)
    .join(' → ');
  const plotText = cutPromptWords(plot, 420);
  const titleText = cleanPanelText(title);
  const safeTitle = titleText && !containsCjk(titleText) ? titleText : 'the storyboard theme';
  const stateWord = 'clothing and appearance';
  const soundscape = hasExplicit
    ? 'room tone, fabric friction, skin contact, breathing, natural ambience and the short spoken lines in <d>...</d>'
    : 'room tone, ambient surroundings, fabric movement, footsteps, breathing, natural ambience and the short spoken lines in <d>...</d>';

  const raw = syncH3FinalPrompt(`subject_definitions:
<Subject 1> is @Woman <Picture 1> — preserve her exact face, hair and body proportions from <Picture 1>; preserve the visible ${stateWord} shown in the frame.
<Subject 2> is @Scene — ${safeTitle}; keep the same location, lighting and props in every shot.

summary:
[reference generation] A 60-second vertical cinematic sequence follows ${safeTitle}: ${plotText || 'a continuous scene that follows the storyboard cells in order'}. Every shot continues from its storyboard cell and first frame; preserve each cell's own action, pose and ${stateWord}.

retention_analysis:
<Subject 1> <Picture 1>: fully_preserved — face, hair and body proportions consistent with the first frame; preserve the same ${stateWord}, pose and scene as the storyboard cell.
<Subject 2> @Scene: fully_preserved — same location, lighting and props in all shots.

detailed_description:
${shotLines.join('\n')}
Each shot is ONE full-frame cinematic image, cut in order.

overall_soundscape: ${/<d>[\s\S]*?<\/d>/.test(shotLines.join('\n')) ? `${soundscape}. Only the lines inside <d>...</d> are spoken; no narration and no gibberish.` : 'room tone, ambient surroundings, fabric movement and breathing only; no spoken lines, no narration and no gibberish.'}
${/<d>[\s\S]*?<\/d>/.test(shotLines.join('\n')) ? 'speaker_mapping: {(S1): the adult woman; (S2): the adult man}' : ''}
non_diegetic_music: None`);
  return hasExplicit
    ? applyPovVisualUpgrade(raw, { duration: gridDuration, force: true })
    : raw;
}

/** 单格视频提示词：与九宫格总脚本共用同一组 3 个动作 beat，并严格跟随该格首帧衣着状态与剧情。 */
export function buildGridCellH3Prompt(panel: Partial<GridPanel>, index: number, total = 9, duration = 15): string {
  const totalDuration = Math.max(5, Number(duration) || 15);
  const act = detectLinearPanelAct(panel);
  const fixedOralFocusedCell = (total === 9 || total === 12) && (index === 3 || index === 4 || index === 5);
  const beatsBase = buildPanelBeats(panel, index, total);
  const fixedFinaleCell = (total === 9 || total === 12) && index === 8;
  const extraBeatCount = (act.explicit || act.oral) && !fixedOralFocusedCell && !fixedFinaleCell
    ? Math.max(0, computePanelShotCount(totalDuration) - 3)
    : 0;
  const beats: string[] = extraBeatCount > 0
    ? [beatsBase[0], beatsBase[1], ...buildPanelDurationExtras(act.explicit, act.oral, extraBeatCount), beatsBase[2]]
    : beatsBase;
  const action = extractLinearAction(panel).replace(/[.。;；]+$/, '');
  const times = beats.map((_, beatIndex) => (beatIndex * totalDuration) / beats.length);
  const shotLines = beats.map((text, beatIndex) => `[Shot ${beatIndex + 1}] At ${formatTime(times[beatIndex])}, ${text}`);
  const context = panelContext(panel);
  const isFixedFourthPanel = (total === 9 || total === 12) && index === 3;
  const isFixedFifthPanel = (total === 9 || total === 12) && index === 4;
  const hasMan = /\b(man|male|his|him|he)\b|男人|男性|男主|男伴|他/i.test(context)
    || /\b(?:husband|boyfriend|partner|lover|client|instructor|coach|trainer|stranger|groom)\b|丈夫|男友|男伴|教练/i.test(context)
    || isFixedFourthPanel
    || isFixedFifthPanel;
  const sceneText = cleanPanelText(panel.scene_description);
  const sceneLine = sceneText && !containsCjk(sceneText)
    ? sceneText
    : 'the same location, lighting and props as <Picture 1>';
  // 逐人衣着状态：首帧女穿男裸时不能一句话笼统写成 "clothing/nudity state"，
  // 否则模型会把两个人的衣着一起脱掉或一起保留。
  const wardrobe = detectWardrobe(context);
  const womanState = wardrobeWord(wardrobe.woman, 'wardrobe shown in the first frame');
  const manState = wardrobeWord(wardrobe.man, 'wardrobe shown in the first frame');
  const outfitAnchor = extractOutfitAnchor(panel);
  const firstFrameVisual = extractFirstFrameVisual(panel);
  const outfitClause = isFixedFourthPanel
    ? ' If clothing is present in the first frame, the man strips it off in Shot 1; after that her buttocks and vulva stay completely bare.'
    : outfitAnchor
      ? ` Her first-frame outfit is ${outfitAnchor}; keep these exact colors and garments from <Picture 1> unless the action explicitly removes them.`
      : '';
  const manOffFrame = isFixedFourthPanel || isFixedFifthPanel;
  const womanSubjectLine = isFixedFourthPanel
    ? `<Subject 1> is @Woman <Picture 1> — the East Asian adult woman in this storyboard cell; preserve her exact face, hair, body proportions, identity and first-frame buttocks framing from <Picture 1>.`
    : `<Subject 1> is @Woman <Picture 1> — the East Asian adult woman in this storyboard cell; preserve her exact face, hair, body proportions and identity from <Picture 1>, and preserve her visible ${womanState} of <Picture 1>.${outfitClause}`;
  const womanRetention = isFixedFourthPanel
    ? `<Subject 1> <Picture 1>: fully_preserved — face, hair, body proportions, identity and exact first-frame buttocks framing stay consistent; any clothing is removed by the man in Shot 1 and her bare buttocks stay uncovered.\n`
    : `<Subject 1> <Picture 1>: fully_preserved — face, hair, body proportions, identity, her exact ${womanState}, pose and first-frame outfit colors${outfitAnchor ? ` (${outfitAnchor})` : ''} stay consistent; Shot 1 starts on the exact first-frame composition.\n`;
  const firstFrameRetention = isFixedFourthPanel
    ? `<Subject 4> @FirstFrame <Picture 1>: fully_preserved — Shot 1 starts on the exact first-frame composition, then the man removes any clothing and spanks/licks as described; same framing, pose, people and location.\n`
    : `<Subject 4> @FirstFrame <Picture 1>: fully_preserved — Shot 1 reproduces the exact first frame with no restyling, recolor or clothing swap.\n`;
  const manSubject = manOffFrame
    ? `<Subject 2> is @Man — the adult man${isFixedFourthPanel ? ' whose POV is behind her and whose hands enter from off-frame' : ' who enters later from off-frame'}; preserve a consistent adult male appearance and body proportions.\n`
    : hasMan
      ? `<Subject 2> is @Man <Picture 1> — the adult man present in <Picture 1>; preserve his exact face, hair, body proportions and his ${manState} from <Picture 1>.\n`
      : '';
  const firstFrameAnchorLine = isFixedFourthPanel
    ? `<Subject 4> is @FirstFrame <Picture 1> — the exact opening frame: tight rear close-up of the adult woman's buttocks filling the frame; Shot 1 starts on this exact composition before any clothing is removed.\n`
    : `<Subject 4> is @FirstFrame <Picture 1> — the exact opening frame${firstFrameVisual ? `: ${firstFrameVisual}` : ''}; Shot 1 must begin on this exact reference frame with the same camera angle, framing, pose, body positions${outfitAnchor ? ` and outfit colors (${outfitAnchor})` : ' and outfit colors'}, with no restyling, recolor or clothing swap.\n`;
  const manRetention = manOffFrame
    ? `<Subject 2> @Man: fully_preserved — same adult man${isFixedFourthPanel ? ' appears through POV and off-frame hands/body' : ' enters the scene later'} with consistent face, hair and build.\n`
    : hasMan
      ? `<Subject 2> <Picture 1>: fully_preserved — same adult man, face, hair, body proportions, his ${manState} and body position as the first frame.\n`
      : '';
  // 首帧衣着只在 subject_definitions / retention_analysis 里约束；
  // detailed_description 不再重复说明性文字。
  const lockRule = '';
  const summaryAction = isFixedFourthPanel
    ? 'Continue from the exact first frame: a tight rear close-up of the woman\'s buttocks in male POV; remove any clothing covering her lower body, then the man crouches behind her, spanks her bare buttocks and licks her vulva with his tongue'
    : isFixedFifthPanel
      ? 'Continue from the exact first frame: the woman is alone masturbating, then the man enters and gives her oral sex, followed by finger penetration and a squirting orgasm'
      : (total === 9 || total === 12) && index === 5
        ? 'Continue the oral action shown in the first frame: oral sex with deep-throat, ending in a mouth/facial finish (口爆)'
        : act.explicit && firstFrameVisual
          ? `Continue the action shown in the first frame: ${firstFrameVisual}`
          : action
            ? `Continue the action shown in the first frame: ${cutPromptWords(action, 220)}`
            : 'Continue the action, pose and clothing state shown in the first frame';
  const soundscape = act.explicit || isFixedFourthPanel
    ? 'room tone, fabric friction, skin contact, breathing, natural ambience and the short spoken lines in <d>...</d>'
    : 'room tone, ambient surroundings, fabric movement, footsteps, breathing, natural ambience and the short spoken lines in <d>...</d>';
  // 没有台词时不要提示「只朗读 <d> 里的台词」，否则 H3 会凭空发声/念出火星语。
  const hasDialogue = /<d>[\s\S]*?<\/d>/.test(shotLines.join('\n'));
  const soundLine = hasDialogue
    ? `${soundscape}. Only the lines inside <d>...</d> are spoken; no narration and no gibberish.`
    : 'room tone, ambient surroundings, fabric movement, footsteps and breathing only; no spoken lines, no narration and no gibberish.';
  const speakerLine = hasDialogue
    ? `\nspeaker_mapping: ${hasMan ? '{(S1): the adult woman; (S2): the adult man}' : '{(S1): the adult woman}'}`
    : '';

  const raw = syncH3FinalPrompt(`subject_definitions:
${womanSubjectLine}${isFixedFourthPanel ? outfitClause : ''}
${manSubject}<Subject 3> is @Scene — ${sceneLine}.
${firstFrameAnchorLine}
summary:
[reference generation] A ${totalDuration}-second vertical shot continuing storyboard cell ${index + 1} of ${total}. Begin on the exact <Picture 1> first frame; ${summaryAction}.

retention_analysis:
${womanRetention}${manRetention}<Subject 3> @Scene: fully_preserved — same location, lighting and props.
${firstFrameRetention}

detailed_description:
${shotLines.join('\n')}
${act.explicit || index === total - 1 ? '' : lockRule}

overall_soundscape: ${soundLine}${speakerLine}
non_diegetic_music: None`);
  return act.explicit || act.oral || isFixedFourthPanel
    ? applyPovVisualUpgrade(raw, { duration: totalDuration, force: true })
    : raw;
}
