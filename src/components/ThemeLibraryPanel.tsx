import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  THEME_LIBRARY,
  THEME_CATEGORIES,
  INTENSITY_LABELS,
  随机抽取主题,
  主题转视频提示词,
  type ThemeEntry,
  type ThemeBeat,
  type ThemeCategory,
  type Intensity,
  获取最近新增主题Id集合,
  RECENT_THEME_DAYS,
} from '../data/themeLibrary';
import { Shuffle, ChevronDown, ChevronLeft, ChevronRight, Check, X, Zap, Clock, Search, Layers, Loader2, Play, Trash2, Video } from 'lucide-react';
import { FORCED_RELATION_FILTERS, getForcedThemeTags, forcedThemeTagClass, matchForcedRelationFilter, type ForcedRelationFilter } from '../utils/forcedThemeLabels';
import { forcedShotCountForWorkflow, isForcedTheme } from '../utils/themeForcedEnglish';
import { themeShotCount } from '../utils/themeShotPlan';
import {
  getThemeVideos,
  removeThemeVideo,
  setActiveTheme,
  THEME_VIDEOS_CHANGED_EVENT,
  type ThemeVideoRecord,
} from '../services/themeVideoStore';

interface ThemeLibraryPanelProps {
  /** 单个主题应用：填入提示词文本框（原有功能） */
  on应用提示词: (提示词: string, 时长?: 15 | 30 | 60 | 120 | 180) => void;
  /** 批量生成：传入多个主题的完整数据，由父组件负责循环调用 submitTask */
  on批量生成?: (themes: ThemeEntry[], duration: 15 | 30 | 60 | 120 | 180) => void;
  /** 单独填入：传入多个主题完整数据，由父组件负责渲染标签切换 UI */
  on单独填入?: (themes: ThemeEntry[], duration: 15 | 30 | 60 | 120 | 180) => void;
  on上传图片?: (files: File[]) => void;
  multiRefMode?: boolean;
  /** 外部强制设置已选主题（如从外部导入时） */
  externalSelected?: ThemeEntry[];
  /** 当前 H3 工作流：决定强制主题的节奏档位（Chain 30s 段 / Pika 15s 段） */
  workflowId?: string;
}

const 时长选项 = [
  { label: '15秒',  value: 15  as 15 | 30 | 60 | 120 | 180, shots: 6,  color: 'bg-emerald-100 text-emerald-700' },
  { label: '30秒',  value: 30  as 15 | 30 | 60 | 120 | 180, shots: 9,  color: 'bg-blue-100 text-blue-700' },
  { label: '60秒',  value: 60  as 15 | 30 | 60 | 120 | 180, shots: 15, color: 'bg-violet-100 text-violet-700' },
  { label: '120秒', value: 120 as 15 | 30 | 60 | 120 | 180, shots: 26, color: 'bg-amber-100 text-amber-700' },
  { label: '180秒', value: 180 as 15 | 30 | 60 | 120 | 180, shots: 36, color: 'bg-rose-100 text-rose-700' },
];

/** 时长档位对应的 H3 镜头数（与 themeDurationEnglish 的 SHOT_COUNT 保持一致：6/9/15/26/36）。 */
function 时长镜头数(时长: 15 | 30 | 60 | 120 | 180): number {
  return themeShotCount(时长);
}

/**
 * 展开预览直接解析「主题转视频提示词」生成的真实 H3 分镜，
 * 这样卡片里看到的镜头数、动作与提交给模型的提示词完全一致（含 120/180 秒扩展）。
 */
function 提取H3分镜(theme: ThemeEntry, 时长: 15 | 30 | 60 | 120 | 180, workflowId?: string): ThemeBeat[] {
  const text = 主题转视频提示词(theme, 时长, workflowId);
  const re = /\[Shot (\d+)\]\s+(\d+:\d+\.\d+)\n([\s\S]*?)(?=\n\[Shot \d+\]|\n\noverall_soundscape:|$)/g;
  const out: ThemeBeat[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push({ shotNumber: Number(m[1]), scene: m[2], prompt: m[3].trim() });
  }
  return out;
}

/** 缩略图下方日期：MM-DD HH:mm（按本地时间） */
function formatVideoDate(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 播放弹层完整时间：YYYY-MM-DD HH:mm:ss */
function formatVideoDateTime(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export default function ThemeLibraryPanel({
  on应用提示词,
  on批量生成,
  on单独填入,
  on上传图片,
  multiRefMode = false,
  externalSelected,
  workflowId,
}: ThemeLibraryPanelProps) {
  const [选中分类, set选中分类] = useState<ThemeCategory | '全部'>('全部');
  const [关系筛选, set关系筛选] = useState<ForcedRelationFilter>('全部');
  const [选中强度, set选中强度] = useState<Intensity | '全部'>('全部');
  const [时长, set时长] = useState<15 | 30 | 60 | 120 | 180>(30);
  const [随机抽取数量, set随机抽取数量] = useState(5);
  const [已选主题列表, set已选主题列表] = useState<ThemeEntry[]>(externalSelected ?? []);
  const [搜索词, set搜索词] = useState('');
  const [只看最近新增, set只看最近新增] = useState(false);
  const [批量生成中, set批量生成中] = useState(false);
  const [批量进度, set批量进度] = useState(0);
  const [展开预览, set展开预览] = useState<Set<string>>(new Set());
  const [themeVideos, setThemeVideos] = useState<ThemeVideoRecord[]>(() => getThemeVideos());
  const [videoModal, setVideoModal] = useState<{ theme: ThemeEntry; index: number } | null>(null);

  // 主题库生成视频：监听 store 变更实时刷新
  useEffect(() => {
    const refresh = () => setThemeVideos(getThemeVideos());
    window.addEventListener(THEME_VIDEOS_CHANGED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    refresh();
    return () => {
      window.removeEventListener(THEME_VIDEOS_CHANGED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  // 按主题分组，并按生成日期倒序（最新在前）
  const videosByTheme = useMemo(() => {
    const map = new Map<string, ThemeVideoRecord[]>();
    for (const v of themeVideos) {
      const list = map.get(v.themeId);
      if (list) list.push(v);
      else map.set(v.themeId, [v]);
    }
    map.forEach((list) => list.sort((a, b) => b.createdAt - a.createdAt));
    return map;
  }, [themeVideos]);

  const 删除主题视频 = useCallback((v: ThemeVideoRecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!window.confirm('确定删除这个视频吗？')) return;
    removeThemeVideo(v.id);
    const next = getThemeVideos();
    setThemeVideos(next);
    setVideoModal((prev) => {
      if (!prev) return prev;
      const remain = next.filter((item) => item.themeId === prev.theme.id);
      if (remain.length === 0) return null;
      return { ...prev, index: Math.min(prev.index, remain.length - 1) };
    });
  }, []);

  // 播放弹层键盘操作：Esc 关闭，左右切换同一主题下的多个视频
  useEffect(() => {
    if (!videoModal) return;
    const list = videosByTheme.get(videoModal.theme.id) ?? [];
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setVideoModal(null);
      } else if (list.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        setVideoModal((prev) => {
          if (!prev) return prev;
          const cur = Math.min(prev.index, list.length - 1);
          const delta = e.key === 'ArrowLeft' ? -1 : 1;
          return { ...prev, index: (cur + delta + list.length) % list.length };
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [videoModal, videosByTheme]);

  // 主题库有 500+ 条：每屏最多渲染 15 个（5 列 × 3 行），滚动到底部再增量渲染下一批，
  // 避免一次性挂载几百张卡片造成页面卡顿。
  const PAGE_SIZE = 15;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // 最近新增主题（以主题库内最新 addedAt 为基准，最近 RECENT_THEME_DAYS 天）
  const 最近新增Ids = useMemo(() => 获取最近新增主题Id集合(), []);
  const 最近新增数量 = useMemo(() => THEME_LIBRARY.filter((t) => 最近新增Ids.has(t.id)).length, [最近新增Ids]);

  // 搜索结果时使用搜索词；否则按“分类 + 强度 + 强制凌辱关系/人数”筛选。
  const 筛选后的主题 = useMemo(() => {
    let pool = [...THEME_LIBRARY];
    if (multiRefMode) pool = pool.filter((t) => t.multiRef);
    if (搜索词.trim()) {
      const q = 搜索词.toLowerCase();
      pool = pool.filter((t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.includes(q) ||
        t.scenario.toLowerCase().includes(q)
      );
    } else {
      if (选中分类 !== '全部') pool = pool.filter((t) => t.category === 选中分类);
      if (选中强度 !== '全部') pool = pool.filter((t) => t.intensity === 选中强度);
      if (选中分类 === '强制凌辱' && 关系筛选 !== '全部') {
        pool = pool.filter((t) => matchForcedRelationFilter(getForcedThemeTags(t.id, t.category), 关系筛选));
      }
    }
    if (只看最近新增) pool = pool.filter((t) => 最近新增Ids.has(t.id));
    return pool;
  }, [选中分类, 关系筛选, 选中强度, 搜索词, multiRefMode, 只看最近新增, 最近新增Ids]);

  // 筛选条件/时长变化时回到第一屏
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [选中分类, 关系筛选, 选中强度, 搜索词, multiRefMode, 时长, 只看最近新增]);

  // 触底增量渲染
  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisibleCount((prev) => (prev >= 筛选后的主题.length ? prev : Math.min(筛选后的主题.length, prev + PAGE_SIZE)));
      }
    }, { root, rootMargin: '80px' });
    io.observe(sentinel);
    return () => io.disconnect();
  }, [筛选后的主题.length]);

  const 分类统计 = useMemo(() => {
    const counts: Record<string, number> = { 全部: THEME_LIBRARY.length };
    THEME_CATEGORIES.forEach((c) => {
      counts[c.key] = THEME_LIBRARY.filter((t) => t.category === c.key).length;
    });
    return counts;
  }, []);

  const 随机抽取 = useCallback(() => {
    if (只看最近新增) {
      // 最近新增视图下从当前筛选池（含最近新增限制）中随机抽取
      const pool = [...筛选后的主题];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      set已选主题列表(pool.slice(0, 随机抽取数量));
      return;
    }
    const 结果 = 随机抽取主题(
      随机抽取数量,
      选中分类 === '全部' ? undefined : 选中分类 as ThemeCategory,
      选中强度 === '全部' ? undefined : 选中强度 as Intensity
    );
    set已选主题列表(结果);
  }, [随机抽取数量, 选中分类, 选中强度, 只看最近新增, 筛选后的主题]);

  const 切换主题选中 = useCallback((theme: ThemeEntry) => {
    set已选主题列表((prev) => {
      const 已选 = prev.some((t) => t.id === theme.id);
      return 已选 ? prev.filter((t) => t.id !== theme.id) : [...prev, theme];
    });
  }, []);

  const 清除已选 = useCallback(() => set已选主题列表([]), []);

  const 应用单个主题 = useCallback((theme: ThemeEntry) => {
    const 提示词 = 主题转视频提示词(theme, 时长, workflowId);
    setActiveTheme({ themeId: theme.id, themeTitle: theme.title, prompt: 提示词 });
    on应用提示词(提示词, 时长);
  }, [时长, on应用提示词, workflowId]);

  const 应用全部已选 = useCallback(() => {
    if (已选主题列表.length === 0) return;
    // 默认填入第一个主题的提示词
    const firstPrompt = 主题转视频提示词(已选主题列表[0], 时长, workflowId);
    setActiveTheme({ themeId: 已选主题列表[0].id, themeTitle: 已选主题列表[0].title, prompt: firstPrompt });
    on应用提示词(firstPrompt, 时长);
    // 同时通知父组件所有主题数据（用于渲染标签切换 UI）
    on单独填入?.(已选主题列表, 时长);
  }, [已选主题列表, 时长, on应用提示词, on单独填入, workflowId]);

  const 处理批量生成 = useCallback(async () => {
    if (已选主题列表.length === 0) return;
    if (!on批量生成) {
      // 无批量回调时降级为合并应用
      应用全部已选();
      return;
    }
    set批量生成中(true);
    set批量进度(0);
    try {
      await on批量生成(已选主题列表, 时长);
    } finally {
      set批量生成中(false);
      set批量进度(0);
    }
  }, [已选主题列表, 时长, on批量生成, 应用全部已选]);

  const 时长Info = 时长选项.find((o) => o.value === 时长)!;
  /** 单主题镜头数：强制凌辱按工作流节奏档位（Chain 30s / Pika 15s），其余按通用时长表。 */
  const 主题镜头数 = useCallback((theme: ThemeEntry): number => {
    return isForcedTheme(theme, theme.beat60s.map((b) => b.prompt))
      ? forcedShotCountForWorkflow(时长, workflowId)
      : 时长镜头数(时长);
  }, [时长, workflowId]);

  return (
    <div className="space-y-3">
      {/* ── 顶部工具栏 ── */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* 时长选择 */}
        <div className="flex items-center gap-1.5 bg-bg-elevated rounded-lg p-1">
          <Clock size={13} className="text-text-tertiary ml-1" />
          {时长选项.map((opt) => (
            <button
              key={opt.value}
              onClick={() => set时长(opt.value)}
              className={`px-2 py-1 rounded-md text-xs font-medium transition-all ${时长 === opt.value ? opt.color : 'text-text-secondary hover:bg-bg-hover'}`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* 随机抽取数量 */}
        <div className="flex items-center gap-1.5 bg-bg-elevated rounded-lg px-2 py-1">
          <Zap size={13} className="text-text-tertiary" />
          <span className="text-xs text-text-secondary">抽取</span>
          {[3, 5, 8].map((n) => (
            <button
              key={n}
              onClick={() => set随机抽取数量(n)}
              className={`w-6 h-6 rounded text-xs font-medium transition-all ${随机抽取数量 === n ? 'bg-primary text-white' : 'text-text-secondary hover:bg-bg-hover'}`}
            >
              {n}
            </button>
          ))}
          <span className="text-xs text-text-secondary">个</span>
        </div>

        {/* 随机抽取 */}
        <button
          onClick={随机抽取}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-violet-500 to-purple-500 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-all"
        >
          <Shuffle size={13} />
          随机抽取
        </button>

        {/* 主题总数 */}
        <div className="ml-auto text-xs text-text-tertiary">
          {只看最近新增 ? `最近新增 ${筛选后的主题.length} 个主题` : 搜索词.trim() ? `搜索到 ${筛选后的主题.length} 个` : 选中分类 !== '全部' ? `共 ${筛选后的主题.length} 个主题` : `共 ${分类统计.全部} 个主题`}
        </div>
      </div>

      {/* ── 搜索栏 ── */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none" />
        <input
          type="text"
          value={搜索词}
          onChange={(e) => { set搜索词(e.target.value); set选中分类('全部'); set关系筛选('全部'); set只看最近新增(false); }}
          placeholder="搜索主题名称、描述、场景..."
          className="w-full pl-9 pr-4 py-2 rounded-xl bg-bg-elevated border border-border text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
        />
        {搜索词 && (
          <button
            onClick={() => { set搜索词(''); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-primary"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* ── 分类标签行 ── */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          onClick={() => { set选中分类('全部'); set关系筛选('全部'); set搜索词(''); set只看最近新增(false); }}
          className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${选中分类 === '全部' && !只看最近新增 ? 'bg-primary text-white border-primary' : 'bg-bg-elevated text-text-secondary border-border hover:border-primary'}`}
        >
          全部 ({分类统计.全部})
        </button>
        <button
          onClick={() => { set只看最近新增((v) => !v); set选中分类('全部'); set关系筛选('全部'); set搜索词(''); }}
          title={`最近 ${RECENT_THEME_DAYS} 天入库的新主题`}
          className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${只看最近新增 ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:border-emerald-500'}`}
        >
          最近新增 ({最近新增数量})
        </button>
        {THEME_CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            onClick={() => { set选中分类(cat.key); set关系筛选('全部'); set搜索词(''); set只看最近新增(false); }}
            className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${选中分类 === cat.key && !只看最近新增 ? `bg-primary text-white border-primary` : 'bg-bg-elevated text-text-secondary border-border hover:border-primary'}`}
          >
            {cat.label} ({分类统计[cat.key] || 0})
          </button>
        ))}
      </div>

      {/* ── 强制凌辱：关系 / 人数组合筛选 ── */}
      {选中分类 === '强制凌辱' && !搜索词.trim() && (
        <div className="flex items-center gap-1.5 flex-wrap rounded-xl border border-fuchsia-100 bg-fuchsia-50/40 px-2.5 py-2">
          <span className="text-[11px] font-semibold text-text-secondary">关系：</span>
          {FORCED_RELATION_FILTERS.filter((f) => f === '全部' || f === '强奸' || f === '轮奸').map((filter) => (
            <button
              key={filter}
              onClick={() => set关系筛选(filter)}
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-all ${
                关系筛选 === filter
                  ? 'bg-fuchsia-600 text-white border-fuchsia-600'
                  : 'bg-white text-text-secondary border-border hover:border-fuchsia-300'
              }`}
            >
              {filter}
            </button>
          ))}
          <span className="text-[11px] font-semibold text-text-secondary ml-2">多人：</span>
          {FORCED_RELATION_FILTERS.filter((f) => f === '两男两女' || f === '两男一女' || f === '一男两女' || f === '多男一女').map((filter) => (
            <button
              key={filter}
              onClick={() => set关系筛选(filter)}
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-all ${
                关系筛选 === filter
                  ? 'bg-fuchsia-600 text-white border-fuchsia-600'
                  : 'bg-white text-text-secondary border-border hover:border-fuchsia-300'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      )}

      {/* ── 强度筛选 ── */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-text-tertiary">强度：</span>
        {[
          { key: '全部' as const, label: '全部' },
          { key: 'light' as const, label: '轻度' },
          { key: 'medium' as const, label: '中度' },
          { key: 'heavy' as const, label: '重度' },
        ].map((opt) => (
          <button
            key={opt.key}
            onClick={() => set选中强度(opt.key)}
            className={`px-2 py-0.5 rounded text-xs font-medium transition-all ${选中强度 === opt.key
              ? opt.key === '全部' ? 'bg-primary text-white' : INTENSITY_LABELS[opt.key as Intensity].color
              : 'bg-bg-elevated text-text-secondary hover:bg-bg-hover'
            }`}
          >
            {opt.label}
          </button>
        ))}
        <span className="ml-2 text-xs text-text-tertiary">| {时长Info.shots} 镜头（按主题自适应）</span>
      </div>

      {/* ── 已选主题操作栏（选中时固定显示） ── */}
      {已选主题列表.length > 0 && (
        <div className="bg-gradient-to-r from-amber-100 to-orange-100 border border-amber-300 rounded-xl p-3 space-y-2 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <Check size={13} className="text-amber-600" />
                <span className="text-xs font-semibold text-amber-700">已选 {已选主题列表.length} 个主题</span>
              </div>
              <div className="h-3 w-px bg-amber-200" />
              <span className="text-[11px] text-amber-600">{时长Info.label} · 预计 {已选主题列表.reduce((sum, t) => sum + 主题镜头数(t), 0)} 个镜头</span>
            </div>
            <div className="flex items-center gap-2">
              {/* 批量生成 */}
              {on批量生成 && (
                <button
                  onClick={处理批量生成}
                  disabled={批量生成中}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-orange-600 to-red-600 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-all disabled:opacity-70"
                >
                  {批量生成中 ? (
                    <><Loader2 size={12} className="animate-spin" /> 生成中... ({批量进度}/{已选主题列表.length})</>
                  ) : (
                    <><Layers size={12} />批量生成 {已选主题列表.length} 个视频</>
                  )}
                </button>
              )}
              {/* 单独填入（每个主题单独填入各自提示词到主题词列表） */}
              <button
                onClick={应用全部已选}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-lg text-xs font-semibold hover:opacity-90 transition-all shadow-sm"
              >
                单独填入
              </button>
              {/* 清除 */}
              <button
                onClick={清除已选}
                className="px-2 py-1.5 text-xs text-amber-600 hover:text-amber-800 transition-colors"
              >
                清除
              </button>
            </div>
          </div>

          {/* 缩略预览条（增大 + 显示日式词） */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {已选主题列表.map((theme) => {
              const catDef = THEME_CATEGORIES.find((c) => c.key === theme.category);
              const jpTag = (theme.japaneseKeywords ?? catDef?.japanese ?? [])[0];
              return (
                <div
                  key={theme.id}
                  className="flex-shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 bg-white rounded-xl border border-amber-200 shadow-sm"
                >
                  <span className="text-[11px] font-bold text-amber-700 whitespace-nowrap">{theme.title}</span>
                  {jpTag && (
                    <span className="text-[9px] px-1 py-0.5 rounded-full bg-pink-50 border border-pink-200 text-pink-600 font-medium whitespace-nowrap"
                      style={{ fontFamily: '"Noto Sans JP", "Hiragino Sans", sans-serif' }}>
                      {jpTag}
                    </span>
                  )}
                  <span className={`text-[9px] px-1 rounded-full font-medium ${INTENSITY_LABELS[theme.intensity].color}`}>
                    {INTENSITY_LABELS[theme.intensity].label}
                  </span>
                  <button
                    onClick={() => 切换主题选中(theme)}
                    className="text-amber-400 hover:text-amber-700 ml-0.5"
                  >
                    <X size={11} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 主题卡片网格（紧凑版：5 列 × 最多 3 行 = 15 个/屏，触底增量加载） ── */}
      <div
        ref={scrollRef}
        className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 overflow-y-auto pr-1"
        style={{ maxHeight: 'calc(3 * 228px + 2 * 0.5rem)' }}
      >
        {筛选后的主题.length === 0 ? (
          <div className="col-span-full text-center py-10 text-text-tertiary text-sm">
            <Layers size={28} className="mx-auto mb-2 opacity-40" />
            <p>该分类下暂无主题</p>
          </div>
        ) : (
          筛选后的主题.slice(0, visibleCount).map((theme) => {
            const 已选 = 已选主题列表.some((t) => t.id === theme.id);
            const 镜头数 = 主题镜头数(theme);
            const beats = 展开预览.has(theme.id) ? 提取H3分镜(theme, 时长, workflowId) : [];
            const intensityColor = INTENSITY_LABELS[theme.intensity];
            const catDef = THEME_CATEGORIES.find((c) => c.key === theme.category);
            const forcedTags = theme.category === '强制凌辱' ? getForcedThemeTags(theme.id, theme.category) : [];
            const japaneseTags = theme.japaneseKeywords ?? catDef?.japanese ?? [];
            const themeVideoList = videosByTheme.get(theme.id) ?? [];
            return (
              <div
                key={theme.id}
                className={`relative h-[228px] rounded-xl border-2 transition-all cursor-pointer hover:shadow-md flex flex-col overflow-hidden ${
                  已选
                    ? 'border-violet-400 bg-violet-50 ring-2 ring-violet-300'
                    : theme.multiRef
                    ? 'border-amber-300 bg-amber-50/50 hover:border-amber-400 hover:shadow-sm'
                    : 'border-border bg-bg-elevated hover:border-primary hover:shadow-sm'
                }`}
                onClick={() => 切换主题选中(theme)}
              >
                {/* 顶部：选中 + 标题 + 强度 */}
                <div className="px-2 pt-2 flex items-start gap-1.5">
                  <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                    已选 ? 'border-violet-500 bg-violet-500' : 'border-gray-300 bg-white'
                  }`}>
                    {已选 && <Check size={9} className="text-white" />}
                  </div>
                  <h3 className="text-[12px] font-bold text-text-primary leading-snug flex-1 min-w-0 line-clamp-2" title={theme.title}>
                    {theme.title}
                  </h3>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold flex-shrink-0 ${intensityColor.color}`}>
                    {intensityColor.label}
                  </span>
                </div>

                {/* 分类 + 镜头数 */}
                <div className="px-2 mt-1 flex items-center gap-1 flex-wrap">
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-full text-white font-bold bg-gradient-to-r ${catDef?.color ?? 'from-gray-400 to-gray-500'}`}>
                    {theme.category}
                  </span>
                  <span className="text-[9px] text-text-tertiary">{镜头数} 镜头 · {时长}秒</span>
                  {theme.multiRef && (
                    <span className="text-[9px] px-1 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold">多参考图</span>
                  )}
                  {theme.source && (
                    <span className="text-[9px] px-1 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold" title={`DMM ${theme.source.contentId} · 配信日 ${theme.source.deliveryDate}`}>DMM新作</span>
                  )}
                  {最近新增Ids.has(theme.id) && (
                    <span className="text-[9px] px-1 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold" title={theme.addedAt ? `入库日期 ${theme.addedAt}` : undefined}>最近新增</span>
                  )}
                </div>

                {/* 描述 */}
                <p className="px-2 mt-1 text-[10px] leading-[1.4] text-text-secondary line-clamp-2" title={theme.description}>
                  {theme.description}
                </p>

                {/* 标签 */}
                <div className="px-2 mt-1 flex flex-wrap gap-0.5 overflow-hidden max-h-[18px]">
                  {forcedTags.slice(0, 2).map((tag) => (
                    <span key={tag} className={`text-[9px] px-1 py-0.5 rounded-full border font-bold ${forcedThemeTagClass(tag)}`}>
                      {tag}
                    </span>
                  ))}
                  {japaneseTags.slice(0, 3).map((tag, i) => (
                    <span
                      key={i}
                      className="text-[9px] px-1 py-0.5 rounded-full bg-pink-50 border border-pink-200 text-pink-600 font-medium"
                      style={{ fontFamily: '"Noto Sans JP", "Hiragino Sans", sans-serif' }}
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                {/* 主题库生成的视频：小图标预览（点击播放/可删除）+ 日期，按日期倒序 */}
                {themeVideoList.length > 0 && (
                  <div className="px-2 mt-1 flex items-start gap-1.5 overflow-x-auto pb-0.5" onClick={(e) => e.stopPropagation()} data-theme-video-thumbs={theme.id}>
                    {themeVideoList.slice(0, 4).map((v, vi) => (
                      <div key={v.id} className="relative group shrink-0 w-[70px]">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setVideoModal({ theme, index: vi }); }}
                          title="点击播放视频"
                          className="relative block w-full h-9 rounded-md overflow-hidden bg-black border border-slate-700/40"
                        >
                          <video src={v.url} muted playsInline preload="metadata" className="w-full h-full object-cover pointer-events-none" />
                          <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <Play size={11} className="text-white drop-shadow" fill="currentColor" />
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => 删除主题视频(v, e)}
                          title="删除视频"
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center shadow opacity-90 hover:opacity-100"
                        >
                          <Trash2 size={8} />
                        </button>
                        <div className="mt-0.5 text-[8px] leading-none text-text-tertiary text-center whitespace-nowrap truncate" title={formatVideoDateTime(v.createdAt)}>
                          {formatVideoDate(v.createdAt)}
                        </div>
                      </div>
                    ))}
                    {themeVideoList.length > 4 && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setVideoModal({ theme, index: 0 }); }}
                        className="shrink-0 h-9 px-1 text-[9px] font-semibold text-rose-500 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100"
                      >
                        +{themeVideoList.length - 4}
                      </button>
                    )}
                  </div>
                )}

                {/* 展开分镜预览（覆盖在卡片内容区，内部滚动） */}
                <div className="flex-1 min-h-0 flex flex-col justify-end" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center border-t border-border/50">
                    <button
                      onClick={() => {
                        set展开预览((prev) => {
                          const next = new Set(prev);
                          if (next.has(theme.id)) next.delete(theme.id);
                          else next.add(theme.id);
                          return next;
                        });
                      }}
                      className="flex-1 min-w-0 flex items-center justify-between px-2 py-1 text-[10px] text-text-tertiary hover:text-primary"
                    >
                      <span className="flex items-center gap-1">
                        <Layers size={10} />
                        分镜 {镜头数}
                      </span>
                      <ChevronDown
                        size={11}
                        className={`transition-transform ${展开预览.has(theme.id) ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {themeVideoList.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setVideoModal({ theme, index: 0 }); }}
                        className="mr-1.5 shrink-0 flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-600 text-[9px] font-semibold hover:bg-rose-100 transition-all"
                      >
                        <Video size={9} />
                        查看视频
                      </button>
                    )}
                  </div>
                  {展开预览.has(theme.id) && (
                    <div className="absolute inset-x-0 bottom-6 top-[52px] z-10 bg-slate-50 border-t border-slate-200 overflow-y-auto p-2 space-y-1.5">
                      {beats.map((b) => (
                        <div key={b.shotNumber} className="text-[10px] leading-relaxed text-slate-700">
                          <span className="font-bold text-primary">[{b.scene}]</span>{' '}
                          <span className="text-slate-400 text-[9px]">镜头 {b.shotNumber}</span>
                          <div className="mt-0.5 text-slate-600">{b.prompt}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 操作按钮 */}
                <div className="px-2 pb-2 flex gap-1.5">
                  <button
                    onClick={(e) => { e.stopPropagation(); 应用单个主题(theme); }}
                    className="flex-1 py-1 rounded-lg bg-gradient-to-r from-primary to-primary/80 text-white text-[11px] font-bold hover:opacity-90 transition-all"
                  >
                    应用
                  </button>
                  {on批量生成 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        on批量生成([theme], 时长);
                      }}
                      disabled={批量生成中}
                      className="flex-1 py-1 rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 text-white text-[11px] font-bold hover:opacity-90 transition-all disabled:opacity-60"
                    >
                      生成
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
        {/* 触底哨兵 */}
        <div ref={sentinelRef} className="h-1 col-span-full" aria-hidden />
      </div>

      {/* ── 主题视频播放弹层（与姿势预设一致；支持多视频切换/删除） ── */}
      {videoModal && (() => {
        const list = videosByTheme.get(videoModal.theme.id) ?? [];
        if (list.length === 0) return null;
        const idx = Math.min(videoModal.index, list.length - 1);
        const v = list[idx];
        return createPortal(
          <div
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={() => setVideoModal(null)}
          >
            <div
              className="relative w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-700">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{videoModal.theme.title} · 生成视频</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {formatVideoDateTime(v.createdAt)}
                    {list.length > 1 ? ` · ${idx + 1}/${list.length}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => 删除主题视频(v, e)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-semibold transition-colors"
                  >
                    <Trash2 size={12} /> 删除视频
                  </button>
                  <button
                    type="button"
                    onClick={() => setVideoModal(null)}
                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors"
                    title="关闭"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div className="relative bg-black flex items-center justify-center" style={{ minHeight: '52vh' }}>
                <video key={v.id} src={v.url} controls autoPlay playsInline className="max-h-[66vh] w-full object-contain" />
                {list.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setVideoModal({ theme: videoModal.theme, index: (idx - 1 + list.length) % list.length })}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoModal({ theme: videoModal.theme, index: (idx + 1) % list.length })}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
              </div>
              {list.length > 1 && (
                <div className="flex gap-2 p-3 overflow-x-auto bg-slate-900">
                  {list.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setVideoModal({ theme: videoModal.theme, index: i })}
                      className={`relative shrink-0 w-[88px] rounded-lg overflow-hidden border-2 transition-all ${i === idx ? 'border-rose-400' : 'border-transparent opacity-70 hover:opacity-100'}`}
                    >
                      <video src={item.url} muted playsInline preload="metadata" className="w-full h-12 object-cover pointer-events-none bg-black" />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <Play size={13} className="text-white" fill="currentColor" />
                      </span>
                      <span className="block text-[8px] text-slate-300 bg-slate-800 py-0.5 text-center">
                        {formatVideoDate(item.createdAt)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
}
