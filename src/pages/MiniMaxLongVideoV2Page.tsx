import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Video, Image as ImageIcon, Loader2, X, Sparkles, Copy, Check, Play } from 'lucide-react';
import { uploadImageDataUrl, WORKFLOW } from '../services/runninghub';
import { expandVideoFromImage, generateH3DnaPrompt, extractImageDna, type ImageDnaResult } from '../services/promptApi';
import { GenerateButton } from '../components/GenerateButton';
import type { NodeInfo } from '../types';
import type { GirlfriendPreset } from '../data/girlfriendPresets';
import { GirlfriendSelector } from '../components/GirlfriendSelector';
import { PosePresetSelector } from '../components/PosePresetSelector';
const ThemeLibraryPanel = React.lazy(() => import('../components/ThemeLibraryPanel'));
import { THEME_LIBRARY, 主题转视频提示词 } from '../data/themeLibrary';
import type { ThemeEntry } from '../data/themeLibrary';
import { setActiveTheme } from '../services/themeVideoStore';
import { RunningHubModelPicker } from '../components/RunningHubModelPicker';
import { H3_VIDEO_TEMPLATES } from './ImageToVideoPage';
import type { SubmitVideoTaskFn } from './NinfiniteLongVideoPage';
import { ImageDnaPanel } from '../components/ImageDnaPanel';
import { compressDataUrlIfNeeded, compressImageFile, isHeicDataUrl } from '../utils/imagePreprocess';
import {
  EroticCreationPanel,
  type EroticDuration,
  type EroticLevel,
  type EroticImageRef,
  type SupplementaryMode,
} from '../components/EroticCreationPanel';


// MiniMax 长视频 V2 — workflowId 2092046754606030850
// API 文档: https://www.runninghub.ai/zh-cn/call-api/api-detail/2092046754606030850
// 特性: 最多3张参考图 / 像素设置 / 视频数量 / 时长 / N开关(随机种子)
// ───────────────────────────────────────────────────────────────────────────────

const WORKFLOW_ID = WORKFLOW.MINIMAX_LONG_V2;
// 待上传标记：选择图片/数字人后先保存为本地 data URL，提交任务时才真正上传 RunningHub。
const isPendingImagePath = (p: string) => !!p && (p.startsWith('data:') || p.startsWith('blob:'));

// 节点 ID (与 API curl 示例完全对齐)
// ┌─────────────┬──────────────┬───────────┬──────────────────────────┐
// │ Node ID     │ 字段         │ 默认值   │ 说明                     │
// ├─────────────┼──────────────┼───────────┼──────────────────────────┤
// │ 159         │ value        │ 15        │ 时长 (秒)               │
// │ 291         │ value        │ 2         │ 视频数量                 │
// │ 25          │ value        │ 0.2       │ 像素 (Min/Max比例)      │
// │ 393         │ value        │ true      │ N/NO N                  │
// │ 272         │ value        │ false     │ 直出/zip                │
// │ 28          │ image        │ -         │ 参考图1                 │
// │ 273         │ image        │ -         │ 参考图2                 │
// │ 285         │ image        │ -         │ 参考图3                 │
// │ 59          │ prompt       │ -         │ 提示词                  │
// │ 11          │ unet_name    │ -         │ 视频模型                │
// │ 355         │ lora_name    │ -         │ LoRA1                   │
// │ 355         │ strength_model│ 0.4      │ LoRA1 强度              │
// │ 57          │ lora_name    │ -         │ LoRA2                   │
// │ 57          │ strength_model│ 0         │ LoRA2 强度              │
// └─────────────┴──────────────┴───────────┴──────────────────────────┘
const NODE = {
  duration:       '159', // value, 秒数 (默认 15)
  videoCount:     '291', // value, 视频数量 (默认 2)
  pixel:          '25',  // value, 像素 (Min/Max比例，默认 0.2)
  nSwitch:        '393', // value, N/NO N (默认 true=NO N, false=N)
  directOutput:   '272', // value, 直出/zip (默认 false=ZIP)
  refImage1:      '28',  // image, 参考图1 (首帧)
  refImage2:      '273', // image, 参考图2 (动作参考)
  refImage3:      '285', // image, 参考图3 (动作参考)
  prompt:         '59',  // prompt, 提示词
  unetName:       '11',  // unet_name, 视频模型
  lora1Name:      '355', // lora_name, LoRA1
  lora1Strength:  '355', // strength_model, LoRA1 权重
  lora2Name:      '57',  // lora_name, LoRA2
  lora2Strength:  '57',  // strength_model, LoRA2 权重
} as const;

// 固定模型 / LoRA (V2 API 专用)
const V2_UNET = 'DasiwaMinimaxH3_dasiwaREF2VAHybridV1_0.safetensors';
const V2_LORA1 = 'MysticXXX_MMH3-V4.safetensors';
const V2_LORA1_STRENGTH = 0.4;
const V2_LORA2 = 'PLORA_H3_V2-step00006300.safetensors';
const V2_LORA2_STRENGTH = 0;

// ── UI 选项 ──────────────────────────────────────────────────────────────────

/** 时长选项 (nodeId 159) */
const DURATION_OPTIONS = [
  { value: '5',  label: '5秒' },
  { value: '10', label: '10秒' },
  { value: '15', label: '15秒' },
  { value: '20', label: '20秒' },
  { value: '30', label: '30秒' },
  { value: '60', label: '60秒' },
];

// ── 类型 ────────────────────────────────────────────────────────────────────

interface ReferenceImage {
  path: string;
  preview: string;
}

interface MiniMaxLongVideoV2PageProps {
  apiKey: string;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
  /** 初始参考图 (用于历史记录跳转场景) */
  initialImage?: { path: string; preview: string } | null;
  /** 初始提示词 (用于 H3 提示词引擎跳转场景) */
  initialPrompt?: string | null;
  /**
   * 共享的视频任务提交函数（由父页面 ImageToVideoPage 注入，
   * 让长视频 V2 子页面把任务提交到顶部那个全局 VideoTaskList，
   * 而不是自己内部再渲染一个）
   */
  submitTask?: SubmitVideoTaskFn;
}

export function MiniMaxLongVideoV2Page({
  apiKey, onError, onSuccess,
  initialImage, initialPrompt,
  submitTask: externalSubmitTask,
}: MiniMaxLongVideoV2PageProps) {
  // ── 表单状态 (默认值全部对齐 API curl 示例) ──────────────────────────────
  const [images, setImages] = useState<ReferenceImage[]>(() => {
    // 从历史记录跳转过来时，初值就是已上传好的图；否则三个空 slot
    if (initialImage && initialImage.path) {
      return [
        { path: initialImage.path, preview: initialImage.preview || initialImage.path },
        { path: '', preview: '' },
        { path: '', preview: '' },
      ];
    }
    return [
      { path: '', preview: '' },
      { path: '', preview: '' },
      { path: '', preview: '' },
    ];
  });

  // ── 一次性注入初始数据 (历史记录 → 长视频 V2 场景) ──────────────────────────
  // 用 ref 跟踪已应用的值，避免 React StrictMode 双调用 / 重复跳转时反复 setState
  const appliedImageRef = useRef<string | null>(initialImage?.path ?? null);
  const appliedPromptRef = useRef<string | null>(initialPrompt ?? null);
  useEffect(() => {
    // 注入初始参考图（来自历史记录，写入 slot 0）
    if (initialImage?.path && initialImage.path !== appliedImageRef.current) {
      setImages((prev) => {
        const next = [...prev];
        next[0] = { path: initialImage.path, preview: initialImage.preview || initialImage.path };
        return next;
      });
      appliedImageRef.current = initialImage.path;
      if (!initialPrompt) {
        onSuccess('已从历史记录导入图片到长视频 V2（参考图 1）');
      }
    }

    // 注入初始提示词（来自 H3 提示词引擎等）
    if (initialPrompt && initialPrompt !== appliedPromptRef.current) {
      setPrompt(initialPrompt);
      appliedPromptRef.current = initialPrompt;
      if (!initialImage?.path) {
        onSuccess('已填入初始提示词');
      }
    }
  }, [initialImage, initialPrompt, onSuccess]);

  const [prompt, setPrompt] = useState<string>(initialPrompt ?? '');
  const [videoCount, setVideoCount] = useState<number>(2);
  const [duration, setDuration] = useState<string>('15');
  const [pixel, setPixel] = useState<string>('0.2'); // node 25, Min/Max 比例
  const [nNoN, setNNoN] = useState<boolean>(true);  // node 393, N/NO N: true=NO N, false=N
  const [directOutput, setDirectOutput] = useState<boolean>(false); // node 272, 直出/zip: true=直出MP4, false=ZIP

  // 数字人锚定状态
  const [selectedGirlfriends, setSelectedGirlfriends] = useState<GirlfriendPreset[]>([]);
  const [girlfriendUploading, setGirlfriendUploading] = useState<boolean>(false);

  // 模型选择状态
  const [selectedUnet, setSelectedUnet] = useState<string>(V2_UNET);
  const [selectedLora1, setSelectedLora1] = useState<string>(V2_LORA1);
  const [selectedLora1Weight, setSelectedLora1Weight] = useState<number>(V2_LORA1_STRENGTH);
  const [selectedLora2, setSelectedLora2] = useState<string>(V2_LORA2);
  const [selectedLora2Weight, setSelectedLora2Weight] = useState<number>(V2_LORA2_STRENGTH);

  // 主题库批量生成状态
  const [themeBatchProgress, setThemeBatchProgress] = useState<{ current: number; total: number } | null>(null);

  // 上传状态 (per-slot)
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadingSlots, setUploadingSlots] = useState<Set<number>>(new Set());
  const [submitting, setSubmitting] = useState<boolean>(false);
  // 情色创作模式
  const [eroticMode, setEroticMode] = useState(false);
  const [eroticLevel, setEroticLevel] = useState<EroticLevel>('normal');
  // 补充信息（姿势/道具/场景元素）
  const [eroticSupplementary, setEroticSupplementary] = useState('');
  const [eroticSupplementaryMode, setEroticSupplementaryMode] = useState<SupplementaryMode>('unified');
  const [eroticSupplementaryItems, setEroticSupplementaryItems] = useState<string[]>([]);
  // DNA 提取状态
  const [imageDna, setImageDna] = useState<ImageDnaResult | null>(null);
  const [dnaLoading, setDnaLoading] = useState(false);
  const [dnaError, setDnaError] = useState<string | null>(null);
  // 情色创作生成条数（默认 30，可手动 3/5/10/20 或自定义 1-30）
  const [eroticCount, setEroticCount] = useState(30);

  // ── 图片DNA自动提取（情色创作模式）─────────────────────────────────────────
  // 当情色创作模式开启 + 图片上传完成时，自动调用 Gemini 提取 DNA
  useEffect(() => {
    if (!eroticMode) return;
    const uploadedImages = images.filter(img => img.path && img.path !== 'None');
    if (uploadedImages.length === 0) return;

    let cancelled = false;
    const doExtract = async () => {
      const firstImage = uploadedImages[0];
      setDnaLoading(true);
      setDnaError(null);
      setImageDna(null);
      try {
        let imageDataUrl = firstImage.path;
        if (firstImage.path.startsWith('blob:') || firstImage.path.startsWith('http')) {
          try {
            const resp = await fetch(firstImage.path);
            const blob = await resp.blob();
            imageDataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
          } catch { /* use original path */ }
        }
        if (cancelled) return;
        // 压缩以适配移动端大图 + 避免 Pydantic 422
        imageDataUrl = await compressDataUrlIfNeeded(imageDataUrl);
        // HEIC 早返回，避免后端 415
        if (isHeicDataUrl(imageDataUrl)) {
          throw new Error(
            '检测到 HEIC/HEIF 格式图片。Safari canvas 无法解码此格式，AI 也无法识别。\n' +
            '请在 iPhone 设置 → 相机 → 格式中改为"兼容性最佳"（自动转 JPEG），然后重新上传图片。',
          );
        }
        if (cancelled) return;
        const result = await extractImageDna(imageDataUrl);
        if (cancelled) return;
        setImageDna(result);
        console.log('[DNA] extraction SUCCESS:', result);
      } catch (err) {
        if (cancelled) return;
        console.error('[DNA] extraction FAILED:', err);
        setDnaError(err instanceof Error ? err.message : 'DNA 提取失败');
      } finally {
        if (!cancelled) setDnaLoading(false);
      }
    };

    doExtract();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eroticMode, images.map(i => (i.path ? `${i.path.slice(0, 32)}|${i.path.length}|${i.path.slice(-24)}` : '')).join(','), uploading]);

  /**
   * 提交任务到共享 VideoTaskList：
   *   - 如果父页面注入了 submitTask（即在 ImageToVideoPage 顶部的全局任务列表），
   *     直接调用它，任务进入顶部队列，子页面自身不再渲染任务列表。
   *   - 否则（独立使用本页面时）回退到 localStorage 通知机制，
   *     让当前页面上可能挂载的 VideoTaskList 通过 500ms 轮询拿到任务。
   */
  const submitVideoTask = useCallback<SubmitVideoTaskFn>(
    (prompt, imagePath, imagePreview, nodeInfoList, workflowId) => {
      if (externalSubmitTask) {
        externalSubmitTask(prompt, imagePath, imagePreview, nodeInfoList, workflowId);
        return;
      }
      try {
        localStorage.setItem(
          'nsfwxo_video_task_submit',
          JSON.stringify({
            prompt,
            imagePreview,
            nodeInfoList,
            workflowId,
            timestamp: Date.now(),
            processed: false,
          }),
        );
      } catch (e) {
        console.warn('[MiniMaxLongVideoV2Page] failed to enqueue task via localStorage:', e);
      }
    },
    [externalSubmitTask],
  );

  // ── 安全释放 blob URL ───────────────────────────────────────────────────
  const revokeIfBlob = (url: string) => {
    if (typeof url === 'string' && url.startsWith('blob:')) {
      try { URL.revokeObjectURL(url); } catch { /* noop */ }
    }
  };

  // ── 参考图上传 ─────────────────────────────────────────────────────────
  const handleImageUpload = useCallback(async (file: File, index: number) => {
    setUploadingSlots(prev => { const n = new Set(prev); n.add(index); return n; });
    setUploading(true);
    try {
      // 延迟上传：本地压缩并转 data URL 作预览，不再提前上传服务器；
      // 只有点击提交/生成时才在 ensureUploaded 里上传 RunningHub 拿 fileName。
      const compressed = await compressImageFile(file);
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('图片读取失败'));
        reader.readAsDataURL(compressed);
      });
      setImages(prev => {
        const next = [...prev];
        revokeIfBlob(next[index]?.preview);
        next[index] = { path: dataUrl, preview: dataUrl };
        return next;
      });
      onSuccess(`参考图 ${index + 1} 已添加，提交视频时一起上传`);
    } catch (err) {
      onError(err instanceof Error ? err.message : '读取图片失败');
    } finally {
      setUploadingSlots(prev => {
        const n = new Set(prev);
        n.delete(index);
        if (n.size === 0) setUploading(false);
        return n;
      });
    }
  }, [onSuccess, onError]);

  // ─── 来自 ImageDnaPanel：将提取出的服装图插入为参考图（首图） ────────────
  const handleInsertClothingAsReference = useCallback(async (
    dataUrl: string,
    clothingName: string,
  ) => {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const mime = blob.type || 'image/png';
      const ext = mime.split('/')[1] || 'png';
      const safeName = clothingName.replace(/[^\w一-龥]+/g, '_').slice(0, 32) || 'clothing';
      const file = new File([blob], `${safeName}_${Date.now()}.${ext}`, { type: mime });
      await handleImageUpload(file, 0);
      // 同步关闭情色创作模式开关，避免 useEffect 因图片路径变化而重复触发 DNA 提取
      if (eroticMode) {
        setEroticMode(false);
      }
      setImageDna(null);
      setDnaError(null);
      onSuccess(
        eroticMode
          ? `已替换参考图为「${clothingName}」，情色创作模式已自动关闭`
          : `已替换参考图为「${clothingName}」`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未知错误';
      onError(`插入参考图失败: ${msg}`);
    }
  }, [onSuccess, onError, eroticMode]);

  const handleImageRemove = useCallback((index: number) => {
    setImages(prev => {
      const next = [...prev];
      revokeIfBlob(next[index]?.preview);
      next[index] = { path: '', preview: '' };
      return next;
    });
  }, []);

  // ── 寻找空槽位 ─────────────────────────────────────────────────────────
  const findNextEmptySlot = useCallback((): number => {
    for (let i = 0; i < images.length; i++) {
      if (!images[i].path && !images[i].preview) return i;
    }
    return images.length;
  }, [images]);

  // ── 数字人锚定 ─────────────────────────────────────────────────────────
  const handleGirlfriendSelect = useCallback(async (gf: GirlfriendPreset) => {
    const gfKey = gf.isCustom ? `custom_${gf.id}` : gf.id;
    const existingIdx = selectedGirlfriends.findIndex(
      (g) => (g.isCustom ? `custom_${g.id}` : g.id) === gfKey
    );

    if (existingIdx >= 0) {
      setSelectedGirlfriends(prev => prev.filter((_, i) => i !== existingIdx));
      setImages(imgs => {
        const updated = [...imgs];
        revokeIfBlob(updated[existingIdx]?.preview);
        updated[existingIdx] = { path: '', preview: '' };
        return updated;
      });
      onSuccess(`已取消锚定「${gf.nameZh || gf.name}」（参考图 ${existingIdx + 1} 已清空）`);
      return;
    }

    const emptyIdx = findNextEmptySlot();
    if (emptyIdx >= images.length) {
      onError('参考图已满（3/3），请先移除一张图片后再添加新的数字人');
      return;
    }

    const slotIdx = emptyIdx;
    setSelectedGirlfriends(prev => {
      const next = [...prev];
      while (next.length <= slotIdx) next.push(undefined as unknown as GirlfriendPreset);
      next[slotIdx] = gf;
      return next;
    });
    setImages(imgs => {
      const updated = [...imgs];
      revokeIfBlob(updated[slotIdx]?.preview);
      updated[slotIdx] = { path: '', preview: gf.portraitUrl };
      return updated;
    });

    setGirlfriendUploading(true);
    try {
      let dataUrl = gf.portraitUrl;
      if (!dataUrl.startsWith('data:')) {
        const res = await fetch(gf.portraitUrl);
        if (!res.ok) throw new Error(`下载头像失败: HTTP ${res.status}`);
        const blob = await res.blob();
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('图片读取失败'));
          reader.readAsDataURL(blob);
        });
      }
      dataUrl = await compressDataUrlIfNeeded(dataUrl);
      if (isHeicDataUrl(dataUrl)) throw new Error('检测到 HEIC/HEIF 格式图片，请转换为 JPEG 后重新上传');
      setImages(imgsPrev => {
        const updated = [...imgsPrev];
        updated[slotIdx] = { path: dataUrl, preview: dataUrl };
        return updated;
      });
      onSuccess(`已锚定「${gf.nameZh || gf.name}」到参考图 ${slotIdx + 1}（提交视频时一起上传）`);
    } catch (err) {
      // 回滚，避免“已选但无图”
      setSelectedGirlfriends(prev => {
        const next = [...prev];
        if (slotIdx < next.length) next[slotIdx] = undefined as unknown as GirlfriendPreset;
        return next;
      });
      setImages(imgsPrev => {
        const updated = [...imgsPrev];
        updated[slotIdx] = { path: '', preview: '' };
        return updated;
      });
      const msg = err instanceof Error ? err.message : '头像加载失败';
      onError(`锚定「${gf.nameZh || gf.name}」失败: ${msg}`);
    } finally {
      setGirlfriendUploading(false);
    }
  }, [images, selectedGirlfriends, findNextEmptySlot, onSuccess, onError]);

  /**
   * 延迟上传：把仍是本地 data URL 的参考图并发上传 RunningHub 换取 fileName，
   * 并把结果回写到 state 以便下次提交复用。官方工作流 nodeInfoList 的 image 字段必须是平台 fileName。
   */
  const ensureUploaded = useCallback(async (imgs: ReferenceImage[]): Promise<ReferenceImage[]> => {
    const pending = imgs.map((img, i) => ({ img, i })).filter(({ img }) => isPendingImagePath(img.path));
    if (pending.length === 0) return imgs;
    if (!apiKey) throw new Error('缺少 API Key，请先在右上角设置 RunningHub Key');
    onSuccess(`正在上传 ${pending.length} 张参考图到 RunningHub…`);
    const results = await Promise.all(pending.map(async ({ img, i }) => {
      const { imagePath } = await uploadImageDataUrl(apiKey, img.path, `ref_${i + 1}`);
      if (!imagePath) throw new Error('上传成功但未返回 fileName');
      return { i, fileName: imagePath, preview: img.preview || img.path };
    }));
    const out = [...imgs];
    results.forEach(({ i, fileName, preview }) => { out[i] = { path: fileName, preview }; });
    // 只回写仍然还是同一张图的槽位，避免覆盖等待上传期间用户的新操作
    setImages(prev => prev.map((img, i) => {
      const hit = results.find(r => r.i === i);
      if (!hit) return img;
      if (img.path !== imgs[i]?.path) return img;
      return { path: hit.fileName, preview: img.preview || hit.preview };
    }));
    return out;
  }, [apiKey, onSuccess]);

  // ── 姿势预设 ────────────────────────────────────────────────────────────
  const handlePoseSelect = useCallback((posePrompt: string, poseName: string) => {
    setPrompt(prev => {
      const trimmed = prev.trim();
      if (!trimmed) return posePrompt;
      return `${trimmed}, ${posePrompt}`;
    });
    onSuccess(`已应用姿势: ${poseName}`);
  }, [onSuccess]);

  // ── 构建 Node List ──────────────────────────────────────────────────────
  const buildNodeList = useCallback((imgs: ReferenceImage[] = images): NodeInfo[] => {
    const nodeList: NodeInfo[] = [
      { nodeId: NODE.duration,     fieldName: 'value',      fieldValue: duration,         description: '时长 (node 159)' },
      { nodeId: NODE.videoCount,   fieldName: 'value',      fieldValue: String(videoCount), description: '视频数量 (node 291)' },
      { nodeId: NODE.pixel,        fieldName: 'value',      fieldValue: pixel,            description: '像素/MinMax (node 25)' },
      { nodeId: NODE.nSwitch,      fieldName: 'value',      fieldValue: String(nNoN),     description: 'N/NO N (node 393)' },
      { nodeId: NODE.directOutput, fieldName: 'value',      fieldValue: String(directOutput), description: '直出/zip (node 272)' },
      { nodeId: NODE.unetName,     fieldName: 'unet_name',  fieldValue: selectedUnet,     description: '视频模型 (node 11)' },
      { nodeId: NODE.lora1Name,    fieldName: 'lora_name',  fieldValue: selectedLora1,    description: 'LoRA1 (node 355)' },
      { nodeId: NODE.lora1Strength, fieldName: 'strength_model', fieldValue: String(selectedLora1Weight), description: 'LoRA1强度 (node 355)' },
      { nodeId: NODE.lora2Name,    fieldName: 'lora_name',  fieldValue: selectedLora2,    description: 'LoRA2 (node 57)' },
      { nodeId: NODE.lora2Strength, fieldName: 'strength_model', fieldValue: String(selectedLora2Weight), description: 'LoRA2强度 (node 57)' },
      { nodeId: NODE.prompt,       fieldName: 'prompt',     fieldValue: prompt,           description: '提示词 (node 59)' },
    ];

    // 参考图: 最多 3 张 (nodes 28, 273, 285)
    const imageNodeIds = [NODE.refImage1, NODE.refImage2, NODE.refImage3];
    imgs.forEach((img, idx) => {
      if (img.path && !isPendingImagePath(img.path)) {
        nodeList.push({
          nodeId: imageNodeIds[idx],
          fieldName: 'image',
          fieldValue: img.path,
          description: `参考图${idx + 1} (node ${imageNodeIds[idx]})`,
        });
      }
    });

    return nodeList;
  }, [duration, videoCount, pixel, nNoN, directOutput, prompt, images, selectedUnet, selectedLora1, selectedLora1Weight, selectedLora2, selectedLora2Weight]);

  // ── 模板应用（替换 <Picture N> 为实际图片引用）───────────────────────────
  const handleTemplateApply = useCallback((template: typeof H3_VIDEO_TEMPLATES[0]) => {
    let resolvedPrompt = template.prompt;
    // 遍历已上传的参考图，替换 <Picture N>
    const uploadedImages = images.filter(img => img.path);
    uploadedImages.forEach((img, idx) => {
      const regex = new RegExp(`<Picture\\s+${idx + 1}>`, 'g');
      resolvedPrompt = resolvedPrompt.replace(regex, img.preview || img.path);
    });
    setPrompt(resolvedPrompt);
    onSuccess(`已应用模板：${template.name}`);
  }, [images, onSuccess]);

  // ── 插入参考图引用到提示词 ─────────────────────────────────────────────
  const handleInsertPictureRef = useCallback((idx: number) => {
    setPrompt(prev => {
      const ref = `<Picture ${idx + 1}>`;
      if (!prev.trim()) return ref;
      return `${prev} ${ref}`;
    });
    onSuccess(`已插入 ${`<Picture ${idx + 1}>`} 到提示词`);
  }, [onSuccess]);

  // ── 提交 ───────────────────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    if (!prompt.trim()) {
      onError('请输入提示词');
      return;
    }
    if (!images.some(img => img.path || img.preview)) {
      onError('请至少上传一张参考图');
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      // 提交时才上传：把本地待上传的参考图并发上传 RunningHub，再构造官方工作流 nodeInfoList
      const ready = await ensureUploaded(images);
      const nodeList = buildNodeList(ready);
      const firstImage = ready.find(img => img.path && !isPendingImagePath(img.path)) ?? ready[0];
      submitVideoTask(
        prompt,
        firstImage.path,
        firstImage.preview,
        nodeList,
        WORKFLOW_ID
      );
      onSuccess('任务已提交');
    } catch (err) {
      onError(`提交失败: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSubmitting(false);
    }
  }, [prompt, images, submitting, ensureUploaded, buildNodeList, submitVideoTask, onError, onSuccess]);

  // ── 主题库批量生成 ────────────────────────────────────────────────────
  const handleThemeBatchGenerate = useCallback(async (themes: ThemeEntry[], dur: 15 | 30 | 60 | 120 | 180) => {
    if (!images.some(img => img.path || img.preview)) {
      onError('请先上传或选择一张参考图片');
      return;
    }
    if (themes.length === 0) return;
    setThemeBatchProgress({ current: 0, total: themes.length });
    try {
      // 整批只上传一次参考图，后续每个主题复用同一批 RunningHub fileName
      const ready = await ensureUploaded(images);
      const baseNodeList = buildNodeList(ready);
      const firstImage = ready.find(img => img.path && !isPendingImagePath(img.path)) ?? ready[0];
      for (let i = 0; i < themes.length; i++) {
        const theme = themes[i];
        const themePrompt = 主题转视频提示词(theme, dur);
        setActiveTheme({ themeId: theme.id, themeTitle: theme.title, prompt: themePrompt });
        // Override duration and prompt in nodeList
        const nodeListClone = baseNodeList.map(n => {
          if (n.nodeId === NODE.duration) return { ...n, fieldValue: String(dur) };
          if (n.nodeId === NODE.prompt) return { ...n, fieldValue: themePrompt };
          return n;
        });
        submitVideoTask(themePrompt, firstImage?.path || '', firstImage?.preview || '', nodeListClone, WORKFLOW_ID);
        setThemeBatchProgress({ current: i + 1, total: themes.length });
        await new Promise(r => setTimeout(r, 200));
      }
      onSuccess(`已提交 ${themes.length} 个主题到 MiniMax 长视频 V2 生成队列`);
    } catch (err) {
      onError(`主题批量生成失败: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setThemeBatchProgress(null);
    }
  }, [images, ensureUploaded, buildNodeList, submitVideoTask, onError, onSuccess]);

  const uploadedCount = images.filter(img => img.path || img.preview).length;

  // ── UI ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* 标题卡片 */}
      <div className="rounded-xl bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-200/30 p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
            <Video size={20} className="text-white" />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-semibold text-text-primary">MiniMax 长视频 V2</h2>
            <p className="text-[11px] text-text-tertiary">workflowId: {WORKFLOW_ID}</p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-text-tertiary">已上传</div>
            <div className="text-sm font-bold text-cyan-600">{uploadedCount}/3</div>
          </div>
        </div>
      </div>

      {/* 数字人锚定 */}
      <GirlfriendSelector
        selectedIds={selectedGirlfriends
          .filter(Boolean)
          .map(g => (g.isCustom ? `custom_${g.id}` : g.id))}
        onSelect={handleGirlfriendSelect}
        disabled={submitting}
      />

      {/* 参考图上传 (3张) */}
      <div className="rounded-xl bg-bg-surface border border-border p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-text-primary flex items-center gap-2">
            <ImageIcon size={16} className="text-cyan-500" />
            参考图（最多3张）
          </h3>
          <span className="text-xs text-text-tertiary">{uploadedCount}/3</span>
        </div>

        <EroticCreationPanel
          images={images.map(img => ({ path: img.preview || img.path, preview: img.preview })) as EroticImageRef[]}
          prompt={prompt}
          disabled={submitting}
          eroticMode={eroticMode}
          setEroticMode={setEroticMode}
          eroticLevel={eroticLevel}
          setEroticLevel={setEroticLevel}
          duration={parseInt(duration, 10) as EroticDuration}
          setDuration={(v) => setDuration(String(v))}
          eroticCount={eroticCount}
          setEroticCount={setEroticCount}
          supplementary={eroticSupplementary}
          setSupplementary={setEroticSupplementary}
          supplementaryMode={eroticSupplementaryMode}
          setSupplementaryMode={setEroticSupplementaryMode}
          supplementaryItems={eroticSupplementaryItems}
          setSupplementaryItems={setEroticSupplementaryItems}
          imageDna={imageDna}
          dnaLoading={dnaLoading}
          dnaError={dnaError}
          onReExtract={() => { setImageDna(null); setDnaError(null); }}
          onInsertClothingAsReference={handleInsertClothingAsReference}
          onUsePrompt={(promptText) => { setPrompt(promptText); }}
          onGenerateVideo={(promptText) => {
            if (submitting) return;
            setSubmitting(true);
            (async () => {
              try {
                const ready = await ensureUploaded(images);
                const nodeList = buildNodeList(ready);
                const cloned = nodeList.map(n =>
                  n.nodeId === NODE.prompt ? { ...n, fieldValue: promptText } : n
                );
                const first = ready.find(img => img.path && !isPendingImagePath(img.path)) ?? ready[0];
                submitVideoTask(
                  promptText,
                  first?.path || '',
                  first?.preview || '',
                  cloned,
                  WORKFLOW_ID,
                );
                onSuccess('已提交到视频生成队列');
              } catch (err) {
                onError(`提交失败: ${err instanceof Error ? err.message : String(err)}`);
              } finally {
                setSubmitting(false);
              }
            })();
          }}
          onSendToLongVideo={(promptText) => {
            const payload = JSON.stringify({
              imagePath: images[0]?.path || '',
              imagePreview: images[0]?.preview || images[0]?.path || '',
              h3Prompt: promptText,
              targetModel: 'longvideov2',
            });
            sessionStorage.setItem('storyboard_h3_longvideo', payload);
            window.location.reload();
          }}
          onSetPrompt={(p) => { setPrompt(p); }}
          onError={onError}
          onSuccess={onSuccess}
          panelName="MiniMaxLongVideoV2"
          durationLimitHint="长视频 V2 当前最大支持 60s"
        />

        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map(idx => {
            const slot = images[idx];
            const isUploading = uploadingSlots.has(idx);
            return (
              <div key={idx} className="relative">
                {slot?.preview ? (
                  <div className="relative aspect-square rounded-xl overflow-hidden border-2 border-cyan-200 bg-bg-elevated">
                    <img src={slot.preview} alt={`参考图${idx + 1}`} className="w-full h-full object-cover" />
                    {isUploading && (
                      <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center gap-1">
                        <Loader2 size={20} className="text-white animate-spin" />
                        <span className="text-[10px] text-white/90">上传中...</span>
                      </div>
                    )}
                    {!isUploading && (
                      <button
                        onClick={() => handleImageRemove(idx)}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition-colors"
                        disabled={submitting}
                      >
                        <X size={12} />
                      </button>
                    )}
                    {images[idx]?.path && (
                      <button
                        onClick={() => handleInsertPictureRef(idx)}
                        className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-cyan-500/90 text-white text-[9px] font-medium hover:bg-cyan-600 transition-colors"
                        disabled={submitting}
                        title="插入 <Picture N> 到提示词"
                      >
                        &lt;Picture {idx + 1}&gt;
                      </button>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1">
                      <span className="text-[10px] text-white/90">
                        {isUploading ? '上传中...' : `参考图 ${idx + 1} (node ${[NODE.refImage1, NODE.refImage2, NODE.refImage3][idx]})`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <label className={`relative flex flex-col items-center justify-center aspect-square rounded-xl border-2 border-dashed transition-colors ${submitting ? 'border-border opacity-50 cursor-not-allowed' : 'border-border hover:border-cyan-400 cursor-pointer'}`}>
                    <ImageIcon size={20} className="text-text-tertiary" />
                    <span className="text-[10px] text-text-tertiary mt-1">上传</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
                      onChange={e => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) handleImageUpload(file, idx);
                      }}
                      disabled={submitting}
                    />
                  </label>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-text-tertiary mt-2">
          第一张图将作为视频首帧，后续图片作为动作参考
        </p>
      </div>

      {/* 快速引用：上传/锚定图片后显示可点击的图片引用 */}
      {uploadedCount > 0 && (
        <div className="rounded-xl bg-bg-surface border border-border p-4">
          <div className="flex items-center gap-2 mb-3">
            <h3 className="text-sm font-medium text-text-primary">快速引用</h3>
            <span className="text-[10px] text-text-tertiary">点击插入 &lt;Picture N&gt;</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {images.map((img, idx) => {
              if (!img.preview) return null;
              return (
                <button
                  key={idx}
                  onClick={() => handleInsertPictureRef(idx)}
                  className="relative group flex flex-col items-center gap-1"
                  title={`插入 <Picture ${idx + 1}> 到提示词`}
                  disabled={submitting}
                >
                  <div className="w-14 h-14 rounded-xl overflow-hidden border-2 border-cyan-200 group-hover:border-cyan-400 transition-colors">
                    <img src={img.preview} alt={`图片${idx + 1}`} className="w-full h-full object-cover" />
                  </div>
                  <span className="text-[10px] text-text-tertiary group-hover:text-cyan-600 transition-colors">
                    图片{idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 视频参数设置 */}
      <div className="rounded-xl bg-bg-surface border border-border p-4 space-y-3">
        <h3 className="text-sm font-medium text-text-primary flex items-center gap-2">
          <Sparkles size={16} className="text-cyan-500" />
          视频参数
        </h3>

        {/* 第一行: 时长 + 视频数量 */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-text-tertiary mb-1.5">时长 <span className="text-[9px] text-cyan-500">(node 159)</span></label>
            <select
              value={duration}
              onChange={e => setDuration(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-xs border border-border bg-bg-elevated text-text-primary focus:outline-none focus:border-cyan-400 appearance-none cursor-pointer"
            >
              {DURATION_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-text-tertiary mb-1.5">视频数量 <span className="text-[9px] text-cyan-500">(node 291)</span></label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setVideoCount(v => Math.max(1, v - 1))}
                className="w-8 h-8 rounded-lg bg-bg-elevated border border-border text-text-primary hover:bg-bg-hover flex items-center justify-center text-sm font-bold"
                disabled={videoCount <= 1}
              >
                −
              </button>
              <div className="flex-1 h-9 px-3 rounded-lg border border-border bg-bg-elevated flex items-center justify-center text-sm font-medium text-text-primary">
                {videoCount}
              </div>
              <button
                onClick={() => setVideoCount(v => Math.min(10, v + 1))}
                className="w-8 h-8 rounded-lg bg-bg-elevated border border-border text-text-primary hover:bg-bg-hover flex items-center justify-center text-sm font-bold"
                disabled={videoCount >= 10}
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* 第二行: 像素 + N/NO N */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-text-tertiary mb-1.5">像素 (Min/Max) <span className="text-[9px] text-cyan-500">(node 25)</span></label>
            <input
              type="number"
              value={pixel}
              onChange={e => setPixel(e.target.value)}
              min="0.05"
              max="1"
              step="0.05"
              className="w-full h-9 px-3 rounded-lg text-xs border border-border bg-bg-elevated text-text-primary focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs text-text-tertiary mb-1.5">N/NO N <span className="text-[9px] text-cyan-500">(node 393)</span></label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setNNoN(true)}
                className={`flex-1 h-9 px-3 rounded-lg text-xs font-medium border transition-colors ${
                  nNoN ? 'bg-cyan-500 text-white border-cyan-500' : 'bg-bg-elevated text-text-secondary border-border hover:border-cyan-300'
                }`}
                disabled={submitting}
              >
                NO N
              </button>
              <button
                onClick={() => setNNoN(false)}
                className={`flex-1 h-9 px-3 rounded-lg text-xs font-medium border transition-colors ${
                  !nNoN ? 'bg-cyan-500 text-white border-cyan-500' : 'bg-bg-elevated text-text-secondary border-border hover:border-cyan-300'
                }`}
                disabled={submitting}
              >
                N
              </button>
            </div>
          </div>
        </div>

        {/* 第三行: 直出/zip */}
        <div className="flex items-center justify-between py-1">
          <div>
            <div className="text-xs text-text-primary font-medium">直出/zip <span className="text-[9px] text-cyan-500">(node 272)</span></div>
            <div className="text-[10px] text-text-tertiary mt-0.5">
              {directOutput ? '直出：输出MP4视频文件' : 'ZIP：输出压缩包（含帧图）'}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDirectOutput(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                !directOutput ? 'bg-cyan-500 text-white border-cyan-500' : 'bg-bg-elevated text-text-secondary border-border hover:border-cyan-300'
              }`}
              disabled={submitting}
            >
              ZIP
            </button>
            <button
              onClick={() => setDirectOutput(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                directOutput ? 'bg-cyan-500 text-white border-cyan-500' : 'bg-bg-elevated text-text-secondary border-border hover:border-cyan-300'
              }`}
              disabled={submitting}
            >
              直出
            </button>
          </div>
        </div>

        {/* 固定模型/LoRA 显示 → 改为模型选择器 */}
        <div className="rounded-lg bg-bg-elevated border border-border p-3 space-y-3">
          <div className="text-xs text-text-tertiary font-medium mb-1">模型配置 <span className="text-[9px] text-cyan-500">(可从模型库选择替换)</span></div>
          {/* UNet 视频模型 */}
          <RunningHubModelPicker
            label="视频模型"
            kind="unet"
            value={selectedUnet}
            onChange={setSelectedUnet}
            placeholder="选择视频模型"
            disabled={submitting}
            baseModelFilter="minimax-h3"
          />
          {/* LoRA 1 */}
          <RunningHubModelPicker
            label="LoRA 1"
            kind="lora"
            value={selectedLora1}
            onChange={setSelectedLora1}
            placeholder="不使用"
            disabled={submitting}
            baseModelFilter="minimax-h3"
            loraSlot="lora1"
          />
          {/* LoRA 1 强度 */}
          {selectedLora1 && (
            <div className="px-1">
              <label className="text-[10px] text-text-tertiary mb-1 block">LoRA 1 强度 <span className="text-[9px] text-cyan-500">(node 355)</span></label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={selectedLora1Weight}
                  onChange={e => setSelectedLora1Weight(parseFloat(e.target.value))}
                  className="flex-1 h-1.5 rounded-full appearance-none bg-border cursor-pointer"
                  disabled={submitting}
                />
                <span className="text-[11px] text-text-secondary w-10 text-right tabular-nums">{selectedLora1Weight.toFixed(2)}</span>
              </div>
            </div>
          )}
          {/* LoRA 2 */}
          <RunningHubModelPicker
            label="LoRA 2"
            kind="lora"
            value={selectedLora2}
            onChange={setSelectedLora2}
            placeholder="不使用"
            disabled={submitting}
            baseModelFilter="minimax-h3"
            loraSlot="lora2"
          />
          {/* LoRA 2 强度 */}
          {selectedLora2 && (
            <div className="px-1">
              <label className="text-[10px] text-text-tertiary mb-1 block">LoRA 2 强度 <span className="text-[9px] text-cyan-500">(node 57)</span></label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={selectedLora2Weight}
                  onChange={e => setSelectedLora2Weight(parseFloat(e.target.value))}
                  className="flex-1 h-1.5 rounded-full appearance-none bg-border cursor-pointer"
                  disabled={submitting}
                />
                <span className="text-[11px] text-text-secondary w-10 text-right tabular-nums">{selectedLora2Weight.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* PosePresetSelector */}
      <PosePresetSelector
        type="video"
        onSelect={handlePoseSelect}
        disabled={submitting}
        selectedGirlfriend={selectedGirlfriends[0] ?? null}
      />

      {/* 提示词 */}
      <div className="rounded-xl bg-bg-surface border border-border p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-text-primary">提示词 <span className="text-[9px] text-cyan-500">(node 59)</span></h3>
          <div className="flex items-center gap-1">
            {/* 清除按钮 */}
            <button
              onClick={() => setPrompt('')}
              disabled={!prompt}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="清除提示词"
            >
              <X size={11} /> 清除
            </button>
            {/* 复制按钮 */}
            <button
              onClick={async () => {
                if (!prompt.trim()) return;
                try {
                  if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(prompt);
                  } else {
                    const ta = document.createElement('textarea');
                    ta.value = prompt;
                    ta.style.cssText = 'position:fixed;opacity:0';
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    document.body.removeChild(ta);
                  }
                } catch { /* noop */ }
              }}
              disabled={!prompt.trim()}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium text-cyan-600 hover:bg-cyan-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="复制提示词"
            >
              <Copy size={11} /> 复制
            </button>
          </div>
        </div>
        {/* 模版预设 */}
        {H3_VIDEO_TEMPLATES.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-text-tertiary flex-shrink-0">模版：</span>
            <div className="flex flex-wrap gap-1.5">
              {H3_VIDEO_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  onClick={() => handleTemplateApply(tpl)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium bg-gradient-to-r ${tpl.color} text-white hover:opacity-90 transition-opacity`}
                  disabled={submitting}
                >
                  {tpl.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <textarea
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          placeholder="输入视频描述... 可用 &lt;Picture 1&gt;, &lt;Picture 2&gt; 等引用参考图"
          rows={10}
          style={{ maxHeight: '600px', minHeight: '120px' }}
          className="w-full border border-border rounded-xl px-4 py-3 text-sm placeholder:text-text-secondary focus:outline-none focus:border-cyan-400 bg-bg-elevated resize-y overflow-y-auto"
        />
        <p className="text-[11px] text-text-tertiary">
          提示词将发送给 AI 模型生成视频内容，建议描述场景、动作、氛围。可用 <code className="text-primary">&lt;Picture 1&gt;</code>、<code className="text-primary">&lt;Picture 2&gt;</code> 等引用已上传的参考图。
        </p>

        {/* 生成按钮 - 放在提示词下方 */}
        <GenerateButton
          onClick={handleSubmit}
          isLoading={submitting || uploading || girlfriendUploading}
          disabled={!prompt.trim() || !images.some(img => img.path || img.preview) || submitting || uploading || girlfriendUploading}
          label={girlfriendUploading ? '读取头像中...' : uploading ? '读取图片中...' : submitting ? '上传并提交中...' : '生成视频'}
        />
      </div>

      {/* 主题库批量生成 */}
      <React.Suspense fallback={<div className="text-xs text-text-tertiary py-2">主题库加载中…</div>}>
      <ThemeLibraryPanel
        on应用提示词={(提示词) => {
          // 去掉 subject_definitions / overall_soundscape / non_diegetic_music 段落
          // （技术元数据标签，不适合显示在提示词框中）
          const cleaned = 提示词
            .replace(/^subject_definitions:.*?(?=\n\n)/s, '')
            .replace(/^overall_soundscape:.*?(?=\n\n)/s, '')
            .replace(/^non_diegetic_music:.*?(?=\n\n)/s, '')
            .replace(/^\n+/, '');
          setPrompt(cleaned);
          onSuccess('已应用主题提示词');
        }}
        on批量生成={handleThemeBatchGenerate}
      />
      </React.Suspense>
    </div>
  );
}
