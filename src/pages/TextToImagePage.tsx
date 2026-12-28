import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Settings2, Sparkles, ArrowLeftRight, Loader2 } from 'lucide-react';
import { TagPanel } from '../components/TagPanel';
import { ParameterSlider } from '../components/ParameterSlider';
import { ParameterSelect } from '../components/ParameterSelect';
import { RunningHubModelPicker } from '../components/RunningHubModelPicker';
import { DaotaiImagePanel, type DaotaiGenerationMode } from '../components/DaotaiImagePanel';
import { ImageGrid } from '../components/ImageGrid';
import { TaskList } from '../components/TaskList';
import { ErrorBoundary } from '../components/ErrorBoundary';
import type { TextToImageParams, QueuedTask } from '../types';
import { MAX_TASKS, type TaskManagerReturn } from '../hooks/useTaskManager';
import { DEFAULT_TXT2IMG_PARAMS, KREA2_TXT2IMG_PARAMS, QUALITY_BOOST_PROMPT } from '../constants';
import { WORKFLOW } from '../services/runninghub';
import type { WeightMode } from '../components/PromptEditor';
import { buildTxt2ImgNodeList } from '../utils/txt2imgNodeBuilder';
import { expandPrompt } from '../services/promptApi';
import { PosePresetSelector } from '../components/PosePresetSelector';
import { addFavorite, removeFavorite, getFavorites, getBackendUrl } from '../services/storage';
import { logger } from '../utils/clientLogger';
import { getLoraDefault, getCheckpointDefault, getUnetDefault, getDefaultWorkflow, setDefaultWorkflow } from '../services/modelDefaultsService';

interface SelectedTag {
  tag: string;
  weight: WeightMode;
  order: number;
}

interface DaotaiModelOption {
  key: string;
  name: string;
  t2i_only?: boolean;
}

const DAOTAI_MODEL_FALLBACK: DaotaiModelOption[] = [
  { key: 'krea2', name: 'Krea2 最强N版（文生图）' },
  { key: 'qwen-image-2.1', name: 'Qwen-Image-2.1（文生图）' },
  { key: 'moss', name: 'moss文生图' },
];

const DAOTAI_RATIO_OPTIONS = [
  { value: '16:9', label: '16:9 横屏' },
  { value: '9:16', label: '9:16 竖屏' },
  { value: '1:1', label: '1:1 方形' },
  { value: '4:3', label: '4:3 横屏' },
  { value: '3:4', label: '3:4 竖屏' },
  { value: '21:9', label: '21:9 宽屏' },
];

interface TextToImagePageProps {
  apiKey: string;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
  taskManager: TaskManagerReturn;
}

export function TextToImagePage({
  apiKey,
  onError,
  onSuccess,
  taskManager,
}: TextToImagePageProps) {
  // 启动时：合并用户保存的"默认模型"覆盖硬编码 DEFAULT_TXT2IMG_PARAMS
  const [params, setParams] = useState<TextToImageParams>(() => {
    const l1 = getLoraDefault('lora1');
    const l2 = getLoraDefault('lora2');
    const l3 = getLoraDefault('lora3');
    const wf = getDefaultWorkflow();
    const ckpt = getCheckpointDefault(wf);
    const unetDefault = getUnetDefault();
    const isKREA2 = wf === WORKFLOW.KREA2;
    return {
      ...DEFAULT_TXT2IMG_PARAMS,
      enableRandomPrompt: false,
      threeLoraRandomPrompt: false,
      workflowId: wf,
      width: isKREA2 ? KREA2_TXT2IMG_PARAMS.width : DEFAULT_TXT2IMG_PARAMS.width,
      height: isKREA2 ? KREA2_TXT2IMG_PARAMS.height : DEFAULT_TXT2IMG_PARAMS.height,
      imageCount: isKREA2 ? KREA2_TXT2IMG_PARAMS.imageCount : DEFAULT_TXT2IMG_PARAMS.imageCount,
      lora1Name: l1?.name ?? (isKREA2 ? KREA2_TXT2IMG_PARAMS.lora1Name : DEFAULT_TXT2IMG_PARAMS.lora1Name),
      lora1Weight: l1?.weight ?? (isKREA2 ? KREA2_TXT2IMG_PARAMS.lora1Weight : DEFAULT_TXT2IMG_PARAMS.lora1Weight),
      lora2Name: l2?.name ?? (isKREA2 ? KREA2_TXT2IMG_PARAMS.lora2Name : DEFAULT_TXT2IMG_PARAMS.lora2Name),
      lora2Weight: l2?.weight ?? (isKREA2 ? KREA2_TXT2IMG_PARAMS.lora2Weight : DEFAULT_TXT2IMG_PARAMS.lora2Weight),
      lora3Name: l3?.name ?? (isKREA2 ? KREA2_TXT2IMG_PARAMS.lora3Name : DEFAULT_TXT2IMG_PARAMS.lora3Name),
      lora3Weight: l3?.weight ?? (isKREA2 ? KREA2_TXT2IMG_PARAMS.lora3Weight : DEFAULT_TXT2IMG_PARAMS.lora3Weight),
      checkpoint: ckpt?.name ?? DEFAULT_TXT2IMG_PARAMS.checkpoint,
      unet: isKREA2 ? (unetDefault?.name ?? KREA2_TXT2IMG_PARAMS.unet ?? '') : '',
    };
  });

  // 当前保存的默认工作流标签
  const currentDefaultLabel = (() => {
    const wf = getDefaultWorkflow();
    if (wf === WORKFLOW.KREA2) return 'Krea2 文生图';
    if (wf === WORKFLOW.REALISTIC_V3) return '真实 V3 模型';
    if (wf === WORKFLOW.REALISTIC_BATCH) return '真实系批量文生图';
    if (wf === WORKFLOW.THREE_LORA) return '3LoRA 模型';
    return '3LoRA 模型';
  })();

  // ── 导演台 / 原官方 Krea2 文生图（受控状态由本组件持有，传给 DaotaiImagePanel） ──
  // 原本在 DaotaiImagePanel 内部 useState 的几个状态现在上提到这里：
  //   - 底部「开始生成」按钮要根据 generationMode 走不同分派（daotai vs 原官方）
  //   - 标签库 / 图片姿势预设 需要在 daotai 模式下写入 daotaiPrompt
  //   - 单向数据流：props 传入 DaotaiImagePanel，state 变更通过 onXxxChange 回传
  const [generationMode, setGenerationMode] = useState<DaotaiGenerationMode>('daotai');
  const [daotaiPrompt, setDaotaiPrompt] = useState('');
  const [daotaiModelKey, setDaotaiModelKey] = useState<string>('krea2');
  // 默认竖屏 9:16（用户要求：默认导演台 Krea2 文生图比例 = 9:16 竖屏）
  const [daotaiRatio, setDaotaiRatio] = useState<string>('9:16');
  const [daotaiBatch, setDaotaiBatch] = useState<number>(1);
  const [daotaiModels, setDaotaiModels] = useState<DaotaiModelOption[]>(DAOTAI_MODEL_FALLBACK);

  // 拉取后端可用的导演台文生图模型列表（失败时保留内置兜底）
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const base = getBackendUrl().replace(/\/$/, '');
        const resp = await fetch(`${base}/api/daotai/image/models`);
        if (!resp.ok) return;
        const data = (await resp.json()) as { models?: DaotaiModelOption[] };
        const list = (data.models || [])
          .filter((m) => m && m.key && (m.t2i_only || m.key === 'qwen-image-2.1'))
          .map((m) => ({ key: m.key, name: m.name || m.key }));
        if (!cancelled && list.length > 0) setDaotaiModels(list);
      } catch {
        // 保留兜底列表
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (daotaiModels.length > 0 && !daotaiModels.some((m) => m.key === daotaiModelKey)) {
      setDaotaiModelKey(daotaiModels[0].key);
    }
  }, [daotaiModels, daotaiModelKey]);

  // Tag management
  const [positiveTags, setPositiveTags] = useState<SelectedTag[]>([]);
  const [negativeTags, setNegativeTags] = useState<SelectedTag[]>([]);
  const [tagCounter, setTagCounter] = useState(0);
  const [customPrompt, setCustomPrompt] = useState('');
  const [enableRandomPrompt, setEnableRandomPrompt] = useState(false);
  const [isR18Enabled, setIsR18Enabled] = useState(false);
  const [displayLang, setDisplayLang] = useState<'en' | 'zh'>('zh');

  // UI state — 桌面端两个折叠面板各自独立的 open 状态，避免和移动端的 advancedOpen 互相影响
  const [loraOpen, setLoraOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isGeneratingFromPrompt, setIsGeneratingFromPrompt] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expandedPrompt, setExpandedPrompt] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const updateParam = <K extends keyof TextToImageParams>(
    key: K,
    value: TextToImageParams[K]
  ) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  // Build tag-only prompt (for expand API — excludes customPrompt to avoid duplication)
  const buildTagPrompt = useCallback((): string => {
    const parts: string[] = [];
    positiveTags.forEach((item) => {
      if (item.weight === 'positive') {
        parts.push(`(${item.tag}:1.3)`);
      } else if (item.weight === 'negative') {
        parts.push(`[${item.tag}:0.7]`);
      } else {
        parts.push(item.tag);
      }
    });
    if (enableRandomPrompt) {
      parts.push(QUALITY_BOOST_PROMPT);
    }
    return parts.join(', ');
  }, [positiveTags, enableRandomPrompt]);

  // Build final prompt from tags + custom text (for actual generation)
  const buildFinalPrompt = useCallback((): string => {
    const parts: string[] = [];

    positiveTags.forEach((item) => {
      if (item.weight === 'positive') {
        parts.push(`(${item.tag}:1.3)`);
      } else if (item.weight === 'negative') {
        parts.push(`[${item.tag}:0.7]`);
      } else {
        parts.push(item.tag);
      }
    });

    if (customPrompt.trim()) {
      parts.push(customPrompt.trim());
    }

    if (enableRandomPrompt) {
      parts.push(QUALITY_BOOST_PROMPT);
    }

    return parts.join(', ');
  }, [positiveTags, customPrompt, enableRandomPrompt]);

  const buildNegativePrompt = useCallback((): string => {
    const parts: string[] = [];
    negativeTags.forEach((item) => {
      parts.push(item.tag);
    });
    return parts.join(', ') || 'lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, worst quality, low quality, normal quality, jpeg artifacts, signature, watermark, username, blurry, bad feet';
  }, [negativeTags]);

  const handleAddTag = useCallback((tag: string) => {
    const exists = [...positiveTags, ...negativeTags].some((t) => t.tag === tag);
    if (exists) return;

    setTagCounter((c) => c + 1);
    // Tags should always go to positiveTags regardless of R18 mode
    // so that expand can properly use them for prompt generation
    setPositiveTags((prev) => [...prev, { tag, weight: 'none', order: tagCounter }]);

    // 导演台 Krea2 模式：把 tag 同步追加到 DaotaiImagePanel 的提示词输入框（截图2位置）。
    // 原官方模式：保持原行为（只写入 positiveTags，customPrompt 不动）。
    if (generationMode === 'daotai') {
      setDaotaiPrompt((prev) => {
        const cur = prev.trim();
        // 避免重复追加同一个 tag（已存在就直接返回原值）
        if (cur && cur.toLowerCase().includes(tag.toLowerCase())) return prev;
        return cur ? `${prev.trimEnd()}, ${tag}` : tag;
      });
    }
  }, [positiveTags, negativeTags, tagCounter, generationMode]);

  const handleRemoveTag = useCallback((tag: string) => {
    setPositiveTags((prev) => prev.filter((t) => t.tag !== tag));
    setNegativeTags((prev) => prev.filter((t) => t.tag !== tag));
  }, []);

  // Refs to avoid stale closure issues in callbacks
  const positiveTagsRef = useRef(positiveTags);
  const negativeTagsRef = useRef(negativeTags);
  positiveTagsRef.current = positiveTags;
  negativeTagsRef.current = negativeTags;
  // Forward ref so handleOptimizePrompt can trigger handleGenerateFromPrompt
  // (defined later in the file) without a TDZ violation.
  const handleGenerateFromPromptRef = useRef<() => void>(() => {});

  const handleUpdateTagWeight = useCallback((tag: string, weight: WeightMode) => {
    if (weight === 'negative') {
      // Check where the tag currently is
      const inPositive = positiveTagsRef.current.some((t) => t.tag === tag);
      const inNegative = negativeTagsRef.current.some((t) => t.tag === tag);
      if (inPositive) {
        setPositiveTags((prev) => prev.filter((t) => t.tag !== tag));
        setTagCounter((c) => c + 1);
        setNegativeTags((prev) => [...prev, { tag, weight: 'negative', order: tagCounter }]);
      } else if (!inNegative) {
        setTagCounter((c) => c + 1);
        setNegativeTags((prev) => [...prev, { tag, weight: 'negative', order: tagCounter }]);
      }
    } else if (weight === 'positive') {
      const inPositive = positiveTagsRef.current.some((t) => t.tag === tag);
      const inNegative = negativeTagsRef.current.some((t) => t.tag === tag);
      if (inNegative) {
        setNegativeTags((prev) => prev.filter((t) => t.tag !== tag));
        setTagCounter((c) => c + 1);
        setPositiveTags((prev) => [...prev, { tag, weight: 'positive', order: tagCounter }]);
      } else if (!inPositive) {
        setTagCounter((c) => c + 1);
        setPositiveTags((prev) => [...prev, { tag, weight: 'positive', order: tagCounter }]);
      }
    } else {
      // weight === 'none': update in place
      setPositiveTags((prev) => prev.map((t) => t.tag === tag ? { ...t, weight } : t));
      setNegativeTags((prev) => prev.map((t) => t.tag === tag ? { ...t, weight } : t));
    }
  }, [tagCounter]);

  const handleMoveTagUp = useCallback((tag: string) => {
    setPositiveTags((prev) => {
      const idx = prev.findIndex((t) => t.tag === tag);
      if (idx <= 0) return prev;
      const next = [...prev];
      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      return next;
    });
  }, []);

  const handleMoveTagDown = useCallback((tag: string) => {
    setPositiveTags((prev) => {
      const idx = prev.findIndex((t) => t.tag === tag);
      if (idx < 0 || idx >= prev.length - 1) return prev;
      const next = [...prev];
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setPositiveTags([]);
    setNegativeTags([]);
    setCustomPrompt('');
    setEnableRandomPrompt(true);
    setTagCounter(0);
    // 导演台模式：清空 DaotaiImagePanel 提示词输入框，保证两侧状态一致
    if (generationMode === 'daotai') {
      setDaotaiPrompt('');
    }
  }, [generationMode]);

  const handlePoseSelect = useCallback((posePrompt: string, poseName: string) => {
    // 导演台 Krea2 模式：姿势预设直接替换 DaotaiImagePanel 的提示词输入框（截图2位置）
    if (generationMode === 'daotai') {
      setDaotaiPrompt(posePrompt);
      onSuccess(`已切换姿势到导演台 Krea2: ${poseName}`);
      return;
    }
    // 原官方模式：保持原行为（覆盖 customPrompt）
    setCustomPrompt(posePrompt);
    onSuccess(`已切换姿势: ${poseName}`);
  }, [generationMode, onSuccess]);

  const handleToggleFavorite = (imageUrl: string) => {
    // Use imageRef for lookup since addFavorite stores the URL in imageRef field
    const existing = getFavorites().find((f) => f.imageRef === imageUrl);
    if (existing) {
      removeFavorite(existing.id);
    } else {
      addFavorite({ imageUrl, source: 'history', r18: isR18Enabled });
    }
    setRefreshKey((k) => k + 1);
  };

  const handleOptimizePrompt = useCallback(async () => {
    // Use tags-only for expand (avoid duplicating customPrompt which is shown in textarea separately)
    const tagPart = buildTagPrompt();
    const userText = customPrompt.trim();
    // Send tags + user-typed text to expand API together
    const combined = userText
      ? `${tagPart}, ${userText}`
      : tagPart;

    if (!combined.trim()) return;

    // Extract ethnicity hint from input to pick the right diversity variant
    const lower = combined.toLowerCase();
    const isWestern = /\b(european|western|american|british|french|italian|german|blonde|blue eyes|pale|r18)\b/.test(lower);
    const isEastAsian = /\b(east asian|chinese|japanese|korean|black|african|dark skin|indian|south asian)\b/.test(lower);
    const variantIndex = isEastAsian ? 0 : isWestern ? 1 : 0;

    setIsOptimizing(true);
    try {
      const res = await expandPrompt(combined, 'image', isR18Enabled, 1, variantIndex);
      if (res.results.length > 0) {
        // Put expanded result in the separate output field, NOT the input field
        setExpandedPrompt(res.results[0].prompt);
      }
    } catch {
      // silently fail
    } finally {
      setIsOptimizing(false);
    }
    // Auto-submit image generation right after expansion completes — the
    // "自由提示词" button now expands AND submits in a single click instead of
    // forcing the user to click "生图" a second time.
    handleGenerateFromPromptRef.current();
  }, [buildTagPrompt, customPrompt, isR18Enabled]);

  const handleGenerateFromPrompt = useCallback(async () => {
    const textToUse = expandedPrompt.trim() || customPrompt.trim();
    if (!textToUse) return;
    if (taskManager.isFull) {
      onError(`任务队列已满（最多 ${MAX_TASKS} 个任务），请等待当前任务完成`);
      return;
    }
    setIsGeneratingFromPrompt(true);
    try {
      const negPrompt = buildNegativePrompt();
      const prompt = `${textToUse}, ${QUALITY_BOOST_PROMPT}`;
      const nodeList = buildTxt2ImgNodeList({
        workflowId: params.workflowId || getDefaultWorkflow(),
        width: params.width,
        height: params.height,
        imageCount: params.imageCount,
        prompt,
        negativePrompt: negPrompt,
        lora1Name: params.lora1Name || undefined,
        lora1Weight: params.lora1Weight,
        lora2Name: params.lora2Name || undefined,
        lora2Weight: params.lora2Weight,
        lora3Name: params.lora3Name || undefined,
        lora3Weight: params.lora3Weight,
        checkpoint: params.checkpoint || undefined,
        unet: params.workflowId === WORKFLOW.KREA2 ? (params.unet || undefined) : undefined,
        threeLoraRandomPrompt: params.threeLoraRandomPrompt,
      });
      await taskManager.addTask('txt2img', nodeList, textToUse, params.workflowId || undefined);
      onSuccess('任务已提交');
    } catch (err) {
      onError(err instanceof Error ? err.message : '提交失败');
    } finally {
      setIsGeneratingFromPrompt(false);
    }
  }, [expandedPrompt, customPrompt, params, taskManager, buildNegativePrompt, onError, onSuccess]);
  // Keep ref in sync so handleOptimizePrompt (defined earlier) can safely call us.
  handleGenerateFromPromptRef.current = handleGenerateFromPrompt;

  const buildNodeList = useCallback(() => {
    const finalPrompt = buildFinalPrompt();
    const negPrompt = buildNegativePrompt();

    return buildTxt2ImgNodeList({
      workflowId: params.workflowId || getDefaultWorkflow(),
      width: params.width,
      height: params.height,
      imageCount: params.imageCount,
      prompt: finalPrompt,
      negativePrompt: negPrompt,
      lora1Name: params.lora1Name || undefined,
      lora1Weight: params.lora1Weight,
      lora2Name: params.lora2Name || undefined,
      lora2Weight: params.lora2Weight,
      lora3Name: params.lora3Name || undefined,
      lora3Weight: params.lora3Weight,
      checkpoint: params.checkpoint || undefined,
      unet: params.workflowId === WORKFLOW.KREA2 ? (params.unet || undefined) : undefined,
      threeLoraRandomPrompt: params.threeLoraRandomPrompt,
    });
  }, [params, buildFinalPrompt, buildNegativePrompt]);

  const handleGenerate = async () => {
    if (isSubmitting) return;
    // 导演台模式：底部「开始生成」按钮走导演台 Krea2 / Krea2-muse 通道（免扣费）
    if (generationMode === 'daotai') {
      const userText = daotaiPrompt.trim();
      if (!userText) {
        onError('请在导演台 Krea2 提示词框输入提示词，或点击标签库标签 / 图片姿势预设自动填入');
        return;
      }
      if (taskManager.isFull) {
        onError(`任务队列已满（最多 ${MAX_TASKS} 个任务），请等待当前任务完成`);
        return;
      }
      setIsSubmitting(true);
      try {
        // model 原样透传给后端（后端按 IMG_WF_REGISTRY.key 匹配工作流），未知 key 回落 krea2
        const KNOWN = ['krea2', 'krea2-muse', 'qwen-image-2.1', 'moss'];
        const finalModel = (KNOWN.includes(daotaiModelKey) ? daotaiModelKey : 'krea2') as 'krea2' | 'krea2-muse' | 'qwen-image-2.1' | 'moss';
        const finalPrompt = `${QUALITY_BOOST_PROMPT}, ${userText}`;
        await taskManager.addDaotaiImgTask(
          { model: finalModel, ratio: daotaiRatio, batch: 1, refs: [] },
          finalPrompt,
        );
        const MODEL_LABELS: Record<string, string> = { krea2: 'Krea2', 'qwen-image-2.1': 'Qwen-Image-2.1', moss: 'moss文生图' };
        onSuccess(`已提交导演台 ${MODEL_LABELS[finalModel] || finalModel}`);
        setDaotaiPrompt('');
      } catch (err) {
        onError(err instanceof Error ? err.message : '提交失败');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    // 原官方 Krea2 模式：底部「开始生成」按钮走 RunningHub WORKFLOW.KREA2
    const finalPrompt = buildFinalPrompt();
    if (!finalPrompt.trim() && !params.prompt.trim()) {
      onError('请输入提示词或选择至少一个标签');
      return;
    }
    if (taskManager.isFull) {
      onError(`任务队列已满（最多 ${MAX_TASKS} 个任务），请等待当前任务完成`);
      return;
    }
    setIsSubmitting(true);
    try {
      const nodeList = buildNodeList();
      const combinedPrompt = customPrompt || params.prompt || finalPrompt;
      await taskManager.addTask('txt2img', nodeList, combinedPrompt, params.workflowId || undefined);
      onSuccess('任务已提交');
    } catch (err) {
      onError(err instanceof Error ? err.message : '提交失败');
    } finally {
      setIsSubmitting(false);
    }
  };

  // TextToImagePage 顶部 TaskList：显示官方 txt2img 工作流任务 + 导演台文生图任务
  // 导演台文生图任务 workflowType 是 'daotai-img'，需要用 daotaiConfig.model 区分：
  // - krea2 / qwen-image-2.1：文生图，在 TextToImagePage 显示
  // - krea2-muse：图生图，在 ImageToImagePage 显示
  const txt2imgTasks = taskManager.tasks.filter((t: QueuedTask) =>
    t.workflowType === 'txt2img' ||
    (t.workflowType === 'daotai-img' &&
      (t.daotaiConfig?.model === 'krea2' || t.daotaiConfig?.model === 'qwen-image-2.1' || t.daotaiConfig?.model === 'moss'))
  );
  // 全量收集每个任务的图片（导演台后端固定返回 2 张图，前端不过滤不裁剪，全部展示）
  const allImages = txt2imgTasks.flatMap((t: QueuedTask) => t.images);

  const totalSelected = positiveTags.length + negativeTags.length;
  const officialLabel = `原官方 ${currentDefaultLabel.replace('文生图', '').trim()}`;
  const dimOptions = (current: number) =>
    Array.from(new Set([...Array.from({ length: 25 }, (_, i) => 512 + i * 64), current])).sort((a, b) => a - b);

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Sticky 顶部工具栏：模式切换 + 参数 + 开始生成（滚动时始终可见） */}
      <div className="sticky top-[104px] lg:top-[101px] z-30 rounded-xl border border-border bg-white/95 backdrop-blur-md shadow-lg shadow-primary/5 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* 模式切换 */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Sparkles size={14} className={generationMode === 'daotai' ? 'text-accent' : 'text-primary'} />
            <button
              type="button"
              onClick={() => setGenerationMode(generationMode === 'daotai' ? 'official' : 'daotai')}
              disabled={taskManager.isFull || isSubmitting}
              title="切换 导演台 Krea2 / 原官方工作流"
              className="flex items-center gap-1 h-8 px-2.5 rounded-lg border border-border bg-bg-elevated hover:bg-bg-hover text-[11px] font-medium text-text-primary transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <ArrowLeftRight size={11} className="text-text-tertiary" />
              {generationMode === 'daotai' ? '导演台 Krea2' : officialLabel}
            </button>
            <span className={`text-[10px] font-medium whitespace-nowrap ${generationMode === 'daotai' ? 'text-accent' : 'text-text-tertiary'}`}>
              {generationMode === 'daotai' ? '免扣费' : '扣费'}
            </span>
          </div>

          <div className="h-5 w-px bg-border hidden sm:block shrink-0" />

          {generationMode === 'daotai' ? (
            <>
              <label className="flex items-center gap-1 shrink-0">
                <span className="text-[11px] text-text-tertiary whitespace-nowrap">模型</span>
                <select
                  value={daotaiModelKey}
                  onChange={(e) => setDaotaiModelKey(e.target.value)}
                  disabled={taskManager.isFull || isSubmitting}
                  className="h-8 max-w-[150px] sm:max-w-[190px] rounded-lg border border-border bg-bg-elevated px-2 text-xs font-medium text-text-primary focus:outline-none focus:border-primary disabled:opacity-50"
                >
                  {daotaiModels.map((m) => (
                    <option key={m.key} value={m.key}>{m.name}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1 shrink-0">
                <span className="text-[11px] text-text-tertiary whitespace-nowrap">比例</span>
                <select
                  value={daotaiRatio}
                  onChange={(e) => setDaotaiRatio(e.target.value)}
                  disabled={taskManager.isFull || isSubmitting}
                  className="h-8 rounded-lg border border-border bg-bg-elevated px-2 text-xs font-medium text-text-primary focus:outline-none focus:border-primary disabled:opacity-50"
                >
                  {DAOTAI_RATIO_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1 shrink-0">
                <span className="text-[11px] text-text-tertiary whitespace-nowrap">张数</span>
                <select
                  value={daotaiBatch}
                  onChange={(e) => setDaotaiBatch(Number(e.target.value))}
                  disabled
                  className="h-8 rounded-lg border border-border bg-bg-elevated px-2 text-xs font-medium text-text-primary disabled:opacity-70"
                >
                  <option value={1}>2 张（固定）</option>
                </select>
              </label>
            </>
          ) : (
            <>
              <label className="flex items-center gap-1 shrink-0">
                <span className="text-[11px] text-text-tertiary whitespace-nowrap">宽</span>
                <select
                  value={params.width}
                  onChange={(e) => updateParam('width', Number(e.target.value))}
                  disabled={taskManager.isFull || isSubmitting}
                  className="h-8 rounded-lg border border-border bg-bg-elevated px-2 text-xs font-medium text-text-primary focus:outline-none focus:border-primary disabled:opacity-50"
                >
                  {dimOptions(params.width).map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1 shrink-0">
                <span className="text-[11px] text-text-tertiary whitespace-nowrap">高</span>
                <select
                  value={params.height}
                  onChange={(e) => updateParam('height', Number(e.target.value))}
                  disabled={taskManager.isFull || isSubmitting}
                  className="h-8 rounded-lg border border-border bg-bg-elevated px-2 text-xs font-medium text-text-primary focus:outline-none focus:border-primary disabled:opacity-50"
                >
                  {dimOptions(params.height).map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1 shrink-0">
                <span className="text-[11px] text-text-tertiary whitespace-nowrap">张数</span>
                <select
                  value={params.imageCount}
                  onChange={(e) => updateParam('imageCount', Number(e.target.value))}
                  disabled={taskManager.isFull || isSubmitting}
                  className="h-8 rounded-lg border border-border bg-bg-elevated px-2 text-xs font-medium text-text-primary focus:outline-none focus:border-primary disabled:opacity-50"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>{n} 张</option>
                  ))}
                </select>
              </label>
            </>
          )}

          {/* 开始生成：紧贴张数右侧 */}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={taskManager.isFull || isSubmitting}
            title={generationMode === 'official' ? `已选 ${totalSelected} 个标签` : undefined}
            className={`flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
              taskManager.isFull || isSubmitting
                ? 'bg-bg-elevated text-text-tertiary cursor-not-allowed'
                : 'bg-primary text-white hover:bg-primary-hover shadow-sm'
            }`}
          >
            {isSubmitting ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            {isSubmitting ? '生成中…' : taskManager.isFull ? '队列已满' : '开始生成'}
          </button>
        </div>
      </div>

      {/* Task list */}
      <TaskList
        tasks={txt2imgTasks}
        onCancel={taskManager.cancelTask}
        onClearCompleted={taskManager.clearCompleted}
        onRegenerate={taskManager.regenerateTask}
      />

      {/* 导演台 Krea2 提示词面板（仅导演台模式显示；参数已移到顶部固定栏） */}
      {generationMode === 'daotai' && (
        <DaotaiImagePanel
          prompt={daotaiPrompt}
          onPromptChange={setDaotaiPrompt}
          modelName={daotaiModels.find((m) => m.key === daotaiModelKey)?.name}
          taskManager={taskManager}
        />
      )}

      {/* Desktop: Two-column layout */}
      <div className="hidden xl:block">
        {/* Main content: Tag panel (full width on desktop) */}
        <TagPanel
          positiveTags={positiveTags}
          negativeTags={negativeTags}
          customPrompt={customPrompt}
          enableRandomPrompt={enableRandomPrompt}
          isR18Enabled={isR18Enabled}
          displayLang={displayLang}
          onCustomPromptChange={setCustomPrompt}
          onAddTag={handleAddTag}
          onRemoveTag={handleRemoveTag}
          onUpdateTagWeight={handleUpdateTagWeight}
          onMoveTagUp={handleMoveTagUp}
          onMoveTagDown={handleMoveTagDown}
          onClearAll={handleClearAll}
          onEnableRandomPrompt={setEnableRandomPrompt}
          onEnableR18={() => setIsR18Enabled(!isR18Enabled)}
          onDisplayLangChange={setDisplayLang}
          disabled={taskManager.isFull}
          onOptimizePrompt={handleOptimizePrompt}
          isOptimizing={isOptimizing}
          onGenerateFromPrompt={handleGenerateFromPrompt}
          isGeneratingFromPrompt={isGeneratingFromPrompt}
          expandedPrompt={expandedPrompt}
          onExpandedPromptChange={setExpandedPrompt}
        />

        {/* 预设姿势 */}
        <PosePresetSelector type="image" onSelect={handlePoseSelect} disabled={taskManager.isFull} forceUnlock={true} />

        {/* LoRA 参数 — 桌面端独立折叠面板 */}
        <div className="border border-border rounded-xl bg-white overflow-hidden">
          <div
            onClick={() => { logger.logSectionToggle('LoRA 参数', !loraOpen); setLoraOpen((v) => !v); }}
            className="w-full px-4 py-3 flex items-center justify-between bg-bg-elevated hover:bg-bg-hover transition-colors cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex items-center gap-2">
              <Settings2 size={14} className="text-text-tertiary" />
              <span className="text-sm font-medium text-text-primary">LoRA 参数</span>
            </div>
            <svg
              className={`w-4 h-4 text-text-tertiary transition-transform ${loraOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          {loraOpen && (
            <div className="p-3 border-t border-border">
              <ErrorBoundary name="LoRA参数">
                <div className="grid grid-cols-1 gap-4">
                  {/* LoRA 1 */}
                  <div className="space-y-2">
                    <div className="text-xs text-text-tertiary font-medium">LoRA 1</div>
                    <RunningHubModelPicker
                      label="LoRA 1"
                      kind="lora"
                      value={params.lora1Name || ''}
                      onChange={(name) => updateParam('lora1Name', name)}
                      onSelectWithDefaults={(entry) => updateParam('lora1Weight', entry.defaultWeight)}
                      disabled={taskManager.isFull}
                    />
                    <div className="w-32">
                      <ParameterSlider
                        label="权重"
                        value={params.lora1Weight}
                        min={0}
                        max={2}
                        step={0.05}
                        onChange={(v) => updateParam('lora1Weight', v)}
                        disabled={taskManager.isFull}
                      />
                    </div>
                  </div>

                  {/* LoRA 2 */}
                  <div className="space-y-2">
                    <div className="text-xs text-text-tertiary font-medium">LoRA 2</div>
                    <RunningHubModelPicker
                      label="LoRA 2"
                      kind="lora"
                      value={params.lora2Name || ''}
                      onChange={(name) => updateParam('lora2Name', name)}
                      onSelectWithDefaults={(entry) => updateParam('lora2Weight', entry.defaultWeight)}
                      disabled={taskManager.isFull}
                    />
                    <div className="w-32">
                      <ParameterSlider
                        label="权重"
                        value={params.lora2Weight}
                        min={0}
                        max={2}
                        step={0.05}
                        onChange={(v) => updateParam('lora2Weight', v)}
                        disabled={taskManager.isFull}
                      />
                    </div>
                  </div>

                  {/* LoRA 3 */}
                  <div className="space-y-2">
                    <div className="text-xs text-text-tertiary font-medium">LoRA 3</div>
                    <RunningHubModelPicker
                      label="LoRA 3"
                      kind="lora"
                      value={params.lora3Name || ''}
                      onChange={(name) => updateParam('lora3Name', name)}
                      onSelectWithDefaults={(entry) => updateParam('lora3Weight', entry.defaultWeight)}
                      disabled={taskManager.isFull}
                    />
                    <div className="w-32">
                      <ParameterSlider
                        label="权重"
                        value={params.lora3Weight}
                        min={0}
                        max={2}
                        step={0.05}
                        onChange={(v) => updateParam('lora3Weight', v)}
                        disabled={taskManager.isFull}
                      />
                    </div>
                  </div>

                  {/* Checkpoint */}
                  <div>
                    <RunningHubModelPicker
                      label="Checkpoint 模型"
                      kind="checkpoint"
                      value={params.checkpoint || ''}
                      onChange={(name) => updateParam('checkpoint', name)}
                      placeholder={params.workflowId === WORKFLOW.THREE_LORA ? '默认 Illustrious NSFW v10' : params.workflowId === WORKFLOW.KREA2 ? '默认 krea-2-raw (官方底模)' : '留空使用默认模型'}
                      disabled={taskManager.isFull}
                    />
                  </div>
                </div>
              </ErrorBoundary>
            </div>
          )}
        </div>

        {/* 高级选项 — 桌面端独立折叠面板（与移动端内容一致：工作流选择 / 默认模型开关 / Checkpoint / 3LoRA 随机提示词） */}
        <div className="border border-border rounded-xl bg-white overflow-hidden">
          <div
            onClick={() => { logger.logSectionToggle('高级选项', !advancedOpen); setAdvancedOpen((v) => !v); }}
            className="w-full px-4 py-3 flex items-center justify-between bg-bg-elevated hover:bg-bg-hover transition-colors cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex items-center gap-2">
              <Settings2 size={14} className="text-text-tertiary" />
              <span className="text-sm font-medium text-text-primary">高级选项</span>
            </div>
            <svg
              className={`w-4 h-4 text-text-tertiary transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          {advancedOpen && (
            <div className="p-3 border-t border-border">
              <ErrorBoundary name="高级选项">
                <div className="space-y-4">
                  {/* RunningHub 工作流 */}
                  <div className="space-y-2">
                    <div className="text-xs text-text-tertiary font-medium">RunningHub 模型</div>
                    <ParameterSelect
                      label="RunningHub 模型"
                      value={params.workflowId || ''}
                      options={[
                        { value: '', label: `默认（${currentDefaultLabel}）` },
                        { value: WORKFLOW.THREE_LORA, label: '3LoRA 模型' },
                        { value: WORKFLOW.REALISTIC_BATCH, label: '真实系批量文生图' },
                        { value: WORKFLOW.REALISTIC_V3, label: '真实 V3 模型' },
                        { value: WORKFLOW.KREA2, label: 'Krea2 文生图' },
                      ]}
                      onChange={(val) => {
                        updateParam('workflowId', val);
                        // 切换到 Krea2 时，自动更新宽高和 LoRA 默认值
                        if (val === WORKFLOW.KREA2) {
                          updateParam('width', KREA2_TXT2IMG_PARAMS.width);
                          updateParam('height', KREA2_TXT2IMG_PARAMS.height);
                          updateParam('imageCount', KREA2_TXT2IMG_PARAMS.imageCount);
                          updateParam('lora1Name', KREA2_TXT2IMG_PARAMS.lora1Name);
                          updateParam('lora1Weight', KREA2_TXT2IMG_PARAMS.lora1Weight);
                          updateParam('lora2Name', KREA2_TXT2IMG_PARAMS.lora2Name);
                          updateParam('lora2Weight', KREA2_TXT2IMG_PARAMS.lora2Weight);
                          updateParam('lora3Name', KREA2_TXT2IMG_PARAMS.lora3Name);
                          updateParam('lora3Weight', KREA2_TXT2IMG_PARAMS.lora3Weight);
                          updateParam('unet', KREA2_TXT2IMG_PARAMS.unet ?? '');
                          updateParam('checkpoint', '');
                        }
                      }}
                      disabled={taskManager.isFull}
                    />
                  </div>
                  {/* 默认模型开关 */}
                  <div className="border-t border-border/50 pt-3">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-xs text-text-secondary">设为默认模型</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-text-tertiary">
                          {params.workflowId === getDefaultWorkflow() ? '当前默认' : '点击启用'}
                        </span>
                        <div
                          onClick={() => {
                            if (params.workflowId && params.workflowId !== getDefaultWorkflow()) {
                              setDefaultWorkflow(params.workflowId);
                            }
                          }}
                          className={`
                            relative w-9 h-5 rounded-full transition-colors cursor-pointer
                            ${params.workflowId === getDefaultWorkflow() ? 'bg-primary/60' : 'bg-bg-elevated border border-border'}
                          `}
                        >
                          <div
                            className={`
                              absolute top-0.5 w-4 h-4 rounded-full transition-all shadow
                              ${params.workflowId === getDefaultWorkflow() ? 'left-[18px] bg-primary' : 'left-0.5 bg-slate-500'}
                            `}
                          />
                        </div>
                      </div>
                    </label>
                  </div>
                  {/* KREA2 专用：UNet 模型；其他工作流：Checkpoint 模型 */}
                  <div className="border-t border-border/50 pt-3">
                    {params.workflowId === WORKFLOW.KREA2 ? (
                      <RunningHubModelPicker
                        label="UNet 模型"
                        kind="unet"
                        value={params.unet || ''}
                        onChange={(name) => updateParam('unet', name)}
                        placeholder="默认 krea-2-raw (官方底模)"
                        disabled={taskManager.isFull}
                      />
                    ) : (
                      <RunningHubModelPicker
                        label="Checkpoint 模型"
                        kind="checkpoint"
                        workflowId={params.workflowId || getDefaultWorkflow()}
                        value={params.checkpoint || ''}
                        onChange={(name) => updateParam('checkpoint', name)}
                        placeholder="留空使用工作流默认模型"
                        disabled={taskManager.isFull}
                      />
                    )}
                  </div>
                  {/* 3LoRA 专用：随机提示词开关 */}
                  {params.workflowId === WORKFLOW.THREE_LORA && (
                    <div className="border-t border-border/50 pt-3">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-xs text-text-secondary">随机提示词</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-text-tertiary">{params.threeLoraRandomPrompt ? '开启' : '关闭'}</span>
                          <div
                            onClick={() => updateParam('threeLoraRandomPrompt', !params.threeLoraRandomPrompt)}
                            className={`
                              relative w-9 h-5 rounded-full transition-colors
                              ${params.threeLoraRandomPrompt ? 'bg-primary/60' : 'bg-bg-elevated border border-border'}
                            `}
                          >
                            <div
                              className={`
                                absolute top-0.5 w-4 h-4 rounded-full transition-all shadow
                                ${params.threeLoraRandomPrompt ? 'left-[18px] bg-primary' : 'left-0.5 bg-slate-500'}
                              `}
                            />
                          </div>
                        </div>
                      </label>
                    </div>
                  )}
                </div>
              </ErrorBoundary>
            </div>
          )}
        </div>

      </div>

      {/* Mobile/Tablet: Single column layout */}
      <div className="xl:hidden space-y-3">
        {/* Tag Panel — full width on mobile, stacked with editor inline */}
        <TagPanel
            positiveTags={positiveTags}
            negativeTags={negativeTags}
            customPrompt={customPrompt}
            enableRandomPrompt={enableRandomPrompt}
            isR18Enabled={isR18Enabled}
            displayLang={displayLang}
            onCustomPromptChange={setCustomPrompt}
            onAddTag={handleAddTag}
            onRemoveTag={handleRemoveTag}
            onUpdateTagWeight={handleUpdateTagWeight}
            onMoveTagUp={handleMoveTagUp}
            onMoveTagDown={handleMoveTagDown}
            onClearAll={handleClearAll}
            onEnableRandomPrompt={setEnableRandomPrompt}
            onEnableR18={() => setIsR18Enabled(!isR18Enabled)}
            onDisplayLangChange={setDisplayLang}
            disabled={taskManager.isFull}
            onOptimizePrompt={handleOptimizePrompt}
            isOptimizing={isOptimizing}
            onGenerateFromPrompt={handleGenerateFromPrompt}
            isGeneratingFromPrompt={isGeneratingFromPrompt}
            expandedPrompt={expandedPrompt}
            onExpandedPromptChange={setExpandedPrompt}
          />

        {/* 预设姿势 */}
        <PosePresetSelector type="image" onSelect={handlePoseSelect} disabled={taskManager.isFull} forceUnlock={true} />

        {/* Advanced — 直接复用 PosePresetSelector 的折叠面板模式 */}
        <div className="border border-border rounded-xl bg-white overflow-hidden">
          <div
            onClick={() => { logger.logSectionToggle('高级选项', !advancedOpen); setAdvancedOpen((v) => !v); }}
            className="w-full px-4 py-3 flex items-center justify-between bg-bg-elevated hover:bg-bg-hover transition-colors cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex items-center gap-2">
              <Settings2 size={14} className="text-text-tertiary" />
              <span className="text-sm font-medium text-text-primary">高级选项</span>
            </div>
            <svg
              className={`w-4 h-4 text-text-tertiary transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          {advancedOpen && (
            <div className="p-3 border-t border-border">
              <ErrorBoundary name="高级选项">
                <div className="space-y-4">
                  {/* LoRA 1 */}
                  <div className="space-y-2">
                    <div className="text-xs text-text-tertiary font-medium">LoRA 1</div>
                    <RunningHubModelPicker
                      label="LoRA 1"
                      kind="lora"
                      loraSlot="lora1"
                      value={params.lora1Name || ''}
                      onChange={(name) => updateParam('lora1Name', name)}
                      onSelectWithDefaults={(entry) => updateParam('lora1Weight', entry.defaultWeight)}
                      disabled={taskManager.isFull}
                    />
                    <ParameterSlider label="权重" value={params.lora1Weight} min={0} max={2} step={0.05} onChange={(v) => updateParam('lora1Weight', v)} disabled={taskManager.isFull} />
                  </div>
                  {/* LoRA 2 */}
                  <div className="border-t border-border/50 pt-3 space-y-2">
                    <div className="text-xs text-text-tertiary font-medium">LoRA 2</div>
                    <RunningHubModelPicker
                      label="LoRA 2"
                      kind="lora"
                      loraSlot="lora2"
                      value={params.lora2Name || ''}
                      onChange={(name) => updateParam('lora2Name', name)}
                      onSelectWithDefaults={(entry) => updateParam('lora2Weight', entry.defaultWeight)}
                      disabled={taskManager.isFull}
                    />
                    <ParameterSlider label="权重" value={params.lora2Weight} min={0} max={2} step={0.05} onChange={(v) => updateParam('lora2Weight', v)} disabled={taskManager.isFull} />
                  </div>
                  {/* LoRA 3 */}
                  <div className="border-t border-border/50 pt-3 space-y-2">
                    <div className="text-xs text-text-tertiary font-medium">LoRA 3</div>
                    <RunningHubModelPicker
                      label="LoRA 3"
                      kind="lora"
                      loraSlot="lora3"
                      value={params.lora3Name || ''}
                      onChange={(name) => updateParam('lora3Name', name)}
                      onSelectWithDefaults={(entry) => updateParam('lora3Weight', entry.defaultWeight)}
                      disabled={taskManager.isFull}
                    />
                    <ParameterSlider label="权重" value={params.lora3Weight} min={0} max={2} step={0.05} onChange={(v) => updateParam('lora3Weight', v)} disabled={taskManager.isFull} />
                  </div>
                  {/* RunningHub 模型 */}
                  <div className="border-t border-border/50 pt-3 space-y-2">
                    <div className="text-xs text-text-tertiary font-medium">RunningHub 模型</div>
                    <ParameterSelect
                      label="RunningHub 模型"
                      value={params.workflowId || ''}
                      options={[
                        { value: '', label: `默认（${currentDefaultLabel}）` },
                        { value: WORKFLOW.THREE_LORA, label: '3LoRA 模型' },
                        { value: WORKFLOW.REALISTIC_BATCH, label: '真实系批量文生图' },
                        { value: WORKFLOW.REALISTIC_V3, label: '真实 V3 模型' },
                        { value: WORKFLOW.KREA2, label: 'Krea2 文生图' },
                      ]}
                      onChange={(val) => {
                        updateParam('workflowId', val);
                        // 切换到 Krea2 时，自动更新宽高和 LoRA 默认值
                        if (val === WORKFLOW.KREA2) {
                          updateParam('width', KREA2_TXT2IMG_PARAMS.width);
                          updateParam('height', KREA2_TXT2IMG_PARAMS.height);
                          updateParam('imageCount', KREA2_TXT2IMG_PARAMS.imageCount);
                          updateParam('lora1Name', KREA2_TXT2IMG_PARAMS.lora1Name);
                          updateParam('lora1Weight', KREA2_TXT2IMG_PARAMS.lora1Weight);
                          updateParam('lora2Name', KREA2_TXT2IMG_PARAMS.lora2Name);
                          updateParam('lora2Weight', KREA2_TXT2IMG_PARAMS.lora2Weight);
                          updateParam('lora3Name', KREA2_TXT2IMG_PARAMS.lora3Name);
                          updateParam('lora3Weight', KREA2_TXT2IMG_PARAMS.lora3Weight);
                          updateParam('unet', KREA2_TXT2IMG_PARAMS.unet ?? '');
                          updateParam('checkpoint', '');
                        }
                      }}
                      disabled={taskManager.isFull}
                    />
                  </div>
                  {/* 默认模型开关 */}
                  <div className="border-t border-border/50 pt-3">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-xs text-text-secondary">设为默认模型</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-text-tertiary">
                          {params.workflowId === getDefaultWorkflow() ? '当前默认' : '点击启用'}
                        </span>
                        <div
                          onClick={() => {
                            if (params.workflowId && params.workflowId !== getDefaultWorkflow()) {
                              setDefaultWorkflow(params.workflowId);
                            }
                          }}
                          className={`
                            relative w-9 h-5 rounded-full transition-colors cursor-pointer
                            ${params.workflowId === getDefaultWorkflow() ? 'bg-primary/60' : 'bg-bg-elevated border border-border'}
                          `}
                        >
                          <div
                            className={`
                              absolute top-0.5 w-4 h-4 rounded-full transition-all shadow
                              ${params.workflowId === getDefaultWorkflow() ? 'left-[18px] bg-primary' : 'left-0.5 bg-slate-500'}
                            `}
                          />
                        </div>
                      </div>
                    </label>
                  </div>
                  {/* KREA2 专用：UNet 模型；其他工作流：Checkpoint 模型 */}
                  <div className="border-t border-border/50 pt-3">
                    {params.workflowId === WORKFLOW.KREA2 ? (
                      <RunningHubModelPicker
                        label="UNet 模型"
                        kind="unet"
                        value={params.unet || ''}
                        onChange={(name) => updateParam('unet', name)}
                        placeholder="默认 krea-2-raw (官方底模)"
                        disabled={taskManager.isFull}
                      />
                    ) : (
                      <RunningHubModelPicker
                        label="Checkpoint 模型"
                        kind="checkpoint"
                        workflowId={params.workflowId || getDefaultWorkflow()}
                        value={params.checkpoint || ''}
                        onChange={(name) => updateParam('checkpoint', name)}
                        placeholder="留空使用工作流默认模型"
                        disabled={taskManager.isFull}
                      />
                    )}
                  </div>
                  {/* 3LoRA 专用：随机提示词开关 */}
                  {params.workflowId === WORKFLOW.THREE_LORA && (
                    <div className="border-t border-border/50 pt-3">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-xs text-text-secondary">随机提示词</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-text-tertiary">{params.threeLoraRandomPrompt ? '开启' : '关闭'}</span>
                          <div
                            onClick={() => updateParam('threeLoraRandomPrompt', !params.threeLoraRandomPrompt)}
                            className={`
                              relative w-9 h-5 rounded-full transition-colors
                              ${params.threeLoraRandomPrompt ? 'bg-primary/60' : 'bg-bg-elevated border border-border'}
                            `}
                          >
                            <div
                              className={`
                                absolute top-0.5 w-4 h-4 rounded-full transition-all shadow
                                ${params.threeLoraRandomPrompt ? 'left-[18px] bg-primary' : 'left-0.5 bg-slate-500'}
                              `}
                            />
                          </div>
                        </div>
                      </label>
                    </div>
                  )}
                </div>
              </ErrorBoundary>
            </div>
          )}
        </div>

      </div>

      {/* Generated images gallery */}
      {allImages.length > 0 && (
        <div className="rounded-xl bg-bg-surface border border-border p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-text-primary">生成结果</h3>
            <span className="text-xs text-text-tertiary">{allImages.length} 张图片</span>
          </div>
          <ImageGrid key={refreshKey} images={allImages} onToggleFavorite={handleToggleFavorite} />
        </div>
      )}
    </div>
  );
}
