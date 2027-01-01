// =============================================================================
// 12 个新增强制主题（theme_599 ~ theme_610，2027-01-01 入库）
//   - 6 个单男强奸（599 ~ 604）
//   - 6 个多男轮奸（605 ~ 610）
//
// 约定：
//   - category 固定 '强制凌辱'，intensity 固定 'heavy'，addedAt '2027-01-01'
//   - 女主人公全部为成年人；每一件的职业 / 场景 / 服装 / 施暴平面均独立设计
//   - 强制提示词走 themeForcedEnglish 的 forced-narrative 分支：
//       15s → 6 镜，30s → 9 镜，60s → 15 镜，120s → 26 镜，180s → 36 镜
//     静态 beat（beat15s 6 条 / beat30s 9 条 / beat60s 9 条）只用于中文分镜预览与回落。
//   - 6 个多男轮奸（605~610）在 utils/forcedThemeLabels.ts 的 MULTI_CAST_BY_THEME
//     中标注为「多男一女」；599~604 不在表中 → 默认「强奸」。
// =============================================================================
import type { ThemeBeat, ThemeEntry } from './themeLibrary';

export interface ForcedNewSeed {
  id: string;
  title: string;
  /** 情色剧情简介 */
  description: string;
  /** 场景设定（也是英文分支自动匹配的兜底依据） */
  scenario: string;
  japaneseKeywords: string[];
  /** single = 单男强奸；multi = 多名男性轮奸 */
  cast: 'single' | 'multi';
  profession: string;
  outfit: string;
  place: string;
  surface: string;
  assailant: string;
  bait: string;
  task: string;
  corner: string;
  threat: string;
  ending: string;
}

function makeBeats(seed: ForcedNewSeed): { beat15s: ThemeBeat[]; beat30s: ThemeBeat[]; beat60s: ThemeBeat[] } {
  const p = seed.profession;
  const m = seed.assailant;
  const s = seed.surface;
  const o = seed.outfit;

  const raw15 = [
    `${seed.place}，深夜只剩她一个。成年女性${p}（${o}）正在${seed.task}，${m}${seed.bait}。她惊慌后退，背抵${seed.corner}。`,
    `${m}步步逼近，${seed.threat}。她颤声求饶，被一把扇倒在地，又被掐住脖子拖起来。`,
    `${m}把${p}拖到${s}前，撕开她的${o}，衣物被丢到一旁。她双手被一手扣住，挣扎不得，泪水顺着脸颊滑落。`,
    `${p}被迫跪在${s}旁为${m}口交，被按着后脑深喉到干呕流泪，喉咙里溢出破碎的呜咽。`,
    `${m}把她按在${s}上强行插入，掐着她的腰猛烈抽送，她哭喊着被不断顶到深处，身体随着抽插颤抖。`,
    `${m}最后把浓稠的精液全数射进她体内，${seed.ending}。`,
  ];
  const raw30 = [
    raw15[0],
    `${m}露出真面目，${seed.threat}。她惊惶失措地摇着头求他放过，声音发颤。`,
    `她抓起身边的东西想退开，却被一把夺下，重重的一巴掌扇得她跌倒在地。`,
    `他揪着她的头发把她拖到${s}前，掐着脖子逼她跪下，她只能含泪照做。`,
    `她被迫含住他的阴茎口交，被按着后脑深喉，呛得眼角泛红、唾液顺着下巴滴落。`,
    `他扯开她的${o}，把她赤条条按在${s}上，一手将她的双手扣在头顶，膝盖顶开她的双腿。`,
    `他对准她的入口强行插入，压着她的腿大开大合地抽送，她哭叫着摇头却被顶得更深。`,
    `他不断变换角度猛烈顶弄，逼她哭喊求饶，${s}上留下凌乱的湿痕与她颤抖的喘息。`,
    `最后他把浓精全数射进她体内，${seed.ending}。`,
  ];
  const raw60 = [
    raw30[0],
    raw30[1],
    raw30[2],
    raw30[3],
    raw30[4],
    `他扯开她的${o}，把她赤条条按在${s}上，一手将她的双手扣在头顶，膝盖顶开她的双腿。`,
    `他对准她的入口强行插入，压着她的腿大开大合地抽送；她哭着求他停下，声音渐渐被撞碎。`,
    `他让她翻过身趴在${s}上从身后再次进入，掐着她的腰和脖子猛烈冲撞，逼得她一次次绷紧身体。`,
    `最后他把浓精全数射进她体内，${seed.ending}。`,
  ];
  const toBeats = (arr: string[]): ThemeBeat[] => arr.map((prompt, i) => ({ shotNumber: i + 1, scene: seed.title, prompt }));
  return { beat15s: toBeats(raw15), beat30s: toBeats(raw30), beat60s: toBeats(raw60) };
}

function build(seed: ForcedNewSeed): ThemeEntry {
  const beats = makeBeats(seed);
  return {
    id: seed.id,
    title: seed.title,
    category: '强制凌辱',
    intensity: 'heavy',
    multiRef: false,
    description: seed.description,
    scenario: seed.scenario,
    beat15s: beats.beat15s,
    beat30s: beats.beat30s,
    beat60s: beats.beat60s,
    japaneseKeywords: seed.japaneseKeywords,
    addedAt: '2027-01-01',
  };
}

export const FORCED_NEW_SEEDS: ForcedNewSeed[] = [
  // ── 单男强奸 599 ~ 604 ────────────────────────────────────────────────────
  {
    id: 'theme_599',
    title: '女钟表匠闭店夜修',
    description: '深夜打烊后，女钟表修复师独自留下校准一只停摆的老怀表。熟客借取表的由头返身落下卷帘门，在满墙座钟的滴答声里把她按上修表台强行侵犯。',
    scenario: '深夜打烊后的老式钟表铺，四周挂满滴答作响的座钟。',
    japaneseKeywords: ['時計屋', '密室', '強制', '夜'],
    cast: 'single',
    profession: '钟表修复师',
    outfit: '灰色羊毛开衫、白色衬衫、深蓝色中长裙、黑色连裤袜和平底皮鞋',
    place: '打烊后的老式钟表铺，满墙座钟滴答作响',
    surface: '铺着软绒的橡木修表工作台',
    assailant: '一名身材魁梧的成年男熟客',
    bait: '以取回送修怀表为由挤进门缝，反手落下卷帘门',
    task: '俯身用放大镜校准机芯',
    corner: '陈列柜与工作台之间的窄过道',
    threat: '从口袋里掏出折叠刀抵在她腰侧',
    ending: '满屋怀表的滴答声盖过了她压低的抽泣',
  },
  {
    id: 'theme_600',
    title: '女茶艺师茶室夜关',
    description: '茶室打烊后，女茶艺师留下收拾茶具，滞留下来的男客拿出偷拍她的照片作要挟，在竹帘与博古架之间撕开她的旗袍强行侵犯。',
    scenario: '打烊后的茶室，竹帘半垂，灯笼透出昏黄微光。',
    japaneseKeywords: ['茶室', '強迫', '旗袍', '夜'],
    cast: 'single',
    profession: '茶艺师',
    outfit: '淡青色素面旗袍、米白色针织披肩和绣花布鞋',
    place: '打烊后的传统茶室，竹帘低垂灯笼微晃',
    surface: '摆着茶具的矮木茶桌',
    assailant: '一名滞留到最后的成年男客',
    bait: '借口雨大赖着不走，趁她弯腰收杯时从身后扑上来',
    task: '收拾茶盘与茶具',
    corner: '竹帘与博古架之间的过道',
    threat: '亮出手机里偷拍她的照片，低声威胁要发到网上',
    ending: '茶桌上的盖碗翻倒，茶汤漫过她发抖的手指',
  },
  {
    id: 'theme_601',
    title: '女饲养员闭园饲料间',
    description: '动物园闭园后，女饲养员在饲料间准备夜行动物的口粮，被留下帮忙的男临时工从身后抱住，按在干草垛上强行侵犯。',
    scenario: '闭园后的动物园后勤区，只剩虫鸣和饲料间昏黄的灯。',
    japaneseKeywords: ['飼育員', '草むら', '強姦', '夜'],
    cast: 'single',
    profession: '动物园饲养员',
    outfit: '橄榄绿短袖饲养员制服、卡其色工装裤、长筒胶靴和帆布手套',
    place: '闭园后的动物园饲料间，麻袋与草料堆到屋顶',
    surface: '厚实的干草垛',
    assailant: '一名借故留下搬运饲料的成年男临时工',
    bait: '说饲料袋垛在门口挡路，趁她转身拉手推车时把她拖进饲料间',
    task: '给夜行动物分装饲料',
    corner: '饲料袋与铁笼推车之间的角落',
    threat: '抄起铁锹横在她面前，低声让她别出声',
    ending: '铁笼里夜行动物的低喘与她的哭声混在一起',
  },
  {
    id: 'theme_602',
    title: '女气象观测员山顶夜班',
    description: '山顶气象站风雪交加的夜班，女观测员给一名自称迷路的驴友开了门，对方进门便反扣门闩，把她压在仪器台旁的行军床上强行侵犯。',
    scenario: '海拔两千米的山顶气象站，窗外暴风雪拍打铁皮。',
    japaneseKeywords: ['観測員', '吹雪', '山小屋', '強制'],
    cast: 'single',
    profession: '气象观测员',
    outfit: '藏青色防寒冲锋衣、灰色高领毛衣、黑色保暖长裤和登山靴',
    place: '山顶孤立的气象站，窗外风雪呼啸',
    surface: '仪器控制台旁的行军床',
    assailant: '一名假称迷路的成年男驴友',
    bait: '喘着气敲门借地方避风，她开门后他反扣上门闩',
    task: '记录气压与风速数据',
    corner: '铁皮门后的窄过道',
    threat: '摘下手套露出指虎在她眼前晃了晃',
    ending: '窗外风雪声盖过了她压在枕头里的哭喊',
  },
  {
    id: 'theme_603',
    title: '女花匠苗圃雨夜抢修',
    description: '暴雨夜，女花匠在玻璃花房抢救漏雨的顶棚，喝醉的男雇工借帮忙之名把她从梯子上拽下来，按在园艺工作台上强行侵犯。',
    scenario: '暴雨夜的玻璃花房，雨水敲打顶棚，花架与泥土一片狼藉。',
    japaneseKeywords: ['園芸', '豪雨', 'ビニールハウス', '強姦'],
    cast: 'single',
    profession: '花匠',
    outfit: '墨绿色防水背带工装、米色毛衣、深灰长裤和平口胶靴',
    place: '暴雨夜的玻璃花房，顶棚漏雨滴答作响',
    surface: '摆满花盆和泥土的园艺工作台',
    assailant: '一名喝得满身酒气的成年男雇工',
    bait: '说棚顶漏雨喊她一起抢修，她刚爬上梯子就被拽下来',
    task: '扶着梯子递补漏材料',
    corner: '花架与堆肥袋之间',
    threat: '抄起修枝剪抵在她颈侧',
    ending: '花盆摔碎一地，雨后泥土气味压不住她的哭腔',
  },
  {
    id: 'theme_604',
    title: '女陶艺师窑房夜守',
    description: '深夜守窑的女陶艺师，被上门取茶具的男客借釉色不对故意刁难，在窑火映红的砖房中被推倒在泥台上强行侵犯。',
    scenario: '深夜的陶艺工作室与砖砌窑房，窑火映红半边墙。',
    japaneseKeywords: ['陶芸', '窯場', '泥', '強制'],
    cast: 'single',
    profession: '陶艺师',
    outfit: '沾满陶泥的帆布围裙、黑色背心、宽松亚麻长裤和短靴',
    place: '深夜的砖砌窑房，窑火映红墙面',
    surface: '洒满陶泥的厚重工作台',
    assailant: '一名来取定制茶具的成年男客',
    bait: '嫌茶具釉色不对借题发作，一把将她推倒在泥台边',
    task: '给窑炉添柴测温',
    corner: '拉坯机与窑门之间',
    threat: '抓起她的修坯刀抵在她下颌',
    ending: '泥坯在台上被压得稀烂，窑火映着她满脸的泪与泥',
  },

  // ── 多男轮奸 605 ~ 610 ────────────────────────────────────────────────────
  {
    id: 'theme_605',
    title: '女伴娘婚礼夜宴后',
    description: '婚礼夜宴散场后，女伴娘回后院替新娘找落下的手包，被三名喝醉的男宾客堵在回廊里，拖到亭中石桌上轮番侵犯。',
    scenario: '私人庄园婚礼散场后的庭院回廊，红灯笼未熄。',
    japaneseKeywords: ['結婚式', '伴娘', '複数男', '輪姦'],
    cast: 'multi',
    profession: '伴娘',
    outfit: '豆沙粉缎面伴娘长裙、米白薄披肩和银色细跟鞋',
    place: '婚礼夜宴散场后的庄园回廊，红灯笼昏昏地亮着',
    surface: '庭院亭子里的石长桌',
    assailant: '三名喝得醉醺醺的成年男宾客',
    bait: '说新娘落下手包在后院，她刚走进回廊就被三人堵住去路',
    task: '替新娘收捡遗落的手包',
    corner: '回廊尽头的假山后',
    threat: '对方亮出折叠刀，另一个人夺走了她的手机',
    ending: '宴会厅里仍隐约传来喧闹的音乐，无人听见回廊里的哭救',
  },
  {
    id: 'theme_606',
    title: '女同传译员峰会深夜',
    description: '国际峰会结束后的深夜，女同传译员留下拷贝会议录音，被三名安保职员以检查证件为由堵在同传间，拖上长会议桌轮番侵犯。',
    scenario: '深夜闭馆的会议中心，同传隔间和走廊空无一人。',
    japaneseKeywords: ['会議通訳', '会議室', '複数男', '強制'],
    cast: 'multi',
    profession: '同声传译译员',
    outfit: '藏青色西装裤套装、象牙白真丝衬衫和黑色低跟鞋',
    place: '深夜空荡的会议中心，走廊只有应急灯亮着',
    surface: '长条会议桌',
    assailant: '三名负责安保的成年男职员',
    bait: '以核对证件为由把她堵在同传间门口，收走她的门禁卡',
    task: '整理会议同传记录',
    corner: '同传间与消防门之间',
    threat: '收走她的工作证，反锁了消防门',
    ending: '空荡的会议厅里只回荡着她断续的抽泣与桌面的碰撞声',
  },
  {
    id: 'theme_607',
    title: '女古筝演奏者琴房夜练',
    description: '深夜庭院琴房，女古筝演奏者独自调弦练琴，三名循着琴声翻墙进来的醉汉踹门而入，把她按在古筝旁的木台上轮番侵犯。',
    scenario: '深夜的中式庭院琴房，窗外竹影摇动。',
    japaneseKeywords: ['古筝', '楽屋', '複数男', '輪姦'],
    cast: 'multi',
    profession: '古筝演奏者',
    outfit: '淡紫色改良汉服长裙、白色纱袖和绣花布鞋',
    place: '深夜的中式庭院琴房，木窗半掩竹影摇晃',
    surface: '古筝旁的矮木台',
    assailant: '三名翻墙而入的成年醉汉',
    bait: '被琴声引来的三人踹开虚掩的木门，围住了她',
    task: '调校琴弦',
    corner: '屏风与立柜之间',
    threat: '一人抓住她的手腕，另一人扯紧了她的琴弦',
    ending: '古筝被撞倒在地，断开的琴弦还在轻轻发颤',
  },
  {
    id: 'theme_608',
    title: '女新闻主播深夜演播厅',
    description: '深夜补录晚间新闻的女主播，独自留在熄了主灯的演播厅。三名溜进来的男剧务把灯光调暗、反锁大门，把她按在主播台上轮番侵犯。',
    scenario: '深夜熄灯的电视台演播厅，只剩导播间的应急灯。',
    japaneseKeywords: ['アナウンサー', 'スタジオ', '複数男', '強制'],
    cast: 'multi',
    profession: '新闻主播',
    outfit: '酒红色修身连衣裙、米白色西装外套和黑色细跟鞋',
    place: '深夜熄灯的电视台演播厅，提词器泛着幽蓝的光',
    surface: '主播台的播报桌',
    assailant: '三名混进来的成年男剧务',
    bait: '说要协助调试提词器，三人趁机调暗灯光反锁了演播厅大门',
    task: '补录晚间新闻口播',
    corner: '提词器与摄像机之间',
    threat: '扬言要毁掉她今晚的直播素材',
    ending: '直播倒计时屏幕暗了下去，演播厅里只剩下她的哭泣',
  },
  {
    id: 'theme_609',
    title: '女酿酒师酒窖夜巡',
    description: '山坡酒庄的酒窖夜巡，女酿酒师下窖查看橡木桶，被三名喝多了的葡萄园帮工从外拴住厚重木门，在品酒长桌上轮番侵犯。',
    scenario: '山坡酒庄的地下橡木桶酒窖，拱顶石壁渗着潮气。',
    japaneseKeywords: ['ワイナリー', '地下セラー', '複数男', '輪姦'],
    cast: 'multi',
    profession: '酿酒师',
    outfit: '橄榄色蜡布夹克、奶油色高领毛衣、深色工装裤和皮靴',
    place: '山坡酒庄的地下橡木桶酒窖，拱顶石壁渗着潮气',
    surface: '酒窖中央的品酒长桌',
    assailant: '三名喝多了的成年男葡萄园帮工',
    bait: '趁她下窖查桶，三人从外面把厚重的木门牢牢拴住',
    task: '查看橡木桶的发酵情况',
    corner: '两排酒桶之间的窄道',
    threat: '一人拎着酒瓶横在过道上，逼她退无可退',
    ending: '橡木桶间的回音放大了她的哭喊，酒香里混着屈辱的气息',
  },
  {
    id: 'theme_610',
    title: '女牙医诊所闭门夜诊',
    description: '诊所打烊后，女牙医送走最后一位病人，三名假称患者赖着不走的男人拉下了卷帘门，把她按在牙科治疗椅上轮番侵犯。',
    scenario: '打烊后的牙科诊所，走廊只剩消毒水味和应急灯。',
    japaneseKeywords: ['歯科医', '診療所', '複数男', '強制'],
    cast: 'multi',
    profession: '牙科医生',
    outfit: '白色诊疗大褂、藏青色洗手衣和白色洞洞鞋',
    place: '打烊后的牙科诊所，应急灯把走廊照得发青',
    surface: '牙科治疗椅',
    assailant: '三名假称患者赖着不走的成年男子',
    bait: '她送客走到门口，却发现三人已抢先拉下了卷帘门',
    task: '整理诊疗器械',
    corner: '器械柜与治疗椅之间',
    threat: '其中一人把玩着金属口镜步步逼近',
    ending: '治疗椅的灯光刺得她睁不开眼，器械盘翻倒滚了一地',
  },
];

export const FORCED_NEW_THEMES: ThemeEntry[] = FORCED_NEW_SEEDS.map(build);
