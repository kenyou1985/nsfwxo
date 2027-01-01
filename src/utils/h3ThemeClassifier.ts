/**
 * 客户端 H3 主题画像分类器 v2。
 *
 * 重要：脚本框架由用户输入的「主题」决定，而不是由 LLM 剧本里偶然出现的词反推。
 * 1. 关系线（单人 / 女女 / 一男一女 / 多男）严格来自主题中的明确线索；
 * 2. 自愿 / 非自愿只在主题内判定，LLM 剧本不参与翻案；
 * 3. 年龄一律按成年角色处理，不从这里做任何年龄推断。
 */

export type H3PartnerKind = 'solo' | 'lesbian' | 'single_male' | 'multi_male';
export type H3FrameworkKind = 'coercive' | 'consensual' | 'solo' | 'lesbian';

export interface H3ThemeClassification {
  partner: H3PartnerKind;
  /** 是否存在男性参与者（solo/lesbian 为 false） */
  hasMale: boolean;
  /** 是否多男（轮奸/群交/两男一女等）；注意不是“多P”那么宽泛 */
  multiMale: boolean;
  /** 主题字面要求的男性数量（无明确数量时按 1/2 估算，仅用于参考） */
  maleCount: number;
  /** 关系性质是否属于胁迫/非自愿主题 */
  coercive: boolean;
  /** 同义字段：正常自愿 = 'consensual' */
  consent: 'consensual' | 'coercive';
  framework: H3FrameworkKind;
  /** 分类依据（调试/审计用） */
  reasons: string[];
}

export interface H3ClassificationOptions {
  forcedTheme?: boolean;
  forcedMultiMan?: boolean;
}

/** 需要明确出现“男”字或男性角色词才算强男性线索（不吃“他/其/别人”这类代词误判） */
const MALE_ACTOR_RE = /(?:^|[^女])男|男(?:人|性|子|生|友|朋友|主角|主|伴|演员|模特|老师|教师|教授|同学|同事|上司|下属|教练|医生|护士|老板|保安|司机|厨师|客人|顾客|室友|邻居|网友|神|孩|宝宝|性朋友)|男人|男性|男子|男生|男孩|男模|男优|男公关|男的|学长|男朋友|男友|老公|丈夫|未婚夫|前夫|父亲|爸爸|老爸|干爹|叔叔|伯伯|舅舅|表哥|表弟|兄弟|弟弟|哥哥|少爷|公子|总裁|大叔|大爷|老头|老汉|师傅|师父|师兄|师弟|师兄|情夫|奸夫|嫖客|男伴|男宠|男奴|警员|警察|警官|警探|刑警|武警|军人|士兵|匪徒|歹徒|流氓|混混|\b(?:he|his|him|man|men|male|males|boy|boys|guy|guys|boyfriend|husband|groom|father|brother|uncle|male|sir|mister)\b/i;

/** 同样强男性线索，但把泛称 “男” 单列出来用于量词搭配（两男、双男、2男） */
/** 女性单独出现时的识别：没有强男线索就按女性角色处理 */
const FEMALE_ACTOR_RE = /女人|女性|女子|女生|女孩|姑娘|闺蜜|学姐|学妹|女老师|女教师|女教授|女学生|女同学|女同事|女上司|女下属|女室友|女朋友|女友|老婆|妻子|太太|未婚妻|前妻|母亲|妈妈|姐姐|妹妹|表姐|表妹|嫂子|弟媳|女邻居|女房东|女护士|女医生|女律师|女警|女佣|女主|女主播|女模特|女优|女客|女顾客|女士|小姐|女孩|少女|\b(?:she|her|hers|woman|women|female|females|girl|girls|lady|ladies|wife|girlfriend|mother|sister|aunt)\b/i;

/** 明确女女关系（两个女性参与者） */
const FEMALE_ONLY_RE = /百合|女女|女同(?![事学伴居志乡胞仁])|lesbian|两个女人|两名女性|两个女性|两位女性|两位女士|两个女生|两个女孩|两个女的|两女|双女|女学生爱上女老师|女学生爱上女教师|女同学和女老师|女学生和女老师|女生和女老师|女生与女老师|她和她的女老师|她爱上了女老师|闺蜜.*(?:做爱|性爱|在一起|恋爱|爱上|亲吻|舌吻)|姐妹.*(?:做爱|性爱|在一起|恋爱|爱上)/i;

/** 女性角色去重计数：用于“女学生爱上女老师”这类没有“两个女人”字面的双女主题 */
const FEMALE_ROLE_WORD_RE = /女老师|女教师|女教授|女学生|女同学|女同事|女上司|女下属|女室友|女朋友|女友|女邻居|女房东|女护士|女医生|女律师|女警察|女警|女佣|女模特|女演员|女主播|学姐|学妹|闺蜜|妻子|老婆|太太|未婚妻|前妻|母亲|妈妈|姐姐|妹妹|表姐|表妹|嫂子|弟媳/g;

/** 一男两女 / 两女一男：先按一男一女处理，不能由量词误升为多男 */
const FFM_RE = /(?:两|二|2|三|3|四|4|多|几|数|多名?)(?:个|名|位)?(?:女人|女性|女子|女生|女孩|女)[^。；，,!?]{0,12}(?:一|1|一个|一名|一位)(?:个|名|位)?(?:成年)?(?:男人|男性|男子|男生|男)|(?:一|1)(?:个|名|位)?(?:成年)?(?:男人|男性|男子|男生|男)[^。；，,!?]{0,12}(?:两|二|2|三|3|四|4|多|几|数|多名?)(?:个|名|位)?(?:女人|女性|女子|女生|女孩|女)|\b(?:two|three|several|\d+)\s+(?:adult\s+)?(?:women|girls|females?)\s+and\s+(?:one|a|1)\s+(?:adult\s+)?(?:man|male|guy)\b|\b(?:one|a|1)\s+(?:adult\s+)?(?:man|male|guy)\s+and\s+(?:two|three|several|\d+)\s+(?:adult\s+)?(?:women|girls|females?)\b/i;

/** 女性数量线索（当女性线索 ≥2 且无强男线索时 => 女女） */
const WOMEN_COUNT_RE = /(?:两|二|2|三|3|四|4|多|几|数|双)(?:个|名|位)?(?:女人|女性|女子|女生|女孩|女的)|两个女的|两名女性|两位女性|两个女生|两个女孩|两女|双女|\b(?:two|three|several|both|\d+)\s+(?:adult\s+)?(?:women|girls|females?)\b/i;

/** 主题里“女性 + 女性”的关联线索 */
const FEMALE_PAIR_HINT_RE = /(?:女学生|女生|她|女孩|闺蜜|学姐|学妹|女人|女子)[^。；]{0,40}(?:爱上|喜欢|爱|恋上|暗恋|吻|亲|拥抱|做爱|性爱|在一起|约会|缠绵)[^。；]{0,40}(?:女老师|女教师|女教授|女生|女孩|闺蜜|学姐|学妹|她|女人|女子)|女老师[^。；]{0,20}女学生|女教师[^。；]{0,20}女学生/i;

const ZH_QUANT_RE = /(?:两|二|2|三|3|四|4|五|5|六|6|7|八|8|九|9|十|10|多|几|数|双)(?:个|名|位|人)?([^，。；,!?]{0,10})?(?:男人|男性|男子|男生|男孩|男的|学长|男朋友|男友|老公|丈夫|男模|男伴|男宠|男奴|大叔|老头|保安|司机|教练|医生|老板|同事|同学|朋友|室友|邻居|兄弟|表哥|表弟|警员|警察|警官|警探|刑警|武警|军人|士兵|匪徒|歹徒|流氓|混混|男)/gi;
const EN_QUANT_RE = /\b(?:two|three|four|five|six|seven|eight|nine|ten|several|multiple|many|both|a\s+couple\s+of|couple\s+of)\s+(?:adult\s+)?(?:men|males|guys|boys|male\s+(?:friends?|partners?|strangers?|attackers?|abductors?|colleagues?|neighbors?|colleagues?|classmates?))\b/gi;
const MULTI_MAN_DIRECT_RE = /轮奸|轮辱|轮暴|轮著?奸|轮上|轮流(?:强奸|强暴|强操|强干|上|操|干|肏|搞|弄|玩|奸|侮辱|凌辱)|轮番(?:强奸|强暴|操|干|上她|玩弄她)|群交|群p|群P|群奸|群轮|群辱|聚众淫乱|轮流发生性关系|多人性爱|多人运动|多人做爱|群体性爱|集体轮奸|三男|四男|多男|五男|数男|众多男|几个男|一群男|多个男|多名男|多P|多p|3P|3p|群玩|轮流玩|轮流上她|一起上她|一起操她|一起干她|一起玩弄她|双插|两穴同时|沙威玛|三明治性爱|gang\s*ban(?:g)?|gangbang|group\s+sex|threesome|four[-\s]?some|\bMMF\b|\bMMM\b|\bMMMF\b|spit\s*roast(?:ed|ing)?|tag\s*team(?:ed|ing)?|double\s+(?:vaginal|anal|penetration|team)|run\s+a\s+train|train(?:ed)?\s+on\s+her|multiple\s+(?:men|males|guys|partners)|several\s+(?:men|males|guys|partners)/i;

const GROUP_ACT_RE = /轮奸|轮辱|轮暴|轮上|轮流(?:强奸|强暴|强操|强干|上|操|干|肏|搞|弄|玩|奸|侮辱|凌辱)|轮番(?:强奸|强暴|操|干|上她|玩弄她)|群交|群p|群P|群奸|群轮|群辱|多人性爱|多人运动|多人做爱|群体性爱|集体轮奸|3P|3p|多P|多p|一起上她|一起操她|一起干她|一起玩弄她|双插|两穴同时|沙威玛|三明治性爱|gang\s*ban(?:g)?|gangbang|group\s+sex|threesome|four[-\s]?some|spit\s*roast(?:ed|ing)?|tag\s*team(?:ed|ing)?|multiple\s+(?:men|males|guys|partners)|several\s+(?:men|males|guys|partners)|double\s+(?:vaginal|anal|penetration|team)/i;

const MALE_SCRIPT_RE = /\b(?:he|his|him|himself|man|men|male|males|boyfriend|husband|guy|guys|gentleman|father|brother|cock|penis|shaft)\b|(?:^|[^其])他|男人|男性|男子|男生|男孩|男的|老公|丈夫|男友|男朋友|学长|学长|男模|男伴|男奴|父亲|爸爸|叔叔|哥哥|弟弟|兄弟|少爷|公子|总裁|大叔|保安|司机|教练|医生|老板|情夫|奸夫/i;

const SOLO_EXPLICIT_RE = /独自|单独|自己一个人|一个人|一人|单身|独处|无人|alone|solo|by herself|on her own|all by herself/i;
const SOLO_RELEASE_RE = /自慰|自渎|手淫|抠|揉|玩具|震动棒|跳蛋|按摩棒|假阳具|假鸡鸡|dildo|vibrator|masturbat|fingering herself|touch herself/i;

const MASTURBATE_PERSONAL_RE = /(?:她|女生|女人|女孩|女老师|女教师|学姐|学妹|我|自己|女人|女子)[^。；，]{0,12}(?:在)?(?:浴室|卧室|房间|床上|沙发|办公室|车里|宿舍|客厅|浴缸|镜子前)?(?:里)?(?:自慰|自渎|手淫|揉自己的|抠自己的|玩弄自己的)/;

// ── 关系性质判定 ────────────────────────────────────────────────
// 一、重度非自愿 / 暴力 / 剥夺反抗：即使出现“自愿”字样，也不应被豁免
const SEVERE_COERCION_RE = /强奸|强暴|轮奸|轮辱|轮暴|迷奸|迷药|迷魂|下药|灌药|灌醉|灌酒|弄晕|打晕|敲晕|迷晕|昏迷|晕倒|失去意识|失去知觉|无力反抗|无法反抗|强行|强迫|胁迫|逼迫|威胁|恐吓|暴力|殴打|毒打|暴打|扇耳光|耳光|鞭打|掐住|掐脖子|扼住|锁喉|勒住|拘禁|禁锢|囚禁|绑架|绑匪|劫持|拖进|拖到|拖走|拽进|拽到|拽走|尾随|跟踪|偷窥|偷拍|凌辱|折磨|虐待|扒光|撕开衣|撕破|扯破|扯烂|不情愿|不肯|拒绝他|反抗|挣扎|求饶|放开我|不要过来|救命|痛得|打脸|拖拽|\b(?:rape|raped|raping|forced|force(?:s)?\s+(?:her|his|the\s+woman|herself|him)|coerc\w*|non[\s-]?consensual|stalking|stalked|stalking|choke\w*|strangl\w*|drugged|roofie|chloroform|kidnap\w*|abduct\w*|knocked\s+out|unconscious|held\s+down|held\s+against|lost\s+consciousness|struggl\w*|plead\w*)\b/i;

// 二、束缚 / 按压制服：没有明确自愿/角色扮演时归入强制框架
const RESTRAINT_COERCION_RE = /捆绑|绑住|绑在|绑到|绑起|绳绑|反绑|背绑|捆住|捆在|捆起|拴住|铐住|按住|压住|压制|按倒|按在|制服|控制住|抓住不放|拖拽|\b(?:tie|tied|tying|rope\w*|bound|bind|bound|held\s+down|pinned\s+(?:her|down)|restrain\w*|restricted\s+her|gagged|handcuff\w*|dragged)\b/i;

// 三、明确自愿 / 知情同意 / 角色扮演。判定前必须先去掉“不同意/不自愿/被迫”等否定表达
const CONSENSUAL_PLAY_RE = /双方自愿|自愿|你情我愿|两情相悦|知情同意|已?同意|允许|乐意|愿意|主动求|主动要|主动亲|她主动|他主动|约定|情趣|角色扮演|安全词|情侣间|夫妻间|老婆同意|女友同意|consensual|consent(?:ed)?|mutual(?:ly)?\s+(?:agree\w*|willing)|role[-\s]?play(?:ing)?|safe\s*word|willing(?:ly)?|agreed\w*|both\s+willing/i;

const CONSENT_NEGATION_RE = /(?:不|未|非|没有|无|并非|不是|假装|假意|嘴上|表面|声称)(?:同意|自愿|愿意|乐意|答应|允许|主动|喜欢)|拒绝|不肯|被迫|被逼|被强|被迫同意|违心|胁迫|胁迫下|强迫下|威胁下/gi;

const RELATIONAL_CUE_RE = /爱上|喜欢|暗恋|爱慕|倾慕|一见钟情|约会|恋爱|恋爱中|情侣|夫妻|共度|共度一夜|同床|同房|上床|做爱|做愛|性爱|性交|口交|肛交|足交|乳交|高潮|亲热|亲吻|接吻|拥抱|缠绵|交合|交欢|欢爱|偷情|出轨|情事|床戏|引诱|勾引|暧昧|调情|深情|热吻|sex|make\s+love|fuck(?:ing)?|kiss(?:ing)?|date|couple|romantic|intimacy|affair|seduce/i;

function stripConsentNegations(text: string): string {
  return text.replace(CONSENT_NEGATION_RE, ' ');
}

function findMultiMaleEvidence(text: string): string[] {
  const hits: string[] = [];
  const t = text.trim();
  if (!t) return hits;
  // 先判一男多女：不能把 “两女一男” 当多男
  const isFfm = FFM_RE.test(t);
  if (!isFfm) {
    const direct = t.match(MULTI_MAN_DIRECT_RE) || [];
    hits.push(...direct);
    const quant = t.match(ZH_QUANT_RE) || [];
    for (const q of quant) {
      // 量化词与男性名词之间若出现“女”，说明是 两女一男 / 一男两女
      const middle = q.replace(/^.*?(?:两|二|2|三|3|四|4|五|5|六|6|七|7|八|8|九|9|十|10|多|几|数|双)(?:个|名|位|人)?/, '');
      if (/女/.test(middle)) continue;
      hits.push(q);
    }
    hits.push(...(t.match(EN_QUANT_RE) || []));
    if (/\b(?:couple\s+of|two|three|several|multiple|both|all)\s+(?:the\s+)?(?:men|males|guys)\b/i.test(t) && !isFfm) {
      const m = t.match(/\b(?:couple\s+of|two|three|several|multiple|both|all)\s+(?:the\s+)?(?:men|males|guys)\b/i);
      if (m) hits.push(m[0]);
    }
  }
  return hits;
}

function findCoercion(themeRaw: string, scriptRaw = ''): { coercive: boolean; reasons: string[] } {
  const theme = String(themeRaw || '').trim();
  const script = String(scriptRaw || '').trim();
  // 关系性质只看主题；只有主题为空时才退回剧本（避免 LLM 写“pinned/held down”把正常主题翻成 coercive）
  const src = theme || script;
  if (!src) return { coercive: false, reasons: [] };
  const reasons: string[] = [];
  const themeHasNegatedConsent = CONSENT_NEGATION_RE.test(src);
  CONSENT_NEGATION_RE.lastIndex = 0;
  const cleaned = stripConsentNegations(src);
  const hasConsent = !themeHasNegatedConsent && CONSENSUAL_PLAY_RE.test(cleaned);
  const severe = SEVERE_COERCION_RE.test(src);
  const restraint = RESTRAINT_COERCION_RE.test(src);
  if (themeHasNegatedConsent) reasons.push('consent_negated');
  if (severe) reasons.push('severe_coercion');
  if (restraint) reasons.push('restraint_coercion');
  if (hasConsent) reasons.push('explicit_consent');
  // 明确同意且没有重度暴力 => 自愿（含合意捆绑/调教/角色扮演）
  if (hasConsent && !severe) return { coercive: false, reasons };
  if (severe || restraint) return { coercive: true, reasons };
  // 无自愿词，但存在“胁迫/命令/羞辱/调教”等软线索：只认真正带胁迫意味的词，避免把普通亲密词误判
  if (/(?:命令她|服从我|听话|跪下|不许动|别动|威胁|恐吓|惩罚|调教|羞辱|骂她|扇|抽|鞭|冷暴力|关起来|不许出声|不让她走|别想跑)/i.test(src)) {
    reasons.push('soft_coercion');
    return { coercive: true, reasons };
  }
  return { coercive: false, reasons };
}

function parseExplicitMaleCount(theme: string): number | null {
  if (FFM_RE.test(theme)) return 1;
  const zhNums: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  const direct: NumericPair[] = [
    { re: /(\d+|一|两|二|三|四|五|六|七|八|九|十|多|几|数|双)\s*(?:个|名|位|人)?\s*(?:成年)?(?:男人|男性|男子|男生|男孩|男的|学长|男朋友|男友|老公|丈夫|男模|男伴|男宠|男奴|大叔|保安|司机|教练|医生|老板)/, },
    { re: /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|several|multiple|few)\s+(?:adult\s+)?(?:men|males|guys|boys)\b/i, },
  ];
  for (const { re } of direct) {
    const m = theme.match(re);
    if (m) {
      const raw = m[1];
      const n = /^\d+$/.test(raw) ? Number(raw) : zhNums[raw] ?? ({ one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 } as Record<string, number>)[raw.toLowerCase()];
      if (typeof n === 'number' && n > 0) return n;
    }
  }
  if (/群交|轮奸|轮辱|多人|群p|多p|3p|三人行|双插|轮到|轮流|gangbang|group|threesome/i.test(theme)) return 2;
  return null;
}

type NumericPair = { re: RegExp };

export function classifyH3Theme(
  theme: string,
  script = '',
  hasManFromScript = false,
  opts: H3ClassificationOptions = {},
): H3ThemeClassification {
  const rawTheme = String(theme || '').trim();
  const rawScript = String(script || '').trim();
  const themeText = rawTheme || rawScript;
  const reasons: string[] = [];

  const ffm = FFM_RE.test(themeText);
  const themeHasStrongMale = MALE_ACTOR_RE.test(themeText);
  const femaleOnly = FEMALE_ONLY_RE.test(themeText) || FEMALE_PAIR_HINT_RE.test(themeText);
  const femaleRoles = Array.from(new Set(themeText.match(FEMALE_ROLE_WORD_RE) || []));
  const twoWomen = WOMEN_COUNT_RE.test(themeText) || femaleRoles.length >= 2 || femaleOnly;
  const explicitSolo = SOLO_EXPLICIT_RE.test(themeText) || (MASTURBATE_PERSONAL_RE.test(themeText) && !themeHasStrongMale && !ffm) || (SOLO_RELEASE_RE.test(themeText) && !themeHasStrongMale && !twoWomen && !ffm && !/一起|同时|两人|互相|分享|轮/.test(themeText));
  const scriptMale = MALE_SCRIPT_RE.test(rawScript);
  if (ffm) reasons.push('ffm_single_male');
  if (themeHasStrongMale) reasons.push('theme_male_signal');
  if (femaleOnly || femaleRoles.length >= 2 || WOMEN_COUNT_RE.test(themeText)) reasons.push('female_pair_signal');
  if (explicitSolo) reasons.push('explicit_solo');
  if (scriptMale) reasons.push('script_male_signal');

  // 主题明确只有女性（女女/两个女人/女学生+女老师）且无强男线索 => 女女
  let femalePair = !themeHasStrongMale && twoWomen;
  // 外显男性标记：主题强男/FFM；其次仅当主题未明确单人、非女女时，接受“未点明性别的关系/性行为”所隐含的异性伴侣或 script 男性线索
  const themeImpliedMale = !themeHasStrongMale && !femalePair && !explicitSolo && (
    RELATIONAL_CUE_RE.test(themeText) ||
    SEVERE_COERCION_RE.test(themeText) ||
    RESTRAINT_COERCION_RE.test(themeText) ||
    GROUP_ACT_RE.test(themeText)
  );
  let hasMale = themeHasStrongMale || ffm || themeImpliedMale || (!themeHasStrongMale && !femalePair && !explicitSolo && (scriptMale || hasManFromScript));
  if (explicitSolo && !themeHasStrongMale && !ffm) {
    hasMale = false;
    femalePair = false;
    reasons.push('solo_override');
  }
  if (femalePair) {
    hasMale = false;
    reasons.push('lesbian_override');
  }
  if (!rawTheme && hasManFromScript && !hasMale) hasMale = true;

  // 明确女女 + 剧本里其实是男男？用户说严格按主题，主题冲突时主题优先；除非主题为空
  if (!rawTheme && !rawScript) {
    return {
      partner: 'solo', hasMale: false, multiMale: false, maleCount: 0, coercive: false, consent: 'consensual', framework: 'solo', reasons: ['empty_theme'],
    };
  }

  // ── 多男判定：严格以主题证据为主；主题为空才看 LLM 剧本 ──
  let multiEvidence: string[] = [];
  if (rawTheme) {
    multiEvidence = findMultiMaleEvidence(rawTheme);
  } else {
    multiEvidence = findMultiMaleEvidence(rawScript);
    if (multiEvidence.length === 0 && /\b(?:two|three|several|multiple|M[MF]{1,2}F|couple\s+of)\s+(?:adult\s+)?(?:men|males|guys|boyfriends?|partners?)\b/i.test(rawScript)) {
      multiEvidence = rawScript.match(/\b(?:two|three|several|multiple|M[MF]{1,2}F|couple\s+of)\s+(?:adult\s+)?(?:men|males|guys|boyfriends?|partners?)\b/gi) || [];
    }
  }
  let multiMale = false;
  if (hasMale && multiEvidence.length > 0) {
    multiMale = true;
    reasons.push('multi_evidence:' + multiEvidence.slice(0, 3).join('|'));
  }
  if (opts.forcedMultiMan && hasMale) {
    multiMale = true;
    reasons.push('forced_multi_man');
  }
  // “一男多女”/ 双女出现时，除非主题也明确多男（轮奸/群交/多男量词），不可多男
  if (ffm && multiEvidence.length === 0) multiMale = false;
  if (twoWomen && themeHasStrongMale && multiEvidence.length === 0) multiMale = false;

  const explicitCount = parseExplicitMaleCount(themeText);
  let maleCount = 0;
  let partner: H3PartnerKind;
  if (!hasMale) {
    partner = femalePair ? 'lesbian' : 'solo';
    maleCount = 0;
  } else if (multiMale) {
    partner = 'multi_male';
    maleCount = explicitCount && explicitCount >= 2 ? explicitCount : 2;
  } else {
    partner = 'single_male';
    maleCount = 1;
  }
  if (explicitSolo && !themeHasStrongMale) {
    // 单人关键词优先于 “没提男人的性行为” 推断（例如“独自在卧室自慰”）
    partner = 'solo';
    hasMale = false;
    multiMale = false;
    maleCount = 0;
  }
  if (femalePair) {
    partner = 'lesbian';
    hasMale = false;
    multiMale = false;
    maleCount = 0;
  }

  const coercion = findCoercion(rawTheme, rawScript);
  reasons.push(...coercion.reasons);

  const framework: H3FrameworkKind = partner === 'solo'
    ? 'solo'
    : partner === 'lesbian'
      ? 'lesbian'
      : coercion.coercive
        ? 'coercive'
        : 'consensual';

  return {
    partner,
    hasMale,
    multiMale,
    maleCount,
    coercive: coercion.coercive,
    consent: coercion.coercive ? 'coercive' : 'consensual',
    framework,
    reasons,
  };
}

export function describeH3Classification(c: H3ThemeClassification): string {
  const p: Record<H3PartnerKind, string> = {
    solo: '单人女性',
    lesbian: '双女（女女）',
    single_male: '一男一女',
    multi_male: '多男（轮换/群戏）',
  };
  return p[c.partner] + ' · ' + (c.coercive ? '强制/非自愿' : '自愿/正常') + (c.reasons.length ? ' [' + c.reasons.slice(0, 4).join(', ') + ']' : '');
}
