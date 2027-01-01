// =============================================================================
// 13 个源自 DMM 新作（2026-12-30 ~ 2027-01-01 入库）的剧情主题（theme_586 ~ theme_598）
//
// 数据来源：scripts/dmm/fetch.mjs → research/dmm/dmm-2027-01-01.json
//   - 原始条目的 id / title / actresses / genres / url 用于溯源（source 字段）
//   - 剧情简介按条目原文（descriptionRaw）改写为「情色互动 / 重度情色」剧本
//   - beat 全部手写，不复用旧模板（旧角色扮演主题的 beat 是批量模板，这里每条都按剧情重写）
//
// 约定（与 AGENTS.md §5 服装规则对齐）：
//   - 每件衣物带具体颜色+品类，全篇不换色、不新增大纲外衣物；脱衣后不回穿
//   - 插入 / 高潮镜头用中景或中全景，不做生殖器特写
//   - 强制类关键词（强暴/轮奸/下药/绑架/胁迫/强行/强迫/侵犯…）不出现在任何一条，
//     确保中等强度的 consensual 主题走 partner-positions / light-display / lesbian 分支，
//     不会误入 forced-narrative 编排
//   - beat15s = beat30s 的前 6 条；beat60s 与 beat30s 同画面（与库内多数主题一致）
//
// 译文：DMM_THEME_TRANSLATIONS 由种子自动汇总（title/description/scenario/每条 beat.prompt），
// 合并进 src/data/themeTranslations.json（scripts/dmm/merge-theme-translations.mjs）。
// =============================================================================
import type { ThemeBeat, ThemeEntry, ThemeSource } from './themeLibrary';

export type { ThemeSource };

export interface DmmThemeEntry extends ThemeEntry {
  /** 来源溯源（DMM 新作条目） */
  source: ThemeSource;
  /** 日文原题（DMM 原文，不译） */
  sourceTitle: string;
}

export interface DmmThemeSeed {
  id: string;
  title: string;
  titleEn: string;
  category: ThemeEntry['category'];
  intensity: ThemeEntry['intensity'];
  multiRef: boolean;
  description: string;
  descriptionEn: string;
  scenario: string;
  scenarioEn: string;
  japaneseKeywords: string[];
  /** [镜头描述, 中文提示词, 英文译文] × 9 */
  beats: [scene: string, prompt: string, promptEn: string][];
  source: ThemeSource;
}

function buildDmmTheme(seed: DmmThemeSeed): DmmThemeEntry {
  if (seed.beats.length !== 9) throw new Error(`${seed.id}: expected 9 beats, got ${seed.beats.length}`);
  const all: ThemeBeat[] = seed.beats.map(([scene, prompt], i) => ({ shotNumber: i + 1, scene, prompt }));
  return {
    id: seed.id,
    title: seed.title,
    category: seed.category,
    intensity: seed.intensity,
    multiRef: seed.multiRef,
    description: seed.description,
    scenario: seed.scenario,
    beat15s: all.slice(0, 6).map((b) => ({ ...b })),
    beat30s: all.map((b) => ({ ...b })),
    beat60s: all.map((b) => ({ ...b })),
    japaneseKeywords: seed.japaneseKeywords,
    source: seed.source,
    sourceTitle: seed.source.title,
    addedAt: '2027-01-01',
  };
}

// -----------------------------------------------------------------------------
// 种子数据
// -----------------------------------------------------------------------------
export const DMM_THEME_SEEDS: DmmThemeSeed[] = [
  // 586 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_586',
    title: '假扮男友的女上司',
    titleEn: 'The female boss who needed a fake boyfriend',
    category: '角色扮演',
    intensity: 'medium',
    multiRef: false,
    description: '情色互动：单身女上司请下属在周末家宴上假扮男友，父母热情留宿把两人安排进同一间客房，她卸下平日的强势，主动靠近了他',
    descriptionEn: 'Consensual roleplay: a single female boss asks her subordinate to pose as her boyfriend at a weekend family dinner; her parents warmly insist they stay overnight in the same guest room, and she drops her usual sternness and makes the first move',
    scenario: '写实电影风格，湖畔独栋别墅的客房与客厅，暖黄壁灯，红酒与家宴的余温，成年男女之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, guest room and living room of a lakeside villa, warm yellow wall lamps, the lingering warmth of a family dinner, consensual intimacy between two adults',
    japaneseKeywords: ['女上司', 'ドラマ', '痴女', '中出し'],
    source: {
      site: 'dmm',
      contentId: 'yuj00082',
      title: '「彼氏のフリしてくれない？」 親を安心させるために女上司の彼氏役をさせられた筈が、 気が付くと一緒のベッドで寝ていて、まさかセックスまでしちゃうなんて…。 白峰ミウ',
      url: 'https://video.dmm.co.jp/av/content/?id=yuj00082',
      deliveryDate: '2026-12-30',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿酒红色雪纺衬衫与黑色高腰西裤，站在湖畔别墅客房的落地镜前整理衣领，侧过脸望向身后的<Picture 2>，暖黄壁灯勾勒出柔和轮廓，写实电影质感', 'Full-body medium shot, <Picture 1> wearing a wine-red chiffon blouse and black high-waisted trousers, standing before the floor-length mirror of the lakeside villa guest room adjusting her collar, glancing sideways at <Picture 2> behind her, the warm yellow wall lamp tracing a soft silhouette, realistic cinematic texture'],
      ['中景·靠近', '中景镜头，<Picture 1>转身走近，伸手替<Picture 2>抚平衣领，又忽然拉住他的手腕，低声说在爸妈面前要记得牵手，耳根泛红，镜头缓缓推近两人之间暧昧的距离', 'Medium shot, <Picture 1> turns and walks closer, reaching out to smooth <Picture 2>\'s collar, then suddenly grips his wrist and whispers that they must hold hands in front of her parents, ears flushing red, the camera slowly closing in on the ambiguous distance between them'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>缓慢褪去上衣，露出光滑的肩颈与背部线条，<Picture 2>从身后贴近，双唇落在她的肩头轻轻亲吻', 'Close-up shot, <Picture 1> slowly takes off her top, revealing smooth shoulders, neck and the line of her back, <Picture 2> presses close from behind and plants soft kisses on her shoulder'],
      ['近景·前戏', '近景特写镜头，<Picture 1>跪坐在床沿，仰头含住<Picture 2>的阴茎，舌尖绕着龟头打转，抬眼向上望着他，眼神里带着平日少见的柔软', 'Close-up shot, <Picture 1> kneels at the edge of the bed and takes <Picture 2>\'s cock into her mouth, tongue circling the glans, looking up at him with a rare softness in her eyes'],
      ['中景·传教士', '中景镜头，<Picture 1>仰躺在床上，<Picture 2>俯身进入，双手撑在她身侧，<Picture 1>双腿缠上他的腰，仰头轻喘，指甲收紧抓住他的手臂', 'Medium shot, <Picture 1> lies on her back on the bed, <Picture 2> leans over and enters her with both hands braced beside her, <Picture 1> wraps her legs around his waist, tilting her head back with soft pants, nails digging into his arm'],
      ['中景·后入', '中景镜头，<Picture 1>被翻过身跪趴在床沿，<Picture 2>从身后扶住腰线进入，节奏由缓到快，<Picture 1>把脸埋进枕头里，低声泄出呻吟', 'Medium shot, <Picture 1> is turned over onto her knees at the edge of the bed, <Picture 2> holds her waist and enters from behind, the pace shifting from slow to fast, <Picture 1> buries her face in the pillow and lets out low moans'],
      ['中景·骑乘', '中景镜头，<Picture 1>跨坐在<Picture 2>身上，双手撑着他的胸口慢慢沉下腰，发丝垂落在脸侧，轻咬着唇俯视他的眼睛', 'Medium shot, <Picture 1> straddles <Picture 2>, hands pressed on his chest as she slowly sinks down, hair falling across her face, biting her lip as she looks down into his eyes'],
      ['中景·高潮', '中景镜头，<Picture 1>低着头与他额头相抵，呼吸越来越急，身体绷紧弓起，在高潮里颤抖着叫出声来', 'Medium shot, <Picture 1> rests her forehead against his, breath quickening, body tensing and arching, trembling and crying out as she climaxes'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，<Picture 1>软倒在他怀里，两人十指紧扣，床头的壁灯还亮着，<Picture 1>把脸埋进他的颈窝轻声笑', 'Medium shot, <Picture 2> comes inside <Picture 1>, <Picture 1> collapses softly into his arms, their fingers intertwined, the wall lamp still glowing as she buries her face in his neck with a quiet laugh'],
    ],
  },

  // 587 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_587',
    title: '运动内衣公司的前辈',
    titleEn: 'The senior from the sports bra company',
    category: '角色扮演',
    intensity: 'medium',
    multiRef: false,
    description: '情色互动：新人入职一家运动内衣公司，发现女员工都穿着自家内衣在办公室工作，尴尬的窘境被负责带教的前辈看在眼里，她笑着把他拉进样衣间',
    descriptionEn: 'Consensual roleplay: a new hire joins a sports bra company and discovers the female staff wear its products around the office; the senior assigned to mentor him notices his embarrassment and teasingly pulls him into the fitting room',
    scenario: '写实电影风格，明亮的运动内衣公司展厅与样衣间，整面墙的样衣货架，冷白灯光与落地镜，成年男女之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, bright showroom and fitting room of a sports bra company, walls lined with sample racks, cool white light and a full-length mirror, consensual intimacy between two adults',
    japaneseKeywords: ['騎乗位', 'フェラ', '中出し', 'オフィス'],
    source: {
      site: 'dmm',
      contentId: 'mida00914',
      title: '就職先のスポブラメーカーは女性社員が下着姿の世界 勃起する僕をバリキレボディの先輩いぶきさんが何度も鎮めてくれて幸ッ！ 葵いぶき',
      url: 'https://video.dmm.co.jp/av/content/?id=mida00914',
      deliveryDate: '2026-12-30',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿酒红色运动内衣与浅灰色高腰短裤，脚踩白色运动鞋，抱着一叠样衣走进明亮的公司展厅，回头朝<Picture 2>眨了眨眼', 'Full-body medium shot, <Picture 1> wearing a wine-red sports bra and light-grey high-waisted shorts with white sneakers, walking into the bright company showroom hugging a stack of sample garments, glancing back at <Picture 2> with a playful wink'],
      ['中景·靠近', '中景镜头，<Picture 1>拉着<Picture 2>闪进样衣间，反手带上门，把人按在墙边，仰起脸似笑非笑地盯着他，指尖点了点他的胸口', 'Medium shot, <Picture 1> pulls <Picture 2> into the fitting room, shuts the door behind them, pins him to the wall, looks up at him with a half-smile and taps his chest with a fingertip'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>自己动手解开运动内衣的搭扣，衣物滑落在地，紧实的肩背与腰腹在冷白灯光下泛着光泽，<Picture 2>的呼吸明显沉了几分', 'Close-up shot, <Picture 1> unclasps the sports bra herself, the garment slipping to the floor, her toned shoulders, back and waist glistening under the cool white light, <Picture 2>\'s breathing visibly deepening'],
      ['近景·前戏', '近景特写镜头，<Picture 1>蹲下身含住<Picture 2>的阴茎，抬眼看他，舌尖沿着龟头慢慢打转，手扶着他的大腿根部', 'Close-up shot, <Picture 1> crouches down and takes <Picture 2>\'s cock into her mouth, looking up at him, tongue slowly circling the glans, hand resting on his upper thigh'],
      ['中景·后入', '中景镜头，<Picture 1>扶着样衣间的矮凳弯腰，<Picture 2>从身后进入，双手扣住她的腰，镜子里映出两人的身影', 'Medium shot, <Picture 1> bends over the low stool in the fitting room, <Picture 2> enters from behind with both hands gripping her waist, their figures reflected in the mirror'],
      ['中景·仰靠', '中景镜头，<Picture 1>仰靠在软垫上，<Picture 2>跪在她腿间往前顶送，<Picture 1>的小腿绷紧搭在他的肩头，呻吟压得很低', 'Medium shot, <Picture 1> leans back against the soft mat, <Picture 2> kneels between her legs and thrusts forward, <Picture 1>\'s calves tense against his shoulders, her moans kept low'],
      ['中景·骑乘', '中景镜头，<Picture 1>主动翻身跨坐在<Picture 2>身上，扶着他的手臂起伏，额角渗出细汗，眼神里带着得意的挑逗', 'Medium shot, <Picture 1> takes the lead, straddling <Picture 2> and rising on his arms, fine sweat on her temples, her eyes carrying a smug teasing look'],
      ['中景·高潮', '中景镜头，<Picture 1>俯下身抱住他的肩膀，整个人绷紧颤抖，高潮来临的瞬间把呻吟咬进他的肩窝，<Picture 2>托着她的腰没有停下', 'Medium shot, <Picture 1> bends down and hugs his shoulders, her whole body tensing and trembling, muffling her cry into his shoulder as she climaxes, <Picture 2> holds her waist without stopping'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，<Picture 1>无力地伏在他身上喘气，门外的走廊传来脚步声，两人相视一笑', 'Medium shot, <Picture 2> comes inside <Picture 1>, <Picture 1> lies limp on top of him catching her breath, footsteps echo from the corridor outside, and the two exchange a smile'],
    ],
  },

  // 588 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_588',
    title: '末班车后的借宿',
    titleEn: 'Staying over after the last train',
    category: '角色扮演',
    intensity: 'medium',
    multiRef: false,
    description: '情色互动：居酒屋打工结束错过末班车，后辈邀前辈到自己独居的小房间借宿，宽松的家居服与拉伸时无防备的姿态，让两个人的关系越过了前辈与后辈的界线',
    descriptionEn: 'Consensual roleplay: after a late shift at the izakaya ends with the last train gone, the junior invites the senior to stay the night in her tiny apartment; loose loungewear and her unguarded posture while stretching push their relationship past senior and junior',
    scenario: '写实电影风格，深夜的小型单身公寓，暖色落地灯，窗外霓虹与窗帘缝隙，木地板与客厅垫子，成年男女之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, a small single apartment late at night, warm floor lamp, neon outside the window and through the curtain gap, wooden floor and a living-room mat, consensual intimacy between two adults',
    japaneseKeywords: ['ドラマ', 'キス・接吻', 'スレンダー', '中出し'],
    source: {
      site: 'dmm',
      contentId: 'cawb00093',
      title: '「ゴムなくなっちゃった…ここで止めちゃうの？」終電なくなり後輩バイト女子の部屋に…無防備すぎる部屋着とストレッチ姿に興奮した僕は彼女ともしたことない人生初中出し 一晩中モウレツにハメ狂った… 清野咲',
      url: 'https://video.dmm.co.jp/av/content/?id=cawb00093',
      deliveryDate: '2026-12-30',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿借来的灰白色宽大T恤和浅蓝色运动短裤，站在单身公寓狭窄的厨房里倒水，回头朝<Picture 2>抿嘴一笑，落地灯的光暖暖的', 'Full-body medium shot, <Picture 1> wearing an oversized grey-white T-shirt and light-blue athletic shorts, standing in the narrow kitchen of a small apartment pouring water, glancing back at <Picture 2> with a shy smile, the floor lamp casting warm light'],
      ['中景·靠近', '中景镜头，<Picture 1>在客厅地板铺开垫子做睡前拉伸，身体前倾，宽松的衣摆滑落露出腰线，<Picture 2>靠在墙边看得有些出神，她察觉后低下头脸红了', 'Medium shot, <Picture 1> spreads a mat on the living room floor for a bedtime stretch and leans forward, the loose hem slipping to reveal her waist, <Picture 2> leans against the wall staring, and she notices, lowering her blushing face'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>起身走到<Picture 2>面前，先是踮起脚在他唇上轻轻碰了一下，随后任由宽大的T恤被他缓缓褪去，露出纤细的肩背', 'Close-up shot, <Picture 1> walks up to <Picture 2>, first brushes a light kiss to his lips on tiptoe, then lets him slowly peel away the oversized T-shirt, revealing her slender shoulders and back'],
      ['近景·前戏', '近景特写镜头，<Picture 1>跪坐在床边，含住<Picture 2>的阴茎，脸颊被撑起一点弧度，她抬眼看他，眼神湿漉漉的带着认真', 'Close-up shot, <Picture 1> kneels at the bedside and takes <Picture 2>\'s cock into her mouth, one cheek slightly curved around it, looking up at him with glistening, earnest eyes'],
      ['中景·传教士', '中景镜头，<Picture 2>把<Picture 1>放倒在床边，俯身进入，<Picture 1>的手抓紧床单，腿自然地绕上床沿，仰起下巴轻喘', 'Medium shot, <Picture 2> lays <Picture 1> down at the edge of the bed and leans in to enter, <Picture 1> clutches the sheets, her legs resting naturally on the edge, chin lifted with soft pants'],
      ['中景·后入', '中景镜头，<Picture 1>背对着跪在床上，<Picture 2>从身后扶住腰线进去，窗帘缝隙外是深夜的霓虹，<Picture 1>的呻吟染上了哭腔', 'Medium shot, <Picture 1> kneels on the bed facing away, <Picture 2> holds her waist and pushes in from behind, neon lights glowing through the gap in the curtains, her moans tinged with sobs'],
      ['中景·骑乘', '中景镜头，<Picture 1>转过身骑坐在<Picture 2>怀里，两人面对面抱在一起，额头贴着额头随着她的节奏起伏', 'Medium shot, <Picture 1> turns around and sits in <Picture 2>\'s lap, the two embracing face to face, foreheads touching as they rise and fall to her rhythm'],
      ['中景·高潮', '中景镜头，<Picture 1>浑身发抖地弓起背，指甲陷进他的肩膀，高潮时几乎叫出声，连忙咬住他的衣领', 'Medium shot, <Picture 1> shudders and arches her back, nails sinking into his shoulders, nearly crying out at climax before biting down on his collar'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，<Picture 1>趴在他胸口慢慢平复呼吸，喃喃说末班车错过得真值，<Picture 2>低笑出声', 'Medium shot, <Picture 2> comes inside <Picture 1>, <Picture 1> lies on his chest catching her breath and murmurs that missing the last train was worth it, <Picture 2> lets out a low laugh'],
    ],
  },

  // 589 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_589',
    title: '黑丝空姐的航班之后',
    titleEn: 'The flight attendant after the flight',
    category: '角色扮演',
    intensity: 'medium',
    multiRef: false,
    description: '情色互动：航班落地后的酒店房间，空姐脱下高跟鞋，仍裹着黑色连裤袜的双腿与双足挑起挑逗，随后两人一路滚到床上，直到天亮前的最后一班跑道灯熄灭',
    descriptionEn: 'Consensual roleplay: in a hotel room after the flight lands, the flight attendant kicks off her heels and uses her legs and feet wrapped in black pantyhose to tease him; the two then tumble onto the bed and stay tangled until the last runway light before dawn goes out',
    scenario: '写实电影风格，高层酒店客房，落地窗外机场夜景与跑道灯光，暖色台灯，白色床品，成年男女之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, a high-floor hotel room, airport night view and runway lights beyond the floor-to-ceiling window, warm bedside lamp, white bedding, consensual intimacy between two adults',
    japaneseKeywords: ['パンスト・タイツ', 'スチュワーデス', '巨乳', '中出し'],
    source: {
      site: 'dmm',
      contentId: 'dsam00038',
      title: '美脚パンストフェティシズム フライト帰りCAの汗だくムレムレ黒ストッキング挑発に乗せられて痴女踏みフルコースでイカされまくった。',
      url: 'https://video.dmm.co.jp/av/content/?id=dsam00038',
      deliveryDate: '2026-12-30',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿藏蓝色空姐制服套裙和白色衬衫，双腿裹着黑色连裤袜，拖着行李箱走进高层酒店的客房，脱下高跟鞋，回眸望向身后的<Picture 2>，窗外是机场的夜景', 'Full-body medium shot, <Picture 1> wearing a navy flight attendant uniform skirt suit and white blouse, legs wrapped in black pantyhose, dragging her suitcase into a high-floor hotel room, stepping out of her high heels and looking back at <Picture 2> behind her, the airport night view outside the window'],
      ['中景·靠近', '中景镜头，<Picture 1>坐在床沿，抬起裹着丝袜的脚轻轻抵在<Picture 2>的胸口，沿着腿线缓缓向上摩挲，指尖勾了勾他的领口，眼里带着若有若无的笑', 'Medium shot, <Picture 1> sits on the edge of the bed, lifts one stockinged foot to press lightly against <Picture 2>\'s chest, strokes slowly upward along his leg line, fingertips hooking his collar with a faint knowing smile'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>解开制服套裙的纽扣，衣物一件件落到地毯上，丝绸与蕾丝沿着皮肤滑下，暖色台灯在她身上落下琥珀色的光', 'Close-up shot, <Picture 1> unbuttons the uniform jacket, the garments falling one by one to the carpet, satin and lace sliding over her skin, the warm bedside lamp casting amber light over her body'],
      ['近景·前戏', '近景特写镜头，<Picture 1>跪在地毯上含住<Picture 2>的阴茎，舌尖灵活地绕着龟头舔弄，抬眼时嘴角还挂着一点笑', 'Close-up shot, <Picture 1> kneels on the carpet and takes <Picture 2>\'s cock into her mouth, tongue deftly teasing the glans, a hint of a smile at the corner of her lips as she looks up'],
      ['中景·传教士', '中景镜头，<Picture 1>躺在柔软的床铺上，<Picture 2>俯身进入，双手撑在她肩侧，<Picture 1>仰起脖颈，长发散在枕头上', 'Medium shot, <Picture 1> lies on the soft bedding, <Picture 2> leans over and enters her with hands braced by her shoulders, <Picture 1> tilts her neck back, long hair spread over the pillow'],
      ['中景·后入', '中景镜头，<Picture 1>翻过身跪在床边，<Picture 2>从身后进入，手掌握住她的腰，落地窗倒映着房间里纠缠的身影', 'Medium shot, <Picture 1> turns over onto her knees at the edge of the bed, <Picture 2> enters from behind with a hand on her waist, the floor-to-ceiling window reflecting their entwined figures'],
      ['中景·骑乘', '中景镜头，<Picture 1>跨坐在<Picture 2>身上，双手按着他的胸膛慢慢起伏，黑色长发垂落下来扫过他的脸，她低头用唇去追他的眼睛', 'Medium shot, <Picture 1> straddles <Picture 2>, hands pressing on his chest as she rises and falls, long black hair trailing across his face as she lowers her lips to chase his eyes'],
      ['中景·高潮', '中景镜头，<Picture 1>的身体绷成一道弧线，腿根微微发抖，高潮时仰头叫出声来，<Picture 2>扣住她的腰继续顶送', 'Medium shot, <Picture 1>\'s body draws into an arc, thighs trembling slightly, she cries out tilting her head back at climax while <Picture 2> grips her waist and keeps thrusting'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，<Picture 1>伏在他身上轻轻喘气，窗外的跑道灯一明一灭', 'Medium shot, <Picture 2> comes inside <Picture 1>, <Picture 1> lies on top of him breathing softly, the runway lights outside the window blinking on and off'],
    ],
  },

  // 590 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_590',
    title: '白衣女医的特别触诊',
    titleEn: 'The lady doctor in white and her special examination',
    category: '角色扮演',
    intensity: 'medium',
    multiRef: false,
    description: '情色互动：年轻男子因难以启齿的困扰走进泌尿科诊室，女医生拉上隔帘、戴上手套，在检查床前为他做细致的触诊，随后两个人越过了医生的职业界限',
    descriptionEn: 'Consensual roleplay: a young man visits a urology clinic with an awkward complaint; the lady doctor draws the curtain, puts on gloves and performs a careful examination by the bed, and the two then cross the line of professional boundaries',
    scenario: '写实电影风格，干净的泌尿科诊室，白色检查床与淡绿色隔帘，冷白灯光，听诊器与病历夹，成年男女之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, a clean urology clinic room, white examination bed and pale green curtain, cool white light, stethoscope and medical chart, consensual intimacy between two adults',
    japaneseKeywords: ['女医', '看護婦・ナース', '手コキ', 'フェラ'],
    source: {
      site: 'dmm',
      contentId: 'parathd04620',
      title: '美人と評判の泌尿器科・女医にギン勃ちチンポを見せつけてSEXできるのか？（14）',
      url: 'https://video.dmm.co.jp/av/content/?id=parathd04620',
      deliveryDate: '2027-01-01',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿白色长款医生袍，里面是浅蓝色衬衫与黑色包臀裙，颈间挂着听诊器，站在泌尿科诊室的洗手池前，从镜中看向拘谨的<Picture 2>', 'Full-body medium shot, <Picture 1> wearing a long white doctor\'s coat over a light-blue blouse and black pencil skirt, a stethoscope around her neck, standing at the sink of a urology clinic, looking at the nervous <Picture 2> through the mirror'],
      ['中景·靠近', '中景镜头，<Picture 1>拉上淡绿色隔帘，让<Picture 2>坐到检查床边，戴上手套俯身靠近，指尖隔着空气描摹他的轮廓，抬眼问他要不要继续', 'Medium shot, <Picture 1> draws the pale green curtain, has <Picture 2> sit on the examination bed, leans close wearing gloves, tracing his outline through the air with a fingertip, looking up to ask if he wants to continue'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>一颗颗解开医生袍的纽扣，白袍滑落到手肘，露出里面被衬衫勾勒出的曲线，<Picture 2>伸手替她解开领口的第一粒扣子', 'Close-up shot, <Picture 1> undoes the buttons of her coat one by one, the white coat sliding down to her elbows, revealing the curves outlined by her blouse, <Picture 2> reaches to undo the first button at her collar'],
      ['近景·前戏', '近景特写镜头，<Picture 1>摘掉手套，俯身在<Picture 2>腿间低头含住他的阴茎，舌尖绕着龟头打转，抬眼观察他的反应，神情专注又带着笑意', 'Close-up shot, <Picture 1> removes her gloves, bends down between <Picture 2>\'s legs and takes his cock into her mouth, tongue circling the glans, glancing up to watch his reaction with a focused yet amused expression'],
      ['中景·检查床', '中景镜头，<Picture 1>被<Picture 2>抱上检查床，白袍散在身侧，<Picture 2>俯身进入，<Picture 1>仰起头轻呼气，双脚踩在他的腰侧', 'Medium shot, <Picture 1> is lifted onto the examination bed by <Picture 2>, the white coat spread at her side, <Picture 2> leans in to enter, <Picture 1> exhales softly with her head tilted back, feet resting on either side of his waist'],
      ['中景·后入', '中景镜头，<Picture 1>扶着检查床的边缘跪好，<Picture 2>从身后进入，诊室的冷白灯光照在两人身上，帘子随风轻轻晃动', 'Medium shot, <Picture 1> kneels holding the edge of the examination bed, <Picture 2> enters from behind, the cool white light of the clinic shining on them, the curtain swaying gently'],
      ['中景·骑乘', '中景镜头，<Picture 1>重新跨坐到<Picture 2>身上，一只手撑着他的胸口，一只手撩开额前碎发，慢慢沉下腰，节奏由她掌控', 'Medium shot, <Picture 1> straddles <Picture 2>, one hand braced on his chest, the other brushing her bangs aside, slowly sinking down, setting the rhythm herself'],
      ['中景·高潮', '中景镜头，<Picture 1>俯身抱紧<Picture 2>，在他耳边低低地喘息，身体一阵阵痉挛着攀上高潮，指尖陷进他的背', 'Medium shot, <Picture 1> bends to hold <Picture 2> close, panting low by his ear, body twitching in waves as she climbs to climax, fingertips sinking into his back'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，<Picture 1>靠着他的肩膀缓了好一会儿，才伸手去够桌边的病历本，轻笑着说不必记录了', 'Medium shot, <Picture 2> comes inside <Picture 1>, <Picture 1> leans on his shoulder to catch her breath for a while before reaching for the chart on the desk, laughing softly that there is no need to write it down'],
    ],
  },

  // 591 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_591',
    title: '露天温泉的纯爱假期',
    titleEn: 'A pure-love holiday at the open-air hot spring',
    category: '户外野战',
    intensity: 'medium',
    multiRef: false,
    description: '情色互动：两人的第一次温泉旅行，换上浴衣在旅馆庭院散步，夜里露天温泉的水汽中她主动靠过来，温热的水面与竹叶声里，假期只剩彼此',
    descriptionEn: 'Consensual roleplay: on their first hot spring trip together they stroll the inn garden in yukata; at night, amid the steam of the open-air bath, she leans in on her own, and with warm water and rustling bamboo the holiday leaves only the two of them',
    scenario: '写实电影风格，山间温泉旅馆的露天石池，竹篱与灯笼，夜晚水汽氤氲，月光落在水面，浴衣与木屐，成年男女之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, open-air stone bath of a mountain hot spring inn, bamboo fence and lanterns, mist drifting at night, moonlight on the water, yukata and wooden sandals, consensual intimacy between two adults',
    japaneseKeywords: ['温泉', '和服・浴衣', 'キス・接吻', '中出し'],
    source: {
      site: 'dmm',
      contentId: 'mida00913',
      title: '素人童貞の僕に初めて最高の彼女ができたのでラブラブでハメ狂うお泊まり温泉純愛旅行 井上もも',
      url: 'https://video.dmm.co.jp/av/content/?id=mida00913',
      deliveryDate: '2026-12-30',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿白底浅蓝花纹浴衣，腰间系着珊瑚粉色腰带，站在山间温泉旅馆的竹篱灯笼下，双手拢着发髻，侧头朝<Picture 2>微笑，夜色里水汽氤氲', 'Full-body medium shot, <Picture 1> wearing a white yukata with light-blue floral patterns and a coral-pink sash, standing under the bamboo fence and lanterns of a mountain hot spring inn, hands tidying her hair bun, tilting her head at <Picture 2> with a smile, mist drifting through the night'],
      ['中景·靠近', '中景镜头，露天石池中热气升腾，<Picture 1>靠在池边，湿漉漉的发丝贴在脸侧，仰头与<Picture 2>接吻，月亮映在水面上', 'Medium shot, steam rising from the open-air stone pool, <Picture 1> leans against the edge, damp hair clinging to her cheek, tilting her head up to kiss <Picture 2>, the moon reflected on the water'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>的浴衣被水浸透贴着身体，<Picture 2>替她一点点褪去，露出水汽里泛着粉色的肌肤，她轻轻打了一个颤', 'Close-up shot, <Picture 1>\'s yukata is soaked and clings to her body, <Picture 2> peels it off bit by bit, revealing skin flushed pink in the steam, she shivers lightly'],
      ['近景·前戏', '近景特写镜头，<Picture 1>坐在池边的石阶上，含住<Picture 2>的阴茎，舌尖绕着龟头舔弄，抬眼看着他，脸颊被热水熏得通红', 'Close-up shot, <Picture 1> sits on the stone steps by the pool and takes <Picture 2>\'s cock into her mouth, tongue circling the glans, looking up at him, cheeks flushed red from the hot water'],
      ['中景·池边后入', '中景镜头，<Picture 1>伏在池边的青石上，<Picture 2>从身后进入，温热的水随着动作一圈圈荡开，竹篱外是沙沙的竹叶声', 'Medium shot, <Picture 1> leans over the dark stone at the edge of the pool, <Picture 2> enters from behind, warm water rippling outward with each motion, bamboo leaves rustling beyond the fence'],
      ['中景·池边面对面', '中景镜头，<Picture 2>把<Picture 1>抱坐到池边，面对面挺入，<Picture 1>搂着他的脖子，湿发垂落在胸前，忍不住叫出声', 'Medium shot, <Picture 2> lifts <Picture 1> onto the pool edge and enters her face to face, <Picture 1> clings to his neck, damp hair falling over her chest, unable to hold back her cries'],
      ['中景·水中骑坐', '中景镜头，<Picture 1>在水中转过身，双臂搭着池沿骑坐上去，<Picture 2>从身后覆上来吻她的耳垂，水面起伏得越来越急', 'Medium shot, <Picture 1> turns in the water, arms resting on the pool rim as she rides him, <Picture 2> leans over from behind to kiss her ear, the water\'s surface rising and falling faster and faster'],
      ['中景·高潮', '中景镜头，<Picture 1>仰起头靠在<Picture 2>的肩窝，身体绷紧发颤，高潮时脚趾蜷起，水面上荡开一圈细密波纹', 'Medium shot, <Picture 1> tilts her head back into <Picture 2>\'s shoulder, body tensing and trembling, toes curling at climax, fine ripples spreading across the water'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，温热的液体顺着腿侧混进池水中，<Picture 1>软软地靠进他的怀里，夜风拂过灯笼', 'Medium shot, <Picture 2> comes inside <Picture 1>, warm fluid trailing along her thigh and mixing into the pool, <Picture 1> melts softly into his arms as the night breeze brushes past the lanterns'],
    ],
  },

  // 592 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_592',
    title: '夏日泳池与篝火',
    titleEn: 'Summer pool and bonfire',
    category: '户外野战',
    intensity: 'medium',
    multiRef: false,
    description: '情色互动：夏日假期，午后在度假别墅的室外泳池嬉水，傍晚在池边躺椅上晒太阳，夜里远处篝火刚刚点起，暑气里的接触一发不可收拾',
    descriptionEn: 'Consensual roleplay: a summer holiday spent splashing in a holiday villa\'s outdoor pool in the afternoon, sunbathing on loungers by the pool in the evening, and as a bonfire is lit in the distance at night, the heat of the day ignites touches that cannot be stopped',
    scenario: '写实电影风格，度假别墅的室外泳池与躺椅，午后强烈阳光，水面光斑，远处草地与夜色篝火，蝉鸣，成年男女之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, outdoor pool and loungers of a holiday villa, intense afternoon sunlight, dappled light on the water, distant lawn and a night bonfire, cicadas chirping, consensual intimacy between two adults',
    japaneseKeywords: ['和服・浴衣', 'フェラ', '中出し', 'オナニー'],
    source: {
      site: 'dmm',
      contentId: 'sqte00750',
      title: '休日に彼女と。チンチンと戯れる無邪気美少女と中出し旅行 花守夏歩',
      url: 'https://video.dmm.co.jp/av/content/?id=sqte00750',
      deliveryDate: '2026-12-31',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿黑色比基尼泳装，扶着度假别墅的室外泳池扶梯从水中起身，水珠顺着皮肤滑落，回头朝<Picture 2>泼了一捧水，午后阳光明晃晃的', 'Full-body medium shot, <Picture 1> wearing a black bikini swimsuit, climbing out of the outdoor pool of a holiday villa by the ladder, water dripping down her skin, flicking a handful of water back at <Picture 2>, the afternoon sun bright overhead'],
      ['中景·靠近', '中景镜头，泳池边的躺椅上，<Picture 1>仰靠着，<Picture 2>俯身替她擦干后背，毛巾滑过腰线，两人靠得很近，<Picture 1>仰起脸吻了他一下', 'Medium shot, on a lounger by the pool, <Picture 1> leans back as <Picture 2> bends to dry her back, the towel gliding over her waist, the two very close, <Picture 1> tilts her face up and steals a kiss'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>自己松开颈后的系带，比基尼滑落下来，阳光把她的肩头镀上一层金色，<Picture 2>的掌心覆上去', 'Close-up shot, <Picture 1> unties the string behind her neck herself, the bikini slipping away, sunlight gilding her shoulders, <Picture 2>\'s palm covers her skin'],
      ['近景·前戏', '近景特写镜头，<Picture 1>跪在躺椅边含住<Picture 2>的阴茎，舌尖绕着龟头打转，抬眼看他，湿发贴在额角，唇角微微上扬', 'Close-up shot, <Picture 1> kneels beside the lounger and takes <Picture 2>\'s cock into her mouth, tongue circling the glans, looking up at him, wet hair stuck to her temple, lips turned up slightly'],
      ['中景·躺椅后入', '中景镜头，<Picture 1>趴在泳池边的躺椅上，<Picture 2>从身后进入，池水映着晃动的光斑，<Picture 1>抓紧椅面，脚背绷得笔直', 'Medium shot, <Picture 1> lies on her stomach on the poolside lounger, <Picture 2> enters from behind, dappled light dancing on the water, <Picture 1> grips the surface, insteps stretched taut'],
      ['中景·池边面对面', '中景镜头，<Picture 2>把<Picture 1>抱到池边坐着，分开她的腿进入，<Picture 1>双手向后撑着池沿，仰起脖颈，脚踝被水花沾湿', 'Medium shot, <Picture 2> lifts <Picture 1> to sit at the edge of the pool and enters her with her legs apart, <Picture 1> braces both hands behind her on the pool rim, neck arched back, ankles speckled with splashes'],
      ['中景·骑乘', '中景镜头，<Picture 1>转身跨坐在<Picture 2>腿上进行，双手撑着他的肩膀，长发被风吹乱，蝉鸣从远处的树梢传来', 'Medium shot, <Picture 1> turns to straddle <Picture 2>, hands braced on his shoulders, long hair tousled by the wind, cicadas chirping from the treetops in the distance'],
      ['中景·高潮', '中景镜头，<Picture 1>闷声叫出来，腰背弓起又落下，高潮的余韵让她忍不住发抖，<Picture 2>托着她的臀继续顶送', 'Medium shot, <Picture 1> cries out, back arching and falling, the aftershocks leaving her trembling, <Picture 2> holds her hips and keeps thrusting'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，<Picture 1>伏在他肩头喘着气，远处篝火刚刚点起来，天边还有最后一抹橘红', 'Medium shot, <Picture 2> comes inside <Picture 1>, <Picture 1> leans on his shoulder panting, the bonfire just lit in the distance, one last stroke of orange on the horizon'],
    ],
  },

  // 593 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_593',
    title: '海岸公路的车中泊',
    titleEn: 'Car camping along the coastal highway',
    category: '户外野战',
    intensity: 'medium',
    multiRef: false,
    description: '情色互动：开着爱车沿海岸公路一路向北，夜里把车停在海边观景台，放倒座椅铺好毯子，在狭窄温暖的车厢里相互依偎，海潮声里一夜无眠',
    descriptionEn: 'Consensual roleplay: driving north along the coastal highway in his beloved car, they park at a seaside viewpoint at night, recline the seats and spread a blanket, cuddling in the small warm cabin, sleepless through the night to the sound of the tide',
    scenario: '写实电影风格，海边观景台的夜间停车区，车窗外墨色海面与远处灯塔，车顶氛围灯，狭小的车内空间与格纹毯子，成年男女之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, a night parking area at a seaside viewpoint, dark ocean and a distant lighthouse beyond the windows, ambient roof lights, the cramped cabin and a plaid blanket, consensual intimacy between two adults',
    japaneseKeywords: ['カーセックス', '野外・露出', 'フェラ', '中出し'],
    source: {
      site: 'dmm',
      contentId: 'npjs00301',
      title: '狭い愛車で密着汗ダクご当地ナマハメ日本一周車中泊Y●uTu●e',
      url: 'https://video.dmm.co.jp/av/content/?id=npjs00301',
      deliveryDate: '2026-12-30',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿白色宽领针织衫和深蓝色牛仔短裙，坐在驾驶座上，把车停在海边的观景台，车窗外是墨色的海与远处灯塔的光，她转头望向副驾的<Picture 2>', 'Full-body medium shot, <Picture 1> wearing a white wide-neck knit top and a dark-blue denim mini skirt, sitting in the driver\'s seat with the car parked at a seaside viewpoint, dark ocean and a distant lighthouse outside the window, turning to look at <Picture 2> in the passenger seat'],
      ['中景·靠近', '中景镜头，<Picture 1>放倒座椅，把格纹毯子铺开，侧过身钻进<Picture 2>怀里，车厢里的氛围灯映着两人的脸，她仰头索吻，车外海浪一阵阵拍上岸', 'Medium shot, <Picture 1> reclines the seat and spreads a plaid blanket, turning to nestle into <Picture 2>\'s arms, ambient lights inside the car glowing on their faces, she lifts her chin asking for a kiss as waves lap the shore outside'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>在狭小温暖的车厢里褪去针织衫，露出肩背，<Picture 2>的吻从她的脖颈一路落到肩头', 'Close-up shot, <Picture 1> strips off the knit top in the small warm cabin, shoulders and back bared, <Picture 2>\'s kisses travel from her neck down to her shoulder'],
      ['近景·前戏', '近景特写镜头，<Picture 1>伏在<Picture 2>腿上，低头含住他的阴茎，舌尖绕着龟头慢慢打转，抬眼在昏暗的光里看他', 'Close-up shot, <Picture 1> bends over <Picture 2>\'s lap and takes his cock into her mouth, tongue circling the glans slowly, looking up at him in the dim light'],
      ['中景·放倒座椅', '中景镜头，<Picture 1>半躺在放倒的座椅上，<Picture 2>俯身进入，车窗蒙上一层薄薄的水汽，随着节奏轻轻震颤', 'Medium shot, <Picture 1> half-lies on the reclined seat, <Picture 2> leans over and enters, the car windows misting over, trembling gently with the rhythm'],
      ['中景·后入', '中景镜头，<Picture 1>跪趴在座椅上，<Picture 2>从身后进入，车顶的氛围灯落在她弓起的腰背上，<Picture 1>把呻吟埋进毯子里', 'Medium shot, <Picture 1> kneels on all fours on the seat, <Picture 2> enters from behind, the ambient light falling on her arched back, <Picture 1> buries her moans in the blanket'],
      ['中景·骑乘', '中景镜头，<Picture 1>跨坐在<Picture 2>身上，双手按着车门，慢慢抬起又沉下腰，车外灯塔的光恰好扫过车窗', 'Medium shot, <Picture 1> straddles <Picture 2>, hands pressed against the car door, slowly lifting and sinking, the lighthouse beam sweeping across the windows at that moment'],
      ['中景·高潮', '中景镜头，<Picture 1>低下头抵着他的额头，身体绷紧颤抖着高潮流泻而出，指尖陷进他的肩，呼吸乱成一片', 'Medium shot, <Picture 1> lowers her head against his forehead, body tensing and trembling as climax sweeps through her, fingertips sinking into his shoulder, breaths ragged'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，<Picture 1>软软趴在他胸口，喘着气笑说下次还要这样开到天亮', 'Medium shot, <Picture 2> comes inside <Picture 1>, <Picture 1> slumps onto his chest, panting and laughing that next time they should drive like this until dawn'],
    ],
  },

  // 594 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_594',
    title: '温泉旅馆的仰慕者们',
    titleEn: 'The admirers at the hot spring inn',
    category: '多人派对',
    intensity: 'medium',
    multiRef: true,
    description: '情色互动：她答应了兼职后辈们的一日温泉旅行邀请，一群年轻的仰慕者围在她身边，从混浴池到池边石阶，一夜之间所有的仰慕都化作了亲密的陪伴，她成了被所有人珍视的中心',
    descriptionEn: 'Consensual roleplay: she accepts her part-time juniors\' invitation to a one-night hot spring trip; a group of young admirers gathers around her, from the mixed bath to the stone steps at the pool\'s edge, and overnight all their admiration turns into intimate company, with her at the center of everyone\'s devotion',
    scenario: '写实电影风格，山间温泉旅馆的混浴露天池与石阶，暖黄灯笼，水汽氤氲，木桶与酒杯，一名成年女性与几名成年男性之间情愿的多人亲密互动',
    scenarioEn: 'Realistic cinematic style, the mixed open-air bath and stone steps of a mountain hot spring inn, warm yellow lanterns, thick steam, wooden pails and sake cups, consensual multi-person intimacy between one adult woman and several adult men',
    japaneseKeywords: ['温泉', '妄想族', '野外・露出', '中出し'],
    source: {
      site: 'dmm',
      contentId: 'fjin00179',
      title: '僕たちみんなガチ恋勢 息子ほど年の離れたバ先男子達と1泊2日の温泉旅行で全肯定シェアハピSEX 九井スナオ',
      url: 'https://video.dmm.co.jp/av/content/?id=fjin00179',
      deliveryDate: '2026-12-31',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿米白色浴衣，腰间系着橙色腰带，站在温泉旅馆的混浴池边，水汽漫过膝头，她笑着朝池中的<Picture 2>招手', 'Full-body medium shot, <Picture 1> wearing a cream-white yukata with an orange sash, standing at the edge of a mixed open-air pool at a mountain hot spring inn, steam swirling around her knees, smiling and waving toward <Picture 2> in the pool'],
      ['中景·靠近', '中景镜头，混浴池的热气里，<Picture 1>靠在池边的岩石上，<Picture 2>从身后贴近，在她耳边低声说着话，水下的手扶住她的腰', 'Medium shot, amid the steam of the mixed pool, <Picture 1> leans against the rocks by the edge, <Picture 2> presses close from behind whispering in her ear, a hand under the water resting on her waist'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>被围在池边，浴衣早已湿透，<Picture 2>替她褪下衣物，另外的人举着酒杯在旁笑看，<Picture 1>脸颊通红', 'Close-up shot, <Picture 1> is surrounded at the pool edge, her yukata already soaked, <Picture 2> peels the garment away while others watch with raised glasses and laughter, <Picture 1>\'s cheeks flushing red'],
      ['近景·前戏', '近景特写镜头，<Picture 1>坐在池边的石阶上含住<Picture 2>的阴茎，舌尖绕着龟头舔弄，另一人的手从身后抚上她的肩', 'Close-up shot, <Picture 1> sits on the stone steps by the pool and takes <Picture 2>\'s cock into her mouth, tongue teasing the glans, another\'s hand stroking her shoulder from behind'],
      ['中景·池边后入', '中景镜头，<Picture 1>趴在池边，<Picture 2>从身后挺入，水面荡开层层波纹，<Picture 1>仰起脖颈发出黏腻的呻吟', 'Medium shot, <Picture 1> bends over the pool edge, <Picture 2> pushes in from behind, ripples spreading across the water, <Picture 1> tilts her neck back with syrupy moans'],
      ['中景·池沿面对面', '中景镜头，<Picture 1>被抱坐在池沿，面对面被<Picture 2>托着腰进出，湿发贴在锁骨上，她忍不住勾住他的脖颈', 'Medium shot, <Picture 1> sits on the pool rim facing <Picture 2>, held at the waist as he thrusts in, wet hair stuck to her collarbone, she can\'t help wrapping her arms around his neck'],
      ['中景·骑乘', '中景镜头，<Picture 1>跨坐在<Picture 2>身上起伏，周遭的目光让她更加兴奋，水汽里她的呼吸越来越急', 'Medium shot, <Picture 1> rides <Picture 2>, the gazes around them making her even more excited, her breath quickening in the steam'],
      ['中景·高潮', '中景镜头，<Picture 1>浑身一颤，高潮来得又急又猛，仰起头靠着旁人的肩，胸口剧烈起伏', 'Medium shot, <Picture 1> shudders all over, climax hitting swift and hard, tilts her head back against someone\'s shoulder, chest heaving violently'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，<Picture 1>软倒在池边，脸颊潮红，周围响起压低的笑声与碰杯声', 'Medium shot, <Picture 2> comes inside <Picture 1>, <Picture 1> slumps at the pool edge with flushed cheeks, low laughter and clinking glasses around her'],
    ],
  },

  // 595 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_595',
    title: '潮吹对决之夜',
    titleEn: 'Night of the squirting duel',
    category: '女同情欲',
    intensity: 'medium',
    multiRef: true,
    description: '情色互动：两位成年女性在酒店套房里打赌，看谁能让对方先一步失守，从挑逗的赌约开始，轻吻、舌吻与互相舔弄一路升级，最后两个人一起攀上顶峰，输赢已经不重要',
    descriptionEn: 'Consensual intimacy between two adult women in a hotel suite: they make a bet on who can make the other lose control first, starting from a teasing wager that escalates through kisses, tongue kisses and licking each other, and finally both climb to the peak together, the winner no longer mattering',
    scenario: '写实电影风格，酒店套房卧室，暖色壁灯，白色床品，落地窗外城市夜色，两位成年女性之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, hotel suite bedroom, warm wall lamps, white bedding, city night beyond the floor-to-ceiling window, consensual intimacy between two adult women',
    japaneseKeywords: ['レズビアン', 'レズキス', '潮吹き', '美少女'],
    source: {
      site: 'dmm',
      contentId: 'dvmm00479',
      title: '【4K】絶頂！イキ潮レズバトル！「私のテクの方が上手でしょ？」相手の女汁を搾り尽くすセクテク競い合いキャットファイト',
      url: 'https://video.dmm.co.jp/av/content/?id=dvmm00479',
      deliveryDate: '2026-12-30',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿黑色蕾丝吊带睡裙，站在酒店套房卧室的落地窗前，<Picture 2>身穿酒红色丝质睡袍从身后走近，低头在她耳边说了一句挑衅的赌约', 'Full-body medium shot, <Picture 1> wearing a black lace slip nightgown stands before the floor-to-ceiling window of a hotel suite bedroom, <Picture 2> in a wine-red silk robe approaches from behind and murmurs a teasing bet in her ear'],
      ['中景·靠近', '中景镜头，两人面对面跪坐在白色床单上，<Picture 2>抬手勾起<Picture 1>的下巴轻吻，<Picture 1>不甘示弱地回吻', 'Medium shot, the two kneel face to face on the white bedsheet, <Picture 2> lifts <Picture 1>\'s chin with a finger and kisses her softly, <Picture 1> kisses back with competitive fire'],
      ['近景·脱衣', '近景特写镜头，<Picture 2>轻轻褪去<Picture 1>的睡裙肩带，两人相对而卧，亲吻脖颈与锁骨，呼吸渐乱', 'Close-up shot, <Picture 2> gently slips the nightgown strap from <Picture 1>\'s shoulder, the two lie facing each other, kissing necks and collarbones, breathing growing ragged'],
      ['近景·前戏', '中景镜头，<Picture 2>低头含住<Picture 1>的乳头，指尖沿着腰线滑入双腿之间，<Picture 1>仰起脖颈轻轻发颤', 'Medium shot, <Picture 2> bends down and takes <Picture 1>\'s nipple into her mouth, fingertips sliding along her waist into the space between her legs, <Picture 1> arches her neck with a shiver'],
      ['中景·舔弄', '中景镜头，<Picture 2>俯在<Picture 1>双腿之间，舌尖贴着阴蒂打转，<Picture 1>的腿不自觉地夹紧，手按在她的发间', 'Medium shot, <Picture 2> lies between <Picture 1>\'s legs, tongue circling her clit, <Picture 1>\'s thighs clenching involuntarily, a hand pressed into <Picture 2>\'s hair'],
      ['中景·转守为攻', '中景镜头，<Picture 1>翻身反转，变成<Picture 1>俯在<Picture 2>两腿间，两人以69姿势互相舔弄', 'Medium shot, <Picture 1> flips the position to lie between <Picture 2>\'s legs, and the two lick each other in a sixty-nine'],
      ['中景·手指', '中景镜头，<Picture 1>的手指缓慢没入<Picture 2>的阴道，俯身吻住她的唇，两人的呻吟交叠', 'Medium shot, <Picture 1>\'s fingers slide slowly into <Picture 2>\'s vagina as she bends to kiss her lips, their moans overlapping'],
      ['中景·高潮', '中景镜头，<Picture 2>的身体弓起，潮水从两腿间喷涌而出，<Picture 1>指尖加快频率，两人一起攀上顶峰', 'Medium shot, <Picture 2>\'s body arches, fluid gushing from between her legs as <Picture 1>\'s fingers quicken, the two climbing to the peak together'],
      ['中景·收尾', '中景镜头，两人并肩瘫软在湿润的床单上，<Picture 2>喘着气笑着认输，两人额头相抵', 'Medium shot, the two lie side by side spent on the damp sheet, <Picture 2> pants and laughs in surrender, foreheads touching'],
    ],
  },

  // 596 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_596',
    title: '小恶魔的制服挑逗',
    titleEn: 'The little devil\'s teasing outfits',
    category: '轻情色',
    intensity: 'light',
    multiRef: false,
    description: '轻情色展示：公寓客厅的落地镜前，她穿着修身体面的白衬衫与黑色高腰短裙、黑色过膝长袜，用眼神与姿态一点点撩拨镜头，笑得又甜又坏，只展示不越界',
    descriptionEn: 'Light erotic display: before the floor-length mirror of an apartment living room, she wears a fitted white blouse, a black high-waisted mini skirt and black over-the-knee stockings, teasing the camera little by little with her eyes and poses, sweet and mischievous, showing off without going further',
    scenario: '写实电影风格，公寓客厅的落地镜与沙发，柔和的暖色调灯光，修身白衬衫、黑色高腰短裙与黑色过膝长袜，成年女性对着镜头的单人挑逗展示',
    scenarioEn: 'Realistic cinematic style, floor-length mirror and sofa in an apartment living room, soft warm-toned lighting, fitted white blouse, black high-waisted mini skirt and black over-the-knee stockings, a solo teasing display by an adult woman facing the camera',
    japaneseKeywords: ['パンチラ', '淫語', '制服', '美少女'],
    source: {
      site: 'dmm',
      contentId: 'mmus00115',
      title: '小悪魔挑発美少女 笹倉彩',
      url: 'https://video.dmm.co.jp/av/content/?id=mmus00115',
      deliveryDate: '2026-12-31',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿修身白色衬衫与黑色高腰短裙，腿裹黑色过膝长袜，站在公寓客厅的落地镜前，手指绕着发尾，眼色坏坏地看向镜头', 'Full-body medium shot, <Picture 1> wearing a fitted white blouse and a black high-waisted mini skirt with black over-the-knee stockings, standing before the floor-length mirror of an apartment living room, twirling a lock of hair around her finger, giving the camera a mischievous look'],
      ['中景·靠近', '中景镜头，<Picture 1>侧坐在沙发扶手上，翘起双腿轻轻交叠，裙摆微微上移露出大腿与袜口，唇角一挑', 'Medium shot, <Picture 1> perches sideways on the sofa armrest and crosses her legs slowly, the skirt hem riding up slightly to reveal her thighs and stocking tops, a corner of her lips curving up'],
      ['近景·挑逗', '近景特写镜头，<Picture 1>俯身向前，白色衬衫领口微敞，锁骨若隐若现，对着镜头眨一只眼', 'Close-up shot, <Picture 1> leans forward, the collar of her white blouse slightly open, collarbones faintly visible, winking at the camera'],
      ['全身·回眸', '全身镜头，<Picture 1>背对镜头站在窗前，缓缓回身，腰线在逆光里勾勒，指尖勾着衬衫下摆打转', 'Full-body shot, <Picture 1> stands before the window with her back to the camera, turns around slowly, her waistline outlined in the backlight, fingertips tracing circles along her blouse hem'],
      ['中景·跪坐', '中景镜头，<Picture 1>跪坐在沙发垫上，双手撑在身前，仰头舔了下嘴唇，眼神带着挑逗意味', 'Medium shot, <Picture 1> kneels on the sofa cushion, both hands braced in front of her, tilting her head up to lick her lips, eyes full of teasing intent'],
      ['近景·裙摆', '近景特写镜头，<Picture 1>用指尖在裙摆边沿画圈，白色衬衫随之轻轻绷紧，呼吸浅浅起伏', 'Close-up shot, <Picture 1> draws circles along the skirt hem with a fingertip, the white blouse tightening gently with her breath, chest rising and falling softly'],
      ['中景·躺下', '中景镜头，<Picture 1>在卧室地毯上缓缓躺下，穿着过膝长袜的腿弯起又放下，指尖从锁骨滑到腰侧', 'Medium shot, <Picture 1> lies back slowly on the bedroom carpet, knees bending and lowering, fingertips sliding from her collarbones down to her waist'],
      ['近景·偷笑', '近景特写镜头，<Picture 1>侧卧着看向镜头，脸颊泛红，把脸埋进臂弯里又偷偷抬眼，笑意狡黠', 'Close-up shot, <Picture 1> lies on her side looking into the camera, cheeks flushed, buries her face in the crook of her arm and peeks up again with a sly smile'],
      ['中景·收尾', '全身中景镜头，<Picture 1>走到镜头前，伸手轻轻遮住镜头，指缝间露出半张笑眼，画面定格', 'Full-body medium shot, <Picture 1> walks up to the camera and gently covers the lens with her hand, half of her smiling eyes showing between her fingers, the frame freezes'],
    ],
  },

  // 597 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_597',
    title: '晨光里的无防备',
    titleEn: 'Defenseless in the morning light',
    category: '轻情色',
    intensity: 'light',
    multiRef: false,
    description: '轻情色展示：周末的清晨，她穿着宽松的米白色亚麻衬衫与浅灰色居家短裤在厨房做早餐，光脚踩过地板，晨光从窗帘缝隙落在肩头，慵懒又毫无防备',
    descriptionEn: 'Light erotic display: on a weekend morning she makes breakfast in the kitchen wearing an oversized cream-white linen shirt and light-grey lounge shorts, padding barefoot across the floor as dawn slips through the curtain gap onto her shoulders, lazy and completely unguarded',
    scenario: '写实电影风格，清晨的公寓厨房与客厅，晨光穿过窗帘缝隙，木地板，米白色亚麻衬衫与浅灰色居家短裤，成年女性独处的慵懒展示',
    scenarioEn: 'Realistic cinematic style, apartment kitchen and living room in the early morning, dawn light slipping through the curtain gap, wooden floor, cream-white linen shirt and light-grey lounge shorts, a lazy solo display by an adult woman',
    japaneseKeywords: ['ノーブラ', '人妻・主婦', '美乳', '単体作品'],
    source: {
      site: 'dmm',
      contentId: 'ksbj00460',
      title: '発情した私は夫の部下にノーブラ胸チラ誘惑 釈アリス',
      url: 'https://video.dmm.co.jp/av/content/?id=ksbj00460',
      deliveryDate: '2026-12-31',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿米白色宽松亚麻衬衫，下身浅灰色居家短裤，光脚站在厨房的晨光里，踮脚从橱柜取马克杯，晨光从窗帘缝隙洒在肩头', 'Full-body medium shot, <Picture 1> wearing an oversized cream-white linen shirt and light-grey lounge shorts, barefoot in the morning light of the kitchen, rising on tiptoe to take a mug from the cabinet, dawn slipping through the curtain gap onto her shoulders'],
      ['中景·靠近', '中景镜头，<Picture 1>倚着料理台，双手捧着热咖啡杯，衬衫领口松垮地滑到一侧肩头，她微仰起头，长睫轻颤', 'Medium shot, <Picture 1> leans against the counter holding a cup of hot coffee with both hands, the loose collar slipping off one shoulder, she tilts her head back slightly, long lashes fluttering'],
      ['近景·拨发', '近景特写镜头，<Picture 1>用指尖拨开落在颈侧的发丝，伸了个懒腰，亚麻布料被牵起，腰线在光里柔和舒展', 'Close-up shot, <Picture 1> brushes a strand of hair from her neck with a fingertip and stretches, the linen lifting, her waistline unfolding softly in the light'],
      ['中景·阳台', '中景镜头，<Picture 1>走到阳台边，拉开窗帘让阳光铺满全身，眯起眼睛，唇角带着慵懒的笑', 'Medium shot, <Picture 1> walks to the balcony and pulls the curtains open to let the sun flood over her, squinting with a lazy smile'],
      ['全身·转圈', '全身镜头，<Picture 1>赤脚踩在地板上，一边哼着歌一边转了个圈，宽松的衬衫下摆随着动作轻轻飘起', 'Full-body shot, <Picture 1> pads barefoot across the floor, humming as she spins around once, the loose shirt hem fluttering with the movement'],
      ['中景·沙发', '中景镜头，<Picture 1>在沙发边坐下，把腿盘起，单手托腮看着窗外，下巴抵在膝盖上，侧脸轮廓被晨光描亮', 'Medium shot, <Picture 1> sits by the sofa with her legs crossed, propping her cheek on one hand, looking out the window, chin on her knee, profile outlined by the dawn'],
      ['近景·抿咖啡', '近景特写镜头，<Picture 1>低头轻抿一口咖啡，舌尖舔去唇边的奶渍，抬眼时正好对上镜头', 'Close-up shot, <Picture 1> takes a small sip of coffee, tongue licking the milk foam from her lip, and lifts her eyes to meet the camera just in time'],
      ['中景·托腮', '中景镜头，<Picture 1>把马克杯放在茶几上，身体前倾撑着下巴，笑意慢慢爬上眼角', 'Medium shot, <Picture 1> sets the mug on the coffee table and leans forward on her elbows, a smile slowly reaching the corners of her eyes'],
      ['中景·拉窗帘', '全身中景镜头，<Picture 1>起身走向画面前方，伸手轻轻拉上窗帘，晨光一点点合拢', 'Full-body medium shot, <Picture 1> rises and walks toward the foreground, reaching out to draw the curtains shut, the morning light folding away little by little'],
    ],
  },

  // 598 ────────────────────────────────────────────────────────────────────────
  {
    id: 'theme_598',
    title: '精油与月夜之躯',
    titleEn: 'Oil and a body under the moonlit night',
    category: '纯性爱',
    intensity: 'medium',
    multiRef: false,
    description: '情色互动：深夜的高层公寓，落地窗外是整座城市的灯火，她把按摩精油倒在掌心抹匀，油亮的肌肤在月光与暖灯下泛着光泽，两人在彼此身上虔诚地探索，一直缠绵到夜深',
    descriptionEn: 'Consensual erotic encounter: in a high-rise apartment late at night with the whole city\'s lights beyond the window, she pours massage oil into her palms and warms it, her gleaming skin shining under moonlight and warm lamps, and the two explore each other devoutly, tangled deep into the night',
    scenario: '写实电影风格，高层公寓的落地窗与地毯，城市夜景灯火，月光与暖色灯光交织，按摩精油瓶与丝质睡裙，成年男女之间情愿的亲密互动',
    scenarioEn: 'Realistic cinematic style, floor-to-ceiling window and rug of a high-rise apartment, city lights at night, moonlight mingling with warm lamp light, a bottle of massage oil and a silk slip nightgown, consensual intimacy between two adults',
    japaneseKeywords: ['ローション・オイル', 'キス・接吻', '中出し', '長身'],
    source: {
      site: 'dmm',
      contentId: 'xvsr00917',
      title: '月雲よるのラグジュアリーBODYをオイルまみれにしてひたすらに快感を求めるフェロモン全開官能的中出し性交！',
      url: 'https://video.dmm.co.jp/av/content/?id=xvsr00917',
      deliveryDate: '2026-12-31',
    },
    beats: [
      ['全身·中景·开场', '全身中景镜头，<Picture 1>身穿墨绿色真丝吊带睡裙，站在高层公寓的落地窗前，手里握着一瓶按摩精油，回头看向身后的<Picture 2>，月光与暖灯在地板上铺开', 'Full-body medium shot, <Picture 1> wearing a dark-green silk slip nightgown stands before the floor-to-ceiling window of a high-rise apartment, a bottle of massage oil in her hand, turning to look at <Picture 2> behind her, moonlight and warm lamp light spreading across the floor'],
      ['中景·靠近', '中景镜头，<Picture 1>把精油倒在掌心搓热，抬手抹在自己的锁骨与肩头，油亮的肌肤在灯光下泛着光泽，她牵起<Picture 2>的手按在自己腰侧', 'Medium shot, <Picture 1> warms the oil between her palms and spreads it over her collarbones and shoulders, her gleaming skin shining under the light, she guides <Picture 2>\'s hand to her waist'],
      ['近景·脱衣', '近景特写镜头，<Picture 1>的睡裙肩带被油浸得滑落，<Picture 2>替她褪去，掌心带着香气沿着她的腰线慢慢滑下', 'Close-up shot, the nightgown strap slips from <Picture 1>\'s shoulder, slick with oil, <Picture 2> slides it off for her, his palm trailing fragrantly down her waistline'],
      ['近景·前戏', '近景特写镜头，<Picture 1>跪在落地窗前的地毯上，含住<Picture 2>的阴茎，舌尖绕着龟头打转，抬眼看他，眼里映着窗外的灯火', 'Close-up shot, <Picture 1> kneels on the rug before the floor-to-ceiling window and takes <Picture 2>\'s cock into her mouth, tongue circling the glans, looking up at him, city lights reflected in her eyes'],
      ['中景·沙发后入', '中景镜头，<Picture 1>趴在沙发靠背上，<Picture 2>从身后进入，油润的皮肤在动作间紧紧贴合，<Picture 1>的指尖抓紧沙发套', 'Medium shot, <Picture 1> leans over the back of the sofa, <Picture 2> enters from behind, their oiled skin pressing tight with each movement, <Picture 1>\'s fingertips clutching the sofa fabric'],
      ['中景·仰卧', '中景镜头，<Picture 1>被翻过来仰躺着，双腿被架在<Picture 2>肩上，他俯身进入，<Picture 1>仰头喘息，长发散在地毯上', 'Medium shot, <Picture 1> is turned onto her back, legs hooked over <Picture 2>\'s shoulders, he leans in to enter, <Picture 1> tilts her head back panting, long hair spread on the rug'],
      ['中景·骑乘', '中景镜头，<Picture 1>跨坐到<Picture 2>身上，双手按着他的胸膛起伏，油光顺着她的脊背滑下，眼神慵懒而迷人', 'Medium shot, <Picture 1> straddles <Picture 2>, hands on his chest as she moves, sheen sliding down her back, her eyes lazy and alluring'],
      ['中景·高潮', '中景镜头，<Picture 1>的身体绷紧弓起，高潮流泻时她仰起脖颈，声音沙哑地叫出声，<Picture 2>握着她的腰继续顶送', 'Medium shot, <Picture 1>\'s body tenses and arches, climax surging through her as she tilts her neck back with a hoarse cry, <Picture 2> holds her waist and keeps thrusting'],
      ['中景·内射收尾', '中景镜头，<Picture 2>在<Picture 1>体内内射，<Picture 1>伏在他身上，窗外的城市灯光慢慢暗下去，两人都还在轻轻地喘', 'Medium shot, <Picture 2> comes inside <Picture 1>, <Picture 1> lies on top of him, the city lights outside slowly dim, both still breathing softly'],
    ],
  },
];

// -----------------------------------------------------------------------------
// 构建导出
// -----------------------------------------------------------------------------
export const DMM_THEMES: DmmThemeEntry[] = DMM_THEME_SEEDS.map(buildDmmTheme);

/** 中文原文 → 英文译文 映射（title / description / scenario / 每条 beat.prompt） */
export function buildDmmThemeTranslations(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const seed of DMM_THEME_SEEDS) {
    out[seed.title] = seed.titleEn;
    out[seed.description] = seed.descriptionEn;
    out[seed.scenario] = seed.scenarioEn;
    for (const [, prompt, promptEn] of seed.beats) {
      out[prompt] = promptEn;
    }
  }
  return out;
}

export const DMM_THEME_TRANSLATIONS = buildDmmThemeTranslations();
