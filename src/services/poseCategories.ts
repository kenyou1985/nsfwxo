/** 姿势库分类：动作主类优先，场景类作为辅助标签。 */
export type PoseCategoryId =
  | 'all' | 'dp' | 'oral69' | 'rear' | 'riding' | 'missionary'
  | 'standing' | 'bdsm' | 'toys' | 'scene' | 'classic';

export interface PoseCategoryTab {
  id: PoseCategoryId;
  label: string;
  hint: string;
}

export const POSE_CATEGORY_TABS: PoseCategoryTab[] = [
  { id: 'all', label: '全部', hint: '所有姿势' },
  { id: 'dp', label: '双插 / 多人', hint: '双插、三人、群交' },
  { id: 'oral69', label: '69 / 口交', hint: '口交、深喉、69 互舔' },
  { id: 'rear', label: '后入 / 趴卧', hint: '后入、狗爬、趴卧' },
  { id: 'riding', label: '女上 / 骑乘', hint: '女上、反向女上、骑乘' },
  { id: 'missionary', label: '传教士 / 仰卧', hint: '传教士、抬腿、侧卧' },
  { id: 'standing', label: '站立 / 抱起', hint: '站立后入、抱起、悬空' },
  { id: 'bdsm', label: '束缚 / 调教', hint: 'SM、捆绑、高潮控制' },
  { id: 'toys', label: '情趣道具 / 自慰', hint: '假阳具、振动棒、自慰' },
  { id: 'scene', label: '场景 / 场所', hint: '按地点场景划分' },
  { id: 'classic', label: '经典常规', hint: '基础经典姿势' },
];

const DP_RE = /双插|双男|三人|三男|群p|群交|群P|3p|4p|双龙|三明治|夹心|叠罗汉|连锁共淫|连锁口交|四面夹击|轮替|轮流|多人|一女多男|两男一女|双假阴茎/i;
const ORAL_RE = /69|六九|口交|深喉|颜射|吞精|舔阴|互舔|舔弄|吮吸|乳交|吹箫|口爆|口内|含住|舔鞋|亲吻脚|玉足/i;
const TOYS_RE = /假阳具|假阴茎|振动棒|按摩棒|肛塞|拉珠|乳夹|阴茎环|跳蛋|情趣玩具|双头龙|自慰棒|飞机杯|倒模|假鸡巴|双假阴茎/i;
const BDSM_RE = /sm|s&m|束缚|手铐|反铐|绳缚|绳艺|捆绑|绑缚|蒙眼|皮鞭|鞭打|滴蜡|窒息|锁链|主奴|贞操|木马|十字架|囚禁|项圈|钢铐|铐|乳胶|踩踏|羞辱|掴脸|掐颈|掐脖|强制高潮|高潮控制|调教|支配|屈辱|惩罚|吊起|悬吊|电击|针刺|露出|犬奴|尿布|恋物|支配|控制射精|后庭开发|扩肛|灌肠|黄金|圣水|踩脸|舔脚|足交|肛塞|笼子|铁架|皮具|口枷|眼罩|堵嘴|胶带|禁欲|贞操带|剃毛|纹身|刺青|烙印|穿刺|缝合|束缚带/i;
const REAR_RE = /倒立|打桩机|piledriver|后入|后进|狗爬|狗式|doggy|趴|俯身|压入|手推车|四足|撅臀|拱背|整身压入|背入|贴着耳边.*后|跪趴|小熊|抱枕后入|顶入|深后入/i;
const RIDING_RE = /女上|骑乘|反向女上|女蹲|亚马逊|螃蟹女上|莲花|坐姿|跨坐|面对面抱坐|后仰深插|后仰|青蛙女上|观音坐莲/i;
const MISSIONARY_RE = /传教士|仰卧|平躺|抬腿|蝴蝶|剪刀|m字|v字|脚踝|扛腿|屈腿|压腿|抱腿|正面插入|正面坐/i;
const STANDING_RE = /站立|靠墙|抱起|悬空|托举|扶墙|全尼尔森|full nelson|面对面站立|靠墙站立|站立抱|站立托/i;
const SCENE_RE = /办公室|教室|图书馆|试衣间|更衣室|浴室|厨房|阳台|楼梯|汽车|车震|车内|电梯|天台|屋顶|公园|野外|森林|海边|沙滩|泳池|浴缸|厕所|洗手间|洗衣房|酒吧|赌场|会议室|工地|废墟|阁楼|仓库|地下室|审讯室|教室|医院|病房|健身房|客厅|沙发|镜子|舞台|地铁|火车|飞机|商店|超市|商场|露营|帐篷|温泉|酒店|宾馆|桑拿|水疗|古堡|教堂|木屋|民宿|庭院|花园|走廊|门厅|书房|卧室|床上|桌边|厨房|餐桌|课桌|办公桌|桌|椅|床|镜/i;

interface PoseLike { name?: string; nameZh?: string; prompt?: string }

function textOf(p: PoseLike): string {
  return `${p.nameZh || ''} ${(p.name || '').replace(/^#\s*\d+\s*/, '')}`.toLowerCase();
}

export function getPosePrimaryCategory(p: PoseLike): Exclude<PoseCategoryId, 'all'> {
  const text = textOf(p);
  // 双插 / 多人和道具类优先，避免"假阴茎双龙"被当成人多 P
  if (TOYS_RE.test(text)) return 'toys';
  if (DP_RE.test(text)) return 'dp';
  if (ORAL_RE.test(text)) return 'oral69';
  if (BDSM_RE.test(text)) return 'bdsm';
  if (REAR_RE.test(text)) return 'rear';
  if (RIDING_RE.test(text)) return 'riding';
  if (MISSIONARY_RE.test(text)) return 'missionary';
  if (STANDING_RE.test(text)) return 'standing';
  if (SCENE_RE.test(text)) return 'scene';
  return 'classic';
}

export function getPoseCategoryTags(p: PoseLike): PoseCategoryId[] {
  const text = textOf(p);
  const tags: Exclude<PoseCategoryId, 'all'>[] = [];
  if (TOYS_RE.test(text)) tags.push('toys');
  if (DP_RE.test(text)) tags.push('dp');
  if (ORAL_RE.test(text)) tags.push('oral69');
  if (BDSM_RE.test(text)) tags.push('bdsm');
  if (REAR_RE.test(text)) tags.push('rear');
  if (RIDING_RE.test(text)) tags.push('riding');
  if (MISSIONARY_RE.test(text)) tags.push('missionary');
  if (STANDING_RE.test(text)) tags.push('standing');
  if (SCENE_RE.test(text)) tags.push('scene');
  if (tags.length === 0) tags.push('classic');
  return tags;
}

export function matchesPoseCategory(p: PoseLike, category: PoseCategoryId): boolean {
  if (category === 'all') return true;
  return getPoseCategoryTags(p).includes(category);
}

export function getPoseCategoryLabel(id: Exclude<PoseCategoryId, 'all'>): string {
  return POSE_CATEGORY_TABS.find((t) => t.id === id)?.label || '其他';
}
