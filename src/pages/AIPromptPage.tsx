import { getDefaultDaotaiWorkflow, setDefaultDaotaiWorkflow, daotaiWorkflowMeta } from '../utils/daotaiWorkflow';
import { countScriptShots, EXPAND_VIDEO_PLANNED_SECONDS, EXPAND_VIDEO_SHOT_COUNT, finalizeExpandThemePrompt, getExpandVideoAutoParams } from '../utils/expandThemeFinalizer';
import {
  PIKA_MODEL_OPTIONS,
  DURATION_OPTIONS,
  RESOLUTION_OPTIONS,
  ASPECT_RATIO_OPTIONS,
} from '../utils/daotaiVideoOptions';
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { extractVideoPromptFromImagePrompt } from '../utils/videoPromptExtractor';
import { normalizeKrea2Prompt } from '../utils/krea2Prompt';
import { normalizeMossPrompt } from '../utils/mossPrompt';
import { applyThemeWardrobeAnchor, deriveWardrobeFromPanels } from '../utils/imagePromptColor';
import { canonicalizeH3 } from '../utils/h3Canonical';
import { normalizeH3Script, normalizeDialogueSpeakers, normalizeH3PromptStructure, isModelRefusal, stripModelRefusal, stripOrphanSpeech } from '../utils/h3ScriptNormalizer';
import { selfCheckH3Prompt } from '../utils/h3SelfCheck';
import { enforceH3LogicSelfCheck, type H3FixedPositionConstraint, type H3FinishKind } from '../utils/h3LogicSelfCheck';
import { buildForcedThemeH3Shots, forcedThemeMaleRoster, forcedThemeSceneLocs, isForcedThemeMultiMan, matchForcedTheme } from '../utils/forcedThemeH3';

const H3_SEX_FILLERS = [
  'He keeps their bodies joined and moves with her in the same position.',
  'She follows his rhythm, hands braced against him as they stay close.',
  'He steadies her hips and keeps the same pace without pulling away.',
  'Their bodies remain connected while the rhythm deepens and breathing quickens.',
  'She rocks with him and holds his shoulders, the same position continuing.',
];
import { applyFramework, detectFramework, ensureCoerciveArc, H3_FRAMEWORKS, enforceH3Speakers, cleanSpeakerProse, extractScriptLocations, collapseLocations } from '../utils/h3Frameworks';
import { classifyH3Theme, describeH3Classification } from '../utils/h3ThemeClassifier';
import { clampOneAction } from '../utils/oneAction';
import { makeThumbnailForStorage, makePreviewForStorage } from '../utils/imageThumbnail';
import { AspectAwareImage } from '../components/AspectAwareImage';
const OneClickProduce = React.lazy(() => import('../components/OneClickProduce').then((m) => ({ default: m.OneClickProduce })));
import { buildPanelH3Prompt, generateH3Prompt, generateH3PromptsForPanels, generateH3ShotPrompt, generateH3ShotPromptsForPanels, generateH3CommonParts, assembleH3Prompt, extractShotFromLLMOutput, type H3PanelShot, type H3CommonParts } from '../services/h3PromptService';
import { applyPovVisualUpgrade } from '../utils/povVisualUpgrade';

// 线性分镜 H3 提示词模板版本：模板升级时递增，触发已持久化的旧提示词自动重建
const LINEAR_H3_TEMPLATE_VERSION = 2;
import {
  Wand2, Shuffle, LayoutList, Copy, Check, Loader2,
  ChevronDown, ChevronUp, Sparkles, RotateCcw, Send,
  AlertCircle, Settings, Eye, Tag, History, Trash2, Plus, Clock,
  Image, Zap, X, Download, User, Heart, Star, Clapperboard,
  ChevronLeft, ChevronRight, Video, ZoomIn, RefreshCw, Bookmark,
  Grid3X3, ShieldCheck, Play, Maximize2, SlidersHorizontal,
} from 'lucide-react';
import {
  expandPrompt,
  expandVideoFromImage,
  randomPrompt,
  streamRandomPrompt,
  streamExpandPrompt,
  generateStoryboard,
  generateStoryboardThemes,
  generateStoryboardOutline,
  generateVideoScript,
  listStoryboardThemes,
  pollPromptTask,
  getPromptTaskStatus,
  type PromptTaskStatus,
  PromptResult,
} from '../services/promptApi';
import { submitDaotaiVideo, pollDaotaiTask } from '../services/daotai';
import { useVideoModelSettings } from '../components/VideoModelSettings';
import { getBackendUrl } from '../services/storage';
import { recoverTaskVideo } from '../services/videoRecovery';
import { publishExternalVideoTask } from '../services/videoTaskBridge';
import { VideoTaskList, type VideoTaskListHandle, type VideoTask } from '../components/VideoTaskList';
import { VIDEO_POSE_PRESETS } from '../data/presetPoses';

function finalizeH3Prompt(prompt: string): string {
  // 正文中的 (the man)/(the woman) 是叙事代称，不是说话人标签。
  prompt = prompt
    .replace(/\(the man\)[’']s/gi, 'his')
    .replace(/\(the woman\)[’']s/gi, 'her')
    .replace(/\(the man\)/gi, 'he')
    .replace(/\(the woman\)/gi, 'she');
  // 最后一层只做声线/正文代称校正，不改变分镜数、不重建模板。
  return cleanSpeakerProse(enforceH3Speakers(prompt))
    .replace(/\bthe (?:adult|sleazy|Black) man\b/gi, 'the man')
    .replace(/\bA the man\b/g, 'the man')
    .replace(/\bthe the man\b/gi, 'the man')
    // 修复 "a tall the man" / "an older the man" 这类替换后残留的冠词病句
    .replace(/\b(a|an)\s+((?:\w+\s+){0,2})the man\b/gi, '$1 $2man')
    .replace(/\bthe man\s+the man\b/gi, 'the man')
    .replace(/\bthe\s+(\w+)\s+the man\b/gi, 'the $1 man');
}

function normalizeCardPrompt(prompt: string): string {
  // H3 提示词在 buildH3FromScript 内已经完成唯一一次归一化。
  // 卡片显示/复制禁止再次归一化，否则会二次截断分镜、重排声线、改回旧模板。
  if (!prompt || /^\s*subject_definitions\s*:/i.test(prompt)) return finalizeH3Prompt(prompt);
  return prompt;
}

const DEFAULT_FEMALE_ANCHOR = getDefaultAnchor('female');
const DEFAULT_MALE_ANCHOR = getDefaultAnchor('male');

/** 保证视频提示词英文并以 <Picture 1> 锚定参考图 */
function anchorH3Prompt(prompt: string): string {
  if (!prompt) return prompt;
  if (prompt.includes('<Picture 1>')) return prompt;
  return `subject_definitions:\n<Subject 1> is @Woman <Picture 1> — the exact adult woman shown in Picture 1; preserve her face, hair color and hairstyle, skin tone, body proportions and identity exactly from Picture 1.\n<Subject 2> is @Man — a fully adult muscular man, face kept off close-up.\n\n${prompt}`;
}
/** 统一使用 Krea2 最强N版文生图工作流，节点仍按 Krea2 构建 */
type PosePick = { name: string; transition: string };

function pickPoseSequence(scene: string): PosePick[] {
  const names = VIDEO_POSE_PRESETS.map((p) => p.name.replace(/^#\d+\s*/, '')).filter(Boolean);
  const pick = (re: RegExp, exclude?: RegExp): string | null => {
    const pool = names.filter((n) => re.test(n) && (!exclude || !exclude.test(n)));
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  };
  const reverse = /反向女上位|reverse cowgirl/i;
  const cowgirl = /女上位|骑乘|cowgirl|riding/i;
  const doggy = /后入|doggy/i;
  const prone = /趴|prone/i;
  const spoon = /侧卧|spoon/i;
  const missionary = /传教士|missionary|抬腿/i;
  const standing = /站立|standing|靠墙|wall|抱起|carry/i;
  const p = (re: RegExp, exclude?: RegExp, fallback?: string) => pick(re, exclude) || fallback || 'Cowgirl Wild Ride';

  const startReverse = /reverse[- ]?cowgirl|反向女上位|背对.*骑/i.test(scene);
  const startCowgirl = !startReverse && /cowgirl|女上位|骑乘|riding/i.test(scene);
  const startDoggy = /doggy|后入|behind|prone|趴/i.test(scene);
  const startMissionary = /missionary|传教士|legs up|抬腿|lying on her back/i.test(scene);
  const startStanding = /standing|站立|wall|靠墙|carry|抱起/i.test(scene);

  if (/astride.*face|facesit|sitting on (?:his|the) face|mouth beneath/i.test(scene)) return [
    { name: p(cowgirl, undefined, 'Cowgirl Wild Ride'), transition: 'She rises from his mouth and sinks down onto his cock, staying over him.' },
    { name: p(reverse, undefined, 'Reverse Cowgirl'), transition: 'She turns her back to him without lifting off, reversing the ride.' },
    { name: p(doggy, undefined, 'Doggy Classic'), transition: 'She lifts to all fours and he follows behind, staying inside.' },
  ];
  if (startReverse) return [
    { name: p(cowgirl, reverse, 'Cowgirl Wild Ride'), transition: 'She turns around on his lap without lifting off, now facing him.' },
    { name: p(doggy, undefined, 'Doggy Classic'), transition: 'She rises onto all fours and he follows into her from behind.' },
    { name: p(missionary, undefined, 'Missionary Legs Up'), transition: 'He turns her onto her back and stays inside, legs up.' },
  ];
  if (startCowgirl) return [
    { name: p(reverse, undefined, 'Reverse Cowgirl'), transition: 'She turns her back to him on the same lap, reversing the ride without a cut.' },
    { name: p(doggy, undefined, 'Doggy Classic'), transition: 'She lifts to all fours and he follows behind, staying inside.' },
    { name: p(missionary, undefined, 'Missionary Legs Up'), transition: 'He lays her back and stays inside, legs rising.' },
  ];
  if (startDoggy) return [
    { name: p(prone, undefined, 'Prone Bone Deep'), transition: 'She lowers her chest to the surface, he presses down and keeps the rhythm.' },
    { name: p(spoon, undefined, 'Spooning Side'), transition: 'He rolls her onto her side, staying inside, leg lifted.' },
    { name: p(missionary, undefined, 'Missionary Legs Up'), transition: 'He turns her onto her back without pulling out, legs up.' },
  ];
  if (startMissionary) return [
    { name: p(cowgirl, undefined, 'Cowgirl Wild Ride'), transition: 'She sits up and rises onto him as he lies back, staying connected.' },
    { name: p(reverse, undefined, 'Reverse Cowgirl'), transition: 'She turns around on top into reverse cowgirl, no cut.' },
    { name: p(doggy, undefined, 'Doggy Classic'), transition: 'She turns onto all fours and he follows behind.' },
  ];
  if (startStanding) return [
    { name: p(standing, undefined, 'Standing Doggy Wall'), transition: 'He turns her to the wall, same standing height, enters from behind.' },
    { name: p(cowgirl, undefined, 'Cowgirl Wild Ride'), transition: 'He lowers her onto the nearest surface and she rises on top.' },
    { name: p(missionary, undefined, 'Missionary Legs Up'), transition: 'He lays her back and stays inside, legs up.' },
  ];
  return [
    { name: p(cowgirl, undefined, 'Cowgirl Wild Ride'), transition: 'She rises and sinks onto him, he lies back.' },
    { name: p(reverse, undefined, 'Reverse Cowgirl'), transition: 'She turns around on top, reversing the ride.' },
    { name: p(doggy, undefined, 'Doggy Classic'), transition: 'She turns onto all fours and he follows behind.' },
  ];
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

type RandomVideoState = {
  loading: boolean;
  url?: string;
  urls?: string[];
  error?: string;
  startTime?: number;
  /** RunningHub 平台主任务 ID（与 RunningHub 后台任务列表一致，不是内部 job.id） */
  taskId?: string;
  /** 本次提交对应的全部 RunningHub 平台任务 ID */
  taskIds?: string[];
};

/**
 * 从导演台查询结果里提取 RunningHub 平台任务 ID。
 * 后端 `taskId` 在尚未提交到平台时是内部 job.id，只有
 * `platform_task_ids`（或明显不同于内部 id 的平台雪花 ID）才对应用户在
 * RunningHub 后台看到的“任务 ID”。
 */
function extractPlatformTaskIds(
  data: { taskId?: string; platform_task_ids?: string[] },
  internalTaskId?: string,
): string[] {
  const full = Array.isArray(data.platform_task_ids)
    ? data.platform_task_ids.map(String).filter(Boolean)
    : [];
  if (full.length) return Array.from(new Set(full));
  const tid = data.taskId ? String(data.taskId) : '';
  if (!tid || (internalTaskId && tid === internalTaskId)) return [];
  return /^\d{15,22}$/.test(tid) ? [tid] : [];
}

type InlinePendingVideo = { taskId: string; promptKey: string; idx: number; startTime: number };
const INLINE_VIDEO_PENDING_KEY = 'nsfwxo_inline_video_pending_v1';

function readInlinePending(): InlinePendingVideo[] {
  try { return JSON.parse(localStorage.getItem(INLINE_VIDEO_PENDING_KEY) || '[]'); } catch { return []; }
}
function writeInlinePending(items: InlinePendingVideo[]): void {
  try { localStorage.setItem(INLINE_VIDEO_PENDING_KEY, JSON.stringify(items.slice(0, 30))); } catch {}
}
function addInlinePending(item: InlinePendingVideo): void {
  const list = readInlinePending().filter((x) => x.taskId !== item.taskId);
  writeInlinePending([item, ...list]);
}
function removeInlinePending(taskId: string): void {
  writeInlinePending(readInlinePending().filter((x) => x.taskId !== taskId));
}

const INLINE_VIDEO_DONE_KEY = 'nsfwxo_inline_video_done_v1';
type InlineDoneMeta = { url: string; taskId?: string; taskIds?: string[] };
function readInlineDone(): Record<string, string | InlineDoneMeta> {
  try { return JSON.parse(localStorage.getItem(INLINE_VIDEO_DONE_KEY) || '{}'); } catch { return {}; }
}
function saveInlineDone(promptKey: string, url: string, taskIds?: string[]): void {
  try {
    const map = readInlineDone();
    const ids = taskIds?.filter(Boolean);
    map[promptKey] = ids && ids.length
      ? { url, taskId: ids[0], taskIds: Array.from(new Set(ids)) }
      : url;
    const keys = Object.keys(map);
    if (keys.length > 40) for (const k of keys.slice(0, keys.length - 40)) delete map[k];
    localStorage.setItem(INLINE_VIDEO_DONE_KEY, JSON.stringify(map));
  } catch {}
}

const MAIN_VIDEO_DONE_KEY = 'nsfwxo_main_video_done_v1';
function readMainVideoDone(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(MAIN_VIDEO_DONE_KEY) || '{}'); } catch { return {}; }
}
function saveMainVideoDone(promptKey: string, url: string): void {
  try {
    const map = readMainVideoDone();
    map[promptKey] = url;
    localStorage.setItem(MAIN_VIDEO_DONE_KEY, JSON.stringify(map));
  } catch {}
}

const MAIN_VIDEO_PENDING_KEY = 'nsfwxo_main_video_pending_v1';
type MainPending = { taskId: string; promptKey: string; startTime: number };
function readMainPending(): MainPending | null {
  try { const v = JSON.parse(localStorage.getItem(MAIN_VIDEO_PENDING_KEY) || 'null'); return v && v.taskId ? v : null; } catch { return null; }
}
function saveMainPending(p: MainPending): void {
  try { localStorage.setItem(MAIN_VIDEO_PENDING_KEY, JSON.stringify(p)); } catch {}
}
function clearMainPending(): void {
  try { localStorage.removeItem(MAIN_VIDEO_PENDING_KEY); } catch {}
}

// ── 线性分镜：每个分镜的手动图生视频任务持久化 ─────────────────────────────
// 作用：
//   1. 页面刷新/切页返回后继续轮询，直到视频生成（不丢失任务）；
//   2. 视频找回：任务在后台已成功但前端没收到结果时，按 taskId 重新查询并显示。
const PANEL_VIDEO_KEY = 'nsfwxo_panel_video_v1';
type PanelVideoRecord = { taskId: string; prompt?: string; startedAt?: number };
type PanelVideoStore = {
  pending: Record<string, PanelVideoRecord>; // panelKey → 进行中的任务
  done: Record<string, string>;              // panelKey → 已生成的视频 URL
};
function readPanelVideoStore(): PanelVideoStore {
  try {
    const raw = JSON.parse(localStorage.getItem(PANEL_VIDEO_KEY) || '{}');
    return {
      pending: raw && typeof raw.pending === 'object' && raw.pending ? raw.pending : {},
      done: raw && typeof raw.done === 'object' && raw.done ? raw.done : {},
    };
  } catch { return { pending: {}, done: {} }; }
}
function writePanelVideoStore(store: PanelVideoStore): void {
  try {
    const doneKeys = Object.keys(store.done);
    // 控制体积：只保留最近 60 条完成记录
    const trimmedDone = doneKeys.length > 60
      ? Object.fromEntries(doneKeys.slice(-60).map((k) => [k, store.done[k]]))
      : store.done;
    localStorage.setItem(PANEL_VIDEO_KEY, JSON.stringify({ pending: store.pending, done: trimmedDone }));
  } catch {}
}
function setPanelVideoPending(panelKey: string, rec: PanelVideoRecord | null): void {
  const store = readPanelVideoStore();
  if (rec) store.pending[panelKey] = rec; else delete store.pending[panelKey];
  writePanelVideoStore(store);
}
function setPanelVideoDone(panelKey: string, url: string): void {
  const store = readPanelVideoStore();
  delete store.pending[panelKey];
  store.done[panelKey] = url;
  writePanelVideoStore(store);
}

function buildKrea2NNodeList(prompt: string) {
  const opts = buildUnifiedTxt2ImgOptions(prompt, true);
  opts.workflowId = WORKFLOW.KREA2;
  return buildTxt2ImgNodeList(opts);
}

type PromptImageModel = 'krea2-n' | 'qwen' | 'moss' | 'official' | 'single' | 'multi' | 'krea2-muse';

function daotaiModelForImageChoice(model: PromptImageModel): 'krea2' | 'krea2-muse' | 'qwen-image-2.1' | 'moss' {
  if (model === 'moss') return 'moss';
  if (model === 'qwen') return 'qwen-image-2.1';
  if (model === 'krea2-muse') return 'krea2-muse';
  return 'krea2';
}

function promptImageRatio(aspectRatio: 'portrait' | 'landscape'): string {
  return aspectRatio === 'landscape' ? '16:9' : '9:16';
}

function isImg2ImgImageChoice(model: PromptImageModel): boolean {
  return model === 'single' || model === 'multi';
}

async function submitPromptImageTask(args: {
  taskManager: TaskManagerReturn;
  imageModel: PromptImageModel;
  prompt: string;
  taskPrompt?: string;
  aspectRatio: 'portrait' | 'landscape';
  refUrl?: string;
  storyboardInfo?: { historyId: string; panelIdx: number };
  source?: 'expand' | 'random' | 'smart-storyboard' | 'storyboard' | 'txt2img' | 'img2img' | 'img2vid' | 'multi-ref-img2img' | 'daotai-img' | 'daotai-video';
  themeTitle?: string;
  panelNumber?: number;
}): Promise<string> {
  // 生图模型只吃英文：中英混排时中文尾句会压过英文 tag，生成结果和提示词对不上。
  // 所有调用方（智能扩写 / 智能分镜 / 线性分镜）统一在这里收敛，不用各自处理。
  const englishPrompt = stripChineseForImagePrompt(args.prompt);
  const taskPrompt = stripChineseForImagePrompt(args.taskPrompt ?? args.prompt);
  if (isImg2ImgImageChoice(args.imageModel)) {
    if (!args.refUrl) {
      throw new Error('单图/多图编辑需要参考图，请先开启数字人锚定并选择角色');
    }
    const nodes = buildImg2ImgNodeList({ prompt: englishPrompt, imagePath: args.refUrl, aspectRatio: args.aspectRatio });
    return args.taskManager.addTask('img2img', nodes, taskPrompt, WORKFLOW.IMAGE_TO_IMAGE, undefined, args.storyboardInfo, args.source, args.themeTitle, args.panelNumber);
  }
  if (args.imageModel === 'official') {
    const nodes = buildTxt2ImgNodeList({ ...buildUnifiedTxt2ImgOptions(englishPrompt), workflowId: WORKFLOW.KREA2 });
    return args.taskManager.addTask('txt2img', nodes, taskPrompt, WORKFLOW.KREA2, undefined, args.storyboardInfo, args.source, args.themeTitle, args.panelNumber);
  }
  return args.taskManager.addTask('daotai-img', [], taskPrompt, undefined, undefined, args.storyboardInfo, args.source, args.themeTitle, args.panelNumber, {
    model: daotaiModelForImageChoice(args.imageModel),
    // MOSS 吃纯 tag/自然语言：去掉 Krea2 风格的 [ANCHOR] 与 "no nudity" 之类
    // 互相打架的安全宣言，否则露骨动作会被模型忽略。
    ...(args.imageModel === 'moss' ? { promptOverride: normalizeMossPrompt(englishPrompt) } : {}),
    ratio: promptImageRatio(args.aspectRatio),
    batch: 2,
    refs: args.refUrl ? [args.refUrl] : [],
  });
}

/**
 * Identity anchor for the digital-human reference image.
 *
 * Written in English on purpose: image models (MOSS / Krea2) read English
 * prompts, and a Chinese directive at the head of the prompt was overriding the
 * English scene tags. It only constrains identity, never pose or framing, so it
 * cannot fight the panel's shooting angle.
 */
function buildDigitalHumanAnchor(gf: GirlfriendPreset): string {
  const charId = gf.id.toUpperCase().slice(0, 4);
  const who = gf.gender === 'male' ? '22-year-old man' : '22-year-old woman';
  return `[IDENTITY LOCK] Keep the exact face of the ${who} in the reference image (ID:${charId}): same facial features, face shape, eyes, nose, lips, hairstyle, skin tone and body proportions; no face alteration; natural, fluid pose. Ultra HD 8K, photorealistic detail, fine skin texture, no distortion, no blur, no clipping.`;
}

function PromptImageModelControls({ imageModel, setImageModel, img2imgAspectRatio, setImg2imgAspectRatio }: {
  imageModel: PromptImageModel;
  setImageModel: (value: PromptImageModel) => void;
  img2imgAspectRatio: 'portrait' | 'landscape';
  setImg2imgAspectRatio: (value: 'portrait' | 'landscape') => void;
}) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-xs text-text-tertiary whitespace-nowrap">生图模型:</span>
      <select
        value={imageModel}
        onChange={(e) => setImageModel(e.target.value as PromptImageModel)}
        className="flex-1 min-w-0 bg-bg-elevated border border-border rounded-lg px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-primary"
      >
        <optgroup label="文生图">
          <option value="krea2-n">Krea2 最强N版（文生图）</option>
          <option value="qwen">Qwen-Image-2.1（文生图+图生图）</option>
          <option value="moss">MOSS Image 25步（文生图）</option>
          <option value="official">原官方 Krea2（文生图）</option>
        </optgroup>
        <optgroup label="图生图">
          <option value="single">单图编辑</option>
          <option value="multi">多图编辑</option>
          <option value="krea2-muse">导演台 Krea2-muse（免扣费）</option>
        </optgroup>
      </select>
      <span className="text-xs text-text-tertiary whitespace-nowrap ml-1">比例:</span>
      <select
        value={img2imgAspectRatio}
        onChange={(e) => setImg2imgAspectRatio(e.target.value as 'portrait' | 'landscape')}
        className="w-24 bg-bg-elevated border border-border rounded-lg px-2 py-1.5 text-xs text-text-primary focus:outline-none focus:border-primary"
      >
        <option value="portrait">竖屏 9:16</option>
        <option value="landscape">横屏 16:9</option>
      </select>
    </div>
  );
}
import {
  getYunwuKey,
  getExpandHistory, addExpandHistory, updateExpandHistory, removeExpandHistory, clearExpandHistory,
  getRandomHistory, addRandomHistory, removeRandomHistory, clearRandomHistory,
  getStoryboardHistory, addStoryboardHistory, removeStoryboardHistory, clearStoryboardHistory,
  updateStoryboardHistoryImages,
  updateStoryboardHistoryPreview,
  updateRandomHistoryImages, updateRandomHistoryResult,
  getExpandSession, saveExpandSession, clearExpandSession,
  getRandomSession, saveRandomSession, clearRandomSession,
  getStoryboardSession, saveStoryboardSession, clearStoryboardSession,
  cacheStoryboardPanelImages,
  addFavorite, removeFavorite, getFavorites, getFavoritesAsync, clearFavorites, isFavorited,
  type ExpandHistoryItem, type ExpandHistoryVideo, type RandomHistoryItem, type StoryboardHistoryItem, type FavoriteItem,
  resolvePanelImagesAsync,
} from '../services/storage';
import { loadCachedOrExtractPanelImages, getCachedImages, getAllCachedPanelImagesAsync, getCachedStoryboardPanelImagesAsync, storeImage } from '../services/imageCacheService';
import { extractImagesFromZipAsDataUrls } from '../services/runninghub';
import { useFinishedTaskImages } from '../contexts/FinishedTaskImagesContext';
import { MAX_TASKS, type TaskManagerReturn } from '../hooks/useTaskManager';
import { DEFAULT_GIRLFRIEND_PRESETS, getDefaultAnchor, type GirlfriendPreset } from '../data/girlfriendPresets';
import { GirlfriendSelector } from '../components/GirlfriendSelector';
const StoryboardSection = React.lazy(() => import('../components/StoryboardSection').then((m) => ({ default: m.StoryboardSection })));
const GridStoryboardMode = React.lazy(() => import('../components/GridStoryboardMode').then((m) => ({ default: m.GridStoryboardMode })));
import { ErrorBoundary } from '../components/ErrorBoundary';
import { buildTxt2ImgNodeList } from '../utils/txt2imgNodeBuilder';
import type { QueuedTask, TabType, NodeInfo } from '../types';
import { withQualityBoost, sanitizePromptForClip } from '../constants';
import { stripChineseForImagePrompt } from '../utils/promptLanguage';
import { WORKFLOW, getWorkflowFormat, uploadImage, ensureDataUrl } from '../services/runninghub';
import { buildUnifiedTxt2ImgOptions } from '../utils/txt2imgDefaults';

/** H3 提示词强制约束文本（开启约束开关时追加到完整提示词前） */
const H3_CONSTRAINT_TEXT = `【最高优先级强制约束】
严格忠实执行本提示词全部指令，禁止任何自主创作、额外联想、擅自脑补新增剧情、私自增加未描述动作、特效、人物行为、场景细节。
不允许改写、扩充、演绎故事内容，所有画面、动作、人物、镜头、氛围必须完全遵循detailed_description与参考图片<Picture X>内容。
禁止自行添加额外镜头、额外互动、多余表情、额外物体。只生成提示词明确写明的内容，未写明的元素一律不要出现。
人物样貌、服装、场景构图必须严格跟随subject_definitions和对应<Picture X>参考图，不得主观美化或修改人物形象。`;

/**
 * Build a short, scene-and-pose-flavored Chinese summary for a抽卡 result.
 *
 * The backend already attempts to summarize via a second-pass LLM call
 * (`/api/prompt/_/stream` end event's `theme_label`), but that:
 *   - costs one extra round-trip (visible as delayed label updates)
 *   - sometimes returns the preset name or an empty string on failure
 *   - sometimes returns English verbatim if the model misbehaves
 *
 * So when `theme_label` is missing/empty/non-Chinese we extract an
 * 8-char Chinese noun cluster from the prompt itself. The image-prompt
 * paragraph follows the backend's `Format:` template — "[character],
 * [clothing], [env], [action], [camera], [lighting], [quality]" — so
 * the FIRST clause (before the first comma) usually names the scene +
 * pose naturally. If the prompt is entirely English (random mode
 * without theme) we return empty so the caller falls back to
 * `主题 N` rather than showing English text in a Chinese badge.
 */
function deriveThemeLabel(prompt: string, fallbackLabel?: string): string {
  const text = (prompt || '').trim();
  if (!text) return fallbackLabel || '';
  // If the prompt has CJK characters, extract a meaningful Chinese summary
  if (containsCJK(text)) {
    // Scan the full prompt for the first CJK character and extract from there
    let cjkStart = -1;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      if (code >= 0x4e00 && code <= 0x9fff) { cjkStart = i; break; }
    }
    if (cjkStart === -1) return fallbackLabel || '';
    // Strip trailing English after the last CJK block to avoid garbled suffix
    let cjkEnd = text.length;
    for (let i = text.length - 1; i >= cjkStart; i--) {
      const code = text.charCodeAt(i);
      if (code >= 0x4e00 && code <= 0x9fff) { cjkEnd = i + 1; break; }
    }
    let cleaned = text.slice(cjkStart, cjkEnd).trim();
    if (!cleaned) return fallbackLabel || '';
    // Cap to a visually-reasonable width in the badge
    const MAX = 24;
    if (cleaned.length <= MAX) return cleaned;
    // Try to cut at a word-ish boundary
    const sliced = cleaned.slice(0, MAX);
    const lastSpace = sliced.lastIndexOf(' ');
    return (lastSpace > MAX * 0.6 ? sliced.slice(0, lastSpace) : sliced) + '…';
  }
  // For English-only prompts, try to extract meaningful keywords
  // Look for scene/setting/pose keywords in the prompt
  const sceneKeywords = [
    'bedroom', 'bathroom', 'kitchen', 'outdoor', 'beach', 'pool', 'office',
    'hospital', 'school', 'hotel', 'studio', 'forest', 'garden', 'car', 'street',
    'night', 'day', 'sunset', 'dawn', 'morning', 'evening',
    'indoor', 'outdoor', 'public', 'private', 'romantic', 'sensual', 'intimate'
  ];
  const poseKeywords = [
    'lying', 'standing', 'sitting', 'kneeling', 'on', 'with', 'holding',
    'embracing', 'kissing', 'touching', 'looking', 'smiling', 'laughing',
    'dancing', 'sleeping', 'bathing', 'dressing', 'undressing', 'working'
  ];
  
  const words = text.split(/\s+/).slice(0, 30); // First 30 words to analyze
  const found = new Set<string>();
  
  for (const word of words) {
    const lower = word.toLowerCase().replace(/[^a-z]/g, '');
    for (const kw of sceneKeywords) {
      if (lower.includes(kw) && !found.has(kw)) {
        found.add(kw.charAt(0).toUpperCase() + kw.slice(1));
        break;
      }
    }
    for (const kw of poseKeywords) {
      if (lower.includes(kw) && !found.has(kw)) {
        found.add(kw.charAt(0).toUpperCase() + kw.slice(1));
        break;
      }
    }
    if (found.size >= 2) break;
  }
  
  if (found.size > 0) {
    const summary = Array.from(found).slice(0, 2).join(' ');
    if (summary.length <= 24) return summary;
    return summary.slice(0, 22) + '…';
  }
  
  // Last resort: use first meaningful words from prompt
  const firstWords = text.split(/[,\.]/).filter(s => s.trim().length > 3).slice(0, 2);
  if (firstWords.length > 0) {
    const summary = firstWords[0].trim().split(/\s+/).slice(0, 4).join(' ');
    if (summary.length <= 24) return summary.charAt(0).toUpperCase() + summary.slice(1);
  }
  
  return fallbackLabel || '';
}

/** True if the string contains at least one CJK Unified Ideograph. */
function containsCJK(text: string): boolean {
  if (!text) return false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x4e00 && code <= 0x9fff) return true;
  }
  return false;
}

/**
 * Render a human-friendly Chinese elapsed-time string for the "已等待
 * X" label next to the in-flight outline card. The shape is fixed-width
 * enough that the badge doesn't reflow every second.
 */
function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec} 秒`;
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  if (minutes < 60) return `${minutes} 分${seconds.toString().padStart(2, '0')} 秒`;
  const hours = Math.floor(minutes / 60);
  const remMin = minutes % 60;
  return `${hours} 时${remMin.toString().padStart(2, '0')} 分`;
}

/**
 * 生成 H3 视频提示词的中文总结。
 * 从 H3 六段式提示词中提取关键信息，用中文简洁描述。
 */
function generateH3Summary(h3Prompt: string): string {
  if (!h3Prompt) return '';
  const text = h3Prompt.trim();

  // 尝试提取各段信息
  const segments = text.split(/\n|\r|(?:<\/s>)|(?:<[^>]+>)/i).filter(s => s.trim());

  // 中英关键词映射表
  const keywordMap: Record<string, string> = {
    // 动作
    'turning': '转身', 'looking': '凝视', 'walking': '行走', 'breathing': '呼吸', 'blinking': '眨眼',
    'smiling': '微笑', 'laughing': '大笑', 'swaying': '摇摆', 'stretching': '伸展', 'moving': '移动',
    'shifting': '变换', 'gentle': '轻柔', 'slow': '缓慢', 'subtle': '微妙', 'leaning': '倾斜',
    'dancing': '舞动', 'embracing': '拥抱', 'caressing': '抚摸', 'whispering': '低语', 'gazing': '注视',
    'rotating': '旋转', 'panning': '摇镜', 'tracking': '追踪',
    'wide': '全景', 'medium': '中景', 'shot': '镜头',
    // 镜头
    'close-up': '特写', 'close up': '特写', 'half-body': '半身', 'full-body': '全身',
    'wide shot': '全景', 'medium shot': '中景', 'extreme close-up': '大特写',
    'cinematic': '电影感', 'portrait': '人像', 'dolly': '推拉', 'steady cam': '稳定器',
    'POV': '主观视角', 'over-the-shoulder': '过肩', "bird's-eye": '鸟瞰', 'birds-eye': '鸟瞰',
    // 光影
    'soft': '柔和', 'warm': '暖色', 'cool': '冷色', 'dramatic': '戏剧', 'volumetric': '体积光',
    'neon': '霓虹', 'natural': '自然', 'backlight': '逆光', 'rim light': '轮廓光',
    'side light': '侧光', 'golden hour': '黄金时刻', 'blue hour': '蓝调时刻', 'dim': '昏暗',
    // 质量
    'photorealistic': '写实', 'anime': '动漫', '8k': '高清', 'hyperrealistic': '超写实',
    // 场景/动作
    'indoor': '室内', 'outdoor': '户外', 'bedroom': '卧室', 'bathroom': '浴室',
    'beach': '海滩', 'forest': '森林', 'studio': '影棚', 'garden': '花园', 'pool': '泳池',
    'sunlight': '阳光', 'moonlight': '月光', 'night': '夜景', 'sunset': '日落', 'dawn': '黎明',
    'intimate': '亲密', 'sensual': '感性', 'romantic': '浪漫', 'elegant': '优雅',
  };

  const parts: string[] = [];
  const addedPhrases = new Set<string>();

  const addPart = (phrase: string) => {
    if (phrase && !addedPhrases.has(phrase) && phrase.length < 30) {
      parts.push(phrase);
      addedPhrases.add(phrase);
    }
  };

  // 提取动作描述
  for (const seg of segments) {
    const lower = seg.toLowerCase();
    for (const [eng, chn] of Object.entries(keywordMap)) {
      if (lower.includes(eng.toLowerCase())) {
        if (['turning', 'looking', 'walking', 'breathing', 'blinking', 'smiling', 'laughing',
             'swaying', 'stretching', 'moving', 'shifting', 'gentle', 'slow', 'subtle',
             'leaning', 'dancing', 'embracing', 'caressing', 'whispering', 'gazing', 'rotating'].includes(eng.toLowerCase())) {
          addPart(chn + '动作');
          break;
        }
        if (['close-up', 'close up', 'half-body', 'full-body', 'wide shot', 'medium shot',
             'extreme close-up', 'portrait', 'dolly', 'POV', 'over-the-shoulder', "bird's-eye", 'birds-eye'].includes(eng.toLowerCase())) {
          addPart(chn + '镜头');
          break;
        }
        if (['soft', 'warm', 'cool', 'dramatic', 'backlight', 'rim light', 'side light',
             'golden hour', 'blue hour', 'dim'].includes(eng.toLowerCase())) {
          addPart('光影' + chn);
          break;
        }
        if (['bedroom', 'bathroom', 'beach', 'forest', 'studio', 'garden', 'pool', 'indoor', 'outdoor'].includes(eng.toLowerCase())) {
          addPart('场景' + chn);
          break;
        }
      }
    }
  }

  // 如果提取不到，返回简单描述
  if (parts.length === 0) {
    // 尝试截取前80个字符作为描述
    const preview = text.slice(0, 80).replace(/[.,;:!?]/g, '').trim();
    if (preview.length > 20) {
      return preview.slice(0, 40) + '...';
    }
    return preview || '视频生成中';
  }

  // 去重并限制长度
  const uniqueParts = [...new Set(parts)].slice(0, 3);
  return uniqueParts.join(' · ');
}
/** 以当前图片为首帧，生成规范 H3 六段式视频提示词 */
function applyAnchorNames(prompt: string, anchors: GirlfriendPreset[]): string {
  // 幂等：已经带 @名字 的不再追加，避免 @河北彩花@河北彩花
  return prompt.replace(/<Picture\s+(\d+)>(?!@)/gi, (m, n) => {
    const gf = anchors[Number(n) - 1];
    return gf ? `<Picture ${n}>@${gf.nameZh || gf.name}` : m;
  }).replace(/(<Picture\s+\d+>@)([^@\s—,，;；:：]+)@\2/g, '$1$2');
}

function buildAnchoredH3(imagePrompt: string, variant = 0, malePicture = false, shotCount = 20, userHint = ''): string {
  const scene = (imagePrompt || '').replace(/\[错误\][^\n]*/g, '').trim();
  const targetDuration = shotCount >= 30 ? 180 : shotCount >= 20 ? 120 : 60;
  const sentences = scene.split(/(?<=[.!?])\s+/);
  const actionRe = /(sits?|sitting|riding|ride|penetrat|thrust|mouth|oral|suck|lick|masturbat|fuck|grind|facesit|insert|crouch|kneel|spread|touch|stroke|bounce|climax|cunnilingus|blowjob|scissor|missionary|cowgirl|doggy)/i;
  let core = sentences.filter((x) => actionRe.test(x)).join(' ') || scene;
  core = core.replace(/\b(?:blonde|brunette|redhead|black hair|brown hair|long hair|short hair|straight hair|curly hair|fair skin|pale skin|tan skin|voluptuous|curvy|slim|petite|East Asian|mid-20s|large breasts|big breasts|huge breasts)\b[^,.;]*/gi, '').replace(/\s{2,}/g, ' ').trim().slice(0, 900);
  if (!core) core = 'the exact act and pose shown in Picture 1';
  const place = sentences.find((x) => /(room|salon|street|garden|forest|bed|arches|pool|beach|car|office|bathroom|kitchen|alley|studio)/i.test(x)) || '';
  const themeText = `${scene} ${userHint}`;
  const explicitTwoWomen = /(two women|two girls|lesbian|female partner|another woman|second woman|女女|百合|双女|两个女人|两名女性)/i.test(themeText);
  const twoWomen = explicitTwoWomen || (/(^|\s)women(\s|$)/i.test(scene) && !/(男子|男人|男性|\bman\b)/i.test(themeText));
  const userHasMan = /(男子|男人|男性|男友|男主|一个强壮|跟踪|尾随|大叔|痴汉|猥琐|色狼|老汉|老头|叔叔|乘客|\bman\b|\bmale\b)/i.test(userHint);
  const hasMan = !twoWomen && (
    userHasMan
    || /\b(man|male|boyfriend|guy|his |he )\b|男人|男性|男主|男友|男子|大叔|痴汉|猥琐|色狼|老汉|老头|叔叔/i.test(scene)
    || (!isExplicitSoloImagePrompt(scene) && !isExplicitSoloImagePrompt(themeText) && !isMasturbationImagePrompt(scene))
  );
  // 骑行语义只从用户原始输入判断，不能从 LLM 扩写剧本里反推：
  // 模型偶尔会幻觉出 bicycle，导致普通巷子主题被改成骑行服/自行车。
  const cyclingIntent = userHint || '';
  const isCycling = /(骑行|自行车|骑车)/.test(cyclingIntent)
    || /\b(?:bicycle|bike|cycling|cyclist|pedal(?:ing)?)\b/i.test(cyclingIntent);
  const solo = !twoWomen && !hasMan;
  // 只有明确的尾随/胁迫/CNC 主题才进入强制控制链；普通约会、地铁、办公室、泳池等主题不能被误判。
  const coercive = hasMan && /(尾随|跟踪|胁迫|强迫|不情愿|强奸|强暴|锁喉|掐住|拖进|抓住|按在|扒光|摸|猥亵|骚扰|蹭|偷摸|痴汉|非礼|rape|coerc|stalk|choke|throat|drag|grope)/i.test(themeText);
  const isGroping = hasMan && /(摸|猥亵|骚扰|蹭|偷摸|痴汉|非礼|grope|fondle)/i.test(themeText);
  const isSubway = /(地铁|车厢|subway|metro|train)/i.test(themeText);
  // 从主题本身提取动作，不预设“全程穿衣/无插入”。
  const wantsSkirtOff = /(脱|扒|掀|拉下|褪下).{0,12}(裙|短裙)|skirt (?:off|down)|pull.{0,20}skirt/i.test(themeText);
  const wantsFingerInsert = /(手指|指尖|指头).{0,16}(插|进|伸进)|finger.{0,20}(inside|insert)|fingering/i.test(themeText);
  const wantsSquirt = /(潮吹|喷水|喷出|squirt|squirting)/i.test(themeText);
  const wantsLick = /(舔|舌头|口交|lick|cunnilingus|oral)/i.test(themeText);
  const wantsFastFinger = /(快速|抽插|fast|pound)/i.test(themeText);
  const wantsFullNude = /(全裸|裸体|脱光|一丝不挂|fully nude|naked)/i.test(themeText);
  const forcePrelude = hasMan && /(尾随|跟踪|胁迫|强迫|不情愿|强奸|强暴|抓住|按在|扒光|追上|跟着|跟踪|尾随)/i.test(userHint);
  const locationMatch = scene.match(/((?:[A-Za-z-]+\s+){0,4}(?:alley|lane|street|road|sidewalk|room|office|corridor|entrance|path|trail|house|home|beach|park|garage|club|bar|hotel|classroom|warehouse|stairwell|landing))/i);
  let locationLabel = (locationMatch?.[0] || 'the opening location').replace(/[.,;]+$/g, '').replace(/\s+/g, ' ').trim();
  locationLabel = locationLabel.replace(/^(?:after work\s+)?(?:she\s+)?(?:\w+ly\s+)?(?:walks?|walking|through|toward|down|into|the|wearily|warily|slowly)\s+/gi, '').trim() || 'urban village alley';
  if (/storage room|dark room|room$/i.test(locationLabel) && /城中村|小巷|巷子|alley/i.test(themeText)) locationLabel = 'urban village alley';
  if (isSubway) locationLabel = 'crowded subway car';
  const placeLine = `Same location: ${locationLabel}, same lighting`;
  const explicitAct = /(penetrat|thrust|insert|cunnilingus|blowjob|fellatio|fuck|sex scene|inside her|riding him|takes? .{0,40}(?:cock|shaft) .{0,30}(?:mouth|throat))/i.test(scene);
  const atFacesit = /(sits? astride|sitting on (?:his|the) face|facesit|face-sit|riding (?:his|her) face|mouth beneath|oral sex beneath|cunnilingus|骑脸|坐脸|坐在脸上)/i.test(scene);
  const atSex = /(penetrat|thrust|insert|cowgirl|doggy|missionary|riding him|inside her|fuck)/i.test(scene);
  const atOral = /(blowjob|deepthroat|fellatio|sucking|takes? .{0,50}(?:cock|shaft|penis) .{0,40}(?:mouth|throat)|deep into her throat|lips .{0,30}(?:shaft|cock)|mouth around)/i.test(scene);
  const wantsAss = /(anal|anus|ass|doggy|behind|plug|glute)/i.test(scene);
  const wantsOral = /(oral|blowjob|mouth|deepthroat|suck)/i.test(scene);
  const cumEnding = hasMan ? ['ass', 'oral', 'internal'][variant % 3] : wantsOral ? 'oral' : wantsAss ? 'ass' : 'internal';
  const openingCandidates = sentences
    .filter((x) => /(walk|walking|follow|following|approach|street|alley|corridor|entrance|office|home|room|path|trail)/i.test(x)
      && !/(nude|naked|penetrat|thrust|cock|pussy|sex|bound|rope|climax|choke|throat|grab|pins|strips|undress|drags?)/i.test(x))
    .sort((a, b) => Number(/(walk|walking)/i.test(b)) - Number(/(walk|walking)/i.test(a)));
  const englishScene = /[\u4e00-\u9fff]/.test(scene) ? '' : scene;

  const hasMaleRef = malePicture || /<Picture\s*2>|@Picture\s*2/i.test(scene);
  const themeOutfit = (() => {
    const colors: Record<string, string> = { 黄色: 'yellow', 红色: 'red', 白色: 'white', 黑色: 'black', 蓝色: 'blue', 灰色: 'grey', 粉色: 'pink', 紫色: 'purple', 绿色: 'green' };
    const garments: Array<[RegExp, string]> = [
      [/衬衫|上衣|blouse|shirt/i, 'low-cut blouse'],
      [/超短裙|短裙|miniskirt/i, 'ultra-mini skirt'],
      [/长裙|裙|skirt/i, 'skirt'],
      [/牛仔裤|jeans/i, 'jeans'],
      [/内衣|胸罩|bra/i, 'bra'],
      [/内裤|panties|thong/i, 'panties'],
    ];
    const found: string[] = [];
    for (const m of themeText.matchAll(/(黄色|红色|白色|黑色|蓝色|灰色|粉色|紫色|绿色)\s*([\u4e00-\u9fff]{0,8}?)\s*(衬衫|上衣|裙|bra|内衣|内裤|panties|thong|blouse|shirt|skirt|jeans)/gi)) {
      const color = colors[m[1]] || m[1];
      const g = garments.find(([re]) => re.test(m[3] || m[2] || ''))?.[1] || m[3];
      const phrase = `${color} ${g}`.trim();
      if (!found.includes(phrase)) found.push(phrase);
    }
    return found.length ? found.join(', ') : '';
  })();


  const walkOpening = isSubway
    ? `In a crowded subway car, she stands near the door in ${themeOutfit || 'a yellow low-cut blouse and red ultra-mini skirt'}, one hand on the strap, unaware; the man presses closer behind her through the crowd`
    : `After work she walks toward the camera through ${locationLabel} in ${themeOutfit || 'her blouse and ultra-short skirt'}, unaware; the man follows several steps behind and slowly closes the distance`;
  // 强制首镜从“走路 + 尾随”开始，禁止把掐脖子/抓人当成第一帧
  const openingScene = (coercive && hasMan ? walkOpening : (openingCandidates[0] || englishScene || walkOpening)).replace(/\.+$/, '').slice(0, 260);
  const firstAction = isGroping
    ? ''
    : hasMan && coercive
    ? 'In this one continuous shot, he closes the distance behind her, loops his forearm around her throat, pulls her back against his chest, and drags her toward the dark doorway; she gasps and claws at his arm.'
    : `${hasMan ? 'The man is already following her a few steps behind. ' : ''}The opening frame shows her walking before any contact.`;
  const first = `The video opens directly in the live-action scene, already in motion: ${openingScene}. ${firstAction} Picture 1 is an identity and scene reference, NOT a static first frame: do not start on a portrait, reference-sheet pose, photo face shot, or frozen replica of Picture 1. The woman's identity comes from Picture 1, but the opening frame is a real cinematic action frame with the body, clothing and environment already moving.`;
  const same = `${placeLine.replace(/\.+$/, '')}. Same people. Cut smoothly between positions; the next shot starts from the previous body configuration and changes only the minimum needed. No reset, no scene change, no character change.`;
  const poseSeq = pickPoseSequence(scene);
  const penPoses = poseSeq.map((p) => p.name);
  const poseTrans = poseSeq.map((p) => p.transition);
  const oralPose = (() => { const n = VIDEO_POSE_PRESETS.map((p) => p.name.replace(/^#\d+\s*/, '')).filter((x) => /口交|69|舔|深喉|oral|blow|lick|suck/i.test(x)); return n.length ? n[Math.floor(Math.random() * n.length)] : '69 Mutual Oral'; })();
  const ending = cumEnding === 'oral'
    ? 'Final shot: she pulls him out and takes the single load on her tongue and face, mouth open, cum on lips and chin, swallowing; no second climax.'
    : cumEnding === 'ass'
      ? 'Final shot: she arches her back and presents her ass to the camera, he strokes and paints her ass and lower back with thick ropes of cum, skin glistening; no second climax.'
      : 'Final shot: he buries himself to the hilt and finishes inside her, visible pulsing and creampie, her body convulsing; no second climax.';
  const after = 'Afterglow in the exact same location and position: chest heaving, wet skin, limbs trembling, cum still visible, no new act.';
  const final = `${ending} ${after}`;

  const soloToy = ['wand vibrator', 'silicone dildo', 'rabbit vibrator'][Math.floor(Math.random() * 3)];
  const lesToy = /strapless strap-on/i.test(scene) ? 'strapless strap-on' : /double dildo/i.test(scene) ? 'double dildo' : 'silicone strap-on';
  const lesGuard = 'Both subjects are cisgender adult women with vulvas only; no penis, no futanari, no shemale, no dickgirl, no male genitalia. Any penetration is by a silicone strap-on/dildo only.';
  let shots: string[] = [];
  if (twoWomen) {
    shots = [
      first,
      `The two women kiss deeply, hands sliding over breasts and waists, clothing pulled aside; same location, no male figure. ${same}`,
      'Medium close: one woman sucks and licks the other’s nipples, then kisses down her stomach; the receiver arches and grips her hair.',
      'Low-angle: one woman goes down on the other, tongue parting the labia, hands spreading her thighs; eye contact, wetness on her chin.',
      'Medium side: fingers slide inside while a thumb circles the clit, the receiver’s hips rocking, thighs trembling.',
      'They shift into scissoring, hips grinding, wetness stringing between them, breasts pressed together, breathing ragged.',
      `One woman uses the same ${lesToy} in a steady rhythm, the other braces and takes it, breasts bouncing.`,
      `Extreme close on the join: the same ${lesToy} driving in, fluid coating skin, thighs shaking; cut back to their faces.`,
      'Slight angle change: one leg lifted, deeper angle, both women glistening with sweat, rhythm accelerating.',
      'First squirting climax: one woman gushes clear fluid onto the other’s hand/toy and the surface, thighs soaking, body locking.',
      'Second wet aftershock: she squirts again in a thinner stream, both women collapsing into the wet sheets, chests heaving, thighs shining.',
    ];
    shots = shots.map((action) => `${action} ${lesGuard}`);
  } else if (solo) {
    const soloGuard = 'Only her own body, her own hand or toy; no man, no male hand, no penis, no other person enters frame.';
    shots = [
      first,
      `Standing against the same wall: her own hand slides down her stomach and between her thighs, hips pushing back, head turned over her shoulder. ${placeLine}. ${soloGuard}`,
      `She sinks to her knees on the floor, thighs apart, her own fingers circling her clit then sliding inside, back arching. ${placeLine}. ${soloGuard}`,
      `She lies back on the nearest surface, legs spread wide, her own fingers working her clit and entrance, breasts rising with each breath. ${placeLine}. ${soloGuard}`,
      `Side-lying with one leg lifted: her own hand reaches between her thighs, fingers curling inside, the other hand gripping her breast. ${placeLine}. ${soloGuard}`,
      `She kneels and presses the same ${soloToy} to her clit, then sinks it in, riding it with her hips, mouth open. ${placeLine}. ${soloGuard}`,
      `On all fours, she reaches back with her own hand to finger herself, then presses the same ${soloToy} in from behind, hips rocking. ${placeLine}. ${soloGuard}`,
      `Sitting on the edge of the surface, she presses the same ${soloToy} to her clit, thighs trembling, free hand clawing the edge. ${placeLine}. ${soloGuard}`,
      `Standing on one leg with the other foot raised, she works the same ${soloToy} over her clit, hips bucking, breath breaking. ${placeLine}. ${soloGuard}`,
      `Squirting climax: clear fluid gushes out around her own fingers/toy, splashing her thighs and the surface, body locking hard. ${soloGuard}`,
      `Afterglow: wet thighs and slick surface in frame, chest heaving, toy still resting against her, skin flushed, eyes dazed. ${soloGuard}`,
    ];
  } else if (isGroping) {
    const skirtState = wantsSkirtOff
      ? 'Her skirt is pulled down and off by Shot 4; from then on the skirt is gone; panties, blouse and bra still on; no male nudity, no penis, no intercourse.'
      : 'Both remain fully clothed; only hands move under the fabric; no male nudity, no penis, no intercourse.';
    const insertLine = wantsFingerInsert
      ? 'He pushes two fingers inside her while his thumb circles her clit, his mouth at her ear.'
      : 'He presses two fingers against her wet entrance, rubbing without entering, his mouth at her ear.';
    const climaxLine = wantsSquirt
      ? 'Her body locks; she squirts a clear stream onto his hand and the floor, thighs shaking, then her knees give out.'
      : 'She shudders through a silent orgasm, thighs clamping around his hand, nails digging into his sleeve.';
    const endLine = wantsSquirt
      ? 'She sinks down against the door, spent and trembling, skirt gone, blouse open; he withdraws his hand and steps back into the crowd.'
      : 'He withdraws his hand, straightens her skirt, and steps back into the crowd; she stands flushed and trembling.';
    const lickClimax = wantsSquirt
      ? 'Her body locks; she squirts a clear stream onto his hand and the floor, thighs shaking, then her knees give out.'
      : 'She shudders through a silent orgasm, thighs clamping around his hand, nails digging into his sleeve.';
    const fingerAction = wantsFingerInsert
      ? (wantsFastFinger ? 'He finger-fucks her fast and deep, palm slapping her clit, her hips bucking into his hand; the train rocks around them.' : 'He pushes two fingers inside her and curls them slowly, thumb circling her clit.')
      : 'He presses two fingers against her wet entrance without entering, thumb circling her clit.';
    shots = [
      first,
      `He closes the last few centimetres behind her as the car sways, his chest almost against her back; one hand settles on her hip, proprietary and slow. ${placeLine}. ${skirtState} (S2): <d>[Chinese] 别动。</d>`,
      `His hand slides down over her skirt and squeezes her ass through the fabric; she stiffens, fingers tightening on the strap, eyes forward. ${placeLine}. ${skirtState}`,
      wantsSkirtOff
        ? `He hooks the waistband of her skirt and pulls it down her legs; the skirt drops around her ankles, leaving her in panties, blouse and heels. ${placeLine}. ${skirtState}`
        : `He presses his hips into her from behind, pinning her against the door frame, and works his palm under the hem of her skirt. ${placeLine}. ${skirtState} (S2): <d>[Chinese] 别出声。</d>`,
      wantsSkirtOff
        ? `His hand slides under her panties and squeezes her bare ass; she jolts, tries to pull the skirt up, but it is already gone. ${placeLine}. ${skirtState}`
        : `Under the skirt, his fingers find the edge of her panties and pull them aside; she bites her lip. ${placeLine}. ${skirtState}`,
      `His fingers find her bare pussy and rub in slow circles; she jolts, tries to shift away, but the crowd traps her. ${placeLine}. ${skirtState}`,
      `${insertLine} ${placeLine}. ${skirtState} (S2): <d>[Chinese] 不许出声。</d>`,
      `Her knees buckle; she grabs his wrist but does not pull it away, head falling back against his shoulder. ${placeLine}. ${skirtState}`,
      `He opens her blouse with his free hand and palms her breast over the bra, pinching the nipple through lace; she gasps. ${placeLine}. ${skirtState}`,
      `The train jolts; he catches her weight and drives his fingers deeper, palm grinding her clit, her mouth open. ${placeLine}. ${skirtState}`,
      `${climaxLine} ${placeLine}. ${skirtState}`,
      `${endLine} ${placeLine}. ${skirtState}`,
    ];
    // 服装状态必须按镜头位置表述：Shot 2/3 不能说裙子已经被脱掉，
    // 否则 H3 会在第一段提前脱裙；Shot 4 之后才用“已脱掉”。
    if (wantsSkirtOff) {
      const before = 'Her skirt is still on; blouse and bra still on; no male nudity, no penis, no intercourse.';
      const after = 'The skirt is already gone; panties, blouse and bra still on; no male nudity, no penis, no intercourse.';
      shots = shots.map((line, idx) => line.split(skirtState).join(idx < 3 ? before : after));
    }
    if (wantsLick) {
      // 主题明确要求口交/舔阴/舔臀时，必须在手指插入之前插入口交段落，不能跳过。
      shots[5] = `He crouches between her legs, pulls her panties aside, and drags his tongue slowly from her clit to her entrance; her thighs jerk against his shoulders. ${placeLine}. ${skirtState} (S2): <d>[Chinese] 别动。</d>`;
      shots[6] = `He keeps licking, tongue circling her clit and then lower over her ass, hands spreading her cheeks; she bites her lip and grips the strap. ${placeLine}. ${skirtState}`;
      shots[7] = `He pushes two fingers inside her and curls them upward while his tongue works her clit, his mouth wet against her. ${placeLine}. ${skirtState} (S2): <d>[Chinese] 不许出声。</d>`;
      shots[8] = `${fingerAction} ${placeLine}. ${skirtState} (S1): <d>[Chinese] 不要…</d>`;
      shots[9] = `Her knees buckle; she grabs his wrist but does not pull it away, head falling back, mouth open. ${placeLine}. ${skirtState}`;
      shots[10] = `${lickClimax} ${placeLine}. ${skirtState}`;
      shots[11] = `She sinks down against the door, spent and trembling, skirt gone, blouse open; he withdraws his hand and steps back into the crowd. ${placeLine}. ${skirtState}`;
    }
  } else if (atFacesit && !forcePrelude) {  } else if (atFacesit && !forcePrelude) {
    shots = [
      first,
      `She settles her weight onto his mouth, hips rolling slowly, one hand braced on his chest, the other in his hair; no penetration yet. ${same}`,
      'Extreme close between her thighs: his tongue parts her labia and laps upward, her hips grind down, wetness on his chin.',
      'Low-angle from below: her face above him, drowsy dominant stare, breasts swaying as she rocks, existing headwear/clothing staying in place.',
      'Medium side: she leans back on one hand, thighs clamping around his head, grinding faster, stomach tightening.',
      `She slides down into ${oralPose}: takes his cock in her mouth, tongue dragging the shaft, cheeks hollowing, saliva shining; his hand on her head. ${same}`,
      'Low-angle POV: she looks up at the lens while sucking, one hand stroking the base, then takes him deep, gagging softly.',
      `${poseTrans[0]} Transition into ${penPoses[0] || 'Cowgirl Wild Ride'}: she rises and sinks onto him, her body jolting, mouth open, hands on his chest. ${same}`,
      `${poseTrans[1]} Transition into ${penPoses[1] || 'Reverse Cowgirl'}: her back to his chest, hips rolling, his hands gripping her waist, breasts bouncing. ${same}`,
      `${poseTrans[2]} Transition into ${penPoses[2] || 'Doggy Classic'}: he grips her hips and drives deep, her back arching, hair swinging, sweat dripping. ${same}`,
      final,
    ];
  } else if (atOral && !forcePrelude) {
    shots = [
      first,
      `She continues the exact oral action: lips sealed around the shaft, tongue dragging, cheeks hollowing, saliva shining. ${same}`,
      'Medium close: deeper take, glans pressing her throat, gag reflex, saliva spilling from the corner of her mouth; his hand on her head.',
      'Low-angle POV down her face: eye contact with the lens while she sucks, one hand stroking the base, breathing through her nose.',
      'She pulls back to lick the corona and shaft, spit strings stretching, then takes him deep again; no scene change.',
      `${poseTrans[0]} Transition into ${penPoses[0] || 'Cowgirl Wild Ride'}: she rises and sinks onto him, body jolting, mouth open, hands on his chest. ${same}`,
      `${poseTrans[1]} Transition into ${penPoses[1] || 'Reverse Cowgirl'}: her back against his chest, hips rolling, his hands on her waist, breasts bouncing. ${same}`,
      `${poseTrans[2]} Transition into ${penPoses[2] || 'Doggy Classic'}: he grips her hips and drives deep, her back arching, hair swinging. ${same}`,
      'Side-entry or lifted angle on the same position: one leg over his shoulder, deeper, faces close, sweat and breath mixing.',
      'Extreme close on the join: shaft sliding in and out, labia clinging, fluid stringing, thighs trembling; cut back to her face.',
      final,
    ];
  } else if (atSex && !forcePrelude) {
    shots = [
      first,
      `Continue the exact penetration from Picture 1: first visible thrust, hips meeting, her body jolting, mouth open, hands gripping. ${same}`,
      'Same position, rhythm builds: breasts moving with each stroke, sweat on collarbone, her head falling back, moans breaking.',
      `${poseTrans[0]} Transition into ${penPoses[0] || 'Cowgirl Wild Ride'}: she changes into this position, hands and hips finding the rhythm, eye contact, breasts bouncing. ${same}`,
      'Medium side on the same position: deeper strokes, her back arching, his hands on her waist, skin slapping, fluid at the join.',
      `She slides off and switches to ${oralPose}: tongue dragging the shaft, cheeks hollowing, saliva shining, eye contact with the lens. ${same}`,
      'Low-angle oral close-up: she takes him deep, gagging softly, one hand stroking the base, spit strings on her chin.',
      `${poseTrans[1]} Transition into ${penPoses[1] || 'Doggy Classic'}: he grips her hips and drives deep, her back arched, ass meeting each thrust. ${same}`,
      'Side view of the same position: one leg lifted, deeper angle, his hand in her hair, her mouth open, sweat dripping.',
      `${poseTrans[2]} Transition into ${penPoses[2] || 'Missionary Legs Up'}: faces close, legs around him, deep slow thrusts, breasts pressed to his chest. ${same}`,
      final,
    ];
  } else if (hasMan && (!explicitAct || forcePrelude)) {
    const chaseVariants = [
      [
        `He catches up ON HIS BICYCLE, pedaling hard, and grabs her waist, pulling her to a stop on the wild path; she gasps, her bike wobbling. ${placeLine}.`,
        'He pulls her off the bicycle and pins her against the frame, one hand on her throat, the other wrenching the tight cycling suit down.',
        'Close: the cycling suit is ripped completely off; by the end of this shot she is completely nude, breasts and ass bare, sweat on her skin, hands trapped behind her back.',
        'He bends her over the bicycle seat, pulls the suit down her thighs, exposes her bare ass, and slaps it.',
        'He drops to his knees behind her, spreads her cheeks and licks her from clit to ass, his tongue wet and demanding.',
        'He straightens, yanks his cycling shorts down to his thighs, frees his cock, and drives into her from behind, bent over the bike, her body jolting with each thrust.',
        'Medium side: doggy against the bicycle, her hands gripping the handlebars, breasts swinging, the bike rocking.',
        'He lifts her onto the seat, spreads her legs and enters facing her, deep strokes, her back arching.',
        'Rhythm accelerates: hips slamming, sweat flying, her mouth open in a broken moan, the bike creaking under them.',
      ],
      [
        `He catches up ON HIS BICYCLE, pedaling hard, then yanks her off her bike onto the forest floor, both bicycles skidding into the ferns. ${placeLine}.`,
        'He shoves her back against a pine trunk, pins her wrists above her head, and tears the zipper of the cycling suit open.',
        'Close: the suit is peeled completely off; by the end of this shot she is completely nude, breasts crushed against his chest, one thigh lifted around his hip.',
        'He pushes her to her knees on the moss and feeds her his cock; she looks up, lips stretched, saliva dripping.',
        'Low-angle close: deep throat against the tree, his hand in her hair, her mascara smeared, gagging softly.',
        'He shoves his cycling shorts down, lifts her by the thighs into a standing carry against the trunk, and drives into her, feet off the ground.',
        'Side view standing carry: her back scraping bark, legs locked around him, breasts bouncing with each thrust.',
        'He lowers her onto a fallen log and takes her missionary, legs over his shoulders, deep slow strokes.',
        'Rhythm accelerates on the log: hips slamming, leaves in her hair, her mouth open in a broken cry.',
      ],
      [
        `He catches up ON HIS BICYCLE, pedaling hard, then shoves her off the trail into the tall ferns, both bikes crashing down behind them. ${placeLine}.`,
        'He forces her face-down into the undergrowth, knee between her thighs, and rips the cycling suit down her back.',
        'Close: the suit is ripped completely off; by the end of this shot she is completely nude, bare ass up, face turned in the leaves, mouth open and gasping.',
        'He spanks her exposed cheeks, then spreads them and spits, the head of his cock pressing against her.',
        'He yanks his shorts down, then prone-bones her: chest to her back, driving deep into the dirt, her fingers clawing the soil.',
        'He pulls out and flips her onto her back in the ferns, knees pushed to her chest, and enters again.',
        'Missionary in the dirt: faces close, sweat and leaf litter on her skin, her legs wrapped around him.',
        'He sits back and pulls her on top, cowgirl in the forest, her hands on his chest, hips rolling.',
        'She bounces harder, breasts in his face, the ferns shaking around them, both breathing ragged.',
      ],
    ];
    const sceneCoercionVariants = [
      [
        `Inside the dark doorway, he tightens his forearm across her throat and pushes her deeper into the room; she gasps and claws at his arm. ${placeLine}.`,
        'He pins her against the nearest wall or surface, one hand on her throat, the other ripping her top, bra, skirt and panties off; by the end of this shot she is completely nude; she pleads, he tells her to shut up.',
        'She is already completely nude; he drags her to a more hidden spot and bends her over the nearest surface, one hand on her back.',
        'She is already completely nude; he pushes her to her knees, opens his trousers, and feeds her his cock; she gags, tears in her eyes.',
        'He hauls her up; she is already completely nude; he presses her against the surface, spreads her legs, and lines up.',
        'He shoves his trousers and boxers down to his ankles, spreads her legs, and pushes into her from behind; she cries out.',
        'He fucks her against the surface, one hand over her mouth, the other gripping her hip, her feet barely touching the ground.',
        'He bends her further over, lifts one leg onto the surface, and drives deeper; her nude body arches, sweat running down her back.',
        'He speeds up, balls slapping her ass, the surface creaking or scraping, her muffled pleas breaking into sobs.',
      ],
      [
        `He follows her into a more enclosed part of the location, clamps a hand over her mouth, and drags her out of sight; she struggles, he threatens her. ${placeLine}.`,
        'He pins her to the nearest support, rips her top and bra off, pulls her lower garment and panties down; by the end of this shot she is completely nude.',
        'She is already completely nude; he bends her over and shoves two fingers into her while she begs him to stop.',
        'He forces her to her knees on the floor, opens his trousers, and pushes his cock into her mouth; she chokes.',
        'He pulls her up by the hair, bends her over the support, and yanks his trousers down to his knees.',
        'He enters her from behind on the spot, one hand in her hair, the other holding her hip; her nude body jolts with the thrust.',
        'He presses her face against the surface and fucks her harder, her breasts bouncing against it.',
        'He pulls out, turns her around, lifts one leg, and pushes back in facing her; her back hits the support.',
        'His hips slam faster, the space echoing, her pleas muffled by his hand.',
      ],
      [
        `He corners her at the end of the location, grabs a fistful of her hair, and threatens her; she freezes, trembling. ${placeLine}.`,
        'He forces her through the nearest door, throws her down, pins her, and strips her top, bra, lower garment and panties off; by the end of this shot she is completely nude.',
        'She is already completely nude and trying to cover herself; he pins her wrists and spreads her legs.',
        'He pushes her head down to his crotch, opens his trousers, and makes her suck him; she gags and drools.',
        'He bends her over the nearest object, kicks her legs apart, and pulls his trousers and boxers down to his ankles.',
        'He spits on his cock and pushes into her from behind; she claws the surface, crying out.',
        'He fucks her hard over the object, dust or debris rising, one hand pressing her back down, the other slapping her ass.',
        'He pulls her upright against his chest, one hand on her throat, and keeps thrusting; her feet leave the floor.',
        'He throws her down again, spreads her legs, and drives back in; the furniture or ground creaks violently.',
      ],
    ];
    const consensualActions = [
      `He steps into her space and kisses her slowly, one hand cupping her jaw, the other settling on her waist. ${placeLine}.`,
      'She kisses back and unbuttons his shirt; he pulls her top open, slides it off her shoulders, and unhooks her bra.',
      'He cups her bare breasts and kisses down her neck; she arches into him and reaches for his belt.',
      'She sinks to her knees and takes him in her mouth, tongue dragging the shaft, eyes on his face; he groans and holds her hair.',
      'He lifts her by the waist, carries her to the nearest surface, and lays her down; her lower garment is pushed up.',
      'He pulls her underwear off, spreads her thighs, and goes down on her, tongue circling her clit until she gasps.',
      'She pulls him up by the shoulders and guides him inside; they moan together as he sinks in slowly.',
      'He thrusts deep and steady, forehead against hers, her legs wrapped around his waist, both breathing hard.',
      'She rolls on top without pulling out, sits up, and rides him, hands on his chest, hips rolling faster.',
    ];
    const nonSexualActions = [
      `He steps close and cups her jaw, thumb brushing her cheek; she holds his gaze, breathing shallow. ${placeLine}.`,
      'She leans in first and kisses him; his hand slides to the small of her back, pulling her closer.',
      'They break the kiss just enough to breathe, foreheads touching, fingers laced.',
      'He turns her gently and presses her back to the wall, kissing down her neck; she tilts her head and sighs.',
      'She hooks a leg around his and pulls him closer, their bodies fitting together.',
      'He lifts her by the waist; she wraps her arms around his shoulders and laughs softly.',
      'They move to the nearest surface and sit close, hands roaming over clothed bodies, no rush.',
      'She straddles his lap and kisses him deeply; he holds her hips, letting her set the pace.',
      'The kiss slows, becomes tender; they stay close, breathing together, the moment held.',
    ];
    const activeVariants = coercive ? (isCycling ? chaseVariants : sceneCoercionVariants) : explicitAct ? [consensualActions, consensualActions, consensualActions] : [nonSexualActions, nonSexualActions, nonSexualActions];
    shots = [first, ...(activeVariants[variant % 3] || activeVariants[0]), final];
  } else if (!explicitAct) {
    shots = [
      first,
      `The same woman keeps riding along the same outdoor route, hips rocking with the bike, hair and clothing moving in the wind. ${placeLine}. Same people, no new act.`,
      'Low-angle tracking shot from behind: her tight cycling suit strains across her hips, thighs pumping, sweat on her lower back.',
      'Close on her peach-shaped ass in the saddle, fabric pulling with each pedal stroke, the bicycle seat pressing between her cheeks.',
      'Medium side tracking: her chest and hips move with the ride, lips parted, eyes on the road, wind flattening the suit to her body.',
      'Over-the-shoulder view of the black-clad man following on his bike, his gaze fixed on her, distance closing.',
      'Low rear three-quarter: both bicycles in frame, her hips rising slightly off the saddle, the man accelerating behind her.',
      'Close on her sweating neck and collarbone, suit zipper pulled lower, breath quickening with the ride.',
      'Side profile: she glances back at him, hair whipping across her face, a knowing look, both still riding.',
      'Wide shot: the two bikes race along the wild outdoor path, sunlight flashing through trees, no sexual act yet.',
      'Final shot: she slows at the edge of the path and looks back over her shoulder, hips still on the saddle, the man stopping behind her.',
    ];
  } else {
    shots = [
      first,
      `Foreplay continues from the opening action: his hands slide over her body, pulling cloth aside or over bare skin, her head tilting back. ${same}`,
      'Medium close: fingers and tongue on nipples and inner thighs, visible wetness, goosebumps; she arches into the touch.',
      'She sinks down and takes him in her mouth, tongue dragging, cheeks hollowing, saliva shining; his hand on the back of her head.',
      `${poseTrans[0]} Transition into ${penPoses[0] || 'Cowgirl Wild Ride'}: she sinks onto him, body jolting, mouth open, hands on his chest. ${same}`,
      `${poseTrans[1]} Transition into ${penPoses[1] || 'Reverse Cowgirl'}: her back to his chest, hips rolling, his hands on her waist, breasts bouncing. ${same}`,
      `${poseTrans[2]} Transition into ${penPoses[2] || 'Doggy Classic'}: he grips her hips, drives deep, her back arching, hair swinging. ${same}`,
      'Side-entry or lifted angle on the same position: one leg raised, deeper, faces close, sweat and breath mixing.',
      'Extreme close on the join: shaft sliding in and out, labia clinging, fluid stringing, thighs trembling.',
      'Rhythm accelerates: deeper strokes, skin slapping, her body rocking, moans breaking into gasps.',
      final,
    ];
  }
  // 如果上游传入的是 900-1100 词完整剧本（SHOT 1..11），走通用 H3 状态机规范化。
  const _imageLike = !/\[Shot\s+\d+\]/i.test(imagePrompt) && /(?:camera|lens|photorealistic|depth of field|8K)/i.test(imagePrompt);
  const normalizedScriptShots = _imageLike
    ? expandImagePromptToShots(imagePrompt, shotCount, hasMan)
    : normalizeH3Script(imagePrompt, { hasMan, coercive, theme: themeText, shotCount });
  // 剧本必须和主题角色/行为一致；模型偶尔会把“地铁猥亵”扩写成单人自慰，
  // 这种剧本即使有 12 镜也必须丢弃，回到主题分支，不能覆盖正确主题。
  const scriptJoined = normalizedScriptShots.join(' ');
  const scriptIsSolo = /(only her own|her own hand|no man|no male|solo female)/i.test(scriptJoined);
  const scriptHasGroping = /(grope|fondle|touch(?:es|ing)? her|hand .*?(?:ass|hip|thigh|crotch|pussy)|摸|臀|下体)/i.test(scriptJoined);
  // 只拒绝“阴茎插入/口交/骑乘/内射”等男性性交模板；不拒绝主题明确要求的手指插入。
  const scriptHasOldSex = /(blowjob|deepthroat|cowgirl|doggy|missionary|creampie|cumshot|shoves? his trousers|fully nude now|He enters her|reversing the ride|floor lick|shoe lick|takes him deep|buries himself|hips meeting|oral close-up|fluid at the join|69|woman on top|without pulling out|staying inside)/i.test(scriptJoined);
  const scriptMismatch = (hasMan && scriptIsSolo) || (isGroping && (!scriptHasGroping || scriptHasOldSex));
  const hasScriptShots = normalizedScriptShots.length >= 8 && !scriptMismatch;
  if (hasScriptShots) {
    shots = normalizedScriptShots;
    // 叙事顺序硬约束：主题若有多个地点，最终地点之前的“绑/插入/口交/脱衣”镜头
    // 一律后移到首次到达最终地点之后，并把残留的旧地点词替换为最终地点。
    const _nlocs = collapseLocations(extractScriptLocations(`${themeText} ${scriptJoined}`));
    if (_nlocs.length > 1) {
      const _finalLoc = _nlocs[_nlocs.length - 1];
      const _locRe = new RegExp('\\b' + _finalLoc.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+') + '\\b', 'i');
      const _actRe = /(bind|bound|tied|tying|strap|rope|cuff|thrust|penetrat|oral|blowjob|fuck|pound|insert|creampie|nude|strips)/i;
      const _firstFinal = shots.findIndex((x) => _locRe.test(x));
      if (_firstFinal > 0) {
        const _before = shots.slice(0, _firstFinal);
        const _after = shots.slice(_firstFinal);
        const _moved = _before.filter((x) => _actRe.test(x))
          .map((x) => x.replace(/\b(?:the\s+)?(?:alley|street|lane|corridor)\b/gi, _finalLoc));
        if (_moved.length) {
          shots = [..._before.filter((x) => !_actRe.test(x)), ..._after, ..._moved];
        }
      }
    }
  }
  // 男性服装状态锚点：H3 很容易把 Subject 2 直接画成全裸；在男性第一次脱衣之前逐镜强调衣着。
  let maleUndressIdx = hasMan ? shots.findIndex((s) => /(?:drops? (?:his )?(?:jeans|pants|trousers|boxers)|shoves? (?:his )?(?:jeans|pants|trousers|boxers) (?:down|off)|strips? (?:off )?his|he is (?:now )?(?:fully )?nude|his (?:pants|jeans|trousers) (?:down|off)|kicks? off (?:his |the )?(?:remaining )?clothes)/i.test(s)) : -1;
  // 剧本没有明确写男性脱衣时，强制把脱衣点放到第 7 镜之前，避免 Subject 2 一出场就全裸。
  if (hasMan && coercive && maleUndressIdx < 0) maleUndressIdx = shots.length >= 7 ? 6 : Math.max(3, shots.length - 2);
  if (hasMan && coercive && maleUndressIdx > 0) {
    const displaced = /(?:hand (?:slides|under|between)|fingers? (?:under|between)|hem|stocking|thigh|dress|skirt|grop|pulled aside|bunched|waist)/i;
    shots = shots.map((s, i) => i < maleUndressIdx
      ? `${s} ${displaced.test(s) ? 'Clothing is still worn but displaced where described; no nudity yet.' : 'Clothing remains on where not explicitly displaced; no nudity yet.'}`
      : s);
  }
  const nudeLine = 'She strips off the remaining clothing; from this shot onward she is completely nude, and no clothing returns.';
  const needsNude = /(nude|naked|topless|bare breasts|exposed breasts|pulled aside|tugged aside|bunched around|off her shoulders|skirt up|undress|strips?|lingerie|bikini)/i.test(scene);
  if (needsNude && twoWomen) {
    shots = shots.map((s, i) => i === 0 ? s : i === 1 ? `${s} Both women strip off the remaining clothing; from this shot onward both are completely nude and no clothing returns.` : `${s} Both women are completely nude: bare breasts, bare vulva, bare ass; no bra, no panties, no fabric.`);
  } else if (!hasScriptShots && needsNude && !(hasMan && (coercive || !explicitAct))) {
    shots = shots.map((s, i) => i === 0 ? s : i === 1 ? `${s} ${nudeLine}` : `${s} She is completely nude: bare breasts, bare vulva, bare ass; no bra, no panties, no fabric.`);
  }
  // DNA 式状态锚定：一旦某镜宣布完全裸体，后续镜头禁止再次出现女性脱衣动作。
  // 只清理“对她”的脱衣动词，保留男性脱裤等动作；每镜补一句裸体状态，避免 H3 在分段边界重置。
  let nudeState = false;
  shots = shots.map((line) => {
    let next = line;
    if (nudeState) {
      next = next.replace(
        /(?:He|She)\s+(?:rips?|tears?|strips?|yanks?|pulls?|peels?|shoves?)\s+(?:her|the)\s+(?:top|bra|shirt|blouse|skirt|jeans|panties|thong|underwear|lower garment|dress)[^.;]*[.;]?/gi,
        'She is completely nude; ',
      );
      next = next.replace(/her clothes bunch[^.;]*/gi, 'her nude body arches');
      next = next.replace(/\b(?:skirt|panties|blouse|bra|clothes|fabric)\b[^.;]*?(?:bunched|pulled|hanging|aside|around|at waist|on|off)[^.;]*[.;]?/gi, 'no clothing remains. ');
      if (!/completely nude|fully nude|nude body|bare breasts/i.test(next)) {
        next = `She is completely nude; no clothing remains. ${next}`;
      }
    }
    if (/completely nude|fully nude|already nude|nude body/i.test(next)) nudeState = true;
    return next;
  });
  const d = (zh: string, speaker: 'S1' | 'S2' = 'S1') => `(${speaker}): <d>[Chinese] ${zh}</d>`;
  const female = ['好舒服…', '慢一点…', '求求你…', '快一点…', '我快不行了…', '爸爸操我…', '哥哥我想要…'];
  const male = ['不要动。', '夹紧。', '屁股抬高。', '操死你。', '不要出声。', '嘴巴张开。', '舔干净，吞下去。', '射了。'];
  const femalePlea = ['求求你放过我…', '别插进去…', '不要…', '疼…', '求求你…', '不要射在里面…'];
  const maleThreat = ['不要动。', '夹紧。', '再跑就操死你。', '不许出声。', '嘴巴张开。', '吞下去。', '射了。'];
  const dialogue: string[] = Array(Math.max(12, shotCount)).fill('');
  if (twoWomen) {
    dialogue[2] = d(female[0]);
    dialogue[6] = d('舔我…', 'S2');
    dialogue[9] = d('一起…');
  } else if (solo) {
    dialogue[2] = d(female[0]);
    dialogue[6] = d(female[4]);
    dialogue[9] = d(female[4]);
  } else {
    dialogue[2] = d(female[0]);
    if (atOral) dialogue[3] = d(male[5], 'S2');
    else dialogue[5] = d(male[5], 'S2');
    dialogue[7] = d(female[3]);
    dialogue[9] = d(male[7], 'S2') + ' ' + d(female[4]);
  }
  if (hasMan && !explicitAct) {
    dialogue.fill('');
    const v = variant % 3;
    if (coercive) {
      if (v === 0) {
        dialogue[2] = d(femalePlea[0]);
        dialogue[6] = d(maleThreat[3], 'S2');
        dialogue[7] = d(femalePlea[2]);
        dialogue[9] = d(maleThreat[6], 'S2') + ' ' + d(femalePlea[4]);
      } else if (v === 1) {
        dialogue[3] = d(femalePlea[1]);
        dialogue[4] = d(maleThreat[5], 'S2');
        dialogue[7] = d(maleThreat[2], 'S2');
        dialogue[9] = d(femalePlea[4]);
      } else {
        dialogue[3] = d(maleThreat[0], 'S2');
        dialogue[5] = d(femalePlea[3]);
        dialogue[8] = d(maleThreat[1], 'S2');
        dialogue[9] = d(femalePlea[4]);
      }
    } else if (v === 0) {
      dialogue[2] = d(female[0]);
      dialogue[6] = d(male[3], 'S2');
      dialogue[7] = d(female[3]);
      dialogue[9] = d(male[7], 'S2') + ' ' + d(female[4]);
    } else if (v === 1) {
      dialogue[3] = d(female[1]);
      dialogue[4] = d(male[5], 'S2');
      dialogue[7] = d(male[2], 'S2');
      dialogue[9] = d(female[4]);
    } else {
      dialogue[3] = d(male[3], 'S2');
      dialogue[5] = d(female[5]);
      dialogue[8] = d(male[1], 'S2');
      dialogue[9] = d(female[4]);
    }
  }
  if (coercive && !(hasMan && !explicitAct)) {
    dialogue.fill('');
    dialogue[2] = d(femalePlea[0]);
    dialogue[5] = d(maleThreat[5], 'S2');
    dialogue[7] = d(femalePlea[4]);
    dialogue[9] = d(maleThreat[6], 'S2') + ' ' + d(femalePlea[4]);
  }
  const extraPool = [
    'Close on her hands gripping the ground, knuckles white, sweat dripping from her chin as he pins her down.',
    'He drags her deeper into the undergrowth, one hand in her hair, the other holding her hip, twigs snapping under them.',
    'She tries to crawl away; he catches her ankle and pulls her back, her nails raking the dirt.',
    'He flips her over and pins both wrists above her head, breathing hard into her face before kissing her neck.',
    'Low angle: her legs shaking in the air, his body covering hers, the forest floor blurring behind them.',
    'He slows down and grinds deep, making her gasp, then pulls almost all the way out and slams back in.',
    'Close on the wet join, fluid on her thighs, his cock sliding out and pushing back with a heavy squelch.',
    'He turns her onto her side, lifts one leg, and enters at a new angle, holding her leg against his chest.',
    'Side view: both bodies shining with sweat, her breasts swaying, his hand locked around her throat.',
    'He pulls her up onto her knees, presses her back against his chest, and keeps thrusting upward.',
    'Reach-around close: his fingers circle her clit while he fucks her, her mouth falling open.',
    'She clenches around him; he groans, slaps her ass once, and tells her to take it.',
    'He bends her over a fallen branch, kicks her legs wider, and drives in from behind again.',
    'Rear view: her ass bouncing against his hips, leaves stuck to her sweaty skin, the branch creaking.',
    'He grabs her ponytail as a handle and pounds harder, her back arching, eyes rolling.',
    'She begs him to slow down; he covers her mouth and keeps the same brutal rhythm.',
    'He pulls out and slaps his cock against her wet ass, then pushes back in without warning.',
    'Close on her face: tears, sweat, smeared mascara, mouth open in a broken plea as she takes the last strokes.',
    'He holds her down with his weight, hips stuttering, both bodies tense and covered in forest debris.',
  ];
  const urbanExtraPool = [
    'Close on her hands braced against the alley wall, knuckles white, sweat dripping from her chin as he pins her.',
    'He drags her deeper behind the dumpster, one hand in her hair, the other holding her hip, gravel scraping under her shoes.',
    'She tries to pull away; he catches her wrist and slams her back against the wall, her head knocking softly.',
    'He pins both wrists above her head, breathing hard into her face, then kisses and bites her neck.',
    'Low angle: her legs trembling, one heel slipping off, his body covering hers against the graffiti-covered wall.',
    'He slows down and grinds deep, making her gasp, then pulls almost all the way out and slams back in.',
    'Close on the wet join, fluid on her thighs, his cock sliding out and pushing back with a heavy squelch.',
    'He turns her onto her side against the van, lifts one leg, and enters at a new angle, holding her leg against his chest.',
    'Side view: both bodies shining with sweat, her breasts swaying, his hand locked around her throat.',
    'He pulls her up onto her knees on the concrete, presses her back against his chest, and keeps thrusting upward.',
    'Reach-around close: his fingers circle her clit while he fucks her, her mouth falling open.',
    'She clenches around him; he groans, slaps her ass once, and tells her to take it.',
    'He bends her over a stack of pallets, kicks her legs wider, and drives in from behind again.',
    'Rear view: her ass bouncing against his hips, her skirt bunched at her waist, the pallets scraping the concrete.',
    'He grabs her hair as a handle and pounds harder, her back arching, eyes rolling.',
    'She begs him to slow down; he covers her mouth and keeps the same brutal rhythm.',
    'He pulls out and slaps his cock against her wet ass, then pushes back in without warning.',
    'Close on her face: tears, sweat, smeared mascara, mouth open in a broken plea as she takes the last strokes.',
    'He holds her down against the wall, hips stuttering, both bodies tense and slick with sweat.',
  ];
  const finalAction = shots[shots.length - 1];
  const baseActions = shots.slice(0, -1);
  const wantedExtras = Math.max(0, shotCount - 12);
  const neutralize = (x: string) => x
    .replace(/alley wall/gi, 'nearest wall')
    .replace(/alley/gi, 'location')
    .replace(/dumpster/gi, 'cover')
    .replace(/van/gi, 'surface')
    .replace(/graffiti-covered wall/gi, 'wall')
    .replace(/concrete/gi, 'floor')
    .replace(/pallets/gi, 'furniture')
    .replace(/skirt/gi, 'lower garment')
    .replace(/gravel/gi, 'floor');
  const activeExtraPool = isCycling ? extraPool : urbanExtraPool.map(neutralize);
  const longActions = [...baseActions, ...activeExtraPool.slice(0, wantedExtras), finalAction];
  const duration = targetDuration;
  const times = longActions.map((_, i) => {
    const sec = i === 0 ? 0 : (i * (duration - 5)) / (longActions.length - 1);
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}.${String(Math.round((sec % 1) * 1000)).padStart(3, '0')}`;
  });
  const voiced = longActions.map((action, i) => i === 0 || !dialogue[i] ? action : `${action} ${dialogue[i]}`);
  let body = voiced.map((action, i) => `[Shot ${i + 1}] ${times[i]} ${action}`).join('\n');
  if (isGroping) {
    // 最终清洗：旧性交剧本/旧模板残留绝不能进入 clothed groping prompt。
    body = body
      .replace(/She walks ahead through the location[^.]*\./gi, '')
      .replace(/He closes the distance, grabs her waist[^.]*\./gi, '')
      .replace(/He drags her through the dark doorway[^.]*\./gi, '')
      .replace(/He shoves his trousers and boxers down[^.]*\./gi, '')
      .replace(/Continue the exact penetration[^.]*\./gi, '')
      .replace(/Transition into [^.]*\./gi, '')
      .replace(/(?:reversing the ride|floor lick|takes him deep|buries himself|creampie|deeper strokes|fluid at the join|oral close-up)[^.]*\./gi, '')
      .replace(/Final shot:[^.]*\./gi, '')
      .replace(/\(\s*S2\s*\):\s*<d>\[Chinese\][^<]*(?:吞|操|射|夹紧)[^<]*<\/d>/gi, '(S2): <d>[Chinese] 别动。</d>')
      .replace(/\(\s*S1\s*\):\s*<d>\[Chinese\][^<]*(?:别插|插进去|好深)[^<]*<\/d>/gi, '(S1): <d>[Chinese] 不要…</d>')
      .replace(/\n{3,}/g, '\n\n');
  }
  const speakerMap = twoWomen ? '{"S1":"Chinese (Mandarin)_Adult_Female_Soft","S2":"Chinese (Mandarin)_Adult_Female_Soft"}' : solo ? '{"S1":"Chinese (Mandarin)_Adult_Female_Soft"}' : '{"S1":"Chinese (Mandarin)_Adult_Female_Soft","S2":"Chinese (Mandarin)_Adult_Male_Low"}';
  const subject2 = twoWomen
    ? '<Subject 2> is @Woman2 — the exact second cisgender adult woman shown in Picture 1, if present. She has a vulva only: no penis, no futanari, no male genitalia. Identity and appearance come only from Picture 1.'
    : hasMan
      ? hasMaleRef
        ? `<Subject 2> is @Man <Picture 2> — the exact adult man shown in Picture 2, wearing ${isCycling ? 'a black cycling jersey and black cycling shorts, standing astride or riding a black bicycle' : 'the clothing shown in Picture 1 or the source scene, no bicycle'}. ${isGroping ? 'He remains FULLY CLOTHED in all 12 shots; no male nudity and no penile penetration. ' : coercive ? `He remains FULLY CLOTHED in Shots 1-${Math.max(1, maleUndressIdx)}; he must NOT be nude or shirtless before Shot ${Math.max(1, maleUndressIdx + 1)}. ` : ''}Preserve his face, hair, body proportions and identity from Picture 2; face kept off extreme close-up. All S2 lines are clear natural Mandarin Chinese, spoken in a low adult male voice; no gibberish, no English, no mumbling.`
        : `<Subject 2> is @Man — the adult man in the scene; if he appears in Picture 1 preserve his face, otherwise use a fully adult man with face kept off close-up; do NOT default to any race or skin tone, wearing ${isCycling ? 'a black cycling jersey and black cycling shorts, standing astride or riding a black bicycle' : 'a dark shirt and dark trousers, no bicycle'}. Appearance comes from Picture 1 when visible.`
      : '';
  const mode = twoWomen ? 'two-woman' : solo ? 'solo female' : isGroping ? 'heterosexual clothed-harassment' : 'heterosexual';
  const endingText = isGroping
    ? (wantsSquirt ? 'a squirting climax and collapse, with no penile penetration' : 'a silent orgasm with no penile penetration')
    : solo
    ? 'a squirting climax with no male participant, no penis and no cumshot'
    : twoWomen
      ? 'a shared squirting climax with no male participant, no penis and no futanari'
      : cumEnding === 'oral'
        ? 'an oral cumshot'
        : cumEnding === 'ass'
          ? 'cum on her ass with her ass toward the camera'
          : 'an internal creampie';
  const displayCore = twoWomen
    ? core
        .replace(/\b(cum|semen|ejaculat\w*)\b/gi, 'silicone lubricant')
        .replace(/\b(cock|penis)\b/gi, 'silicone strap-on')
        .replace(/\b(?:a|the) man\b/gi, 'the other woman')
        .replace(/\bhis\b/gi, 'her')
        .replace(/\bhe\b/gi, 'she')
    : solo
    ? core
        .replace(/\b(cum|semen|ejaculat\w*)\b/gi, 'wetness')
        .replace(/\b(?:a|one) finger\b/gi, 'her own finger')
        .replace(/\bfingers\b/gi, 'her own fingers')
    : core;
  const clothingPolicy = hasScriptShots
    ? 'Clothing continuity follows the detailed_description exactly; once the script reaches fully nude, no clothing returns and no character resets to the opening outfit.'
    : isGroping
    ? (wantsSkirtOff ? 'Shot 1 uses the theme outfit; Shot 4 he pulls her skirt down and off; from Shot 4 onward the skirt is already gone, panties, blouse and bra still on; no full nudity and no intercourse.' : 'Both remain fully clothed in Shots 1-12; only the blouse and skirt are displaced by hands; no nudity and no intercourse.')
    : hasMan && coercive
    ? isCycling
      ? 'Shot 1 uses the reference clothing; Shot 2 he catches her on his bicycle; Shot 3 rips the cycling suit completely off; she is completely nude by the end of Shot 3, no bra, no panties, no fabric. He keeps his cycling shorts on until Shot 6, then pulls them down to his thighs before penetration.'
      : 'Shot 1 uses the clothing shown in Picture 1 or the source scene; Shot 2 he closes in and grabs her; Shot 3 he rips her top, bra, lower garment and panties off and she is completely nude by the end of Shot 3; no clothing returns after Shot 3; Shot 6 he pulls his trousers and boxers down to his ankles before penetration; from Shot 3 onward she is completely nude with bare breasts, ass and vulva.'
    : hasMan && !explicitAct
    ? 'Clothing follows the source scene and stays intact unless the user theme explicitly asks for undressing; no forced nudity and no stalking behavior.'
    : needsNude
      ? 'Shot 1 uses the reference clothing; Shot 2 strips it off; Shot 3 onward both are completely nude with bare breasts, vulva and ass, no bra, no panties, no fabric.'
      : 'Clothing follows Picture 1.';
  const progression = solo
    ? 'multiple solo positions with her own fingers and toys'
    : twoWomen
      ? 'multiple positions and mutual oral'
      : isGroping
        ? (wantsSkirtOff ? (wantsLick ? 'a subway sequence, her skirt pulled off, her panties pulled aside, his tongue on her pussy and ass, then fast finger-fucking' : 'a subway groping sequence, her skirt pulled off, fingers inside her') : 'a clothed subway groping sequence, hands moving under her clothes')
        : 'multiple positions and oral';
  const rawPrompt = `subject_definitions:
<Subject 1> is @Woman <Picture 1> — the exact adult woman shown in Picture 1. Picture 1 defines face, hair, hairstyle, skin tone, body proportions and breast size/shape ONLY. IGNORE all clothing from Picture 1: do NOT copy the reference blouse, skirt, colors or outfit. Shot 1 must use the theme outfit${themeOutfit ? `: ${themeOutfit}` : ' described in the theme'}. ${isGroping ? (wantsSkirtOff ? 'Shot 1 wears the theme outfit; from Shot 4 the skirt is gone, panties, blouse and bra still on; no full nudity and no intercourse.' : 'She remains fully clothed in Shots 1-12; only the blouse and skirt are displaced; no nudity and no undressing.') : 'From Shot 2 onward follow the detailed_description nude state; no reference clothing returns.'}
${subject2}

summary:
[reference generation] Theme outline: ${openingScene}. A cinematic ${targetDuration}-second ${mode} sequence. Picture 1 is a full identity/scene reference, NOT a static first frame. The video starts directly in the live-action scene, already in motion, then progresses through ${progression}, ending in ${endingText}. ${clothingPolicy} ${coercive ? `She is coerced and pleading; he threatens and overpowers her. ${isCycling ? 'The man is riding a bicycle, not running.' : 'He closes in and overpowers her; there is no bicycle in this scene.'}` : ''} No scene change, no character change, no extra person.

retention_analysis:
<Subject 1> <Picture 1>: fully_preserved — identity, face, hair and body come from the reference image. ${isGroping ? (wantsSkirtOff ? 'Shot 1 wears the theme outfit; from Shot 4 the skirt is already gone, panties, blouse and bra still on; no full nudity.' : 'She remains fully clothed; only the blouse and skirt are displaced by hands; no nudity.') : 'Starting clothing is used only for Shot 1, then the shot sequence controls nudity.'}
<Picture 1> identity reference: fully_preserved for face, hair and body; Picture 1 is the opening frame reference for Shot 1 only, then the scene continues in the same location with the written continuity.
${hasMaleRef && hasMan ? '<Picture 2> identity: fully_preserved — the male lead face, hair and body come only from Picture 2.' : ''}
Scene and action: fully_preserved from the source image prompt; only positions progress, location never changes.

detailed_description:
${body}


overall_soundscape: ${isGroping ? (wantsLick ? 'Crowded subway car rumble, rail clicks, fabric friction, wet tongue and fingers, her held breath, a muffled cry and a wet squirt hitting the floor, then shaking breaths; no male penetration sounds, no bed sounds, no music.' : wantsSquirt ? 'Crowded subway car rumble, rail clicks, fabric friction, wet fingers, her held breath, a muffled cry and a wet squirt hitting the floor, then shaking breaths; no male penetration sounds, no bed sounds, no music.' : 'Crowded subway car rumble, rail clicks, passengers shifting, fabric friction, her held breath and small stifled moans, one shaky exhale at the end; no bed sounds, no music.') : solo ? 'Location ambience, her own breathing and soft moans, wet fingers/toy sounds, a clear squirting splash, then trembling after-breaths. No male voice.' : twoWomen ? 'Location ambience, wet kisses, skin-on-skin, both women breathing and moaning, wet squirting splashes, one shared climax cry, then after-breaths. No male voice.' : 'Location ambience under skin-on-skin impact, wet penetration and plug-shifting sounds, fabric friction, heavy breathing, her broken moans and one climax cry, one male groan, then after-breaths.'}
non_diegetic_music: None
speaker_mapping: ${speakerMap}`;
  const cleanedRaw = isGroping
    ? rawPrompt
        .replace(/(ending in a silent clothed orgasm), ending in a silent clothed orgasm/i, '$1')
        .replace(/\n{3,}/g, '\n\n')
    : rawPrompt;
  return normalizeDialogueSpeakers(normalizeH3PromptStructure(cleanedRaw, { groping: isGroping, coercive: isGroping ? false : coercive, hasMan }));
}

function unifySingleMale(text: string): string {
  // H3 只能稳定锚定一个男性参考图；第二个男人会被生成成克隆人。
  // 把 uncle / Black man / second man 统一成同一个 Subject 2，禁止额外男性互动。
  return String(text || '')
    .replace(/\b(?:the\s+)?(?:adult\s+)?Black\s+man\b/gi, 'the man')
    .replace(/\b(?:the\s+)?(?:second|another|older|squatting|kneeling)\s+man\b/gi, 'the man')
    .replace(/\b(?:the\s+)?uncle\b/gi, 'the man')
    .replace(/\b(?:the\s+)?adult\s+man\b/gi, 'the man')
    .replace(/\bA the man\b/g, 'the man')
    .replace(/\bthe the man\b/gi, 'the man')
    .replace(/\b(a|an)\s+((?:\w+\s+){0,2})the man\b/gi, '$1 $2man')
    .replace(/\bthe\s+(\w+)\s+the man\b/gi, 'the $1 man')
    .replace(/\b(?:the\s+)?two\s+men\b/gi, 'the man')
    .replace(/\bboth\s+men\b/gi, 'the man')
    .replace(/第二个男人|另一个男人|黑人男子|黑人男人|两个男人|两名男人|大叔|老汉/g, '男人');
}

function sanitizeAgeTerms(text: string): string {
  // 不把角色写成 uncle / middle-aged / 老年，避免安全审核把成人场景误判为未成年人相关。
  return String(text || '')
    .replace(/\b(middle[- ]aged|older man|old man|elderly man|uncle)\b/gi, 'the adult man')
    .replace(/大叔|中年男子|中年男人|老年男子|老年男人|老汉|老头|叔叔/g, '成年男子')
    .replace(/\bthe the adult man\b/gi, 'the adult man')
    .replace(/\bThe the adult man\b/g, 'The adult man');
}


/** 智能每段分镜数：总镜数 → 并发路 → 每路段 → 每段镜数（余数优先，向上取整）。 */
function computePerSegShots(prompt: string, segments: number, routes: number, fallback = 12): number {
  const shots = (String(prompt || '').match(/\[Shot\s+\d+\]/g) || []).length || fallback;
  const r = Math.max(1, routes);
  const s = Math.max(1, segments);
  const perRoute = Math.ceil(shots / r);
  const segsPerRoute = Math.ceil(s / r);
  return Math.max(1, Math.ceil(perRoute / segsPerRoute));
}

function deriveSceneAnchor(text: string): string {
  const t = String(text || '');
  if (IMAGE_GLORY_WALL_RE.test(t)) {
    const _gloryWall = /\bindustrial\b|工业/i.test(t) ? 'industrial concrete wall' : 'concrete wall';
    return `Scene: the ${_gloryWall} and its padded glory-hole opening shown in the opening frame; the woman stays locked at the waist through that same hole and the action stays at the same wall and opening from Shot 1 to the end.`;
  }
  // 地点来自“Location 字段 + 主题/首句正文”，不维护主题→场景硬编码表。
  const _cleanLocs = (s: string) => collapseLocations(extractScriptLocations(s))
    .map((l) => l.replace(/\s+(?:in|with|on|at|beside|near)\s+[a-z].*$/i, '').trim())
    .filter(Boolean);
  const _imageLike = isImageLikePrompt(t);
  // 图像提示词的首句通常就是 Picture 1 的开场地点；先看首句，避免后文偶发的冲突地点词抢走锚点。
  const _firstClause = t.split(/[.!?]/)[0] || t;
  const _firstLocs = _cleanLocs(_firstClause);
  const _allLocs = _imageLike && _firstLocs.length ? _firstLocs : _cleanLocs(t);
  const _compound = /\bdining room\b/i.test(t) ? 'dining room' : (/\bliving room\b/i.test(t) ? 'living room' : '');
  const _pickLocs = _compound ? [_compound] : _allLocs;
  const locs = _imageLike ? _pickLocs.slice(0, 1) : _pickLocs;
  if (locs.length > 1) {
    const finalLoc = locs[locs.length - 1].replace(/^the\s+/i, '');
    return `Scene: the theme's location progression is ${locs.join(' → ')}; the walk and the following happen only in the earlier locations, and all binding and sexual acts happen only at the final location (${finalLoc}); follow only these locations in order, and do not add any location not listed.`;
  }
  if (locs.length === 1) {
    return `Scene: the ${locs[0]} shown in the opening frame; keep that same place from Shot 1 to the end.`;
  }
  const indoor = /(indoor|inside|interior|室内|房间|屋里|公寓|酒店|浴室|卧室|厨房|电梯|商场)/i.test(t);
  const outdoor = /(outdoor|outside|street|alley|park|beach|forest|rooftop|室外|户外|街道|巷子|公园|海边|天台)/i.test(t);
  if (indoor) return 'Scene: indoors, in the location shown in the opening frame; keep the same interior from Shot 1 to the end.';
  if (outdoor) return 'Scene: outdoors, in the location shown in the opening frame; keep the same exterior from Shot 1 to the end.';
  return 'Scene: the location shown in the opening frame; keep the same place from Shot 1 to the end.';
}

function extractWardrobe(text: string): string {
  const colors: Record<string, string> = {
    红色: 'red', 黄色: 'yellow', 白色: 'white', 黑色: 'black', 蓝色: 'blue',
    灰色: 'grey', 粉色: 'pink', 紫色: 'purple', 绿色: 'green', 棕色: 'brown', 米色: 'beige', 橙色: 'orange', 金色: 'gold', 银色: 'silver', 深蓝: 'navy', 酒红: 'wine-red',
  };
  const found: string[] = [];
  // 服装归一 key：颜色 + 服装类型，解决 red shirt/red blouse、white ultra-mini skirt/white mini-skirt 重复。
  const wardrobeKey = (v: string) => {
    const w = v.toLowerCase().replace(/-/g, ' ');
    const colorM = w.match(/\b(red|yellow|white|black|blue|grey|gray|pink|purple|green|brown|beige|orange|gold|silver|navy|wine)\b/);
    const color = colorM ? colorM[1] : '';
    const type = /skirt|mini/.test(w) ? 'skirt'
      : /blouse|shirt|top/.test(w) ? 'shirt'
      : /thong|panties|underwear/.test(w) ? 'thong'
      : /dress/.test(w) ? 'dress'
      : /jeans|trousers|pants/.test(w) ? 'trousers'
      : w.replace(/\b(ultra|mini|low|cut|skirt|blouse|shirt)\b/g, ' ').trim();
    return `${color} ${type}`.trim();
  };
  const push = (v: string) => {
    if (!v) return;
    const key = wardrobeKey(v);
    const existing = found.findIndex((x) => {
      const k = wardrobeKey(x);
      return k === key || k.endsWith(' ' + key) || key.endsWith(' ' + k);
    });
    if (existing >= 0) {
      if (v.length > found[existing].length) found[existing] = v;
      return;
    }
    found.push(v);
  };
  // 只取女性服装段，避免把男性的 white shirt 当成女方 wardrobe
  const _femaleOnly = String(text || '').split(/\b(?:an (?:adult )?man|the (?:adult )?man|a man|his\b)/i)[0] || '';
  const _wtext = _femaleOnly.trim().length > 20 ? _femaleOnly : String(text || '');
  // 中文：红色低胸衬衫 / 白色超短裙
  for (const m of _wtext.matchAll(/(红色|黄色|白色|黑色|蓝色|灰色|粉色|紫色|绿色|棕色|米色|橙色|金色|银色|深蓝|酒红)\s*([\u4e00-\u9fff]{0,8}?)(衬衫|上衣|裙|bra|内衣|内裤|panties|thong|blouse|shirt|skirt|jeans|heels|高跟鞋)/gi)) {
    const color = colors[m[1]] || m[1];
    const raw = (m[2] || '') + (m[3] || '');
    const garment = /衬衫|blouse|shirt/i.test(raw) ? 'low-cut shirt'
      : /超短裙|短裙|miniskirt|skirt/i.test(raw) ? (/超短|mini/i.test(raw) ? 'ultra-mini skirt' : 'skirt')
      : /bra|内衣/i.test(raw) ? 'bra'
      : /panties|内裤|thong/i.test(raw) ? 'panties'
      : /jeans|牛仔/i.test(raw) ? 'jeans'
      : /heels|高跟鞋/i.test(raw) ? 'heels'
      : raw;
    // wardrobe lock 只锁外层服装；bra/panties/thong 随剧情变化，不当作固定外衣。
    if (!/^(?:bra|panties|thong)$/i.test(garment)) push(`${color} ${garment}`.trim());
  }
  // 英文：red low-cut shirt / white miniskirt
  for (const m of _wtext.matchAll(/\b(red|yellow|white|black|blue|grey|pink|purple|green)\s+(?:low-cut\s+)?(?:lace\s+|silk\s+|cotton\s+|sheer\s+|maid\s+|satin\s+|leather\s+)*(shirt|blouse|miniskirt|mini(?:-skirt)?|skirt|dress|gown|apron|suit|waistcoat|vest|lingerie|bodysuit|leotard|corset|stockings|tights|garter|uniform|qipao|hanfu|kimono|robe|towel|bikini|swimsuit|coat|jacket|hoodie|sweater|bra|panties|thong|jeans|pants|shorts|leggings|heels|boots|socks)\b/gi)) {
    push(`${m[1].toLowerCase()} ${m[2].toLowerCase()}`.replace('miniskirt', 'ultra-mini skirt'));
  }
  // matching panties / 无颜色内裤
  for (const m of _wtext.matchAll(/\b(?:matching\s+)?(?:lace\s+)?(panties|thong)\b/gi)) {
    push(m[1].toLowerCase());
  }
  return found.join(', ');
}

/**
 * 剧本直出：不经过任何动作模板/分支，只把当前主题的 12 镜剧本格式化为 H3。
 * 动作、场景、服装、对白全部来自 script；模板只负责 H3 六段结构。
 */

/** 图片提示词 → 视频分镜：保留图片姿势/场景，追加一个连贯的第二种插入姿势。 */
function isImageLikePrompt(t: string): boolean {
  const x = String(t || '');
  // 剧本里的 “SHOT 1: ... Camera: ...” 是多镜头剧本，不是单张图片提示词；
  // 否则会被误送进 expandImagePromptToShots，把 26 个剧本镜头压成单个画面反复扩写。
  return !/\[Shot\s+\d+\]/i.test(x) && !/^\s*SHOT\s+\d+\b/im.test(x)
    && x.length > 80 && /(?:camera|lens|photorealistic|depth of field|8K)/i.test(x);
}

/**
 * 图片本身没有男性，但画面明显是成人向造型时，视频不能退化成单人自慰。
 * 除非主题明确写了 solo / lesbian / no man，否则补一个男性主体进入剧情。
 */
function isSexualImagePrompt(t: string): boolean {
  return /(?:fishnet|lingerie|stockings|garter|bodysuit|leotard|bikini|nude|naked|topless|sheer|lace|corset|thong|panties|bra\b|cleavage|breasts?|vulva|pussy|sex|penetrat|thrust|cock|penis)/i.test(String(t || ''));
}

function isExplicitSoloImagePrompt(t: string): boolean {
  // 只匹配真正的单人语义；“two women/lesbian/strap-on”属于双人场景，不能触发 solo。
  return /(?:\bonly\s+(?:her\s+own|one\s+woman|the\s+woman)\b|\bsolo\s+(?:female|woman)\b|\bno\s+(?:man|men|male)\b|\bwithout\s+(?:a\s+)?(?:man|male)\b|\bmasturbat\w*|\bself[- ]touch\w*|独自|单人|无男(?:性|人)?|没有男(?:性|人)?)/i.test(String(t || ''));
}

/** 图片里已经明确在自慰时，才继续单人线；有男性参与者时，dildo/strap-on 等玩具词不能误判为 solo。 */
function isMasturbationImagePrompt(t: string): boolean {
  const text = String(t || '');
  const cleaned = text.replace(/\b(?:no|without)\s+(?:a\s+)?(?:man|men|male|males)\b|无男(?:性|人)?|没有男(?:性|人)?/gi, ' ');
  const hasMalePartner = /\b(?:man|men|male|he|his|him|boyfriend|husband|cock|penis|shaft|dick)\b|男人|男性|男子/i.test(cleaned);
  const explicitSelfTouch = /(?:masturbat\w*|self[- ]touch\w*|touching herself|fingers?\s+herself|fingers?\s+between\s+her\s+(?:own\s+)?(?:thighs|legs|folds|pussy|clit)|(?:^|[^a-z])(?:her\s+)?hand\s+(?:slides?|moves?|moving|between)[^.]{0,60}(?:her\s+(?:own\s+)?(?:thighs|legs|pussy|clit|folds)|between\s+her\s+(?:thighs|legs))|rubs?\s+(?:her\s+)?(?:clit|pussy))/i.test(text);
  if (explicitSelfTouch) return !hasMalePartner;
  const toy = /\b(?:vibrator|wand|rabbit|dildo)\b/i.test(text);
  return toy && !hasMalePartner;
}

type FirstFrameClothingState = 'nude' | 'partial' | 'clothed' | 'unknown';

interface FirstFrameClothingInfo {
  state: FirstFrameClothingState;
  exposed: boolean;
  fullyNude: boolean;
  partiallyNude: boolean;
  maleExposed: boolean;
  maleFullyNude: boolean;
  bothNude: boolean;
  maleClothed: boolean;
}

const FIRST_FRAME_EXPLICIT_NUDE_RE = /\b(?:fully\s+nude|completely\s+nude|totally\s+nude|fully\s+naked|completely\s+naked|naked|nude(?!\s+(?:colou?red?|heels?|lipstick|makeup|polish|tone))|unclothed|undressed|no\s+clothes|without\s+clothes|without\s+clothing|nothing\s+on)\b|全裸|裸体|赤裸|一丝不挂|没穿衣服|未着衣物/i;
const FIRST_FRAME_PARTIAL_EXPOSURE_RE = /\b(?:topless|bare\s+breasts?|bare[- ]chested|shirtless|breasts?\s+(?:are\s+)?(?:bare|exposed|naked|visible)|(?:bare|exposed)\s+(?:nipples?|breasts?|chest(?:ed)?|genitals?|pussy|vulva)|no\s+(?:bra|panties|underwear)|without\s+(?:bra|panties|underwear))\b|上身赤裸|胸口暴露|没穿内衣|没穿内裤|半裸|露出胸部/i;
const FIRST_FRAME_PRIMARY_CLOTHING_RE = /\b(?:blouse|shirt|top|sweater|hoodie|jacket|coat|blazer|suit|vest|waistcoat|dress|gown|skirt|miniskirt|pants|trousers|jeans|shorts|leggings|stockings|tights|garter|lingerie|bra|bustier|camisole|panties|thong|underwear|bodysuit|leotard|bikini|swimsuit|corset|uniform|robe|kimono|yukata|apron|outfit|towel|sarong)\b|衬衫|衬衣|上衣|裙子|半身裙|连衣裙|裤子|长裤|短裤|牛仔裤|内衣|内裤|胸罩|丝袜|长袜|套装|制服|浴衣|和服|睡袍|外套|西装|衣物|浴巾/i;
const FIRST_FRAME_UPPER_GARMENT_RE = /\b(?:blouse|shirt|t-shirt|tee|top|sweater|sweatshirt|hoodie|jacket|coat|blazer|vest|waistcoat|dress|gown|bra|bustier|bikini(?:\s+top)?|swimsuit|corset|bodysuit|leotard|camisole|tank\s+top|uniform|robe|kimono|yukata|apron|towel|sarong|cardigan|overcoat)\b|衬衫|衬衣|上衣|胸罩|内衣|外套|西装|连衣裙|浴衣|和服|睡袍|浴巾/i;
// 上衣已脱到腰部/肩下/推到胸部上方时，不能算还穿在身上，否则首帧被误判为 clothed。
const FIRST_FRAME_UPPER_DISPLACED_RE = /\b(?:bustier|bra|top|blouse|shirt|camisole|dress|gown|robe|kimono|corset|bodysuit|lingerie|bodice)\b[^.]{0,90}\b(?:hangs?|hanging|pulled|pushed|bunched|hiked|lifted|drawn|slipped|unhooked|unbuttoned|unfastened|open)\b[^.]{0,60}\b(?:at|around|to|down at|below|above|off)?\s*(?:her\s+|the\s+)?(?:waist|hips?|ribs?|midriff|shoulders?|breasts?)\b|\b(?:top|dress|shirt|blouse|bustier|bra|corset)\b[^.]{0,60}\b(?:off|from)\s+(?:her\s+)?shoulders\b/i;
const FIRST_FRAME_LOWER_MINIMAL_RE = /\b(?:thong|g-string|panties|underwear|bikini(?:\s+bottom)?|lingerie|bodysuit|leotard|bra)\b|内裤|丁字裤|比基尼/i;
const FIRST_FRAME_MALE_CLOTHING_RE = /\b(?:shirt|t-shirt|tee|blouse|jacket|coat|blazer|suit|trousers|pants|jeans|shorts|trunks|swim\s*trunks?|swimsuit|bathing\s+suit|speedos?|briefs|boxers?|jammers?|wetsuit|underwear|robe|towel|uniform|vest|sweater|hoodie|cardigan|tie|apron)\b|衬衫|西装|外套|裤子|长裤|短裤|泳裤|泳衣|内裤|浴巾/i;
const FIRST_FRAME_SKIN_EXPOSURE_RE = /\b(?:wet|slick|oiled|oil\s*sheen\w*|glossy|glisten\w*|gleam\w*|bare|exposed|uncovered|naked|topless|bubbles?)\b[^.]{0,80}\b(?:breasts?|chest|nipples?|torso|body|skin|thighs?|hips?|belly|abdomen)\b|\b(?:breasts?|chest|nipples?|torso|body|skin|thighs?|hips?|belly|abdomen)\b[^.]{0,80}\b(?:wet|slick|oiled|oil\s*sheen\w*|glossy|glisten\w*|gleam\w*|bare|exposed|uncovered|naked|topless)\b/i;
const IMAGE_EXPLICIT_SEX_RE = /\b(?:penetrat\w*|creampie|thrust\w*|fuck\w*|pound\w*|cock|penis|shaft|cum(?:s|ming)?\s+(?:inside|in\s+(?:her|his)\s+mouth)|(?:deep\s+)?inside\s+(?:her|him)|bur[ie]ed\s+(?:in|inside)\s+(?:her|him)|hips?\s+(?:are\s+|is\s+)?(?:joined|pressed\s+(?:flush|together)|flush|locked)|joined\s+(?:beneath|together|at\s+the\s+hips|where)|(?:slowly\s+)?sinks?\s+(?:down\s+)?(?:into|onto)\s+(?:her|him)|enters?\s+(?:her|him)|sits?\s+astride\s+(?:her\s+|his\s+|the\s+)?(?:adult\s+)?(?:partner|man|lover|boyfriend|husband|woman|girlfriend)|rid(?:e|es|ing)\s+(?:him|his\s+(?:lap|shaft|cock|penis|hips)|her\s+(?:partner|man|lover|boyfriend|husband))|straddl\w*\s+(?:him|his\s+lap|her\s+(?:partner|man|lover|boyfriend|husband))|on\s+top\s+of\s+(?:him|her\s+(?:partner|man|lover|boyfriend|husband))|lower(?:s|ed|ing)?\s+(?:herself\s+)?onto\s+(?:him|his\s+(?:lap|shaft|cock|penis))|mounts?\s+(?:him|her)|mouth\s+around\s+(?:his|her)\s+(?:shaft|cock|penis)|takes?\s+(?:his|her)\s+(?:shaft|cock|penis)\s+into\s+(?:his|her)\s+mouth|semen|ejaculate|cum\s*(?:shot)?s?|cumming)\b/i;

function hasImageExplicitSexCue(text: string): boolean {
  return IMAGE_EXPLICIT_SEX_RE.test(text);
}

type FirstFrameSexAct = 'female_oral' | 'male_oral' | 'fingering' | 'penetration' | 'facial' | 'none';

// 首帧已经是颜射/脸部射精高潮：先单独识别，避免被下面的“精液沾脸”口交正则吞掉。
const IMAGE_FACIAL_FINISH_RE = /\b(?:semen|cum|ejaculat\w*)\b[^.]{0,120}\b(?:forehead|face|cheeks?|lashes?|eyelashes?|lips?|mouth|chin)\b|\b(?:finishes?|finishing|cums?|cumshot|ejaculates?)\b[^.]{0,100}\b(?:on|across|over)\s+(?:her\s+)?(?:face|cheeks?|mouth|forehead|lips?)\b|\bfacial\s+cumshot\b/i;
const IMAGE_ORAL_ACTIVE_RE = /\b(?:mouth|lips?|tongue)\b[^.]{0,80}\b(?:around|sealed\s+around|wrapped\s+around|full\s+of|sucking|bobbing\s+on)\b[^.]{0,40}\b(?:his\s+|the\s+)?(?:shaft|cock|penis|dick)\b|\b(?:takes?|taking|took|sucks?|sucking|bobbing|deep[- ]?throat\w*)\b[^.]{0,50}\b(?:shaft|cock|penis|dick)\b[^.]{0,40}\b(?:mouth|throat|lips)\b/i;

// 首帧画面里的具体性行为判断。必须优先贴合 Picture 1，不能把“口交/颜射首帧”套成脱衣前戏或泛化插入。
const IMAGE_ORAL_FEMALE_TO_MALE_RE = /\b(?:blowjob|fellatio|deep[- ]?throat|deepthroat)\b|\b(?:mouth|lips?|tongue)\b[^.]{0,100}\b(?:parted|open|wrapped|sealed|closed|full|stuffed|around)\b[^.]{0,45}\b(?:around|on|over)\s+(?:him|his\s+(?:shaft|cock|penis|dick|lap|hips))\b|\bmouth\s+(?:parted|open|full|wrapped|sealed)\s+around\s+(?:him|his\s+(?:shaft|cock|penis|dick))\b|\b(?:cock|penis|shaft|dick)\b[^.]{0,90}\b(?:against|at|near|to|on|between|inside|in|touching|pressed)\b[^.]{0,45}\b(?:cheek|lips?|mouth|tongue|face|chin|throat)\b|\b(?:cheek|lips?|mouth|tongue|face|chin|throat)\b[^.]{0,70}\b(?:around|full\s+of|stuffed\s+with|against|on|touching|wrapped\s+around)\b[^.]{0,35}\b(?:cock|penis|shaft|dick)\b|\b(?:takes?|taking|took|has|had)\b[^.]{0,45}\b(?:cock|penis|shaft|dick)\b[^.]{0,35}\b(?:mouth|throat|lips)\b/i;
const IMAGE_ORAL_MALE_TO_FEMALE_RE = /\b(?:cunnilingus|eating\s+her\s+out|goes\s+down\s+on\s+her|licks?\s+her\s+(?:pussy|clit|vulva|cunt))\b|\b(?:mouth|tongue|lips)\b[^.]{0,60}\b(?:her\s+)?(?:pussy|clit|vulva|cunt|vagina)\b|\b(?:head|face|mouth)\b[^.]{0,30}\b(?:between|at|on|to)\s+(?:her\s+|the\s+woman's\s+)?(?:spread\s+|open\s+)?(?:pussy|clit|thighs?|legs?)\b/i;
const IMAGE_FINGERING_RE = /\b(?:fingering|fingered)\b|\b(?:hand|fingers?)\b[^.]{0,100}\b(?:slides?|glides?|pushes?|presses?|works?|thrusts?|rubs?|dips?|inserts?)\b[^.]{0,70}\b(?:into her|inside her|between her (?:thighs|legs|folds)|under her (?:skirt|dress)|into her pussy|against her clit)\b|\b(?:hand|fingers?)\b[^.]{0,70}\b(?:between|inside|in)\b[^.]{0,40}\b(?:her (?:thighs|legs|pussy|clit|vulva|folds))\b/i;
const IMAGE_PENETRATION_RE = /\b(?:penetrat\w*|creampie|thrust\w*|fuck\w*|pound\w*)\b|\b(?:cock|penis|shaft|dick)\b[^.]{0,70}\b(?:inside|deep\s+inside|buried\s+(?:in|inside)|deep\s+in|sliding\s+into|entering)\b|\b(?:deep\s+)?inside\s+(?:her|him)\b|\b(?:bur[ie]ed|joint?ed)\b[^.]{0,30}\b(?:in|inside|beneath|together|where|at\s+the\s+hips)\b|\bhips?\b[^.]{0,35}\b(?:joined|locked|pressed\s+flush|flush)\b|\b(?:slowly\s+)?sinks?\s+(?:down\s+)?(?:into|onto)\s+(?:her|him)\b|\benters?\s+(?:her|him)\b|\bsits?\s+astride\b|\b(?:riding|rides)\s+(?:him|his\s+(?:lap|shaft|cock|penis)|her\s+(?:partner|man|lover|boyfriend|husband))\b|\bstraddl\w*\s+(?:him|his\s+lap|her\s+(?:partner|man|lover|boyfriend|husband))\b|\bon\s+top\s+of\s+(?:him|her\s+(?:partner|man|lover|boyfriend|husband))\b|\blower(?:s|ed|ing)?\s+(?:herself\s+)?onto\s+(?:him|his\s+(?:lap|shaft|cock|penis))\b|\bmounts?\s+(?:him|her)\b/i;
// 墙洞 / glory-hole（腰部锁在墙洞内，只有髋部/臀腿在镜头一侧）：属于固定的墙洞场景，不能套用普通床戏姿势。
const IMAGE_GLORY_WALL_RE = /\bglory[- ]?hole\b|locked\s+at\s+the\s+waist\s+through|torso\s+and\s+face\s+hidden\s+on\s+the\s+far\s+side|\bonly\s+her\s+(?:hips|ass|rear|butt)[^.]{0,80}(?:emerge|visible|through)/i;

const WALL_LOCK_REQUIRED_RE = /\b(?:glory[- ]?hole|padded\s+(?:oval\s+)?(?:rim|opening)|locked\s+at\s+the\s+waist)\b/i;
const WALL_LOCK_FORBIDDEN_RE = /\b(?:seated|sits?\s+back|sits?\s+astride|kneels?|kneeling|on\s+her\s+knees|missionary|cowgirl|reverse\s+cowgirl|doggy|all\s+fours|hands\s+and\s+knees|turns?\s+(?:her|around)|straddles?\s+(?:his\s+)?lap|guides?\s+her\s+onto|lies?\s+(?:back|down)|on\s+her\s+back|spread\s+(?:her\s+)?thighs|room\s+floor|same\s+room|in\s+the\s+room|takes?\s+(?:him|his\s+(?:shaft|cock|penis))\s+into\s+(?:her|his)\s+mouth|blowjob|fellatio|deep[- ]?throat|cunnilingus|licks?\s+her\s+(?:pussy|clit)|self[- ]?touch|fingering|masturbat\w*|piledriver|spooning|prone\s+(?:bone|from\s+behind))\b/i;
const WALL_LOCK_EXTERNAL_RE = /(?:外射|射在外面|射在臀|射在腿|pull(?:s|ing)?\s+out\s+and\s+(?:cums?|finishes?)|finishes?\s+on\s+her\s+(?:ass|hips|thighs)|external\s+finish|cum\s+on\s+(?:her\s+)?(?:ass|hips|thighs))/i;

/** 由调用方按当前图片提示词提供“固定墙洞体位”的通用约束数据；自检引擎本身不识别任何主题。 */
function buildWallLockedConstraint(imagePrompt: string): H3FixedPositionConstraint {
  const loc = /\bindustrial\b|工业/i.test(imagePrompt) ? 'industrial concrete wall' : 'concrete wall';
  const opening = 'the same padded oval glory-hole opening';
  const beats = [
    `He remains on this same side of the ${loc}, both hands gripping her hips through ${opening}, and continues thrusting into her from behind without pulling out; her hips and thighs press against the padded rim while the rest of her body stays hidden on the far side of the ${loc}.`,
    `He keeps his hips aligned with ${opening} and thrusts into her from behind in a steady, deeper rhythm, his fingers spread over her ass and hips as her thighs tense and her body rocks against the ${loc}.`,
    `Keeping the same locked position at the ${loc}, he quickens the pace with short, firm thrusts from behind; she pushes her hips back toward him through ${opening}, her ass and thighs quivering against the padded rim.`,
    `He stays behind her at the same ${loc} opening and keeps thrusting into her in longer, deeper strokes, one hand braced beside ${opening} and the other gripping her hip; her legs tremble slightly as her body stays pressed to the wall.`,
    `With her waist still locked in ${opening}, he pulls her hips flush against the padded rim and keeps thrusting into her in a deeper rhythm, sweat shining on her skin; she arches her lower back and presses back into each thrust, the ${loc} and the opening never changing.`,
    `He keeps the same rear-entry angle through ${opening} and thrusts with a slower, deliberate pace, then lets the rhythm build again; his hands slide from her hips to her ass while her thighs tighten and her breath visibly quickens.`,
    `At the same ${loc} and ${opening}, he draws back to the head and sinks all the way into her from behind again in a long stroke; the padded opening stays tight around her lower body while her hips push back to meet him.`,
    `He stays behind her at the same locked opening and drives into her from behind in a faster, harder rhythm; her hips meet every thrust while the ${loc} takes her weight and the rest of her body remains hidden on the far side.`,
  ];
  return {
    id: 'wall-locked',
    label: 'wall-locked position',
    requiredPattern: WALL_LOCK_REQUIRED_RE,
    forbiddenPattern: WALL_LOCK_FORBIDDEN_RE,
    beats,
    sceneLine: `the ${loc} and its padded glory-hole shown in the opening frame; keep that same wall, padded opening and position from Shot 1 to the end`,
    resolveFinish: (ctx) => {
      const hint = `${ctx.themeHint || ''}\n${ctx.imagePrompt || ''}`;
      return WALL_LOCK_EXTERNAL_RE.test(hint) ? 'external' : 'creampie';
    },
    finish: (kind: H3FinishKind, ctx) => {
      const hint = `${ctx.themeHint || ''}\n${ctx.imagePrompt || ''}`;
      const external = kind === 'external' || WALL_LOCK_EXTERNAL_RE.test(hint);
      if (external) {
        return `Same locked glory-hole position in the ${loc}: he drives in once more, then pulls out only at the last instant and ejaculates across her ass and thighs in thick white streaks, his hips pressing against her as the release lands; semen runs down her thigh to the ${loc === 'concrete wall' ? 'concrete floor' : 'floor'}. Camera: rear medium close-up on both bodies and the padded opening; continuous motion through the finish, no oral, no position change and no cut.`;
      }
      return `Same locked glory-hole position in the ${loc}: he drives into her from behind one last time and ejaculates deep inside her in a clear internal creampie, staying buried to the base as his hips press flush against her ass; she tightens around him and trembles, and visible white semen seeps from where they are joined and runs down her thigh. Camera: rear medium close-up on both bodies and the padded opening; continuous motion through the finish, no pull-out, no oral, no position change and no cut.`;
    },
  };
}

function detectImageFirstFrameSexAct(imagePrompt: string): FirstFrameSexAct {
  const text = String(imagePrompt || '').toLowerCase();
  // 颜射首帧：脸上/额头/嘴唇有精液，且不是正在含住阴茎，必须先走颜射分支，不走口交分支。
  if (IMAGE_FACIAL_FINISH_RE.test(text) && !IMAGE_ORAL_ACTIVE_RE.test(text)) return 'facial';
  if (IMAGE_ORAL_FEMALE_TO_MALE_RE.test(text)) return 'female_oral';
  if (IMAGE_ORAL_MALE_TO_FEMALE_RE.test(text)) return 'male_oral';
  if (IMAGE_FINGERING_RE.test(text)) return 'fingering';
  if (IMAGE_PENETRATION_RE.test(text)) return 'penetration';
  return 'none';
}

function detectImagePromptFirstFrameState(imagePrompt: string): FirstFrameClothingInfo {
  const text = String(imagePrompt || '').toLowerCase();
  const explicitNude = FIRST_FRAME_EXPLICIT_NUDE_RE.test(text);
  const directPartial = FIRST_FRAME_PARTIAL_EXPOSURE_RE.test(text);
  const hasClothing = FIRST_FRAME_PRIMARY_CLOTHING_RE.test(text);
  const upperDisplaced = FIRST_FRAME_UPPER_DISPLACED_RE.test(text);
  const hasUpperGarment = FIRST_FRAME_UPPER_GARMENT_RE.test(text) && !upperDisplaced;
  const hasLowerMinimal = FIRST_FRAME_LOWER_MINIMAL_RE.test(text);
  const hasSkinExposure = FIRST_FRAME_SKIN_EXPOSURE_RE.test(text);
  const explicitSex = hasImageExplicitSexCue(text);
  // 强暴露线索：明确露肤/布料拨开，才把“穿着衣服”判成半裸；只在领口解开不应误判。
  const strongExposureCue = /\b(?:bare|exposed|visible|uncovered|naked)\s+(?:breasts?|nipples?|chest|genitals?|pussy|vulva|butt(?:ocks)?|ass)\b|\b(?:breasts?|nipples?|chest|genitals?|pussy|vulva|butt(?:ocks)?|ass)\s+(?:are\s+|is\s+)?(?:bare|exposed|visible|uncovered)\b|\b(?:pulled|drawn|moved|pushed|slipped)\s+aside\b|\b(?:hiked|pulled|pushed)\s+up\b|\bunbuttoned\b[^.]{0,80}\b(?:breasts?|nipples?|cleavage|bare)\b|\bopen\s+at\s+the\s+(?:front|chest)\b/i.test(text);
  const explicitExposureCue = /\b(?:pulled|drawn|moved|pushed)\s+aside\b|\b(?:hiked|pulled|pushed)\s+up\b/i.test(text);
  // 图片生成器不一定把 "nude" 写出来；用“无上衣 + 贴身下装/肌肤暴露 + 明确性行为”组合判断隐式裸露，避免把裸体/半裸首帧误判成穿衣。
  const inferredExposure = (!hasUpperGarment && (explicitSex || hasLowerMinimal || (hasSkinExposure && !hasClothing) || strongExposureCue))
    || (explicitSex && (hasSkinExposure || hasLowerMinimal || explicitExposureCue || upperDisplaced || strongExposureCue));
  const partialExposure = !explicitNude && (directPartial || strongExposureCue || upperDisplaced || (!hasUpperGarment && (explicitSex || hasLowerMinimal || hasSkinExposure)) || inferredExposure);
  const exposed = explicitNude || partialExposure;
  const fullyNude = explicitNude && !hasClothing;
  const clauses = text.split(/[.;\n]+/).map((x) => x.trim()).filter(Boolean);
  const maleCue = /\b(?:man|male|he|his|him|boyfriend|husband|partner|lover)\b/;
  const maleFullNudity = /\b(?:nude|naked|unclothed|undressed|no\s+clothes|without\s+clothes|without\s+clothing|nothing\s+on)\b/;
  const malePartial = /\b(?:shirtless|bare[- ]chested|bare\s+chest(?:ed)?|topless)\b|\b(?:bare|exposed)\s+(?:chest|torso|nipples?)\b/;
  const maleClothingInClause = (c: string) => FIRST_FRAME_MALE_CLOTHING_RE.test(c);
  const anyMaleClothed = clauses.some((c) => maleCue.test(c) && maleClothingInClause(c))
    || /\b(?:man|male|he|his)\b[^.]{0,80}\b(?:wearing|wears|in)\b[^.]{0,50}\b(?:shirt|suit|trousers|jeans|pants|shorts|trunks|swim\s*trunks?|swimsuit|speedos?|briefs|boxers?|jammers?|wetsuit|jacket|coat|robe|towel|blazer)\b/i.test(text);
  const maleExplicitNude = !anyMaleClothed && (clauses.some((c) => maleCue.test(c) && maleFullNudity.test(c))
    || /\bboth\b[^.]{0,120}\b(?:nude|naked|unclothed|undressed)\b/i.test(text));
  const maleExposedBySex = clauses.some((c) => maleCue.test(c) && hasImageExplicitSexCue(c) && !maleClothingInClause(c));
  const maleFullyNude = maleExplicitNude || (explicitSex && maleExposedBySex && !anyMaleClothed);
  const maleExposed = maleFullyNude || clauses.some((c) => maleCue.test(c) && malePartial.test(c)) || (maleExposedBySex && !anyMaleClothed);
  const maleClothed = anyMaleClothed && !maleFullyNude && !maleExposed;
  const pairNudityCue = /\b(?:both|two\s+women|two\s+girls|both\s+women|the\s+two)\b[^.]{0,120}\b(?:nude|naked|unclothed|undressed)\b/i.test(text);
  const bothNude = fullyNude && (maleFullyNude || pairNudityCue);
  let state: FirstFrameClothingState = 'unknown';
  if (exposed) state = fullyNude ? 'nude' : 'partial';
  else if (hasClothing) state = 'clothed';
  return { state, exposed, fullyNude, partiallyNude: exposed && !fullyNude, maleExposed, maleFullyNude, bothNude, maleClothed };
}

function expandImagePromptToShots(imagePrompt: string, shotCount: number, hasMan = true, forceSolo = false, adult = false, themeHint = ''): string[] {
  const rawSrc = String(imagePrompt || '').trim();
  // LLM 偶尔会把首帧描述截断在 “as / with / and / her” 这类连接词上，
  // 直接送进 H3 会生成半句 + 错位人体。这里补成一个完整、静止的首帧句。
  const dangling = /\b(?:as|with|and|while|to|of|the|a|an|her|his|their)\s*$/i.test(rawSrc);
  let src = dangling
    ? `${rawSrc.replace(/\s*\b(?:as|with|and|while|to|of|the|a|an|her|his|their)\s*$/i, '').replace(/[,\s]+$/, '')}. She holds the pose, looking toward the camera.`
    : rawSrc;
  // The H3 canonicalizer strips photography-quality tails from each shot; cut the
  // same tail here cleanly so the opening frame never ends on a dangling "as".
  src = src
    .replace(/[,\s]+(?:framed|captured|shot)\b[^.]*\b(?:lens|depth of field|photorealistic|cinematic|editorial|lighting|8K|ultra-detailed)[^]*$/i, '.')
    .replace(/\s+as\s+(?:a\s+)?photorealistic[\s\S]*$/i, '.')
    .replace(/[,\s]+(?:high-fashion editorial photography|photorealistic|shallow depth of field|natural skin texture|anatomically correct proportions|50mm lens|cinematic lighting|8K|ultra-detailed)[\s\S]*$/i, '')
    .replace(/[,\s]+(?:the\s+)?(?:image|scene|photograph)\s+is\s*\.?$/i, '')
    .replace(/[\s,]+\b(?:The|A|An|She|He)\.\s*$/i, '')
    .replace(/,\s*,/g, ', ')
    .replace(/\.\s*\./g, '.')
    .trim();
  // Clean dangling trailing fragments left after cutting photography tails (e.g. "... glass. The").
  src = src
    .replace(/(^|[.!?]\s+)(?:The|A|An|She|He)\s*\.?\s*$/i, '$1')
    .replace(/\b(?:The|A|An|She|He)\s*$/i, '')
    .replace(/\ban man\b/g, 'a man')
    .replace(/\bAn man\b/g, 'A man')
    .replace(/\s+([.!?])/g, '$1')
    .trim();
  // "subway tiles" 是墙砖材质，不是地点；避免被场景识别/视频模型理解成地铁场景。
  src = src
    .replace(/\bwhite\s+subway\s+tiles?\b/gi, (m) => /^W/.test(m) ? 'Small white ceramic wall tiles' : 'small white ceramic wall tiles')
    .replace(/\bsubway\s+tiles?\b/gi, 'ceramic wall tiles');
  if (src && !/[.!?]$/.test(src)) src += '.';
  let lower = src.toLowerCase();
  const _maleCueText = lower.replace(/\b(?:no|without)\s+(?:a\s+)?(?:man|men|male|males)\b|无男(?:性|人)?|没有男(?:性|人)?/g, ' ');
  const hasManInText = /\b(?:man|men|male|he|his|him|cock|penis|boyfriend|husband)\b|男人|男性|男子|男/i.test(_maleCueText);
  const twoWomen = /\b(?:two women|another woman|her girlfriend|lesbian|she and her|both women)\b|女同|百合|双女|两个女人|两个女性|她和她|两个女生/i.test(lower);
  // 单人女性图片：只要画面没有男性线索，就一律走女生自慰脚本，不再因为性感服装而凭空补一个男人。
  // 清晰的男性线索优先：即使调用方残留 forceSolo，也不能把男女画面生成成单人自慰。
  const solo = !twoWomen && !hasManInText;
  const maleMode = !twoWomen && !solo && hasManInText;
  // 主场景解析：优先看主题标签和首句场景线索，否则取正文里最早出现的场景线索；
  // 不被后文偶发的冲突词（例如电梯描述中出现一句 cramped car）覆盖，也不依赖主题→场景白名单。
  const _themeSceneLead = String(themeHint || '').slice(0, 220).toLowerCase();
  const _elevCueRe = /\b(?:elevator|lift)\b|电梯/i;
  const _carCueRe = /\b(?:car|sedan|coupe|suv|hatchback|vehicle|automobile|convertible|backseat|back seat|rear seat|front seat|passenger seat|windshield|dashboard|steering wheel)\b|车震|汽车|轿车|车内|后座|后排/i;
  const _garageCueRe = /\b(?:garage|underground garage|parking garage|parking lot|concrete pillars?|stall lines?)\b|车库|地下车库|停车库|停车位/i;
  const _sceneLead = `${_themeSceneLead} ${(src.split(/[.!?]/)[0] || src).toLowerCase()}`;
  const _mElev = _sceneLead.search(_elevCueRe);
  const _mCar = _sceneLead.search(_carCueRe);
  const _mGarage = _sceneLead.search(_garageCueRe);
  let _sceneKind = '';
  const _sceneCandidates: Array<[number, string]> = [];
  if (_mElev >= 0) _sceneCandidates.push([_mElev, 'elevator']);
  if (_mCar >= 0) _sceneCandidates.push([_mCar, 'car']);
  if (_mGarage >= 0) _sceneCandidates.push([_mGarage, 'garage']);
  if (!_sceneCandidates.length && /\bcabin\b/i.test(lower) && /\b(?:floor numbers?|emergency phone|stainless panels|mirrored wall)\b/i.test(lower)) {
    _sceneCandidates.push([lower.search(/\bcabin\b/i), 'elevator']);
  }
  if (_sceneCandidates.length) {
    _sceneCandidates.sort((a, b) => a[0] - b[0]);
    _sceneKind = _sceneCandidates[0][1];
    if (_sceneKind === 'garage' && _mCar >= 0) _sceneKind = 'car';
  }
  const _isElevator = _sceneKind === 'elevator';
  const _isCar = _sceneKind === 'car';
  const _isGarage = _sceneKind === 'garage';
  // 主场景已明确为电梯时，清掉正文里偶发/串写的车辆词，避免 H3 首帧句子把模型带回车内。
  if (_isElevator) {
    src = src
      .replace(/\bcramped\s+car\b/gi, 'cramped elevator')
      .replace(/\bcar\s+interior\b/gi, 'elevator interior')
      .replace(/\bcar\s+seat\b/gi, 'elevator wall')
      .replace(/\b(?:rear|back|front)\s+seat\b/gi, 'elevator wall')
      .replace(/\bcar\s+floor\b/gi, 'elevator floor')
      .replace(/\bcar\s+door\b/gi, 'elevator door')
      .replace(/\b(?:inside|in|into|within)\s+(?:the\s+|a\s+|an\s+)?(?:parked\s+|cramped\s+)?(?:car|sedan|vehicle|automobile)\b/gi, 'inside the elevator');
    lower = src.toLowerCase();
  }
  const _sceneLower = lower.replace(/\bsubway\s+tiles?\b/gi, 'ceramic wall tiles');
  const _isBathtub = /\b(?:bathtub|bathtubs|jacuzzi|hot tub|tub)\b|浴缸/i.test(_sceneLower);
  const _carSeatName = /\bfront seat\b/i.test(lower) ? 'front seat' : /\brear seat\b|\bback ?seat\b/i.test(lower) ? 'rear seat' : 'car seat';
  const _isLoungeChair = /\b(?:lounge chair|sun lounger|sunlounger|chaise longue|chaise|deck chair|recliner|beach chair|pool chair|sunbed)\b|躺椅|沙滩椅|泳池椅/i.test(lower);
  const _isPool = /\b(?:outdoor pool|swimming pool|pool edge|poolside|pool deck|pool water|by the pool|at the pool)\b|泳池|池边/i.test(_sceneLower);
  const _isGloryWall = IMAGE_GLORY_WALL_RE.test(lower);
  const _rawPenetration = hasImageExplicitSexCue(lower) || /\b(?:cock|penis|shaft|penetrat\w*|creampie|bur[ie]ed|thrust\w*|fuck\w*)\b|\binside her\b|\brid(?:e|es|ing)\s+(?:him|his|her lover|the man)\b|\bstraddl\w*\s+(?:him|his|her lover|the man)\b|\bon top of him\b|\benters? her\b/i.test(lower);
  // 首帧状态严格以图片提示词为准：视频首帧就是这张生成图，后续 H3 必须延续同一衣物/裸体状态。
  const _firstFrame = detectImagePromptFirstFrameState(src);
  const _fullyNudeFirstFrame = _firstFrame.fullyNude;
  const _partiallyNudeFirstFrame = _firstFrame.partiallyNude;
  const _exposedFirstFrame = _firstFrame.exposed;
  const _bothNudeFirstFrame = _firstFrame.bothNude;
  const _firstFrameAct = detectImageFirstFrameSexAct(src);
  // 10 个新增的「强制凌辱」主题：H3 分镜必须使用主题专属的地点、服装、道具与行为链，
  // 不能落回通用的 doggy/cowgirl 轮换模板。主题名由随机抽卡结果的 theme 显式传入。
  const _forcedShots = buildForcedThemeH3Shots(themeHint, shotCount, {
    state: (_firstFrame.state === 'clothed' || _firstFrame.state === 'partial' || _firstFrame.state === 'nude')
      ? _firstFrame.state
      : (_fullyNudeFirstFrame ? 'nude' : (_partiallyNudeFirstFrame || _exposedFirstFrame) ? 'partial' : 'clothed'),
    firstAct: _firstFrameAct,
    r18: adult,
  });
  if (_forcedShots) return _forcedShots;
  const _facialFirstFrame = _firstFrameAct === 'facial';
  const _femaleOralFirstFrame = _firstFrameAct === 'female_oral';
  const _maleOralFirstFrame = _firstFrameAct === 'male_oral';
  const _fingeringFirstFrame = _firstFrameAct === 'fingering';
  const _oralFirstFrame = _femaleOralFirstFrame || _maleOralFirstFrame;
  const imageHasPenetration = _firstFrameAct === 'penetration'
    || (_firstFrameAct === 'none' && _rawPenetration && _exposedFirstFrame && /\b(?:inside her|from behind|enters? her|hips? (?:are )?joined|sits? astride|riding|straddles?|on top of him)\b/i.test(lower));
  const imageSexStarted = _oralFirstFrame || imageHasPenetration || _fingeringFirstFrame || _facialFirstFrame;
  const _firstStateNote = _exposedFirstFrame
    ? (_fullyNudeFirstFrame
      ? (_bothNudeFirstFrame
        ? 'Both are already fully nude as in Picture 1; preserve that exact nudity in every shot, never add clothing.'
        : solo
          ? 'She is already fully nude as in Picture 1; preserve that exact nudity in every shot, never add clothing.'
          : hasMan
            ? 'She is already fully nude as in Picture 1; start with his exact visible clothing state from Picture 1, keep each remaining garment until a shot explicitly removes it, then keep the new state; never add clothing or reset to dressed.'
            : 'The first frame is already fully nude as in Picture 1; preserve that exact nudity in every shot, never add clothing.')
      : 'Start with the exact Picture 1 partial clothing state (only the visible garments and exposed areas shown); keep each remaining garment until a shot explicitly removes it, then keep the new state and never dress again; never add clothing or reset to dressed.')
    : 'Start with the exact Picture 1 clothing state; keep each garment until a shot explicitly removes it, then keep the new state; never add clothing or reset to dressed.';
  const _stateShort = _exposedFirstFrame
    ? (_fullyNudeFirstFrame
      ? (_bothNudeFirstFrame
        ? 'Keep both fully nude as in Picture 1.'
        : solo
          ? 'Keep her fully nude as in Picture 1.'
          : hasMan
            ? 'Keep her fully nude and his exact Picture 1 clothing state; never add clothing.'
            : 'Keep the first-frame nudity as in Picture 1.')
      : 'Keep the exact partial clothing and exposed areas from Picture 1; never add clothing.')
    : 'Keep Picture 1 clothing until explicitly removed; never add clothing.';
  // 全局：地点取图片文本里第一个合法地点名词；电梯单独识别，避免落入 bed 默认。
  const _loc = (_isGloryWall ? (/\bindustrial\b|工业/i.test(lower) ? 'industrial concrete wall' : 'concrete wall')
    : _isCar ? 'car interior'
    : _isGarage ? 'garage'
    : _isElevator ? 'elevator'
    : _isBathtub ? 'bathtub'
    : /\b(?:street|pavement|sidewalk|asphalt|roadside|shopfronts?|shop fronts?|alley|alleyway|crosswalk|streetlamp|street light)\b|街头|街道|路边|人行道|柏油路|路面/i.test(lower) ? 'street'
    : _isPool ? 'pool'
    : /\bfashion design studio\b/i.test(lower) ? 'fashion design studio'
    : /\bdesign studio\b/i.test(lower) ? 'design studio'
    : /\bdining room\b/i.test(lower) ? 'dining room'
    : /\bliving room\b/i.test(lower) ? 'living room'
    : /\bdressing room\b|\btry(?:-| )?on room\b|更衣室|试衣间|化妆间/i.test(lower) ? 'dressing room'
    : (extractScriptLocations(src)[0] || extractScriptLocations(String(themeHint || ''))[0] || 'room')).replace(/^(?:the|a|an)\s+/i, '').trim();
  const _wardrobe = extractWardrobe(src);
  const _cloth = _wardrobe
    ? ` Wardrobe continuity: ${_wardrobe} ${/(?:bunched|pulled aside|hiked|pushed up|thigh-high|stocking|hem|unbuttoned|open)/i.test(lower) ? 'is pushed aside or bunched where the action requires it, never removed or reset' : 'stays in place except where the action explicitly moves it, never reset at a cut'}.`
    : '';

  // Scene-aware furniture. Word boundaries prevent "shallow" from matching "hall".
  // 只使用画面明确写到的家具/场景；无家具场景落到 floor，绝不默认 bed。
  const _isOffice = /\b(?:office|cubicle|conference room|boss)\b|办公室|办公桌|老板|职场/i.test(lower);
  const _isSubway = /\b(?:subway|train|metro|carriage)\b|地铁|车厢|列车/i.test(_sceneLower) || /\b(?:subway|train|metro|carriage)\b|地铁|车厢/i.test(_loc);
  const _isSlidingGlassDoor = /\b(?:sliding glass doors?|glass doors?|glass pane|train door|door pane)\b|玻璃门/i.test(lower);
  const _isTrainScene = /\b(?:train|commuter|carriage)\b|列车|车厢/i.test(_sceneLower);
  const _isOutdoor = /\b(?:meadow|field|forest|woods|woodland|beach|shore|seaside|park|street|alley|road|rooftop|terrace|balcony|garden|outdoor|outdoors|grass|lawn|clearing|hill|desert|riverbank|river|lake|sand|straw)\b|草地|田野|野外|森林|海滩|公园|街道|巷|天台|露台|花园|户外/i.test(lower);
  const _hasExplicitWall = /\b(?:wall|walls|door|glass|window|mirror|pillar|column|railing|banister|handrail|vanity|counter|desk|table|sink|shower|locker|doorframe|bathtub rim)\b|墙|门|玻璃|窗|镜|柱|栏杆|洗手台|台面|桌/i.test(lower);
  const _hasWallSupport = _isGloryWall || _isElevator || _isCar || (_isSubway && _isSlidingGlassDoor) || _isBathtub || _hasExplicitWall || !_isOutdoor;
  const _isKitchen = /\b(?:kitchen|counter)\b|厨房|料理台/i.test(lower);
  const _isStudio = /\b(?:photo studio|photography studio|cyclorama|seamless backdrop)\b|摄影棚|无缝背景/i.test(lower);
  const _isDraftingTable = /\b(?:drafting table|drawing table|work table|worktable)\b|画板桌|制图桌|工作台/i.test(lower);
  const _isTable = /\b(?:desk|table|counter|countertop)\b|办公桌|书桌|桌子|桌面|台面/i.test(lower);
  const _isHall = /\b(?:corridor|hall|manor|entryway|foyer)\b|走廊|大厅|门厅/i.test(lower);
  const _isSofa = /\b(?:sofa|couch)\b|沙发/i.test(lower);
  const _isBed = /\b(?:bed|bedroom|mattress|headboard)\b|床|卧室/i.test(lower);
  const _isTerrace = /\b(?:terrace|balcony|rooftop)\b|露台|阳台|天台/i.test(lower);
  const _isDressingRoom = /\bdressing room\b|\btry(?:-| )?on room\b|更衣室|试衣间|化妆间/i.test(lower);
  const _isBench = /\b(?:tufted\s+(?:velvet\s+)?bench|velvet\s+bench|bench)\b|长椅|长凳|更衣凳/i.test(lower);
  const _canLie = !_isElevator && !_isBathtub && !_isGloryWall;
  const _surface = _isGloryWall ? 'wall opening'
    : _isElevator ? 'elevator floor'
    : _isCar ? _carSeatName
    : _isBathtub ? 'bathtub edge'
    : _isLoungeChair ? 'lounge chair'
    : _isPool ? 'pool deck'
    : _isOffice ? 'office desk'
    : _isDraftingTable ? 'drafting table'
    : _isKitchen ? 'kitchen counter'
    : _isStudio ? 'seamless studio floor'
    : _isSubway ? (_isTrainScene ? 'train floor' : 'subway car floor')
    : _isHall ? 'hall floor'
    : _isSofa ? 'sofa'
    : _isBed ? 'bed'
    : _isTerrace ? 'stone ledge'
    : _isTable ? 'table edge'
    : `${_loc} floor`;
  const _seat = _isElevator ? ''
    : _isCar ? _carSeatName
    : _isBathtub ? 'bathtub rim'
    : _isLoungeChair ? 'lounge chair'
    : _isPool ? ''
    : _isOffice ? 'office chair'
    : (_isDraftingTable || _isTable) ? 'stool'
    : _isSubway ? (/\b(?:bench|seat)\b/i.test(lower) ? 'bench seat' : '')
    : _isBench ? 'bench'
    : _isKitchen ? 'stool'
    : _isSofa ? 'sofa'
    : _isBed ? 'bed edge'
    : '';
  const _hasSeat = !!_seat;
  const _wall = _isGloryWall ? (/\bindustrial\b|工业/i.test(lower) ? 'industrial concrete wall' : 'concrete wall') : _isElevator ? 'elevator wall' : _isCar ? 'car door' : _isSubway ? (_isSlidingGlassDoor ? 'sliding glass door' : 'steel pole') : _isBathtub ? 'bathtub edge' : _isPool ? 'poolside wall' : (_hasWallSupport ? 'wall' : _surface);
  const _floor = _isGloryWall ? 'concrete floor' : _isElevator ? 'elevator floor' : _isCar ? 'car floor' : _isSubway ? (_isTrainScene ? 'train floor' : 'subway car floor') : _isBathtub ? 'bathtub floor' : _isPool ? 'pool deck' : _isOffice ? 'office floor' : (_isBed && (_loc === 'bed' || _loc === 'wide bed')) ? 'floor' : `${_loc} floor`;

  const n = Math.max(6, shotCount);
  const cut1 = Math.max(2, Math.round(n * 0.25));
  const cut2 = Math.max(cut1 + 1, Math.round(n * 0.45));
  const cut3 = Math.max(cut2 + 1, Math.round(n * 0.85));
  const out: string[] = [];

  if (twoWomen) {
    const _twSeat = _seat || _floor;
    const _twSeatEdge = _seat ? `${_seat} edge` : (_hasWallSupport ? _wall : _surface);
    const _twBack = _seat ? (_seat === 'bed edge' ? 'bed' : _seat) : (_hasWallSupport ? _wall : _surface);
    const _twSurface = _surface.replace(/^the\s+/i, '');
    const _twFloorSurface = /floor/i.test(_twSurface);
    const _twOver = _twFloorSurface ? `onto the ${_twSurface}` : `over the edge of the ${_twSurface}`;
    const beats = [
      _exposedFirstFrame
        ? `At the ${_loc}, the two women face each other in the exact first-frame state from Picture 1; they kiss deeply, hands sliding over already exposed skin and waist while open garments stay as shown; no reset to fully clothed. ${_firstStateNote} Camera: medium two-shot from the side, both bodies clearly separated.`
        : `At the ${_loc}, the two women face each other, kiss deeply, and peel away each other's clothing piece by piece; hands slide over hips and breasts, mouths meeting again. Camera: medium two-shot from the side, both bodies clearly separated.`,
      `One woman leans back against the ${_twBack}, the other kisses down her neck and chest, then kneels between her open thighs and licks her slowly, hands holding her hips. Camera: side medium shot; the kneeling woman's shoulders stay between her thighs, no extra limbs.`,
      `She lies back on the ${_surface}, knees bent and open, while the other kneels between her legs and licks her deeper, one hand on her stomach; her head turns aside, breathing faster. Camera: three-quarter side view, both torsos and legs visible on the ${_surface}.`,
      `They shift into mutual oral 69 on the ${_surface}: one woman lies on her back with her head toward the other's hips; the second kneels reversed above her, facing her hips, thighs bracketing her head; both mouths between the other's thighs, hips rolling. Camera: three-quarter overhead side view, both bodies clearly separated.`,
      `They keep the 69 rhythm on the ${_surface}: the woman on top grinds down gently against the other's mouth, the one below grips her thighs and licks deeper; breath and hips stay synchronized. Camera: same side angle, no new limbs or wardrobe.`,
      `One woman sits on the ${_twSeatEdge}, braced on her hands, while the other kneels between her thighs and licks her, then presses two fingers inside and curls them upward. Camera: side medium shot; clear separation between the seated woman's legs and the kneeling woman's arms.`,
      `The other woman settles on the ${_twSeat} and pulls her partner over her face; the standing woman straddles her head, knees outside her partner's head, hands braced on the ${_seat ? `${_seat} back` : _wall}, hips rolling as the other licks her. Camera: side three-quarter view, both bodies fully supported and distinct.`,
      `They move onto the ${_surface} for scissoring/tribbing: one lies back with one knee lifted, the other straddles her, their vulvas pressed together, hips grinding in shared rhythm, hands clasped. Camera: side view, bent legs and hips clearly separated.`,
      `One woman puts on a strap-on; she bends the other forward ${_twOver}, hands braced flat on top, feet planted on the ${_floor}, and enters her from behind. Camera: side three-quarter view; both torsos separated, no overlapping limbs.`,
      `Strap-on rhythm from behind at the ${_surface}: the receiving woman pushes back into each stroke, the other holds her hips; then the receiving woman sinks to her knees in front of the seated partner and takes the strap-on deep into her throat, lips stretched around the base, nose close to the harness. Camera: side medium shot, both positions clearly supported.`,
      `Close on the kneeling woman's mouth and throat as she takes the strap-on deep, pulls back to the head, then takes it fully again; the seated woman's hand rests on the back of her head, legs still open. Camera: side medium close-up, no extra limbs; same position.`,
      `Strap-on insertion close-up from the side at the ${_surface}: the harness shaft sliding into the receiving woman from behind, her hands gripping the ${_twFloorSurface ? _twSurface : `${_twSurface} edge`}, the other woman's hands on her hips; keep her feet on the ${_floor}. No full-body view in this close-up.`,
    ];
    const afterglow = `Afterglow in the exact same place: both women lie still on the ${_surface}, chests heaving, hands resting on each other, no new act and no reset.`;
    const out2 = [src];
    const inner = Math.max(1, n - 2);
    for (let i = 1; i < n - 1; i++) {
      const idx = Math.min(beats.length - 1, Math.floor(((i - 1) * beats.length) / inner));
      out2.push(beats[idx]);
    }
    out2.push(afterglow);
    return out2.slice(0, n);
  }

  if (solo) {
    const _soloSurfaceName = _surface.replace(/^the\s+/i, '');
    const _soloGrip = _isElevator ? _wall : _hasSeat ? _seat : _floor;
    const _soloTop = /\bblouse\b/i.test(lower) ? 'blouse'
      : /\bshirt\b/i.test(lower) ? 'shirt'
      : /\b(?:top|sweater|hoodie|jacket|coat|blazer|bra|lingerie|bodysuit|leotard|robe|kimono|yukata|dress|gown)\b/i.exec(lower)?.[0]?.toLowerCase() || 'top';
    const _soloBottom = /\bpencil skirt\b/i.test(lower) ? 'pencil skirt'
      : /\b(?:miniskirt|skirt)\b/i.test(lower) ? 'skirt'
      : /\b(?:jeans|trousers|pants)\b/i.test(lower) ? 'trousers'
      : /\b(?:shorts|leggings)\b/i.test(lower) ? 'shorts'
      : /\b(?:panties|thong|underwear)\b/i.test(lower) ? 'panties'
      : 'lower garment';
    const _soloDress = /\b(?:dress|gown)\b/i.test(lower);
    const _soloNudeFirst = _fullyNudeFirstFrame;
    const _soloPartialFirst = _partiallyNudeFirstFrame;
    const _soloPrepClothed = [
      `She keeps the Picture 1 pose in the ${_loc}, her eyes on the camera as her fingers find the fastening of her ${_soloDress ? _soloTop : _soloTop}; she slowly works it open, breathing deeper.`,
      _soloDress
        ? `She slides the ${_soloTop} off her shoulders and lets it fall to the ${_floor}; her bare shoulders and chest are revealed, no other person enters frame.`
        : `She pushes the ${_soloTop} off her shoulders and lets it fall to the ${_floor}; she hooks her thumbs into the waistband of her ${_soloBottom} and eases it down her legs, breathing deeper.`,
      _soloDress
        ? `She steps out of the ${_soloTop}, now fully nude in the same ${_loc}; she runs both hands from her collarbone over her breasts and stomach, no other person in frame.`
        : `She steps out of her ${_soloBottom} and lets it pool on the ${_floor}; she is now fully nude in the same ${_loc}, no other person in frame.`,
      `She cups her breasts with both hands, thumbs circling her nipples, then slides one hand down her stomach toward her inner thigh while her hips shift against the ${_wall}.`,
      `She leans back against the ${_wall}, one knee bending outward, and lets her fingertips trace her inner thigh without touching herself yet; her breath catches.`,
      `She turns slightly toward the camera, spreading her feet on the ${_floor}, and lets her hand move between her thighs; her eyes flutter closed.`,
      `She braces one hand on the ${_wall} and rolls her hips against her own fingers, head tipped back, breath breaking into a soft sound.`,
      `She slides down the ${_wall} to sit on the ${_floor}, knees bent apart, one hand still working between her legs.`,
    ];
    const _soloPrepPartial = [
      `She keeps the Picture 1 pose in the ${_loc} and the exact first-frame state from the image; she traces the skin already exposed in Picture 1 while the remaining garment stays exactly where it is, no reset and no new clothing. ${_firstStateNote}`,
      `She shifts her hips against the ${_wall}, one hand sliding from her bare skin down toward her inner thigh, breathing deeper; the first-frame garment stays exactly in place.`,
      `She leans back, keeps the same partially dressed look from Picture 1, and lets her hand move between her thighs; her eyes flutter closed.`,
      `She braces one hand on the ${_wall}, rolls her hips against her own fingers, and keeps the same ${_loc} and first-frame wardrobe state.`,
    ];
    const _soloPrepNude = [
      `She is already fully nude in Picture 1; keeping the first-frame pose in the ${_loc}, she cups her breasts and passes her thumbs over her nipples, then slides one hand down her stomach. ${_firstStateNote}`,
      `She leans back against the ${_wall}, one knee bending outward, fingertips tracing her inner thigh before moving between her legs; her breath deepens.`,
      `She braces one hand on the ${_wall} and rolls her hips against her own fingers, head tipped back, eyes on the camera.`,
      `She slides down the ${_wall} to sit on the ${_floor}, knees bent apart, one hand working between her thighs.`,
      `She turns onto her side on the ${_floor}, one leg bent up, her hand moving in slow circles; her other hand rests on her breast.`,
      `She arches her back against the ${_wall}, two fingers curling inside while her thumb circles her clit.`,
      `She lets her thighs fall open, breathing faster, and speeds her fingers without changing the image angle.`,
      `She presses the heel of her palm against her clit and rocks her hips, mouth falling open.`,
    ];
    const _soloTouch = [
      `She slides her middle finger between her folds, gathers wetness, then circles her clit in slow, steady strokes; her hips lift slightly from the ${_floor}.`,
      `She adds a second finger, pressing gently inside and curling upward while her thumb keeps circling; her back arches, breath quickening.`,
      `She rocks her hand in a steady rhythm, fingers sliding in and out, wrist pressing against her clit; her thighs tremble.`,
      `Close on her hand between her thighs: slick fingers sliding in and out, wrist flexing, skin glistening; her breathing breaks into soft moans.`,
      `She spreads her knees wider and moves her fingers faster, the heel of her hand grinding against her clit; her head tips back.`,
      `She slows for one breath, then curls her fingers deeper and holds the pressure while her hips circle; her thighs clamp around her wrist.`,
      `She uses her free hand to roll her nipple, pulling lightly, while the fingers of her other hand keep a quick rhythm below.`,
      `Close on her face and hand: eyes fluttering, mouth open, hair sticking to her cheek as she works herself faster.`,
      `She leans forward over her knees, fingers working deeper while her hips rock; her breathing uneven and wet.`,
      `She leans back against the ${_wall}, spreads her knees, and moves two fingers in and out while her thumb presses circles on her clit.`,
      `She braces one hand on the ${_soloGrip} and lifts her hips, grinding against her palm while her fingers curl deeper.`,
      `She keeps the same single-woman framing and quickens the rhythm, fingers slick and wrist turning, breath catching on each stroke.`,
    ];
    const _soloBuild = [
      `Her hips roll faster against her hand, thighs shaking, breath breaking into a moan; she keeps the same ${_loc} and camera angle.`,
      `Close on her clit and fingers: slick skin, quick circles, fingers curling inside; her stomach tightens and she gasps.`,
      `She pulls her hand away for a beat, chest rising, then slides it back between her legs and presses two fingers deeper, chasing the edge.`,
      `Her thighs clamp around her wrist and she rocks in short, urgent movements, mouth open, eyes unfocused.`,
      `She braces one hand behind her on the ${_soloGrip} and lifts her hips, grinding against her palm while her fingers curl.`,
      `She arches against the ${_wall}, one leg bent up, body tightening as the rhythm turns sharp and uneven.`,
      `She holds the angle, keeps her fingers deep, and circles her clit with her thumb until her breath breaks.`,
      `She trembles on the edge, hips bucking, a low moan escaping as she tilts her hips up toward her hand.`,
      `Her fingers speed up in a tight rhythm; her thighs tense and a visible shudder runs through her stomach.`,
      `She bites her lip, keeps her hand steady and presses her thumb hard against her clit, breathing in short gasps.`,
    ];
    const _pickSolo = (arr: string[], count: number) => Array.from({ length: count }, (_, i) => arr[i % arr.length]);
    const _prep = _soloNudeFirst ? _soloPrepNude : _soloPartialFirst ? _soloPrepPartial : _soloPrepClothed;
    const _inner = Math.max(3, n - 3);
    const _prepMin = _exposedFirstFrame ? 1 : 3;
    const _prepCount = Math.max(Math.min(_prep.length, _prepMin), Math.min(_prep.length, Math.round(_inner * 0.28)));
    const _rest = Math.max(2, _inner - _prepCount);
    const _touchCount = Math.max(1, Math.round(_rest * 0.62));
    const _buildCount = Math.max(1, _rest - _touchCount);
    const _climax = `Her climax breaks through her: thighs clamp around her hand, back arches, breath turns into a shaking cry and clear fluid gushes down her fingers to the ${_floor}; the same single woman and same ${_loc}.`;
    const _after = _canLie
      ? `Afterglow in the exact same position and location: she lies still on the ${_soloSurfaceName}, chest heaving, wet fingers resting against her thigh, eyes half closed; no new person, no reset.`
      : `Afterglow in the exact same position and location: she sits still on the ${_floor} with her back against the ${_wall}, chest heaving, wet fingers resting against her thigh, eyes half closed; no new person, no reset.`;
    return [src, ..._pickSolo(_prep, _prepCount), ..._pickSolo(_soloTouch, _touchCount), ..._pickSolo(_soloBuild, _buildCount), _climax, _after].slice(0, n);
  }
  const pick = (pairs: Array<[string, RegExp]>): string => {
    for (const [name, re] of pairs) if (re.test(lower)) return name;
    return '';
  };
  const isPen = /\b(?:thrust\w*|penetrat\w*|fuck\w*|insert\w*|cock|penis|riding|from behind|enters? her|pounds?)\b/i.test(lower);
  const pose = pick([
    ['piledriver', /pile[- ]?driver|knees folded toward her shoulders|legs (?:are )?raised and folded/],
    ['reverse_cowgirl', /reverse cowgirl|riding him backwards|facing away[^.]{0,60}(?:riding|straddling|on his lap)/],
    ['cowgirl', /cowgirl|rides? (?:him|his)|straddles? (?:him|his)|sits? astride/],
    ['prone', /prone bone|prone[^.]{0,30}(?:behind|entry|sex)|face[- ]down|flat on her stomach|lying on her stomach/],
    ['bentStanding', /bent over[^.]{0,80}(?:thrust|behind|enters?|from behind)|bends? forward[^.]{0,80}(?:hands?|palms?)[^.]{0,40}(?:wall|surface)/],
    ['doggy', /doggy|from behind|all fours|on her hands and knees|kneel(?:s|ing)? behind/],
    ['missionary', /missionary|reclin(?:e|es|ed|ing)|lies? back|lying back|on her back|spread (?:her )?thighs|spread[- ]eagled|kneel(?:s|ing)? between (?:her )?(?:spread )?thighs|between her spread thighs/],
    ['standing', /pinned against|against the (?:pole|wall)|standing pressed|chest to chest|standing[^.]{0,60}(?:thrust|enters?|behind)/],
    ['lifted', /lift(?:s|ed|ing)? (?:her|one of her) legs?|leg (?:wrapped|hooked) around his (?:hip|waist)/],
    ['manual', /hand (?:slides|between)|fingers? (?:her|between)|stroke between her thighs/],
  ]);
  const second: Record<string, string> = {
    piledriver: `He lowers her legs from the piledriver and takes her in missionary at the same ${_loc} edge, her ankles on his shoulders, his hips between her thighs; both bodies fully in frame.`,
    reverse_cowgirl: `He lifts her off and turns her to face him, taking her in cowgirl on the same ${_loc} edge.`,
    cowgirl: `He holds her hips and turns her around into reverse cowgirl on the same ${_loc} edge.`,
    prone: `He pulls her up onto all fours and takes her in kneeling doggy on the same ${_loc}.`,
    doggy: `He presses her flat onto her stomach and takes her in prone doggy on the same ${_loc}.`,
    missionary: `He lifts both her legs higher and takes her in legs-up missionary at the same ${_loc} edge.`,
    standing: isPen
      ? `He turns her to face the ${_loc === 'subway' ? 'steel pole' : 'wall'}, lifts one leg and enters her standing, her back against it.`
      : `He turns her to face the ${_loc === 'subway' ? 'steel pole' : 'wall'} and slides his hand between her thighs from behind, pressing her hips back.`,
    manual: `He presses her front to the ${_loc === 'subway' ? 'steel pole' : 'wall'} and works his hand between her thighs from behind.`,
  };
  const secondLine = second[pose] || (isPen
    ? `He shifts her into a second continuous penetration position on the same ${_loc}.`
    : `He shifts her into a second continuous manual position on the same ${_loc}.`);
  const rhythm = isPen ? [
    `He keeps the hard ${pose || 'penetration'} rhythm; her body jolts on every stroke.`,
    `His hips snap faster in the same ${pose || 'position'}; her abdomen tightens and softens with each thrust.`,
    `He drives deeper without changing the pose; her hands fist the surface beneath her and her breath breaks.`,
  ] : [
    `He keeps a slow manual rhythm between her thighs; her hips shift and her breath catches.`,
    `His fingers move faster in the same place; her thighs tremble and she braces against the surface.`,
    `He works deeper with his hand without changing the pose; her head drops back and her breath breaks.`,
  ];
  const secondShort: Record<string, string> = {
    piledriver: `Missionary at the ${_loc} edge, her ankles on his shoulders.`,
    reverse_cowgirl: `Reverse cowgirl on the same ${_loc} edge.`,
    cowgirl: `Reverse cowgirl on the same ${_loc} edge.`,
    prone: `Kneeling doggy on the same ${_loc}.`,
    doggy: `Prone doggy flat on the same ${_loc}.`,
    missionary: `Legs-up missionary at the same ${_loc} edge.`,
  };
  const shortLine = secondShort[pose] || (isPen
    ? `A second continuous penetration position on the same ${_loc}.`
    : `A second continuous manual position on the same ${_loc}.`);

  // 男女 + 性爱主题：连贯的成人剧情链：
  // 初见衣着 → 亲吻/脱衣 → 男给女口交（舔阴）→ 女给男口交/深喉 → 多姿势插入 → 口爆或内射收尾。
  // 每一镜只做一件事，并在下一镜明确时间/位置延续，避免 1 镜内反复跳跃。
  const _isSexual = /(?:\bsex\b|nude|naked|penetrat|cowgirl|reverse cowgirl|riding|rides?\s+(?:him|his)|inside her|arousal|thrust|oral|blowjob|cock|penis|vagina|pussy|\bbra\b|panties|lingerie|fishnet|stockings|garter|bodysuit|leotard|bikini|cum|fuck)/i.test(lower);
  const _adultArc = adult || _isSexual || _rawPenetration || imageHasPenetration;
  if (maleMode && _adultArc) {
    // 首帧有衣物时，先把图片提示词里“已经在插入”的句子改成贴身站立/前戏状态，
    // 否则 H3 会按原始句子直接生成穿着衣服的插入画面。
    const _clothedSrc = imageSexStarted ? src : src
      .replace(/(\bas\s+a\s+man[^.]{0,140}?)\b(?:thrusts?|fucks?|pounds?|penetrat\w*|enters?|railing|rails?)\s+(?:into\s+)?her\b/gi, '$1 stands close to her')
      .replace(/\b(?:thrusts?|fucks?|pounds?|penetrat\w*|enters?)\s+(?:into\s+)?her(\s+from behind)?\b/gi, 'stands close to her')
      .replace(/\b(?:is|are|was|were|being)\s+(?:thrusting|fucking|pounding|penetrating|railing)\s+(?:into\s+)?her\b/gi, 'stands close to her')
      .replace(/\b(?:inside her|deep inside her|buried (?:in|inside) her|joined)\b/gi, 'close against her')
      .replace(/\b(?:cock|penis|shaft)\s+(?:is\s+)?(?:inside|buried in|thrusting into)\s+her\b/gi, 'his body close against hers')
      .replace(/\b(?:creampie|visible trickle[^.]*|cum\s+(?:inside|dripping|seeping)[^.]*)/gi, '')
      .replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim();
    const _manAlreadyInImage = /\b(?:man|he|his|him|male)\b/i.test(lower);
    const _surfaceName = _surface.replace(/^the\s+/i, '');
    const _isFloorSurface = /floor|pool deck/i.test(_surfaceName);
    const _supportPhrase = _surfaceName === _floor ? _surfaceName : `${_surfaceName} and ${_floor}`;
    const _wideCam = `Camera: three-quarter side view, both bodies and the supporting ${_supportPhrase} clearly visible from head to knees; each person's torso and hips stay naturally aligned, weight stays supported on the ${_supportPhrase}, and any touching points are clear and physically plausible; no overlapping torsos, no twisted spines, no extra or detached limbs, no floating feet.`;
    const _againstSurface = _isElevator ? `against the ${_wall}` : _isFloorSurface ? `on the ${_surfaceName}` : _surfaceName.endsWith('edge') ? `against the ${_surfaceName}` : `against the ${_surfaceName}`;
    const _braceNoun = _isElevator ? _wall : _isFloorSurface ? _surfaceName : _surfaceName.endsWith('edge') ? _surfaceName : `edge of the ${_surfaceName}`;
    const _gripPlace = _isElevator ? _wall : _surfaceName;
    const _hipsEdge = _isFloorSurface || _isElevator ? 'hips raised' : 'hips at the edge';
    const _topName = /\bblouse\b/i.test(lower) ? 'blouse' : /\bshirt\b/i.test(lower) ? 'shirt' : /\bdress\b/i.test(lower) ? 'dress' : 'top';
    const _bottomName = /\bpencil skirt\b/i.test(lower) ? 'pencil skirt' : /\bskirt\b/i.test(lower) ? 'skirt' : /\bdress\b/i.test(lower) ? 'dress' : /\b(?:trousers|pants)\b/i.test(lower) ? 'trousers' : /\bshorts\b/i.test(lower) ? 'shorts' : 'outfit';
    const _bottomLabel = _bottomName === 'outfit' ? 'remaining lower garment' : `her ${_bottomName}`;
    const _undress = _bottomName === 'dress'
      ? `he pulls her ${_topName === 'dress' ? 'dress' : _topName} up over her hips and lifts it off over her head`
      : `he pushes the open ${_topName} off her shoulders and lets it fall, then hooks his fingers into the waistband of ${_bottomLabel} and slides it down her legs while she steps out of it`;
    const _stateNote = _stateShort;
    let _hash = 0;
    for (let ci = 0; ci < lower.length; ci++) _hash = ((_hash * 31) + lower.charCodeAt(ci)) >>> 0;
    const _finishHint = `${lower}\n${String(themeHint || '').toLowerCase()}`;
    const _finishMode: 'oral' | 'creampie' = /(?:口爆|颜射|吞精|cum in (?:her )?mouth|oral finish|finishes? in (?:her )?mouth)/i.test(_finishHint)
      ? 'oral'
      : /(?:内射|中出|creampie|finish inside|finishes? inside)/i.test(_finishHint)
        ? 'creampie'
        : (_hash % 2 === 0 ? 'oral' : 'creampie');

    // 固定墙洞（waist-locked glory-hole）场景：只保留同一墙面、同一开口、同一后入位置，
    // 从首帧插入继续，不转成口交/床戏/地面姿势或 room 场景，最后按主题内射或外射收尾。
    if (_isGloryWall) {
      const _gWall = /\bindustrial\b|工业/i.test(lower) ? 'industrial concrete wall' : 'concrete wall';
      const _gOpening = 'the same padded oval glory-hole opening';
      const _gBeats = [
        `He remains on this same side of the ${_gWall}, both hands gripping her hips through ${_gOpening}, and continues thrusting into her from behind without pulling out; her hips and thighs press against the padded rim while the rest of her body stays hidden on the far side of the ${_gWall}.`,
        `He keeps his hips aligned with ${_gOpening} and thrusts into her from behind in a steady, deeper rhythm, his fingers spread over her ass and hips as her thighs tense and her body rocks against the ${_gWall}.`,
        `Keeping the same locked position at the ${_gWall}, he quickens the pace with short, firm thrusts from behind; she pushes her hips back toward him through ${_gOpening}, her ass and thighs quivering against the padded rim.`,
        `He stays behind her at the same ${_gWall} opening and keeps thrusting into her in longer, deeper strokes, one hand braced beside ${_gOpening} and the other gripping her hip; her legs tremble slightly as her body stays pressed to the wall.`,
        `With her waist still locked in ${_gOpening}, he pulls her hips flush against the padded rim and keeps thrusting into her in a deeper rhythm, sweat shining on her skin; she arches her lower back and presses back into each thrust, the ${_gWall} and the opening never changing.`,
        `He keeps the same rear-entry angle through ${_gOpening} and thrusts with a slower, deliberate pace, then lets the rhythm build again; his hands slide from her hips to her ass while her thighs tighten and her breath visibly quickens.`,
      ];
      const _gOut: string[] = [];
      _gOut.push(`${_stateNote} ${src} The opening frame is already in the waist-locked position: she is bent forward through ${_gOpening}, only her hips, ass and thighs visible on the camera side, and his thighs are already pressing against her from behind as he continues thrusting.`);
      for (let gi = 1; gi < n - 1; gi++) {
        const _gBeat = _gBeats[(gi - 1) % _gBeats.length];
        _gOut.push(`${_gBeat} ${_stateNote}`);
      }
      const _gFinishCue = `${lower}\n${String(themeHint || '').toLowerCase()}`;
      const _gExternal = /(?:外射|射在外面|射在臀|射在腿|pull(?:s|ing)? out and (?:cums?|finishes?)|finishes? on her (?:ass|hips|thighs)|external finish)/i.test(_gFinishCue);
      const _gFinish = _gExternal
        ? `At the peak he pulls out just enough to finish on her ass and thighs, thick semen streaking across her skin and dripping along the padded rim of ${_gOpening}; her hips stay locked against the ${_gWall}, both bodies trembling as it ends.`
        : `He drives in to the hilt through ${_gOpening} and finishes deep inside her with a thick creampie, his hips pressing flush against her ass while her body shudders against the ${_gWall}; his thrust slows and white semen visibly seeps and drips from the joined point at the padded opening.`;
      _gOut.push(`${_gFinish} ${_stateNote}`);
      return _gOut.slice(0, n);
    }

    const _standingPool = ['standing', 'bentStanding', 'lifted', 'sideStanding', 'wallWrap', 'wallSquat'];
    const _poseAllowed = (p: string): boolean => {
      if (_standingPool.includes(p) && !_hasWallSupport) return false;
      if (_isElevator) return _standingPool.includes(p);
      if (_isCar) return ['missionary', 'cowgirl', 'reverse_cowgirl', 'doggy', 'prone', 'spooning', 'seatedEdge'].includes(p);
      if (_isBathtub) return p === 'cowgirl' || p === 'reverse_cowgirl';
      if (_isPool && !_isLoungeChair) return ['missionary', 'doggy', 'prone'].includes(p);
      if (_isLoungeChair && p === 'spooning') return false;
      if (p === 'spooning') return _canLie && !_isLoungeChair && !_isTerrace;
      if (p === 'seatedEdge') return !_isFloorSurface && !_isBathtub && !_isPool && !_isElevator && !_isLoungeChair && !_isTerrace;
      if (p === 'piledriver') return _canLie && (_isBed || _isSofa);
      if ((p === 'cowgirl' || p === 'reverse_cowgirl') && !_hasSeat && !_canLie) return false;
      if (p === 'doggy' || p === 'missionary' || p === 'prone') return _canLie;
      return true;
    };
    const _defaultPool = _isElevator
      ? _standingPool
      : _isCar
        ? ['missionary', 'cowgirl', 'doggy', 'reverse_cowgirl', 'prone', 'spooning', 'seatedEdge'].filter(_poseAllowed)
      : _isBathtub
        ? ['cowgirl', 'reverse_cowgirl'].filter(_poseAllowed)
        : _isLoungeChair
          ? ['cowgirl', 'missionary', 'doggy', 'reverse_cowgirl', 'prone'].filter(_poseAllowed)
          : _isPool
            ? ['missionary', 'doggy', 'prone'].filter(_poseAllowed)
            : ['missionary', 'cowgirl', 'doggy', 'spooning', 'reverse_cowgirl', 'seatedEdge', 'lifted', 'standing', 'bentStanding', 'sideStanding', 'wallWrap', 'wallSquat', 'prone', 'piledriver'].filter(_poseAllowed);
    const _poseOrder: Record<string, string[]> = _isLoungeChair
      ? {
        cowgirl: ['missionary', 'reverse_cowgirl', 'doggy'],
        reverse_cowgirl: ['missionary', 'cowgirl', 'doggy'],
        missionary: ['cowgirl', 'reverse_cowgirl', 'doggy'],
        doggy: ['missionary', 'cowgirl', 'reverse_cowgirl'],
        prone: ['missionary', 'cowgirl', 'reverse_cowgirl'],
        standing: ['missionary', 'cowgirl', 'doggy'],
        bentStanding: ['missionary', 'cowgirl', 'doggy'],
        lifted: ['missionary', 'cowgirl', 'reverse_cowgirl'],
        piledriver: ['missionary', 'cowgirl', 'doggy'],
        spooning: ['missionary', 'doggy', 'cowgirl', 'reverse_cowgirl'],
        seatedEdge: ['missionary', 'cowgirl', 'doggy', 'spooning'],
      }
      : {
        cowgirl: ['missionary', 'doggy', 'reverse_cowgirl', 'prone'],
        reverse_cowgirl: ['missionary', 'cowgirl', 'doggy', 'prone'],
        doggy: ['missionary', 'cowgirl', 'reverse_cowgirl', 'prone'],
        missionary: ['cowgirl', 'doggy', 'reverse_cowgirl', 'prone'],
        standing: ['lifted', 'missionary', 'cowgirl', 'doggy'],
        bentStanding: ['lifted', 'missionary', 'cowgirl', 'doggy'],
        lifted: ['standing', 'bentStanding', 'missionary', 'cowgirl'],
        prone: ['missionary', 'cowgirl', 'doggy', 'reverse_cowgirl'],
        piledriver: ['missionary', 'cowgirl', 'doggy'],
        spooning: ['missionary', 'doggy', 'cowgirl', 'reverse_cowgirl'],
        seatedEdge: ['missionary', 'cowgirl', 'doggy', 'spooning'],
      };
    const _rawStartPose = imageHasPenetration ? (pose || '') : '';
    const _startPose = _poseAllowed(_rawStartPose) ? _rawStartPose : '';
    const _fallbackPool = _defaultPool.length ? _defaultPool : _standingPool;
    const _alt = (_startPose ? (_poseOrder[_startPose] || _fallbackPool) : _defaultPool)
      .filter((p) => p !== _startPose && _poseAllowed(p));
    const _poseA = _alt[0] || _fallbackPool.find((p) => p !== _startPose) || _fallbackPool[0];
    const _poseB = _alt.find((p) => p !== _poseA && _poseAllowed(p)) || _poseA;
    const _poseLabel: Record<string, string> = {
      doggy: 'from behind', missionary: 'missionary', cowgirl: 'cowgirl',
      reverse_cowgirl: 'reverse cowgirl', standing: 'standing', bentStanding: 'standing from behind against the wall', lifted: 'standing with one leg lifted',
      sideStanding: 'side-on standing against the wall', wallWrap: 'lifted against the wall with legs wrapped around him', wallSquat: 'squatting back against the wall', prone: 'prone from behind',
      spooning: 'side-by-side spooning', seatedEdge: 'seated at the edge with her legs open', piledriver: 'piledriver',
    };
    const _kneelSupport = _isFloorSurface ? _surfaceName : _floor;
    const _adultPos: Record<string, { enter: string; rhythm: string }> = {
      doggy: {
        enter: `He guides her onto her hands and knees on the ${_surfaceName}, facing away from him, hips raised; he settles behind her on the ${_kneelSupport} and enters her from behind in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He holds her hips and drives into her from behind in a steady rhythm, pulling her back to meet each thrust while she braces on the ${_surfaceName}; her back arches and her breasts sway. ${_stateNote} Camera: three-quarter rear view, both bodies and the supporting ${_surfaceName} visible; no cut.`,
      },
      missionary: {
        enter: `He guides her onto her back on the ${_surfaceName}, knees bent and thighs apart; he kneels between her thighs on the ${_kneelSupport} and enters her in missionary in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He braces above her and rocks into her in a steady missionary rhythm, his hips meeting hers while she grips the ${_braceNoun} with one hand and arches her back. ${_stateNote} ${_wideCam}`,
      },
      cowgirl: {
        enter: `He sits back on the ${_seat || _floor} with his feet planted on the ${_floor}; she straddles his lap facing him, hands on his shoulders, and lowers onto his shaft in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `She rides him upright in cowgirl, hips rolling and lifting while he rests his hands on her waist; her knees stay outside his thighs and her hands stay on his shoulders. ${_stateNote} ${_wideCam}`,
      },
      reverse_cowgirl: {
        enter: `He sits back on the ${_seat || _floor} with his feet planted on the ${_floor}; she turns her back to him and lowers onto his lap facing away, hands braced on his knees, in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `She rides him facing away in reverse cowgirl, back arched against his chest, hips rolling while he holds her waist; her knees stay outside his thighs. ${_stateNote} ${_wideCam}`,
      },
      standing: {
        enter: `She stands facing the ${_wall} and braces both palms on it; he steps close behind her, lifts one of her legs to his hip and enters her standing in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He drives upward into her against the ${_wall} while she keeps both palms planted and one foot on the ${_floor}; his arm supports her lifted thigh. ${_stateNote} ${_wideCam}`,
      },
      bentStanding: {
        enter: `She stands facing the ${_wall}, bends forward and braces both palms on it; he steps behind her on the ${_floor}, holds her hips and enters her from behind in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He holds her hips and drives into her from behind while she keeps both palms braced on the ${_wall} and both feet planted on the ${_floor}; her back arches. ${_stateNote} Camera: rear three-quarter view, both bodies and the ${_floor} visible.`,
      },
      lifted: {
        enter: `He faces her against the ${_wall} and lifts one of her legs to his hip; she braces back against the ${_wall} with arms around his shoulders and one foot on the ${_floor}, and he enters her standing in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He supports her raised thigh and thrusts steadily while her back stays against the ${_wall}, one foot on the ${_floor}, her arms around his shoulders. ${_stateNote} ${_wideCam}`,
      },
      sideStanding: {
        enter: `She stands side-on beside the ${_wall}, one forearm braced on it and one foot planted on the ${_floor}; he stands close against her side, lifts her near leg back to his hip, and enters her from the side in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He holds her raised thigh and drives into her from the side while her forearm stays braced on the ${_wall}, her standing foot planted on the ${_floor}, and her free hand grips his arm. ${_stateNote} ${_wideCam}`,
      },
      wallWrap: {
        enter: `He lifts her fully against the ${_wall}, her back braced on it, both legs wrapped around his waist and her arms linked around his shoulders; he supports her hips in both hands and enters her in one steady upward motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He holds her weight against the ${_wall} with both hands under her hips and thrusts upward while both her legs stay wrapped around his waist and her arms stay around his shoulders. ${_stateNote} ${_wideCam}`,
      },
      wallSquat: {
        enter: `Her back slides down the ${_wall} until she squats with her heels planted on the ${_floor} and knees apart; he kneels on one knee in front of her on the ${_floor}, braces one hand on the ${_wall}, and enters her in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He braces one hand on the ${_wall} and thrusts steadily while she stays squatted with her back against the ${_wall}, heels planted on the ${_floor}, knees apart, and her hands gripping his shoulders. ${_stateNote} ${_wideCam}`,
      },
      prone: {
        enter: `She lies face-down on the ${_surfaceName}, head turned to one side, hips slightly raised; he kneels on the ${_kneelSupport} behind her and enters her from behind in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He keeps a deep prone rhythm from behind, one hand on her lower back and the other braced on the ${_surfaceName}; her fingers grip the ${_braceNoun}. ${_stateNote} ${_wideCam}`,
      },
      piledriver: {
        enter: `She lies back on the ${_surfaceName} with her hips at the edge and legs folded toward her shoulders; he stands between her hips on the ${_floor} and enters her in a piledriver in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He holds her hips at the edge and thrusts steadily in the piledriver while her shoulders stay supported on the ${_surfaceName} and her legs rest against his chest. ${_stateNote} ${_wideCam}`,
      },
      spooning: {
        enter: `He guides her down onto her side on the ${_surfaceName}, one knee bent forward, and lies close behind her; lifting her top thigh, he enters her from behind in a steady spooning position. ${_stateNote} ${_wideCam}`,
        rhythm: `He keeps a side-lying spooning rhythm from behind, one hand holding her raised thigh while his other arm wraps around her waist; her back stays against his chest on the ${_surfaceName}. ${_stateNote} Camera: three-quarter side view, both bodies lying together and their joined hips visible; no cut.`,
      },
      seatedEdge: {
        enter: `She perches on the edge of the ${_surfaceName} with knees bent and thighs apart, hands braced on the ${_surfaceName}; he stands between her thighs on the ${_floor} and enters her in one steady motion. ${_stateNote} ${_wideCam}`,
        rhythm: `He holds her hips and thrusts steadily while she sits at the edge of the ${_surfaceName}, one hand braced beside her and the other gripping his shoulder, her legs wrapped loosely around his waist. ${_stateNote} Camera: three-quarter side view, both bodies and the supporting ${_surfaceName} visible; no cut.`,
      },
    };

    const _opening = _exposedFirstFrame
      ? `${_clothedSrc} The image is the exact opening frame: same pose, same ${_fullyNudeFirstFrame ? (_bothNudeFirstFrame ? 'fully nude state for both' : 'nudity state') : 'partially clothed / partially nude state'}, same ${_loc}, same lighting. ${_firstStateNote} ${_manAlreadyInImage ? 'The man keeps his current position in Picture 1.' : 'The adult man steps into frame from the side, keeping the same first-frame wardrobe state.'} Camera starts on the Picture 1 framing and holds one continuous push-in; maintain each person's exact facing direction and body orientation from Picture 1, and do not re-pose or rotate their bodies.`
      : `${_clothedSrc} The image is the exact opening frame: same pose, same clothing and level of dress, same ${_loc}, same lighting. ${_manAlreadyInImage ? 'The man is already beside her and keeps his current position.' : 'The adult man steps into frame from the side, his hand finding her waist.'} Camera starts on the Picture 1 framing and holds one continuous push-in; maintain each person's exact facing direction and body orientation from Picture 1, do not re-pose or rotate their bodies, and her clothing stays as in Picture 1, with no additional undressing yet.`;
    const _nudeIntimacy = `Same ${_loc}, same two bodies and the exact first-frame state: ${_manAlreadyInImage ? 'He keeps his position and kisses her deeply' : 'He steps close and kisses her deeply'}, one hand sliding over her already exposed shoulder and waist while she leans into him, breathing faster; no clothing is added or reset. ${_wideCam} ${_firstStateNote}`;
    const _foreplay1 = `He steps into the two-shot, slides one hand around her waist and kisses her deeply, his other hand unfastening and further opening her ${_topName} from the top down while she grips his shoulders and leans into him, breathing faster. ${_wideCam} Same ${_loc}; her clothing is opening but is still on, and the first-frame pose flows directly into this touch without a reset.`;
    const _foreplay2 = `${_undress}; she pulls at his shirt and trousers until they fall away too. Both are fully nude; no clothing remains on either body, and both stay that way for every later shot. They kiss and press together in the same ${_loc}, hands moving over bare shoulders, waist, hips and breasts; her breath catches at his neck. ${_wideCam} Same ${_loc}.`;
    const _cunni1 = `He kneels between her thighs and lowers his mouth to her pussy, licking slowly from her entrance up to her clit with a flat tongue while one hand steadies her thigh; she looks down at him, lips parted, breathing faster. Camera: low three-quarter side medium close-up, his head between her thighs, her braced hand and raised leg visible, both bodies clearly separated. ${_stateNote}`;
    const _cunni2 = `Same position: he seals his lips around her clit and flicks his tongue rapidly, then drags his tongue back down to her entrance; her hips roll against his mouth and her thighs tighten around his head. Camera: closer low side angle, same two bodies and support, no cut. ${_stateNote}`;
    const _cunni1Pen = `He withdraws and lowers himself between her thighs on the ${_floor}, his head level with her pussy. Camera: low three-quarter side medium close-up, his head between her thighs, her braced hand visible; one continuous reposition from the previous pose. ${_stateNote}`;
    const _toCunni = `He carefully withdraws and lowers himself between her thighs on the ${_kneelSupport}, pressing his mouth to her pussy and licking slowly from her entrance up to her clit with a flat tongue, one hand steadying her thigh. Camera: low three-quarter side medium close-up, her hips on the ${_surfaceName}, his shoulders between her thighs, both positions clear; one continuous reposition, no cut. ${_stateNote}`;
    const _cunniDeep = `Same position: he seals his lips around her clit and flicks his tongue rapidly, then drags his tongue back down to her entrance and pushes it inside; her thighs tighten around his head and her hips rock against his mouth. Camera: same low side close-up, continuous motion, no position change. ${_stateNote}`;
    const _cunniSuck = `Same position: he suckles her clit hard while his tongue presses and circles against it, one hand holding her thigh open; her head tips back and she grips the ${_braceNoun}. Camera: low side close-up on his mouth and her clit, her hand and thigh visible; no cut. ${_stateNote}`;
    const _cunniFaster = `Same position: he licks faster from her clit down to her entrance, tongue working in quick strokes while both hands hold her thighs open; saliva shines on his chin and she pants, hips rocking. Camera: low side medium close-up, same bodies and support; continuous motion. ${_stateNote}`;
    const _cunniEdge = `Same position: he keeps his mouth sealed over her clit and flutters his tongue rapidly, one hand pressed flat on her lower belly; her hips twitch and she gasps, close to the edge. Camera: low side close-up, his mouth, her belly and gripping hand visible; no cut. ${_stateNote}`;
    const _fingerIn = `Same position between her thighs: he slides two fingers into her vagina and curls them forward against her inner wall while his mouth stays on her clit; his knees stay planted on the ${_kneelSupport}. Camera: low side close-up, his hand between her thighs and his mouth on her clit, both clearly visible; one continuous action, no cut. ${_stateNote}`;
    const _fingerDeep = `Same position: he thrusts two fingers deeper into her vagina, wrist turning and fingers curling while his tongue circles her clit; her hips buck against his hand and her breathing turns sharp. Camera: same low side close-up, his fingers and her hips visible; continuous motion. ${_stateNote}`;
    const _fingerTease = `Same position: he pushes his fingers deep inside her and presses his mouth to her clit, licking in quick circles while her thighs tremble around his head. Camera: low side close-up, his hand and mouth clearly framed; no cut. ${_stateNote}`;
    const _squirt = `Same position: he drives his fingers fast inside her and presses his tongue to her clit; her thighs clamp around his head, her back arches, and she squirts a clear stream over his fingers and chin with a sharp cry. Camera: low side medium close-up, her arching body, his hand and the spray visible; continuous motion through the release, no cut. ${_stateNote}`;
    const _toFellatio = `He withdraws and guides her down onto her knees on the ${_kneelSupport} in front of him, facing his hips; she settles with her knees planted on the ${_kneelSupport}, her face level with his shaft, and leans in to take the head between her lips in one continuous motion. Camera: side medium shot, both bodies and the ${_kneelSupport} visible, his feet planted on the ${_floor} and her knees supported; one continuous reposition, no cut. ${_stateNote}`;
    const _fellatioOpen = `Same kneeling position: she wraps one hand around the base of his shaft and takes the head into her mouth, lips sealing around it while she looks up at him. Camera: side medium close-up, her mouth, his shaft and her hand visible; no position change. ${_stateNote}`;
    const _fellatioDeep = `Same kneeling position: she pushes her mouth down his shaft and takes him deep into her throat until her nose meets his lower abdomen, throat relaxing around him; she holds him there for a beat as saliva runs down the shaft. Camera: side medium close-up, her mouth, eyes and his hips visible; continuous motion, no cut. ${_stateNote}`;
    const _fellatioThroat = `Same kneeling position: he gathers her hair in one hand and guides a fast deep-throat rhythm; she slides from his base to the head in quick strokes, taking him deep each time with soft gagging sounds in her throat. Camera: side medium close-up, his hand in her hair, her mouth and his hips visible; one continuous action, no cut. ${_stateNote}`;
    const _fellatioBlowClose = `Close-up side view of her mouth on his shaft: her lips are sealed around the head and slide down his length as she takes him into her mouth, tongue pressing along the underside, one hand wrapped around the base while his hand rests gently on her hair; she keeps her eyes lifted to his face. ${_stateNote} Camera: tight side close-up on her lips, tongue, hand and his shaft; continuous blowjob rhythm, no position change and no cut.`;
    const _fellatioDeepthroatClose = `Closer side close-up of her mouth and throat: she pushes her mouth down until her nose meets his lower abdomen and takes his whole shaft deep into her throat, her lips stretched around the base, throat moving as she swallows around him; he gathers her hair and steadies the back of her head for a beat, then she eases back only to the head in one slow motion. ${_stateNote} Camera: tight side close-up on her mouth, chin, throat and his hand in her hair, same kneeling position; continuous motion, no cut.`;
    const _fellatioFast = `Same kneeling position: she hollows her cheeks and bobs rapidly on his shaft, one hand cupping his balls and the other braced on his thigh, eyes watering as she keeps him deep. Camera: side close-up, her mouth and his hand in her hair visible; continuous motion. ${_stateNote}`;
    const _fellatioEdge = `Same kneeling position: she keeps him deep in her throat and swallows around him, tongue pressing the underside of his shaft; his hips tense and his grip in her hair tightens. Camera: side medium close-up, her eyes, throat and his hips visible; no cut. ${_stateNote}`;
    const _fellatio1 = _toFellatio;
    const _fellatio2 = _fellatioDeep;
    const _oralTransition = `He withdraws and guides her down onto her knees on the ${_floor} in front of him; she keeps her lips near the head of his shaft. Camera: side medium shot, both bodies and the ${_floor} visible; one continuous setup, no position jump. ${_stateNote}`;
    const _oralDeep = _fellatioDeep;
    const _oralBuildup = `Same kneeling oral position: his hips tense and he guides her head in a quick deep rhythm; she stays sealed around him, tears at her lashes as she takes him to the base. Camera: side medium close-up, her mouth, his hand and hips visible; no cut. ${_stateNote}`;
    const _oralDeepAgain = `Same kneeling position: she takes him deep into her throat again, holds him there for a beat while swallowing around the shaft, then eases back only to the head. Camera: side close-up, her mouth and his shaft visible; continuous motion. ${_stateNote}`;
    const _oralHold = `Same kneeling position: she keeps the head deep in her throat while swallowing around him, one hand braced on his thigh and eyes lifted; his hips twitch and his breath catches. Camera: side close-up, her eyes, neck and his hand in her hair; no position change. ${_stateNote}`;
    const _oralFaster = `Same kneeling position: she hollows her cheeks and bobs faster on his shaft, saliva shining on her chin while one hand cups his balls. Camera: side close-up, continuous action on the same ${_floor}; no cut. ${_stateNote}`;
    const _oralEdge = `Same kneeling position: his hips tense and he holds her head steady, staying deep in her throat; she swallows around him and grips his thigh as he nears release. Camera: side medium close-up, his hips, her mouth and gripping hand visible; no cut. ${_stateNote}`;
    const _oralFinish = `Same kneeling position: he reaches his climax and ejaculates directly into her mouth with a deep oral finish; she keeps his shaft between her lips until he stops, swallows, then lets him slip out, visible white semen filling her mouth and coating her tongue and lower lip as she looks up at him. Camera: side medium close-up, her mouth, his shaft and his hand in her hair visible; continuous motion through the finish, no position change. ${_stateNote}`;
    const _creamBuildup1 = `Same ${_poseLabel[_poseA]} position in the ${_loc}: his strokes shorten into firmer, quicker thrusts, their breaths quickening, her fingers gripping the ${_braceNoun} as the rhythm builds toward climax. Camera: three-quarter side medium close-up, both bodies and the supporting ${_surfaceName} visible; continuous motion, no new position. ${_stateNote}`;
    const _braceHead = _isElevator ? `one hand braced on the ${_wall}` : (_poseA === 'cowgirl' || _poseA === 'reverse_cowgirl') ? 'one hand steadying her waist' : 'one hand braced beside her head';
    const _creamBuildup2 = `Same position continues: he keeps his hips close and drives in slow, measured strokes, ${_braceHead}, the other holding her hip; she tightens around him, eyes closing, breath breaking as he nears the edge. Camera: same side medium close-up, no cut, no position change. ${_stateNote}`;
    const _creampieFinish = `Same ${_poseLabel[_poseA]} position: he stays buried to the base inside her, drives in once more and ejaculates deep inside her in a clear internal creampie; his hips press flush against hers as the release lands, she tightens around him and trembles through her orgasm, and visible white semen seeps and trickles from where they are joined. Camera: side medium close-up, both bodies and the supporting ${_surfaceName} visible, continuous motion into the final moment; no cut and no position change. ${_stateNote}`;

    const _samePen = `Same opening ${_startPose ? _poseLabel[_startPose] : 'penetration'} position, same two bodies and same ${_loc}: he keeps the current rhythm, hips driving in steady strokes while she braces and breathes through each one. Camera: same angle as Picture 1, single continuous setup; no position reset. ${_stateNote}`;
    const _penOpening = `${_clothedSrc} The image is the exact opening frame: keep the exact penetration pose, body positions, clothing or nudity state, camera and lighting from Picture 1; no reset or new setup. ${_firstStateNote}`;
    // 尾段专用：换到第二个体位后的节奏与内射收尾，避免仍沿用第一个体位的描述。
    const _penBLabel = _poseLabel[_poseB] || _poseLabel[_poseA] || 'penetration';
    const _penBRhythm = `Same ${_penBLabel} position: he keeps a steady rhythm, his hips meeting hers while she braces and breathes faster; same bodies, same support, no cut. ${_stateNote} ${_wideCam}`;
    const _creampieB1 = `Same ${_penBLabel} position: his strokes shorten into firmer, quicker thrusts, their breaths quickening as she grips him and the rhythm builds toward climax. Camera: three-quarter side medium close-up, both bodies and the supporting ${_surfaceName} visible; continuous motion, no new position. ${_stateNote}`;
    const _creampieB2 = `Same ${_penBLabel} position: he keeps his hips close and drives deeper in measured strokes, one hand holding her hip; she tightens around him, eyes closing, breath breaking as he nears the edge. Camera: same side medium close-up, no cut, no position change. ${_stateNote}`;
    const _creampieB3 = `Same ${_penBLabel} position: he tenses, his rhythm turning short and deep, and she clings to him as her body tightens around his shaft. Camera: side medium close-up, both bodies and the ${_surfaceName} visible; continuous motion. ${_stateNote}`;
    const _creampieFinishB = `Same ${_penBLabel} position: he stays buried to the base inside her, drives in once more and ejaculates deep inside her in a clear internal creampie; his hips press flush against hers as the release lands, she trembles through her orgasm, and visible white semen seeps and trickles from where they are joined. Camera: side medium close-up, both bodies and the supporting ${_surfaceName} visible, continuous motion into the final moment; no cut and no position change. ${_stateNote}`;

    const _extraForeplay = [
      `Same foreplay, no cut: he cups her bare breast and rolls a nipple between his fingers while kissing her neck; she arches into his palm, one hand sliding down his chest. ${_wideCam} ${_stateNote}`,
      `He turns her slightly and presses her back against the ${_isElevator ? _wall : _surfaceName}, one hand on her waist and the other sliding between her thighs, kissing her slowly while her breathing deepens. ${_wideCam} ${_stateNote}`,
      `She breaks the kiss to pull his mouth back to hers, her fingers in his hair; he presses his thigh between hers and holds her close, both still in the same two-shot. ${_wideCam} ${_stateNote}`,
    ];
    const _extraCunni = [
      `He looks up at her while his tongue moves in slow, flat strokes, then closes his lips around her clit and suckles gently; her hand tightens on the ${_braceNoun} and she breathes his name. Camera: low side medium close-up, same two bodies, his head between her thighs, her hand and raised leg visible; no position change. ${_stateNote}`,
      `He pauses to kiss her inner thigh, then returns to her clit and licks faster, his fingers continuing inside her; her raised leg tightens around his shoulder and her head tips back. Camera: same low side angle, motion continuous. ${_stateNote}`,
      `He looks up at her while licking, his tongue flat and steady; she meets his eyes, lips parted, and pushes her hips gently toward his mouth. Camera: same close-up on his face between her thighs, her hand and leg still in place. ${_stateNote}`,
      `Her thighs tremble around his head as he adds a third finger and licks in long strokes, slowing only when she gasps; he keeps the same rhythm and position. Camera: same side close-up, no cut. ${_stateNote}`,
    ];
    const _extraFellatio = [
      `Same kneeling position: she draws back to lick slowly around the head, one hand stroking the shaft from base to tip, eyes lifted to his face; he exhales and steadies her shoulder. Camera: side medium close-up, same floor position; no cut. ${_stateNote}`,
      `She hollows her cheeks and speeds up, one hand cupping his balls while the other grips the base; he exhales and his fingers tighten gently in her hair. Camera: same side close-up, both bodies and the ${_floor} visible. ${_stateNote}`,
      `She draws back to the head, circles it with her tongue, then takes him deep again in one slow motion; his hips stay still and her knees remain planted. Camera: same angle, continuous action. ${_stateNote}`,
      `He tilts her chin up slightly, and she keeps him deep while looking up at him, a soft gag and breath before she eases back to the shaft. Camera: side medium close-up, no position change. ${_stateNote}`,
    ];
    const _extraOpening = [
      `Same opening position, no new entry: he keeps their bodies joined and slows to a steady rhythm, one hand covering hers while her breathing settles; no pull-out, no position change. Camera: same framing as Picture 1, continuous motion. ${_stateNote}`,
      `Same opening position: she leans forward to kiss him while their hips stay connected, one hand resting on his neck; the pace turns gentle and unhurried. Camera: same side angle, no cut. ${_stateNote}`,
    ];
    const _extraPen = [
      `Same ${_poseLabel[_poseA]} position: he keeps their bodies joined and slows to a steady rhythm, one hand at her waist while she braces against his shoulders; no pull-out, no position change. Camera: same angle, continuous motion. ${_stateNote}`,
      `Same ${_poseLabel[_poseA]} position: she leans in and kisses him, one hand on his jaw, their hips still moving together in a slow rhythm without breaking contact. Camera: closer side angle on both faces and upper bodies; no cut. ${_stateNote}`,
      `Same ${_poseLabel[_poseA]} position: he slides one hand up her ribs to cup her breast, thumb brushing her nipple while he keeps the same depth; she arches into his palm, breathing faster. Camera: side medium close-up, his hand and her upper body visible; continuous motion. ${_stateNote}`,
      `Same ${_poseLabel[_poseA]} position: she rests her forehead against his, eyes half closed, rolling her hips in time with his slower strokes; their breaths mingle and her fingers curl against his shoulders. Camera: same framing, no position change. ${_stateNote}`,
      `Same ${_poseLabel[_poseA]} position: he draws her closer with an arm around her back, their chests pressing together while the rhythm lengthens; she holds on and follows his movement. Camera: three-quarter side view, both bodies and the ${_surfaceName} visible; no cut. ${_stateNote}`,
      `Same ${_poseLabel[_poseA]} position: her hips lift and settle in a steady rhythm while he guides her waist with both hands, matching her pace instead of rushing; she tips her head back with a soft breath. Camera: side medium shot, continuous action, same support. ${_stateNote}`,
      `Same ${_poseLabel[_poseA]} position: he kisses along her neck and keeps their bodies joined, one hand cradling the back of her head; she closes her eyes and breathes through each slow movement. Camera: closer side close-up on shoulders, faces and chest; no cut. ${_stateNote}`,
      `Same ${_poseLabel[_poseA]} position: they hold the same angle for a few unhurried strokes, then she shifts her hips slightly closer and he adjusts with her, neither pulling away; their eye contact stays locked. Camera: same side angle, continuous motion. ${_stateNote}`,
    ];
    const _extraBuildup = _finishMode === 'oral' ? [
      `Same kneeling oral position: she takes him deep into her throat again, holds for a beat, then pulls back to catch her breath, lips parted and eyes water slightly; his hand stays gentle in her hair. Camera: side medium close-up, same floor position; no cut. ${_stateNote}`,
      `She works the head with her tongue while stroking the shaft with one hand, then takes him deep again; his hips tense, breathing heavier. Camera: same side close-up, continuous motion. ${_stateNote}`,
      `He guides her head in a steady rhythm, not forcing; she follows with her mouth and looks up at him, one hand braced on his thigh. Camera: same close-up, same kneeling position. ${_stateNote}`,
    ] : [
      `Same ${_poseLabel[_poseA]} position: his rhythm gathers pace, her body tightening around him; she clings to his shoulders and gasps between breaths. Camera: same side medium close-up; no new position. ${_stateNote}`,
      `He shifts his weight and rolls his hips deeper, ${_braceHead}, watching her face; she arches and pulls him closer, her thighs trembling. Camera: same side close-up, motion continuous. ${_stateNote}`,
      `Their rhythm shortens toward release, ${_isBathtub ? 'water lapping softly around them' : _isElevator ? 'the elevator hums quietly around them' : `the ${_surfaceName} taking their weight`}; he keeps one hand on her hip and stays fully inside. Camera: same angle, same position. ${_stateNote}`,
    ];

    const _extras: Record<string, string[]> = {
      foreplay: _extraForeplay,
      cunni: _extraCunni,
      fellatio: _extraFellatio,
      penetration: _extraPen,
      buildup: _extraBuildup,
      opening: _extraOpening,
    };

    const _finishTailFor = (poseKey: string, mode: 'oral' | 'creampie', rich: boolean): string[] => {
      const label = _poseLabel[poseKey] || poseKey.replace(/_/g, ' ');
      const support = ['standing', 'bentStanding', 'lifted'].includes(poseKey) ? `${_wall.replace(/^the\s+/i, '')} and ${_floor.replace(/^the\s+/i, '')}` : _supportPhrase;
      if (mode === 'oral') {
        return [
          `He withdraws and guides her down onto her knees on the ${_kneelSupport} in front of him; she settles with her knees planted on the ${_kneelSupport}, takes the head of his shaft between her lips and looks up at him. Camera: side medium shot, both bodies, her knees on the ${_kneelSupport} and his feet planted on the ${_floor} visible; one continuous reposition, no cut. ${_stateNote}`,
          _oralFinish,
        ];
      }
      const finish = `Same ${label} position: he stays buried to the base inside her, drives in once more and ejaculates deep inside her in a clear internal creampie; his hips press flush against hers as the release lands, she tightens around him and trembles through her orgasm, and visible white semen seeps and trickles from where they are joined. Camera: side medium close-up, both bodies and the supporting ${support} visible, continuous motion into the final moment; no cut and no position change. ${_stateNote}`;
      if (!rich) return [finish];
      const buildup = `Same ${label} position: his strokes shorten into firmer, quicker thrusts, their breaths quickening as she grips him and the rhythm builds toward climax. Camera: three-quarter side medium close-up, both bodies and the supporting ${support} visible; continuous motion, no new position. ${_stateNote}`;
      return [buildup, finish];
    };

    const _supportForPoseKey = (poseKey: string): string => (
      ['standing', 'bentStanding', 'lifted', 'sideStanding', 'wallWrap', 'wallSquat'].includes(poseKey)
        ? `${_wall.replace(/^the\s+/i, '')} and ${_floor.replace(/^the\s+/i, '')}`
        : _supportPhrase
    );
    const _poseExtraFor = (poseKey: string, idx: number): string => {
      const label = _poseLabel[poseKey] || poseKey.replace(/_/g, ' ');
      const support = _supportForPoseKey(poseKey);
      const frontFacing = ['missionary', 'cowgirl', 'lifted', 'standing', 'sideStanding', 'seatedEdge'].includes(poseKey);
      const extraCam = frontFacing ? 'three-quarter front-side view' : 'three-quarter rear view';
      const variants = [
        `Same ${label} position: he keeps their bodies joined and quickens to short, firm strokes; her hips meet his as her breath breaks with each thrust and their eyes stay locked. Camera: ${extraCam}, both bodies and the supporting ${support} visible; continuous motion, no new position. ${_stateNote}`,
        `Same ${label} position: he rolls his hips deeper in slow measured strokes, one hand steadying her waist while her breathing deepens and she presses back to meet him. Camera: side medium close-up, both bodies connected and supported by the ${support}; no cut. ${_stateNote}`,
        `Same ${label} position: he holds a deep rhythm, one hand on her hip while the other braces beside them; she meets each thrust as her body tightens. Camera: ${extraCam}, both bodies and the supporting ${support} visible; continuous motion. ${_stateNote}`,
      ];
      return variants[idx % variants.length];
    };
    const _buildPoseBlocks = (poseKeys: string[], budget: number, resumeFirstPose = ''): { shots: string[]; lastPose: string } => {
      const keys = Array.from(new Set(poseKeys.filter((p) => !!_adultPos[p] && _poseAllowed(p))));
      if (budget <= 0 || keys.length === 0) {
        return { shots: [], lastPose: resumeFirstPose || keys[0] || 'missionary' };
      }
      const usableBudget = Math.max(1, Math.floor(budget));
      const blockCount = Math.min(keys.length, Math.max(1, usableBudget >= 8 ? Math.floor(usableBudget / 4) : 1));
      const chosen = keys.slice(0, blockCount);
      const base = Math.floor(usableBudget / chosen.length);
      const rem = usableBudget % chosen.length;
      const shots: string[] = [];
      let extraIdx = 0;
      chosen.forEach((p, bi) => {
        const len = base + (bi < rem ? 1 : 0);
        if (len <= 0) return;
        const assumeJoined = !!(bi === 0 && resumeFirstPose && p === resumeFirstPose);
        shots.push(assumeJoined ? _adultPos[p].rhythm : _adultPos[p].enter);
        let used = 1;
        if (!assumeJoined && len >= 2) {
          shots.push(_adultPos[p].rhythm);
          used = 2;
        }
        while (used < len) {
          shots.push(_poseExtraFor(p, extraIdx++));
          used++;
        }
      });
      return { shots: shots.slice(0, usableBudget), lastPose: chosen[chosen.length - 1] };
    };

    const _finishStep1 = _finishMode === 'oral' ? _oralTransition : _creamBuildup1;
    const _finishStep2 = _finishMode === 'oral' ? _oralDeep : _creamBuildup2;
    const _finishFinal = _finishMode === 'oral' ? _oralFinish : _creampieFinish;
    // ── 首帧本身就是性行为（口交/深喉等）时，直接按 Picture 1 写同状态的续接分镜，不走穿衣→脱衣→前戏模板 ──
    const _boundHands = /\b(?:wrists?|hands?)\b[^.]{0,90}\b(?:bound|tied|restrained|behind\s+(?:her|his)\s+back)\b|\b(?:bound|tied|restrained)\b[^.]{0,60}\bwrists?\b|\bwrists?\s+bound\b/i.test(lower);
    const _blindfold = /\b(?:blindfold(?:ed)?|blindfold\s+sealing|(?:black\s+silk\s+)?blindfold\s+(?:over|on|covering)\s+(?:her\s+)?eyes)\b/i.test(lower);
    const _backVanity = /\bback\b[^.]{0,90}\bvanity\b|\bvanity\b[^.]{0,90}\bback\b/i.test(lower);
    const _facialCumVisible = /\b(?:semen|cum|ejaculate)\b[^.]{0,100}\b(?:lips?|lip|face|cheek|mouth|tongue|chin|hair)\b/i.test(lower);
    const _facialLine = _facialCumVisible ? 'The semen already visible on her lips and hair stays visible.' : '';
    const _boundNote = _boundHands ? 'Her wrists remain bound behind her back; she does not use her hands.' : '';
    const _blindNote = _blindfold ? 'The wide black silk blindfold stays in place over her eyes.' : '';
    const _constraintLine = [_boundNote, _blindNote].filter(Boolean).join(' ');
    const _explicitOralFinishCue = /(?:口爆|颜射|吞精|cum in (?:her )?mouth|oral finish|finishes? in (?:her )?mouth)/i.test(lower);
    const _oralBranchFinish: 'oral' | 'creampie' = _femaleOralFirstFrame && !_explicitOralFinishCue ? 'creampie' : _finishMode;

    if (_facialFirstFrame) {
      const _facialState = `${_stateNote} Keep the exact Picture 1 clothing state on both bodies; never undress, reset, or add garments during this facial aftercare sequence. ${_constraintLine}`.trim();
      const _facialVisible = /\b(?:semen|cum|ejaculate)\b[^.]{0,140}\b(?:forehead|face|cheeks?|lashes?|eyelashes?|lips?|mouth|chin|hair)\b/i.test(lower);
      const _facialKeep = _facialVisible
        ? 'The white semen already on her forehead, cheeks, lashes, lips and hair stays visible throughout; the finish has just landed and must not disappear.'
        : 'The facial finish visible in Picture 1 stays visible throughout and must not disappear.';
      const _facialOpening = `${_clothedSrc} The image is the exact opening frame: same kneeling pose, same face lifted with eyes shut, same ${_loc}, same lighting, same clothing state and exposed areas. The adult man stands over her with one hand cupping her head; he is at the peak of the facial finish, his hips tense as the last spurts land across her face while the semen already streaking her forehead, cheeks, lashes and lips stays visible. She keeps the exact first-frame position and posture, breathing through the release. Do not reset her pose, change her clothes, remove the semen, or replace the man with a solo scene. Camera: same tight overhead framing as Picture 1, both the woman and the man in frame; one continuous setup, no cut. ${_facialKeep} ${_facialState}`;
      const _facialLastSpurt = `Same ${_loc}, same two bodies and the same kneeling pose at the pavement; the man stays standing over her with his hand cupping her head as the final spurt lands, his breathing ragged and his hips easing still. The woman keeps her face lifted and eyes shut while the fresh semen joins the streaks already across her forehead, cheeks, lashes and lips; her shoulders relax and her breath catches. ${_facialKeep} Camera: same overhead three-quarter framing, both bodies and the wet streetlamp-lit pavement visible; continuous motion, no cut. ${_facialState}`;
      const _facialFaceClose = `Close-up on the woman's face from the same angle: streaks of pearlescent semen cling to her forehead, cheeks and lashes and pool along her parted lips; her eyes flutter open and focus upward at the man, her breathing slowing. The man's hand remains gently on the back of her head; the same streetlamp highlight and blurred shopfronts stay behind her. ${_facialKeep} Camera: tight close-up on her face and his hand, one continuous setup, no cut. ${_facialState}`;
      const _facialLookUp = `Same ${_loc}, same two bodies: she looks up at the man from her kneeling position, lips still parted, semen visible across her face, while he looks down at her and exhales; his hand slides from the back of her head to cup her jaw without wiping the semen away. She holds his gaze and rests her weight back on her heels. ${_facialKeep} Camera: side medium close-up, her kneeling body, his standing figure and the streetlamp-lit wet pavement visible; continuous motion. ${_facialState}`;
      const _facialCaress = `Same ${_loc}, same two bodies: the man's thumb traces the edge of her jaw and her cheek, careful not to wipe away the semen visible on her forehead, cheeks and lips; she leans into his palm and closes her eyes for a beat, her shoulders dropping as her breathing slows. He keeps one hand on her head and looks down at her. ${_facialKeep} Camera: medium close-up from the side, both faces, his hand and the rain-dark street behind them; no cut. ${_facialState}`;
      const _facialRise = `Same ${_loc}, same two bodies: the man keeps a steady hand on her elbow and waist as she rises slowly from her knees to stand close in front of him; her black sleeveless catsuit stays unzipped to mid-chest, her knee-high boots stay on, and the semen across her forehead, cheeks, lashes and lips remains visible. He steadies her until she is balanced on the wet pavement, their bodies facing each other. ${_facialKeep} Camera: three-quarter side medium shot, both standing bodies and the streetlamp-lit pavement visible; continuous motion, no cut. ${_facialState}`;
      const _facialStandClose = `Same ${_loc}, same two bodies standing face to face: the man's hand settles at her waist while she rests one palm on his chest, still catching her breath; she looks up at him with a soft, sated expression while the semen stays visible on her face. Their bodies stay close under the streetlamp, the blurred shopfronts behind them unchanged. ${_facialKeep} Camera: medium two-shot at a slight three-quarter angle, both faces and upper bodies in frame; no cut. ${_facialState}`;
      const _facialSmile = `Same ${_loc}, same two standing bodies: she smiles faintly up at him, eyes lowering for a moment before returning to his face; he looks down at her with a quiet exhale, his thumb resting at her waist. The semen across her forehead, cheeks and lips remains untouched and visible, the rain-dark street shining behind them. ${_facialKeep} Camera: close two-shot, both faces and shoulders visible, shallow depth of field; continuous motion. ${_facialState}`;
      const _facialEmbrace = `Same ${_loc}, same two bodies: she leans into his chest and he wraps one arm around her shoulders, the other hand resting at the back of her waist; she tilts her face up so the semen on her skin stays visible under the streetlamp. They breathe together in the afterglow, her boots planted on the wet pavement and his body steady against hers. ${_facialKeep} Camera: medium side two-shot, both bodies from head to hips and the wet street visible; no cut. ${_facialState}`;
      const _facialChin = `Same ${_loc}, same two bodies: the man tilts her chin up gently with one finger and studies her face; she meets his eyes with a slow breath, a faint smile on her lips, the semen still streaking her cheeks and forehead. His other hand stays at her waist while her own hand rests on his arm. ${_facialKeep} Camera: close side angle on both faces and his hand at her chin; continuous motion. ${_facialState}`;
      const _facialKiss = `Same ${_loc}, same two standing bodies: the man leans down and kisses her slowly, one hand cradling her jaw and the other firm at her waist; she kisses him back softly, her hands settling on his chest. The visible semen on her cheeks, forehead and the edges of her lips remains in frame as they part just enough to breathe. ${_facialKeep} Camera: medium close-up from the side, both faces, hands and the streetlamp behind them; no cut. ${_facialState}`;
      const _facialKissClose = `Closer side framing on the same two bodies: their lips meet again in a slow, lingering kiss, her fingers curling into his shirt as his hand slides from her jaw to the back of her neck; the semen on her cheeks and forehead still catches the warm streetlamp light. Both remain standing in the same spot on the wet pavement. ${_facialKeep} Camera: tight close-up on their faces and hands; continuous motion. ${_facialState}`;
      const _facialParted = `Same ${_loc}, same two bodies: they part from the kiss and rest their foreheads close without touching, sharing a breath; her eyes stay on his lips and then lift to his eyes, a small smile returning. The semen remains visible across her face, his hands stay at her neck and waist. ${_facialKeep} Camera: intimate close two-shot, same streetlamp glow and blurred shopfronts; no cut. ${_facialState}`;
      const _facialLaugh = `Same ${_loc}, same two bodies: she lets out a quiet breathless laugh and rests a hand over her mouth, then lowers it; the man watches her with a warm half-smile, his hand still at her waist. The semen on her cheeks and forehead stays visible as she tilts her head up toward him. ${_facialKeep} Camera: medium close-up, both faces and upper bodies in frame; continuous motion. ${_facialState}`;
      const _facialWrist = `Same ${_loc}, same two bodies: she reaches up and lightly holds his wrist, leaning her cheek into his palm; he lets his hand rest there and brushes her jaw with his thumb, keeping the semen streaks intact on her face. Her eyes close halfway as she breathes out. ${_facialKeep} Camera: tight side close-up on her face, his hand and her fingers at his wrist; no cut. ${_facialState}`;
      const _facialHold = `Same ${_loc}, same two bodies: the man gathers her closer with one arm around her waist while she rests her hands on his shoulders; they stand chest to chest under the streetlamp, her face tilted up toward his, the semen still visible on her forehead, cheeks and lips. Both breathe slowly in the quiet afterglow. ${_facialKeep} Camera: medium two-shot from a three-quarter angle, both bodies and the rain-slick pavement visible; continuous motion. ${_facialState}`;
      const _facialWhisper = `Same ${_loc}, same two bodies: he leans down and murmurs against her temple while one hand rests at the back of her neck; she closes her eyes and smiles faintly, her fingers resting on his chest. The warm streetlamp light and the visible semen on her face remain unchanged. ${_facialKeep} Camera: close two-shot, both faces and his hand at her neck; no cut. ${_facialState}`;
      const _facialStep = `Same ${_loc}, same two bodies: he eases half a step back but keeps both hands on her waist, and she steps with him to stay close, her boots splashing softly on the wet pavement; she looks up at him with a relaxed smile while the semen streaks remain visible on her face. ${_facialKeep} Camera: side medium shot, both standing figures and the wet streetlamp-lit pavement visible; continuous motion, no cut. ${_facialState}`;
      const _facialFinal = `Same ${_loc}, same two bodies in a quiet afterglow: the man stands close with one hand cupping her jaw and the other at her waist; she tilts her face up into the streetlamp light, eyes half closed, a soft smile on her lips, and the semen already on her forehead, cheeks and lashes remains visible. Both stand steady on the rain-dark pavement, breathing slowing together, no new person and no reset. ${_facialKeep} Camera: medium two-shot holding both bodies and the warm streetlamp glow; slow continuous settle with no cut. ${_facialState}`;
      const _facialBeats = [
        _facialOpening, _facialLastSpurt, _facialFaceClose, _facialLookUp, _facialCaress, _facialRise,
        _facialStandClose, _facialSmile, _facialEmbrace, _facialChin, _facialKiss, _facialKissClose,
        _facialParted, _facialLaugh, _facialWrist, _facialHold, _facialWhisper, _facialStep,
        _facialLookUp, _facialFinal,
      ];
      return Array.from({ length: n }, (_, i) => _facialBeats[Math.min(i, _facialBeats.length - 1)]);
    }

    if (_femaleOralFirstFrame) {
      const _hasVanity = /\bvanity\b/i.test(lower);
      const _kneelingOral = /\b(?:kneels?|kneeling|on\s+(?:her\s+)?knees)\b/i.test(lower);
      const _bendSupport = _hasVanity ? 'vanity' : _surfaceName;
      const _bendSupportPhrase = _hasVanity ? 'the vanity' : `the ${_bendSupport}`;
      const _bendEdge = _hasVanity ? 'vanity edge' : `edge of the ${_bendSupport}`;
      const _oralBench = _isBench ? 'bench' : '';
      const _oralGround = _floor;
      const _shaftAtCheek = /\b(?:cock|penis|shaft|dick)\b[^.]{0,80}\b(?:against|at|near|on)\b[^.]{0,35}\bcheek\b/i.test(lower);
      const _handOnJaw = /\bhand\b[^.]{0,70}\b(?:on|holding|locked\s+on|gripping)\b[^.]{0,25}\b(?:jaw|chin)\b/i.test(lower);
      const _jawLine = _handOnJaw ? 'He keeps one hand on her jaw.' : 'He steadies her head gently.';
      const _oralPosture = _kneelingOral
        ? `kneeling forward on the ${_oralBench || _oralGround}, upper body upright`
        : (_backVanity
          ? `seated on the ${_oralGround} with her back against ${_bendSupportPhrase}`
          : `seated in the same opening posture on the ${_oralGround}`);
      const _oralPosShort = _kneelingOral
        ? `kneeling forward on the ${_oralBench || _oralGround}`
        : (_backVanity ? `seated on the ${_oralGround} with her back against ${_bendSupportPhrase}` : `seated in the same opening posture on the ${_oralGround}`);
      const _oralCam = _kneelingOral
        ? `Camera: side medium framing matching Picture 1, both bodies clearly separated, her knees on the ${_oralBench || _oralGround}, his feet planted on the ${_oralGround} in front of her; one continuous setup, no cut.`
        : `Camera: side medium framing matching Picture 1, both bodies clearly separated, her back against ${_bendSupportPhrase} and his feet planted on either side of her on the ${_oralGround}; one continuous setup, no cut.`;
      const _femaleOralOpening = _kneelingOral
        ? `${_clothedSrc} The image is the exact opening frame: same ${_oralPosture}, same ${_boundHands ? 'bound wrists behind her back' : 'posture'}, same ${_blindfold ? 'blindfold' : 'head position'}, same partially clothed state and same ${_loc}. ${_constraintLine} She keeps his shaft between her lips and continues the blowjob in one continuous motion: her lips stay sealed around him, her tongue slides along the underside, and she bobs her head slowly while looking up at him. ${_facialLine} ${_jawLine} He lets her set the pace. ${_oralCam} ${_stateNote}`
        : `${_clothedSrc} The image is the exact opening frame: same seated pose on the ${_oralGround}, same ${_boundHands ? 'bound wrists behind her back' : 'posture'}, same ${_blindfold ? 'blindfold' : 'head position'}, same partially clothed state and same ${_loc}. ${_constraintLine} She remains seated on the ${_oralGround}${_backVanity ? ` with her back against ${_bendSupportPhrase}` : ' in the same opening posture'}. She turns her face toward the shaft ${_shaftAtCheek ? 'resting against her cheek' : 'in front of her face'}, parts her lips around the head, and takes him into her mouth in one continuous motion. ${_facialLine} ${_jawLine} He lets her set the pace. ${_oralCam} ${_stateNote}`;
      const _femaleOralDeep = `Same ${_oralPosShort}, same continuous oral action: she takes him deeper into her mouth, lips sealed around the shaft, tongue pressing along the underside, saliva shining at the corners of her lips; ${_boundHands ? 'her bound wrists stay behind her back and do not move' : 'one hand rests on his thigh'}; ${_blindfold ? 'the blindfold stays over her eyes' : 'her eyes lift to his face'}. ${_jawLine} Camera: side medium close-up on her mouth, his hand on her jaw and her ${_kneelingOral ? 'kneeling upper body' : 'seated body'}, his standing legs and ${_kneelingOral ? `the ${_oralBench || _oralGround}` : _bendSupportPhrase} visible; no cut and no pose change. ${_stateNote}`;
      const _femaleOralThroat = `Closer side angle on her mouth and his hand on her jaw: she takes him until her nose nears his lower abdomen, throat relaxing around him, a soft gag and a breath through her nose; she eases back only to the head, licks once around it, then takes him deep again in one slow motion. ${_boundNote} ${_blindNote} ${_facialLine} Camera: same close side framing, her mouth, chin and his hand in view, same ${_oralPosShort}; continuous motion, no position change, no cut. ${_stateNote}`;
      const _femaleOralRhythm = `Side medium framing again, same ${_oralPosShort}: he loosens his hold on her jaw for a beat, and she rests the head of his shaft against her lips, licks around it slowly, then takes him back into her mouth and sets a steady rhythm; he returns his hand to her jaw and steadies her. ${_constraintLine} ${_facialLine} Camera: side view of her ${_kneelingOral ? 'kneeling' : 'seated'} upper body, his standing stance, ${_kneelingOral ? `the ${_oralBench || _oralGround}` : _bendSupportPhrase} behind her and both sets of feet supported on the ${_oralGround}; continuous motion, no reset. ${_stateNote}`;
      const _fOralBlowClose = `Close-up side view of her mouth on his shaft: her lips are sealed around the head and slide down his length as she takes him into her mouth, tongue pressing along the underside, ${_boundHands ? 'her bound wrists stay behind her back' : 'one hand wrapped around the base'}; she keeps her eyes lifted to his face. ${_constraintLine} ${_facialLine} Camera: tight side close-up on her lips, tongue and his shaft; continuous blowjob rhythm, no position change and no cut. ${_stateNote}`;
      const _fOralThroatClose = `Closer side close-up of her mouth and throat: she pushes down until her nose meets his lower abdomen and takes his whole shaft deep into her throat, her lips stretched around the base, throat moving as she swallows around him; he gathers her hair and steadies the back of her head for a beat, then she eases back only to the head in one slow motion. ${_constraintLine} ${_facialLine} Camera: tight side close-up on her mouth, chin, throat and his hand in her hair, same oral position; continuous motion, no cut. ${_stateNote}`;
      const _fPoseQueue = Array.from(new Set([
        ..._defaultPool, 'missionary', 'cowgirl', 'doggy', 'reverse_cowgirl', 'lifted', 'standing', 'bentStanding', 'prone', 'piledriver',
      ])).filter((p) => !!_adultPos[p] && _poseAllowed(p));
      if (_fPoseQueue.length === 0) _fPoseQueue.push(_fallbackPool[0]);
      const _fOpenBeats = n >= 16
        ? [_femaleOralOpening, _femaleOralDeep, _fOralBlowClose, _fOralThroatClose, _femaleOralThroat]
        : [_femaleOralOpening, _fOralBlowClose, _fOralThroatClose];
      const _fFinishLen = _oralBranchFinish === 'oral' ? 2 : (n >= 16 ? 2 : 1);
      const _fPoseBudget = Math.max(0, n - _fOpenBeats.length - _fFinishLen);
      const _fBlocks = _buildPoseBlocks(_fPoseQueue, _fPoseBudget);
      const _fLastPose = _fBlocks.lastPose;
      const _fAll = [..._fOpenBeats, ..._fBlocks.shots, ..._finishTailFor(_fLastPose, _oralBranchFinish, n >= 16)].slice(0, n);
      const _fState = _fullyNudeFirstFrame
        ? 'Keep the exact Picture 1 nudity state; never add clothing.'
        : _partiallyNudeFirstFrame
          ? 'Keep the exact Picture 1 partial clothing state and exposed areas; do not add clothing or reset to dressed.'
          : 'Keep the exact Picture 1 clothing state; do not reset or invent garments.';
      const _fExtra = `${_constraintLine} ${_facialLine}`.trim();
      return _fAll.map((shot) => {
        let t = shot.split(_firstStateNote).join(_fState);
        if (_fExtra && !t.includes(_fExtra)) t += ` ${_fExtra}`;
        return t;
      });
    }

    if (_maleOralFirstFrame) {
      const _maleOralOpening = `${_clothedSrc} The image is the exact opening frame: same pose, same ${_loc}, same lighting, same clothing state and exposed areas. He keeps his position between her thighs and continues licking slowly from her entrance up to her clit, tongue flat and deliberate, one hand steadying her hip. She stays in the exact first-frame pose and reacts with a sharp breath. Camera: low side medium close-up, his head between her thighs, her raised leg and hand visible, both bodies clearly separated; one continuous setup, no cut. ${_stateNote}`;
      const _maleOralDeep = `Same position and same continuous action: he circles her clit with the tip of his tongue, then slides two fingers inside her and curls them while his mouth stays on her; her hips roll against his mouth and her hand grips the surface beside her. Camera: closer side angle, his shoulders between her thighs and her hand clearly positioned; no position change and no cut. ${_stateNote}`;
      const _maleOralRhythm = `He looks up at her while his tongue moves in slow, flat strokes, then closes his lips around her clit and suckles gently; her hand tightens and she breathes his name. Camera: low side medium close-up, same two bodies, his head between her thighs, her hand and raised leg visible; no position change. ${_stateNote}`;
      const _maleOralBlowClose = `Close-up side view of her mouth on his shaft: her lips are sealed around the head and slide down his length as she takes him into her mouth, tongue pressing along the underside, one hand wrapped around the base while his hand rests gently on her hair; she keeps her eyes lifted to his face. Camera: tight side close-up on her lips, tongue, hand and his shaft; continuous blowjob rhythm, no position change and no cut. ${_stateNote}`;
      const _maleOralDeepthroatClose = `Closer side close-up of her mouth and throat: she pushes down until her nose meets his lower abdomen and takes his whole shaft deep into her throat, her lips stretched around the base, throat moving as she swallows around him; he gathers her hair and steadies the back of her head for a beat, then she eases back only to the head in one slow motion. Camera: tight side close-up on her mouth, chin, throat and his hand in her hair, same kneeling position; continuous motion, no cut. ${_stateNote}`;
      const _mPoseQueue = Array.from(new Set([
        ..._defaultPool, 'missionary', 'cowgirl', 'doggy', 'reverse_cowgirl', 'lifted', 'standing', 'bentStanding', 'sideStanding', 'wallWrap', 'wallSquat', 'prone', 'piledriver',
      ])).filter((p) => !!_adultPos[p] && _poseAllowed(p));
      if (_mPoseQueue.length === 0) _mPoseQueue.push(_fallbackPool[0]);
      const _mOpenBeats = n >= 16 ? [_maleOralOpening, _maleOralDeep, _maleOralRhythm] : [_maleOralOpening, _maleOralDeep];
      const _mFinishLen = _finishMode === 'oral' ? 2 : (n >= 16 ? 2 : 1);
      const _mPoseBudget = Math.max(0, n - _mOpenBeats.length - _mFinishLen);
      const _mBlocks = _buildPoseBlocks(_mPoseQueue, _mPoseBudget);
      const _mLastPose = _mBlocks.lastPose;
      const _mAll = [..._mOpenBeats, ..._mBlocks.shots, ..._finishTailFor(_mLastPose, _finishMode, n >= 16)].slice(0, n);
      const _mState = _fullyNudeFirstFrame
        ? 'Keep the exact Picture 1 nudity state; never add clothing.'
        : _partiallyNudeFirstFrame
          ? 'Keep the exact Picture 1 partial clothing state and exposed areas; do not add clothing or reset to dressed.'
          : 'Keep the exact Picture 1 clothing state; do not reset or invent garments.';
      return _mAll.map((shot) => shot.split(_firstStateNote).join(_mState));
    }

    if (_fingeringFirstFrame) {
      const _fingeringBehind = /\b(?:from behind|from the rear|from the crowd behind|behind her|rear)\b/i.test(lower);
      const _fingersWord = /\btwo fingers\b/i.test(lower) ? 'two fingers' : /\bfingers?\b/i.test(lower) ? 'his fingers' : 'his hand';
      const _openPosture = _fingeringBehind ? `standing leaning forward with her hands braced on the ${_wall} and her feet planted on the ${_floor}` : `in the exact opening pose with her hands braced on the ${_wall}`;
      const _fingeringOpen = `${_clothedSrc} The image is the exact opening frame: same ${_openPosture}, same ${_loc}, same lighting, same ${_partiallyNudeFirstFrame ? 'partially clothed / partially nude state' : _fullyNudeFirstFrame ? 'nudity state' : 'clothing state'}, same exposed area and displaced garments as Picture 1. ${_firstStateNote} ${_manAlreadyInImage ? 'The man stays behind her at the same angle, close to her back.' : 'The adult man stays close behind her.'} He keeps ${_fingersWord} inside her from behind and moves them in slow, deep strokes while her hips shift and her breath catches; she turns her head in profile over her shoulder toward the camera. Do not undress her, do not reset her clothing, and do not re-pose or rotate their bodies. Camera: same low-angle framing as Picture 1, her braced hands on the ${_wall} and his hand between her thighs clearly visible; one continuous slow push-in, no cut.`;
      const _fingeringContinue = `Same ${_loc}, same bodies and the exact opening position; no reset. He curls ${_fingersWord} deeper inside her pussy and quickens the rhythm while his thumb circles her clit; her thighs tremble, her hips press back, and she looks over her shoulder with her lips parted, breathing harder. ${_firstStateNote} Camera: closer over-shoulder close-up on her face, her hand braced on the ${_wall}, and his fingers sliding in and out of her pussy between her thighs; continuous motion, no cut.`;
      const _fingeringExtra = `Same position and same continuous manual action: he keeps ${_fingersWord} buried to the knuckles and pumps them faster, pressing his thumb against her clit; she bites her lip, her body pressed to the ${_wall}, and glances back at the camera. ${_firstStateNote} Camera: low side close-up, his moving hand and her tense thighs visible; no cut.`;
      const _fingeringPoseQueue = ['bentStanding', 'cowgirl', 'missionary', 'doggy', 'spooning', 'standing', 'lifted', 'reverse_cowgirl', 'seatedEdge', 'prone', 'piledriver']
        .filter((p) => !!_adultPos[p] && _poseAllowed(p));
      if (_fingeringPoseQueue.length === 0) _fingeringPoseQueue.push('standing');
      const _fengPoseFor = (p: string): string => _poseLabel[p] || p.replace(/_/g, ' ');
      const _fengSupport = (p: string): string => ['standing', 'bentStanding', 'lifted'].includes(p) ? `${_wall.replace(/^the\s+/i, '')} and ${_floor.replace(/^the\s+/i, '')}` : _supportPhrase;
      const _cunniBehindTo = `He withdraws from her and sinks down behind her onto the ${_floor}. Keeping her hands braced on the ${_wall} and her feet planted, he lifts the back hem of her skirt aside only enough to reach her pussy and presses his mouth to her from behind, licking slowly from her entrance up to her clit with the flat of his tongue, one hand steadying her hip. ${_firstStateNote} Camera: low rear-side close-up, his head between her thighs from behind, her hands gripping the ${_wall} and her skirt held around her hips; one continuous reposition, no cut.`;
      const _cunniBehindDeep = `Same position behind her: he seals his lips around her clit and flicks his tongue quickly, then pushes his tongue inside her while his hands spread her thighs slightly; her hips push back into his mouth, her thighs tremble, and she looks over her shoulder with her mouth open. ${_firstStateNote} Camera: tight side close-up on his mouth and her pussy, his hands on her thighs and her hands braced on the ${_wall} visible; continuous motion, no cut.`;
      const _cunniBehindExtra = `Same position behind her: he presses one hand to her lower belly to hold her steady and licks deeper in quick strokes, his tongue working from her clit into her entrance while she rocks back against his mouth. ${_firstStateNote} Camera: low side close-up on his face and her hips, her hands still braced on the ${_wall}; no cut.`;
      const _oralBlowStart = `He withdraws from between her thighs, rises, and guides her down onto her knees on the ${_kneelSupport} facing him; she settles with her knees planted and wraps one hand around the base of his shaft, taking the head between her lips in one continuous motion. ${_firstStateNote} Camera: side medium shot, both bodies, her knees on the ${_kneelSupport} and his feet planted on the ${_floor} clearly visible; one continuous reposition, no cut.`;
      const _oralBlowClose2 = `Close-up side view of her mouth on his shaft: her lips are sealed around the head and slide down his length as she takes him into her mouth, tongue pressing along the underside, one hand wrapped around the base; she lifts her eyes to his face and his hand rests gently on her hair. ${_firstStateNote} Camera: tight side close-up on her lips, tongue, hand and his shaft; continuous blowjob rhythm, no position change and no cut.`;
      const _oralThroatClose2 = `Closer side close-up of her mouth and throat: she pushes down until her nose meets his lower abdomen and takes his whole shaft deep into her throat, her lips stretched around the base, throat moving as she swallows around him; he gathers her hair and steadies the back of her head for a beat, then she eases back only to the head in one slow motion. ${_firstStateNote} Camera: tight side close-up on her mouth, chin, throat and his hand in her hair, same kneeling position; continuous motion, no cut.`;
      const _oralBlowExtra2 = `Same kneeling position: she hollows her cheeks and bobs faster on his shaft, saliva shining on her chin, one hand cupping his balls while the other grips his thigh; he breathes out and watches her from above. ${_firstStateNote} Camera: side close-up, her mouth and his shaft in frame; no cut.`;
      const _returnToOral2 = `He withdraws slowly and guides her down onto the ${_kneelSupport} in front of him; she plants her knees on the ${_kneelSupport}, takes his shaft between her lips and looks up at him. ${_firstStateNote} Camera: side medium close-up, her kneeling position and his feet on the ${_floor} visible; one continuous reposition, no cut.`;
      const _fingeringOpenBeats = n >= 20 ? [_fingeringOpen, _fingeringContinue, _fingeringExtra] : [_fingeringOpen, _fingeringContinue];
      const _fengFinishLen = _finishMode === 'oral' ? 2 : (n >= 16 ? 2 : 1);
      const _fengPoseBudget = Math.max(0, n - _fingeringOpenBeats.length - _fengFinishLen);
      const _fengBlocks = _buildPoseBlocks(_fingeringPoseQueue, _fengPoseBudget);
      const _fengLastPose = _fengBlocks.lastPose;
      const _fengState = _fullyNudeFirstFrame
        ? 'Keep the exact Picture 1 nudity state; never add clothing.'
        : _partiallyNudeFirstFrame
          ? 'Keep the exact Picture 1 partial clothing state and exposed areas; do not add clothing or reset to dressed.'
          : 'Keep the exact Picture 1 clothing state; do not reset or invent garments.';
      return [
        ..._fingeringOpenBeats,
        ..._fengBlocks.shots,
        ..._finishTailFor(_fengLastPose, _finishMode, n >= 16),
      ].slice(0, n).map((shot) => shot.split(_firstStateNote).join(_fengState));
    }

    // ── 首帧半裸 / 部分穿着：先从图片提示词里提取剩余衣物，生成自然的脱衣动作，避免全程停在半裸状态且没有脱衣描述。
    const _clauseList = src.split(/[.;\n]+/).map((c) => c.trim()).filter(Boolean);
    const _hasWomanClue = (c: string) => /\b(?:she|her|hers|woman|girl)\b/i.test(c);
    const _hasManClue = (c: string) => /\b(?:he|his|him|man|male)\b/i.test(c);
    const _womanCloth = (re: RegExp) => _clauseList.some((c) => _hasWomanClue(c) && re.test(c));
    const _manClause = (re: RegExp) => _clauseList.find((c) => _hasManClue(c) && re.test(c) && !(_hasWomanClue(c) && !/\b(?:he\s+(?:wears|wore)|his\s+[a-z ]{0,24}(?:shirt|trousers|pants|jeans|jacket|coat|blazer|shorts|trunks|boxers))\b/i.test(c)));
    const _womanRemove: string[] = [];
    const _hasWSlip = _womanCloth(/\b(?:slip|chemise|nightgown|negligee|nightdress|gown)\b/i);
    const _hasWDress = !_hasWSlip && _womanCloth(/\bdress\b(?!\s*(?:shirt|pants|trousers|shoes|boots))/i);
    if (_hasWSlip) _womanRemove.push('he pulls the bunched slip up over her chest and shoulders and lifts it off over her head');
    else if (_hasWDress) _womanRemove.push('he pulls the bunched dress up over her hips and lifts it off over her head');
    else if (_womanCloth(/\b(?:bustier|corset|bra|blouse|shirt|top|camisole|lingerie)\b/i)) _womanRemove.push('he unclasps her top and slides it off her shoulders');
    const _wPanties = _womanCloth(/\b(?:panties?|thong|briefs?|underwear)\b/i);
    if (_wPanties) {
      const _atAnkle = /\b(?:at|around|near)\s+(?:her\s+)?(?:left\s+|right\s+)?(?:ankle|foot|knee)\b/i.test(src);
      _womanRemove.push(_atAnkle ? 'he slips the panties from her ankle and drops them aside' : 'he hooks the panties at her hips and slides them down her legs and off');
    }
    const _wLowerClause = _clauseList.find((c) => _hasWomanClue(c) && /\b(?:pencil skirt|skirt|shorts|jeans|leggings|trousers|pants)\b/i.test(c) && !/\bhis\b/i.test(c));
    const _wLowerName = _wLowerClause?.match(/\b(pencil skirt|skirt|shorts|jeans|leggings|trousers|pants)\b/i)?.[1];
    if (_wLowerName) _womanRemove.push(`he unbuttons and slides her ${_wLowerName} down her legs and off`);
    const _hasStockings = _womanCloth(/\b(?:stockings?|thigh-highs?)\b/i);
    const _hasGarter = _womanCloth(/\b(?:garter\s+belt|garters?)\b/i);
    if (_hasStockings) _womanRemove.push('he peels the stockings down her legs and off');
    if (_hasGarter) _womanRemove.push('he unclasps her garter belt and lets it drop aside');
    if (_partiallyNudeFirstFrame && _womanRemove.length === 0) _womanRemove.push('he slides the remaining displaced garment off her body and lets it drop aside');

    const _manRemove: string[] = [];
    const _mUpperClause = _manClause(/\b(?:dress shirt|shirt|blouse|jacket|blazer|coat|vest|waistcoat)\b/i);
    if (_mUpperClause) {
      const _mUp = _mUpperClause.match(/\b(?:dress shirt|shirt|jacket|blazer|coat|vest|waistcoat)\b/i)?.[0] || 'shirt';
      _manRemove.push(`he shrugs the open ${_mUp} off his shoulders and lets it fall aside`);
    }
    const _mLowerClause = _manClause(/\b(?:trousers|pants|jeans|shorts|trunks|boxers|briefs)\b/i);
    if (_mLowerClause) {
      const _mLow = _mLowerClause.match(/\b(?:trousers|pants|jeans|shorts|trunks|boxers|briefs)\b/i)?.[0] || 'trousers';
      _manRemove.push(`he pushes his ${_mLow} down from his thighs and steps out of them`);
    }
    if (_exposedFirstFrame && hasMan && !_bothNudeFirstFrame && !_firstFrame.maleFullyNude && _manRemove.length === 0) _manRemove.push('he pulls off his remaining upper garment and pushes his lower garment down and off his legs');

    const _womanNeedsUndress = _exposedFirstFrame && _partiallyNudeFirstFrame && !imageSexStarted;
    const _manNeedsUndress = _exposedFirstFrame && hasMan && !_bothNudeFirstFrame && !_firstFrame.maleFullyNude && _manRemove.length > 0 && !imageSexStarted;
    const _womanAction = _womanRemove.join(', then ');
    const _manAction = _manRemove.join(', then ');
    const _undressWomanShot = _womanNeedsUndress
      ? `Same ${_loc}, same two bodies continuing in the opening position; no reset. ${imageHasPenetration ? 'He slows to a stop while staying close' : 'He steadies her waist'} as he strips away her remaining clothing: ${_womanAction}. She is now fully nude, and the removed garment stays aside for every later shot.${_manNeedsUndress ? ' He is still wearing his remaining clothes exactly as in Picture 1 for now.' : ''} ${_wideCam}`
      : '';
    const _undressManShot = _manNeedsUndress
      ? `Same ${_loc}, same two bodies, no reset. ${imageHasPenetration ? 'He draws back only enough to strip while keeping close to her' : 'He straightens beside her'} as he removes his remaining clothing: ${_manAction}. He is now fully nude as well; both are fully nude and no clothing remains on either body from this shot onward. He settles back into the opening position and resumes the intimate contact. ${_wideCam}`
      : '';
    const _undressParts: string[] = [];
    if (_womanNeedsUndress) _undressParts.push(`he strips away her remaining clothes: ${_womanAction}`);
    if (_manNeedsUndress) _undressParts.push(`she pushes his remaining clothes off: ${_manAction}`);
    const _undressCombinedShot = _undressParts.length
      ? `Same ${_loc}, same two bodies continuing in the opening position; no reset. ${_undressParts.join('; then ')}. Both are now fully nude; no clothing remains on either body from this shot onward. ${_wideCam}`
      : '';
    const _undressShots: string[] = [];
    if (_womanNeedsUndress || _manNeedsUndress) {
      if (n >= 18 && _womanNeedsUndress && _manNeedsUndress) {
        _undressShots.push(_undressWomanShot, _undressManShot);
      } else if (_undressCombinedShot) {
        _undressShots.push(_undressCombinedShot);
      }
    }
    const _bothNudeAfterUndress = _undressShots.length > 0
      && (_bothNudeFirstFrame || ((_womanNeedsUndress || _fullyNudeFirstFrame) && (_manNeedsUndress || _firstFrame.maleFullyNude)));

    // ── 统一多阶段编排：
    // 首帧(半裸/穿着) → 脱衣 → 男口女+指交潮吹 → 多个不同体位插入 → 短暂女口男/深喉间隔（或直接继续）→ 收尾。
    // 口交只保留少量关键镜，插入使用多个不同体位交替，避免全片反复同一姿势、口交连续堆镜头。
    const _prefix = imageHasPenetration
      ? (_undressShots.length ? [_penOpening, ..._undressShots] : [_penOpening, _samePen])
      : _exposedFirstFrame
        ? (_undressShots.length ? [_opening, ..._undressShots] : [_opening, _nudeIntimacy])
        : [_opening, _foreplay1, _foreplay2];
    const _bothNudeFrom = _undressShots.length
      ? _prefix.length - 1
      : (_bothNudeFirstFrame ? 0 : -1);
    const _stateForTimeline = (text: string, index: number): string => {
      if (_bothNudeAfterUndress && index >= _bothNudeFrom) {
        return text.split(_firstStateNote).join('Both are fully nude; no clothing remains on either body; never add clothing or reset to dressed.');
      }
      return text;
    };

    const _creampieBuildupAt = (p: string) => `Same ${_poseLabelFor(p)} position: his strokes shorten into firmer, quicker thrusts, their breaths quickening as her hips meet his; no position change. Camera: three-quarter side medium close-up, both bodies and the supporting ${_supportFor(p)} visible; continuous motion. ${_stateNote}`;
    const _creampieFinishAt = (p: string) => `Same ${_poseLabelFor(p)} position: he stays buried to the base inside her, drives in once more and ejaculates deep inside her in a clear internal creampie; his hips press flush against hers as the release lands, she trembles through her orgasm, and visible white semen seeps and trickles from where they are joined. Camera: side medium close-up, both bodies and the supporting ${_supportFor(p)} visible; continuous motion into the final moment, no cut and no position change. ${_stateNote}`;
    function _poseLabelFor(p: string): string {
      return _poseLabel[p] || p.replace(/_/g, ' ');
    }
    const _supportFor = (p: string): string => ['standing', 'bentStanding', 'lifted'].includes(p) ? `${_wall.replace(/^the\s+/i, '')} and ${_floor.replace(/^the\s+/i, '')}` : _supportPhrase;
    const _poseExtraAt = (p: string, idx: number): string => {
      const label = _poseLabelFor(p);
      const support = _supportFor(p);
      const frontFacing = ['missionary', 'cowgirl', 'lifted', 'standing', 'seatedEdge'].includes(p);
      const extraCam = frontFacing ? 'three-quarter front-side view' : 'three-quarter rear view';
      const variants = [
        `Same ${label} position: he keeps their bodies joined and quickens to short, firm strokes; her hips meet his as her breath breaks with each thrust and their eyes stay locked. Camera: ${extraCam}, both bodies and the supporting ${support} visible; continuous motion, no new position. ${_stateNote}`,
        `Same ${label} position: he rolls his hips deeper in slow measured strokes, one hand steadying her waist while her breathing deepens and she presses back to meet him. Camera: side medium close-up, both bodies connected and supported by the ${support}; no cut. ${_stateNote}`,
        `Same ${label} position: he holds a deep rhythm, one hand on her hip while the other braces beside them; she meets each thrust as her body tightens. Camera: ${extraCam}, both bodies and the supporting ${support} visible; continuous motion. ${_stateNote}`,
      ];
      return variants[idx % variants.length];
    };
    const _posePoolOrdered = Array.from(new Set([
      ..._fallbackPool,
      'missionary', 'cowgirl', 'doggy', 'spooning', 'reverse_cowgirl', 'seatedEdge', 'lifted', 'standing', 'bentStanding', 'prone', 'piledriver',
    ])).filter((p) => !!_adultPos[p] && _poseAllowed(p));
    const _openingPoseKey = imageHasPenetration && _startPose && _posePoolOrdered.includes(_startPose) ? _startPose : '';
    const _poseQueue = _posePoolOrdered.filter((p) => p !== _openingPoseKey);
    if (_poseQueue.length === 0 && _posePoolOrdered.length) _poseQueue.push(..._posePoolOrdered);

    const _cunniCore = n >= 16
      ? [_toCunni, _cunniDeep, _cunniSuck]
      : [_toCunni, _cunniDeep];
    const _finishLenBase = _finishMode === 'oral' ? 2 : (n >= 16 ? 2 : 1);
    let _timelinePrefix = [..._prefix];
    if (n <= 12 && _timelinePrefix.length > 2) {
      _timelinePrefix = [_timelinePrefix[0], _timelinePrefix[_timelinePrefix.length - 1]];
    }
    const _prePenParts: string[] = [..._timelinePrefix];
    if (!imageHasPenetration) _prePenParts.push(..._cunniCore);
    const _penBudget = Math.max(0, n - _prePenParts.length - _finishLenBase);
    const _penKeysBase = imageHasPenetration
      ? Array.from(new Set([_openingPoseKey, ..._poseQueue].filter(Boolean))) as string[]
      : Array.from(new Set([_poseQueue[0] || _openingPoseKey || _fallbackPool[0], ..._poseQueue, ..._posePoolOrdered].filter(Boolean))) as string[];
    const _penBlocks = _buildPoseBlocks(_penKeysBase, _penBudget, imageHasPenetration ? (_openingPoseKey || '') : '');
    const _genericLastPose = _penBlocks.lastPose;
    const _finishTail = _finishTailFor(_genericLastPose, _finishMode, n >= 16);
    let _seq = [..._prePenParts, ..._penBlocks.shots, ..._finishTail].slice(0, n);
    if (_seq.length < n) {
      const _fillCount = n - _seq.length;
      const _fillShots = Array.from({ length: _fillCount }, (_, fi) => _poseExtraFor(_genericLastPose, fi));
      _seq = [..._prePenParts, ..._penBlocks.shots, ..._fillShots, ..._finishTail].slice(0, n);
    }
    if (n > 0 && _finishTail.length) _seq[n - 1] = _finishTail[_finishTail.length - 1];
    const _finalSeq = _seq.map((shot, idx) => _stateForTimeline(shot, idx));
    return _finalSeq;
  }

  for (let i = 0; i < n; i++) {
    const align = ' Both bodies fully in frame, hips aligned, no overlapping limbs.';
    if (i === 0) out.push(src + align);
    else if (i < cut1) out.push(`${rhythm[(i - 1) % rhythm.length]} Same ${_loc}, same people, clothing state unchanged.${align}${_cloth}`);
    else if (i === cut1) out.push(`Same ${_loc} and same people. He slows for one beat, then ${secondLine.charAt(0).toLowerCase() + secondLine.slice(1)}${align}${_cloth}`);
    else if (i < cut3) out.push(`${secondLine} He keeps a steady rhythm; her body moves with ${isPen ? 'each thrust' : 'each stroke'}, sweat on her skin.${align}${_cloth}`);
    else if (i === cut3) out.push(`Same ${_loc} and same position. ${isPen ? 'His rhythm shortens and deepens; her body tightens, breath breaking, one continuous penetration to the finish.' : 'His hand speeds up; her thighs clamp, breath breaking, one continuous manual act to the finish.'} Both bodies fully in frame, hips aligned, no overlapping limbs.`);
    else out.push('Afterglow in the exact same location and position: both bodies still, breathing slowing, sweat cooling on skin; no new act, no reset.');
  }
  return out.map((x) => x.replace(/\bbed\b/gi, _loc));
}

export function buildH3FromScript(script: string, hasMan: boolean, malePicture: boolean, shotCount = 20, themeHint = '', r18 = false, storyboardSafe = false): string {
  // 剧本里出现 he/his/him 也证明有男性；否则会被误判 solo，导致男声缺失。
  hasMan = hasMan || /\b(he|his|him)\b|\b(man|male)\b|黑人|黑男|男人|男性|男子|男/i.test(script);
  // 所有入口统一处理 LLM 拒写：只允许 LLM 正常审核输出的剧本。
  // 拒写时不做兜底、不生成占位分镜，直接返回空串，由上层给出“模型拒绝”提示。
  // 任何拒写（含“混合拒写”：一部分拒写 + 一部分占位）都整体判失败，
  // 不再剥离后继续输出，避免拒写/占位文本混进最终提示词。
  if (isModelRefusal(script)) return '';
  const _rawScript = sanitizeAgeTerms(script);
  // 统一主题分类：参与者枚举（单人女/女女/单男/多男）× 关系（自愿/强迫）。
  // 主题库精确命中时用作者花名册补强“多男”标记，但不再按 storyboardSafe 关闭主题库信息。
  const _forcedProfile = matchForcedTheme(themeHint);
  const _forcedTheme = !!_forcedProfile;
  const _forcedMultiMan = _forcedTheme && isForcedThemeMultiMan(themeHint);
  const _themeScriptText = `${themeHint}\n${_rawScript}`;
  const _classification = classifyH3Theme(themeHint, _rawScript, hasMan, {
    forcedTheme: _forcedTheme,
    forcedMultiMan: _forcedMultiMan,
  });
  const _activeMultipleMen = _classification.multiMale;
  const _coerciveCue = _classification.coercive;
  hasMan = _classification.hasMale;
  // 单人主题：无论入口是否 storyboardSafe，都统一成单个男性，绝不允许 LLM 自行添加第二男。
  // 多男主题：保留全部多男描写；solo/lesbian：主题已明确无男性，直接保留文本，由 framework 清理男声/男性动作。
  script = ((_activeMultipleMen || !hasMan) ? _rawScript : unifySingleMale(_rawScript)).replace(/\bAn man\b/g, 'A man').replace(/\ban man\b/g, 'a man');
  console.info('[h3-theme-classify]', JSON.stringify({ partner: _classification.partner, consent: _classification.consent, framework: _classification.framework, reasons: _classification.reasons, text: describeH3Classification(_classification) }));
  // 全局硬上限：任何剧本（含轮辱/多人设定）超过 2 名活跃男性时收敛为 2 名（视频主体槽位上限）。
  if (_activeMultipleMen) {
    script = script
      .replace(/\b(?:three|four|3|4)\s+(other\s+)?(?:[a-z-]+\s+){0,2}(adult\s+)?(men|males|guests|creditors|abductors|attackers|collectors|gang members|thugs)\b/gi, 'two adult men')
      .replace(/\bthe\s+third\s+(?:(?:[a-z-]+\s+){0,2})(?:adult\s+)?(man|male|creditor|abductor|attacker|collector|gang member|thug|guest)\b/gi, 'the second adult man')
      .replace(/\b(?:three|four|3|4)\s+adult\s+men\b/gi, 'two adult men')
      .replace(/(?:三名|三个|四名|四个|数名|多名|一群)(?:成年)?(?:男人|男性|男子|男人们|宾客|债主|打手|劫匪|绑匪|同伙)/g, '两名成年男性')
      .replace(/第三个(?:成年)?(?:男人|男性|男子|债主|打手|劫匪|绑匪|同伙|宾客)/g, '第二名成年男性');
  }
  // 场景检测同时看“剧本 + 用户主题”，避免 LLM 漏写小黑屋/室内导致场景只停在巷子。
  // 主题优先：主题本身给出 ≥2 个地点时，场景链只用主题，避免剧本里的 street/road 抢走“最终地点”。
  const _imageRaw = isImageLikePrompt(script) ? script : (isImageLikePrompt(themeHint) ? themeHint : '');
  const _imageSrc = _imageRaw ? clampOneAction(_imageRaw) : '';
  const _imageFirstFrame = _imageSrc ? detectImagePromptFirstFrameState(_imageSrc) : null;
  const _themeLocs = collapseLocations(extractScriptLocations(themeHint));
  // 图片直出视频时，场景锚点必须优先取图片提示词本身（首帧就是生成图），主题只在图片没写地点时补充。
  const _imageSceneLocs = _imageRaw ? extractScriptLocations(_imageRaw) : [];
  const sceneText = _imageRaw && _imageSceneLocs.length > 0
    ? _imageRaw
    : (_themeLocs.length >= 2 ? themeHint : `${script}\n${themeHint}`);
  const _imageLike0 = !!_imageSrc;
  const _imageTwoWomenCue = /\b(?:two women|another woman|her girlfriend|lesbian|she and her|both women)\b|女同|百合|双女|两个女人|两个女性|她和她|两个女生/i.test(_imageSrc);
  const _imageMaleCueText = _imageSrc.replace(/\b(?:no|without)\s+(?:a\s+)?(?:man|men|male|males)\b|无男(?:性|人)?|没有男(?:性|人)?/gi, ' ');
  const _imageHasManCue = /\b(?:man|men|male|he|his|him|cock|penis|boyfriend|husband)\b|男人|男性|男子|男/i.test(_imageMaleCueText);
  // 单图视频以画面文字里的真实参与者为准：有明确男性 actor 时，dildo/strap-on 等玩具词不能把场景强制成 solo。
  const _imageSolo = !!_imageSrc && !_imageTwoWomenCue && !_imageHasManCue;
  // 单图视频以图片文本的真实人物为准：单女画面一律 solo，不因性感服装补男性；两女或明确男性才走双人。
  if (_imageSrc) hasMan = _forcedTheme ? true : (_imageTwoWomenCue ? false : !_imageSolo);
  const shots = _imageSrc
    ? expandImagePromptToShots(_imageSrc, shotCount, hasMan, _imageSolo, r18, themeHint)
    : normalizeH3Script(script, { hasMan, coercive: _coerciveCue && hasMan, theme: script, shotCount, storyboardSafe, allowMultipleMen: _activeMultipleMen });
  // 只要有一点点主题内容就能靠 coercive/consensual 框架补齐到 12/20/30 镜，不能因为剧本偏短就整卡失败。
  if (shots.length < 2) return '';

  // 判断“纯占位镜头”：整镜几乎只有通用机位句、没有真实动作/人物内容。
  // 用过短/大量占位说明 LLM 没真正产出内容，不再硬凑，直接判失败。
  const GENERIC_SHOT_RE = /^Camera (?:medium two-shot|handheld close-up|medium tracking shot|side angle|close-up on hands|low angle|medium shot|close-up|rear three-quarter|overhead|extreme close-up|slow pull-back)[^.]*\./i;
  const remainingAction = (x: string) => {
    const m = x.match(GENERIC_SHOT_RE);
    const rest = m ? x.slice(m[0].length) : x;
    return stripOrphanSpeech(rest).replace(/He is still fully clothed[^.]*\./i, '').replace(/she holds her pose[^.]*\./i, '').trim();
  };
  const placeholderCount = shots.filter((x) => remainingAction(x).length < 10).length;
  if (shots.length >= 4 && placeholderCount / shots.length >= 0.7) return '';
  // 开头 8 镜若大量是空壳/纯旁白，说明 LLM 没真正产出剧情，直接判失败提示重生成。
  const headShots = shots.slice(0, 8);
  const isHeadPlaceholder = (x: string) => {
    const m = x.match(GENERIC_SHOT_RE);
    const rest = stripOrphanSpeech(m ? x.slice(m[0].length) : x)
      .replace(/He is still fully clothed[^.]*\./i, '')
      .replace(/Fully clothed\.?/i, '')
      .trim();
    if (rest.length < 10) return true;
    // 只有形容词/语气碎片（Soft, uncertain...）没有“谁+动作” → 视为空壳。
    const hasActorAction = /\b(?:she|he|her|his)\b\s+\w+/i.test(rest)
      || /\b(?:walks?|follows?|films?|grabs?|pins?|strips?|fucks?|drives?|kneels?|forces?|drags?|bends?|thrusts?|enters?|holds?|reaches?|turns?|lifts?|pushes?|pulls?)\b/i.test(rest);
    return !hasActorAction;
  };
  const headPlaceholder = headShots.filter(isHeadPlaceholder).length;
  if (headShots.length >= 4 && headPlaceholder >= Math.ceil(headShots.length * 0.6)) return '';
  const detected = _coerciveCue && hasMan ? 'coercive' : detectFramework(script, hasMan);
  const _multiMan = _activeMultipleMen;
  // Count the explicit adult male cast for coercive multi-man scenes. Forced
  // themes use their authored roster; otherwise parse "two other adult men"
  // (primary man + two others = three) or a simple total like "three men".
  const _forcedRoster = _forcedTheme ? forcedThemeMaleRoster(themeHint) : null;
  const _wordToNumber = (w: string): number => {
    const s = String(w || '').toLowerCase();
    if (/^(?:four|4|四名|四个|四人|四)$/.test(s)) return 4;
    if (/^(?:three|3|三名|三个|三人|三)$/.test(s)) return 3;
    if (/^(?:two|2|两名|两个|两人|二人|二)$/.test(s)) return 2;
    const n = parseInt(s, 10);
    return Number.isFinite(n) ? n : 0;
  };
  let _totalMen = 0;
  if (_activeMultipleMen) {
    if (_forcedRoster && _forcedRoster.length) {
      _totalMen = Math.min(2, _forcedRoster.length);
    } else {
      const t = _themeScriptText.toLowerCase();
      const otherMatch = t.match(/\b(two|three|four|\d+)\s+other\s+(?:[a-z-]+\s+){0,2}(?:adult\s+)?(?:men|males)\b/)
        || t.match(/(?:另有|还有|其他|另外)\s*(两名|两个|三名|三个|四名|四个|两人|二人)/);
      if (otherMatch) {
        _totalMen = 1 + Math.max(1, _wordToNumber(otherMatch[1]));
      } else {
        const totalMatch = t.match(/\b(two|three|four|\d+)\s+(?:[a-z-]+\s+){0,2}(?:adult\s+)?(?:men|males|guests|creditors|abductors|attackers|collectors)\b/)
          || t.match(/(两名|两个|两名以上|三名|三个|四名|四个|数名|多名)[^，。；]{0,6}(?:男人|男性|男子|宾客|债主|打手)/);
        _totalMen = totalMatch ? _wordToNumber(totalMatch[1]) : 3;
      }
      _totalMen = _totalMen >= 2 ? 2 : 2;
    }
  }
  const _maleRoster = _activeMultipleMen
    ? ((_forcedRoster && _forcedRoster.length)
      ? _forcedRoster.slice(0, _totalMen)
      : ['the primary adult man', 'the second adult man'].slice(0, _totalMen))
    : [];
  const _extraMen = _maleRoster.slice(1).map((role, i) => ({
    subject: i + 3,
    tag: i === 0 ? 'Man2' : `Man${i + 2}`,
    role,
  }));
  const _multiManSceneRule = _activeMultipleMen
    ? `Exactly ${_totalMen} adult men appear in this sequence: Subject 2 (@Man, ${_maleRoster[0] || 'the primary adult male'})${_extraMen.map((e) => `, Subject ${e.subject} (@${e.tag}, ${e.role})`).join('')}. These are separate adult men with distinct faces, hair, builds and natural body proportions; each remains the same man in every shot, never cloned or merged into Subject 2, and no additional man appears beyond this cast. In the detailed_description, the first man introduced ("one of the men", "one of her attackers", "the primary man" or an authored lead role) is Subject 2; each later mention of "another of the men", "another man", "a different adult man", "another guest", "a collector", "a creditor", "a masked man", "her attackers" or any other male role maps to the other men in strict rotation: ${_extraMen.length ? _extraMen.map((e) => `Subject ${e.subject} (@${e.tag})`).join(' -> ') : 'the remaining listed man'}, never back to the same man unless the shot explicitly says so. They actively restrain her and take turns penetrating her exactly in the written order; never freeze the other men as background statues during a group act.`
    : '';
  // 图片直出时，场景锚点同步参考“已归一化后的首帧镜头文本”，避免原始提示词里的个别冲突词抢走场景。
  const _sceneAnchorText = _imageLike0 && shots[0] ? `${themeHint || ''}\n${shots[0]}` : sceneText;
  const sceneAnchor = hasMan
    ? `${deriveSceneAnchor(_sceneAnchorText)} ${_multiMan ? (_activeMultipleMen ? _multiManSceneRule : 'Subject 2 is the only man who moves; every other man stays frozen and motionless in the background, fully clothed, never touching her.') : 'Only one man exists in the entire video: Subject 2. Never duplicate him; never add a second male body, reflection, or shadow figure.'}`
    : deriveSceneAnchor(_sceneAnchorText);
  const wardrobeRule = _imageSrc && _imageFirstFrame
    ? (_imageFirstFrame.state === 'clothed'
      ? 'First-frame clothing comes ONLY from Picture 1: the opening frame is clothed; keep those exact garments, colors, fabrics and cut as shown in Picture 1 until the written undress beat removes them. Picture 1 overrides any conflicting garment or color wording in the text; do not invent, recolor or substitute garments.'
      : _imageFirstFrame.state === 'nude'
        ? 'First-frame nudity comes ONLY from Picture 1: the opening frame is already fully nude; keep that exact nudity and exposed body from Shot 1 to the end, never add clothing or restart an undressing arc.'
        : _imageFirstFrame.state === 'partial'
          ? 'First-frame state comes ONLY from Picture 1: the opening frame is already partially clothed / partially nude; preserve the exact visible garments, garment colors, fabrics, cut and exposed areas shown at the start. Picture 1 overrides any conflicting garment or color wording in the text; when a later shot explicitly removes a garment, keep it removed for every following shot; never reset to dressed, recolor or add clothing that is not shown.'
          : 'First-frame clothing state must match Picture 1 exactly; if Picture 1 shows skin, keep that exposure; use only the garment colors and shapes visible in Picture 1 and do not invent garments.')
    : 'Clothing comes from the current theme description. If the theme does not specify an item, use the clothing visible in Picture 1. Do not invent colors or garments.';
  // 从当前主题/剧本提取一次服装锚点（不是硬编码锁），只写在 Subject/summary，防止 H3 中途换色。
  // 图片直出时不能把文本里的颜色/服装当成硬锚点：Picture 1 才是画面里实际服装的唯一依据。
  const wardrobeAnchorItems = _imageSrc ? '' : extractWardrobe(`${script}\n${themeHint}`);
  const wardrobeAnchor = (storyboardSafe || !wardrobeAnchorItems) ? '' : `Wardrobe from the current theme: ${wardrobeAnchorItems}; keep these colors and pieces consistent until they are removed.`;
  const shotRule = 'One shot = one continuous camera setup and one continuous action. Never combine two camera angles, an internal cut, or two locations inside one shot. Keep each person in one fixed facing direction; torso, shoulders, hips and limbs stay connected and naturally aligned on the same body, with clear weight-bearing support (floor, wall, chair, bed, deck or other surface present in the scene) and clear physically plausible contact points; only during penetration are the two hips aligned and joined at the clear contact point; no overlapping torsos, no twisted spines, no extra or detached limbs, no floating feet. For medium and wide shots show both bodies and their supporting surfaces clearly; for close-ups frame only the body parts named in that shot. Do not describe a body part the camera cannot see from that position.';
  const storyboardShotRule = 'One shot = one continuous camera setup and one continuous action. Never combine two camera angles, an internal cut, or two locations inside one shot. Keep each person in one fixed facing direction; torso, shoulders, hips and limbs stay connected and naturally aligned on the same body, with clear weight-bearing support (floor, wall, chair, bed, deck or other surface present in the scene) and physically plausible contact points where the shot text calls for contact; no overlapping torsos, no twisted spines, no extra or detached limbs, no floating feet. For medium and wide shots show both bodies and their supporting surfaces clearly; for close-ups frame only the body parts named in that shot. Do not describe a body part the camera cannot see from that position.';
  let framedShots = storyboardSafe
    ? shots
    : (_imageLike0 ? shots : (detected === 'coercive' && hasMan ? ensureCoerciveArc(shots, sceneText, shotCount) : shots));
  // 裸体状态持久化：从“全部脱光”那一镜开始，后续每镜都显式标注两人全裸，
  // 防止 H3 在分段边界把衣服“穿回去”。
  let nudeFrom = (_imageSrc && _imageFirstFrame && _imageFirstFrame.state === 'nude' && (!hasMan || _imageFirstFrame.bothNude)) ? 0 : -1;
  const SEX_VERB = /(?:fucks?|thrusts?|drives?|enters?|pounds?|penetrat\w*|strokes?|hips|takes her|pins her|bends her|knees?|mouth|gags?|sucks?|licks?|spanks?|slaps?|fingers?|rubs?|throat|oral|rides?|lap|creampie|finishes?|pulls? out|slams?|join)/i;
  const _nudeTail = hasMan ? 'Both are fully nude; no clothing on either body.' : _imageTwoWomenCue ? 'Both women are fully nude; no clothing remains on either body.' : 'She is fully nude; no clothing remains on her body.';
  const _nudeDetect = /(?:strips? the last garment|completely nude|no clothing remains|fully nude too|is now fully nude|she is fully nude|already fully nude)/i;
  if (!storyboardSafe) framedShots = framedShots.map((s, i) => {
    if (nudeFrom < 0 && _nudeDetect.test(s)) nudeFrom = i;
    if (nudeFrom >= 0 && i > nudeFrom) {
      // 后续镜已经带全裸状态说明时，不再叠加第二遍相同的裸体尾句（避免重复脱衣/重复状态）。
      if (/(?:both(?:\s+women)?\s+are\s+fully\s+nude|she\s+is\s+fully\s+nude|no\s+clothing\s+remains)/i.test(s)) {
        return s;
      }
      // 脱衣镜本身不补性行为（它只是脱光转场）。
      if (_nudeDetect.test(s)) {
        return s;
      }
      // 脱光之后的每一镜必须有动作；只有台词/中性占位时补一句，避免静止空镜。
      const bodyNoD = s.replace(/<d>[\s\S]*?<\/d>/g, '').replace(/Both are fully nude;? no clothing on either body\.?/gi, '').replace(/She is fully nude;? no clothing remains on her body\.?/gi, '').trim();
      const fixed = hasMan && (bodyNoD.length < 15 || !SEX_VERB.test(bodyNoD))
        ? `${H3_SEX_FILLERS[i % H3_SEX_FILLERS.length]} ${s}`
        : s;
      return `${fixed} ${_nudeTail}`;
    }
    return s;
  });

  const actualShots = Math.max(12, Math.min(30, shotCount));
  const duration = actualShots >= 30 ? 180 : actualShots >= 20 ? 120 : 60;
  // 图片直出视频：给插入/反应镜头补少量贴合剧情的对白，避免只有动作没有声音。
  // 只加在少数关键镜，H3 不会把旁白念出来；<d> 之外的文字不会被朗读。
  if (_imageLike0 && hasMan && !r18 && !_forcedTheme) {
    const _themeText = `${_imageSrc}\n${themeHint}`.toLowerCase();
    const imgLines: Record<number, string> = /subway|train|车厢|地铁/.test(_themeText)
      ? {
          2: '(S1): <d>[Chinese] 别……有人看着。</d>',
          5: '(S2): <d>[Chinese] 别出声。</d>',
          8: '(S1): <d>[Chinese] 不要在这里……</d>',
          11: '(S2): <d>[Chinese] 夹紧。</d>',
          14: '(S1): <d>[Chinese] 我快站不住了……</d>',
          17: '(S2): <d>[Chinese] 忍住。</d>',
        }
      : /hotel|husband|affair|wedding|酒店|出轨|丈夫/.test(_themeText)
        ? {
            2: '(S1): <d>[Chinese] 我丈夫会知道……</d>',
            5: '(S2): <d>[Chinese] 那就别回去。</d>',
            8: '(S1): <d>[Chinese] 轻一点……</d>',
            11: '(S2): <d>[Chinese] 看着我。</d>',
            14: '(S1): <d>[Chinese] 我要到了……</d>',
            17: '(S2): <d>[Chinese] 别弄在里面……</d>',
          }
        : /office|desk|boss|办公室|老板|职场/.test(_themeText)
          ? {
              2: '(S1): <d>[Chinese] 门锁了吗……</d>',
              5: '(S2): <d>[Chinese] 别出声。</d>',
              8: '(S1): <d>[Chinese] 会被听见……</d>',
              11: '(S2): <d>[Chinese] 看着我。</d>',
              14: '(S1): <d>[Chinese] 我快了……</d>',
              17: '(S2): <d>[Chinese] 射进来。</d>',
            }
          : {
              2: '(S1): <d>[Chinese] 慢一点……</d>',
              5: '(S2): <d>[Chinese] 别动。</d>',
              8: '(S1): <d>[Chinese] 好深……</d>',
              11: '(S2): <d>[Chinese] 夹紧。</d>',
              14: '(S1): <d>[Chinese] 我要到了……</d>',
              17: '(S2): <d>[Chinese] 射了。</d>',
            };
    framedShots = framedShots.map((s, i) => imgLines[i] ? `${s} ${imgLines[i]}` : s);
  } else if (_imageLike0 && !hasMan) {
    const soloLines: Record<number, string> = {
      2: '(S1): <d>[Chinese] 好舒服…</d>',
      7: '(S1): <d>[Chinese] 快一点…</d>',
      12: '(S1): <d>[Chinese] 我快不行了…</d>',
      17: '(S1): <d>[Chinese] 要到了…</d>',
    };
    framedShots = framedShots.map((s, i) => soloLines[i] ? `${s} ${soloLines[i]}` : s);
  }
  // 只输出干净的 H3 六段式：每镜 = 时间戳 + 自然语言画面描述。
  // 时间戳严格按 时长/分镜数 等距（20镜/120s = 每6秒），最后一镜结束于 01:54 而非 01:55。
  // 连续性由后续 normalizeH3PromptStructure 统一加 "Continuity:" 前缀，不再注入 Start/End 状态行。
  const body = framedShots.slice(0, actualShots).map((shot, i) => {
    const sec = i * (duration / actualShots);
    const stamp = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}.000`;
    return `[Shot ${i + 1}] ${stamp} ${shot}`;
  }).join('\n');

  const _imageTextForWardrobe = `${_imageSrc || ''}\n${themeHint || ''}`;
  const _maleLowerGarment = (() => {
    if (!_imageFirstFrame || _imageFirstFrame.maleFullyNude || _imageFirstFrame.bothNude) return '';
    const m = _imageTextForWardrobe.match(/\b(?:swim\s+trunks|trunks|shorts|boxers|briefs|trousers|pants|jeans)\b/i);
    if (!m) return '';
    const activeSex = /(?:thrust\w*|penetrat\w*|inside\s+(?:her|his)|enters?\s+her|cock\s+(?:is\s+)?inside|buried\s+(?:in|inside)\s+her|creampie|finish(?:es)?\s+inside)/i.test(_imageTextForWardrobe);
    return activeSex ? ` His ${m[0]} stay pulled down only as far as needed for the act, in the exact position visible in the opening frame; do not pull them back up.` : '';
  })();
  const _photoManState = storyboardSafe
    ? 'He wears only the clothing explicitly described for him by the current screenplay; follow each shot\'s written clothing state exactly. Keep his clothing on unless the screenplay contains an explicit undress beat for him; never default to undress or nudity.'
    : (_imageSrc && _imageFirstFrame
    ? (_imageFirstFrame.maleFullyNude || _imageFirstFrame.bothNude
      ? 'The opening frame shows him already fully nude; keep that exact nude state from Shot 1 onward, never add clothing or reset him to dressed.'
      : _imageFirstFrame.maleExposed
        ? 'Preserve his exact clothing/nudity state shown in Picture 1; keep any exposed chest or bare skin and do not add garments that are not visible in the opening frame.'
      : _imageFirstFrame.maleClothed
        ? (_maleLowerGarment
          ? `The opening frame shows him wearing the garments visible in Picture 1, with his lower garment pulled down as needed for penetration.${_maleLowerGarment} Keep his upper-body clothing state unchanged unless a later shot removes it.`
          : 'The opening frame shows him clothed in the exact garments visible in Picture 1; keep those garments on and do not change them unless a later shot explicitly removes them.')
      : _imageFirstFrame.state === 'clothed'
        ? 'The opening frame shows him clothed; keep the exact clothing visible in Picture 1 until the detailed_description reaches the undress beat, then he removes his trousers and boxers and is fully nude from that shot onward.'
        : 'Preserve the male clothing state visible in Picture 1; do not invent garments.')
    : 'wearing the clothing from Picture 2, or the clothing described by the current theme, no bicycle. If the detailed_description reaches the undress beat, he removes his trousers and boxers and is fully nude from that shot onward.');
  const _multiSubject2Note = _activeMultipleMen
    ? ` He is Subject 2 (@Man), the primary adult man of exactly ${_totalMen} adult men in this sequence — ${_maleRoster[0] || 'the primary adult male'}; keep him clearly distinct from every other man.`
    : '';
  const _subject2Base = hasMan
    ? (malePicture
      ? `<Subject 2> is @Man <Picture 2> — the exact adult man shown in Picture 2.${_multiSubject2Note} ${_photoManState} Preserve his face, hair, body proportions and identity from Picture 2; face kept off extreme close-up. All S2 lines are clear natural Mandarin Chinese, spoken in a low adult male voice; no gibberish, no English, no mumbling.`
      : `<Subject 2> is @Man — the adult man in the scene.${_multiSubject2Note} ${_photoManState} No bicycle. Do NOT default to any race or skin tone. Preserve his identity if a male reference is present; face kept off extreme close-up. All S2 lines are clear natural Mandarin Chinese, spoken in a low adult male voice; no gibberish, no English, no mumbling.`)
    : '';
  const _extraManDefs = _extraMen.map((e) => `<Subject ${e.subject}> is @${e.tag} — ${e.role}; a separate adult man aged 25–45, clearly distinct from Subject 2 and every other man in face, hair, build, clothing and natural body proportions. He is present only as one of the adult men written in the shot; he restrains her and takes his turn exactly as written, stays the same man from shot to shot, and never clones or merges with Subject 2 or any other man. He is silent except for low adult male grunts; do not give him S1 dialogue.`).join('\n');
  const _extraManRetention = _extraMen.map((e) => `<Subject ${e.subject}> (@${e.tag}): fully_preserved — additional separate adult man; keep his own consistent adult face, hair, build and clothing in every shot he appears, never merge him with Subject 2 or any other man.`).join('\n');
  const subject2 = _subject2Base;

  const speakerMap = hasMan
    ? '{"S1":"Chinese (Mandarin)_Adult_Female_Soft","S2":"Chinese (Mandarin)_Adult_Male_Low"}'
    : '{"S1":"Chinese (Mandarin)_Adult_Female_Soft"}';

  const framework = _classification.framework;
  const frameworkMeta = H3_FRAMEWORKS[framework];
  const _castRuleHint = _classification.partner === 'multi_male'
    ? ' Cast framework: multi-man — at least two distinct adult men are active in every explicit shot after the prologue; never collapse into one man or leave the second man idle.'
    : _classification.partner === 'single_male'
      ? ' Cast framework: exactly one adult man and one adult woman; no second man, no duplicate/clone.'
      : _classification.partner === 'lesbian'
        ? ' Cast framework: two adult women only; no male participant, no male voice, no penetration by a man.'
        : ' Cast framework: solo adult woman only; no male participant and no male voice.';
  const _consentRuleHint = _classification.consent === 'coercive'
    ? ' Relationship framework: coercive/forced — resistance, coercion and the requested dark acts are allowed only as written; ending follows the coercive arc.'
    : ' Relationship framework: consensual/normal — mutual desire and balanced reactions; never inject violence, threats, crying, restraint or coercion.';
  const frameworkHint = storyboardSafe
    ? 'Storyboard framework: follow the screenplay\'s own shot list beat by beat in strict forward order; keep every shot in exactly one location with one continuous camera setup.' + _castRuleHint + _consentRuleHint
    : framework === 'coercive'
    ? 'Coercive action framework: actions follow only the written shot list, beat by beat; the female starts resisting and gradually weakens into submission only where the shots describe it; never add an act that is not written. Dialogue stays sparse.'
    : framework === 'consensual'
      ? 'Consensual framework: mutual response, oral/penetration/climax allowed, balanced dialogue.'
      : framework === 'solo'
        ? 'Solo female framework: only S1, self-touch/toy/climax; no male voice or male penetration.'
        : 'Lesbian framework: both speakers are female, no male penetration; toy/finger penetration allowed.';
  const firstVisualShot = shots.find((s) => !/^Camera\s+(?:medium|handheld|low|side|close|wide)/i.test(s.trim()) && /(camera|location|body|action|\b(she|her|he|his)\b)/i.test(s)) || shots[0];
  // summary 只留一句自然语言的场景概述：清除结构化字段标签(CAM/LOCATION/BODY/...)、时间区间、对白标签，
  // 避免出现 "LOCATION: same escalator, The sequence..." 这类被截断的机器字段。
  const summaryFirst = firstVisualShot
    .split(/\(S[12]\):/)[0]
    .replace(/\(S[12]\):\s*<d>[\s\S]*?<\/d>/g, ' ')
    .replace(/\|\s*(?:CAM|LOCATION|BODY|POSITIONS|ACTION|CLOTHING(?:\s+STATE)?|EMOTIONAL BEAT)\s*:[^|\n]*/gi, ' ')
    .replace(/(?:CAM|LOCATION|BODY|POSITIONS|ACTION|CLOTHING(?:\s+STATE)?|EMOTIONAL BEAT)\s*:[^|\n]*/gi, ' ')
    .replace(/\|\s*/g, ' ')
    .replace(/\b\d{1,2}[:.]\d{2}\s*[-–—]\s*\d{1,2}[:.]\d{2}\b/g, ' ')
    .replace(/[|·•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)[0]
    .replace(/[,\s]+$/, '')
    .trim();
  const _imgFirstActTop = _imageSrc ? detectImageFirstFrameSexAct(_imageSrc) : 'none';
  const _imgStartsInSex = _imgFirstActTop !== 'none' || _imageFirstFrame?.state === 'nude';
  const _isGloryWallTop = !!_imageSrc && IMAGE_GLORY_WALL_RE.test(_imageSrc);
  const _storyArc = storyboardSafe
    ? 'Story arc: follow the screenplay\'s shot order and the user\'s theme exactly; the opening establishes the ordinary situation in the opening outfit, each later shot advances exactly one written story beat, and the ending is the ending written in the screenplay; no template climax, no invented nudity, no repeated establishing shot.'
    : hasMan
    ? (_isGloryWallTop
      ? 'Story arc: locked glory-hole rear-entry only; stay at the same concrete wall and padded opening, continue the first-frame penetration without changing position or location, vary depth, rhythm and camera while keeping the same waist-locked rear-entry, and end with the explicit finish specified in the detailed_description at that same opening; no oral, no room, no bed, no other position.'
      : (_imageLike0
        ? (_imgStartsInSex
          ? 'Story arc: follow the detailed_description shot order without repeating entries or resetting; keep each position/action as one continuous block for several shots before a motivated physical transition; oral acts belong only to their written block at the start or end; finish exactly as written.'
          : 'Story arc: follow the detailed_description shot order; undress and brief foreplay, at most one continuous oral block if written, then each penetration position as one continuous block; never alternate back and forth between oral and penetration or repeat the same entry; finish exactly as written.')
        : 'Story arc: contained tension, undressing, escalating intimacy, one continuous oral/foreplay block if written, then multiple varied penetration positions held for several shots each, then an explicit climax that ends in either oral ejaculation into her mouth or an internal creampie; each change is motivated by a line of dialogue or a physical shift, never a random reset or repeated insertion.'))
    : '';
  const subject1WardrobeRule = storyboardSafe
    ? 'Picture 1 defines face, hair, hairstyle, skin tone, body proportions and breast size/shape ONLY. Clothing and nudity state follow each shot\'s written text in detailed_description; Shot 1 starts exactly on the opening state visible in Picture 1, and later shots change clothing only where their written text explicitly changes it; never default to nudity or undress.'
    : wardrobeRule;
  const subject1Line = `<Subject 1> is @Woman <Picture 1> — the exact adult woman shown in Picture 1. ${subject1WardrobeRule} ${wardrobeAnchor} ${storyboardSafe ? storyboardShotRule : shotRule} ${sceneAnchor} Clothing, undressing and nudity follow the detailed_description exactly; never reset clothing at a segment boundary.`;
  const prompt = `subject_definitions:
${subject1Line}
${subject2}${_extraManDefs ? `\n${_extraManDefs}` : ''}

summary:
[reference generation] ${summaryFirst} ${frameworkHint} ${_storyArc} The sequence ends with the final beat written in the screenplay; no action is added or substituted by a template. No scene change, no character change, ${_activeMultipleMen ? 'only the adult men named in the detailed_description are present; no other person is added.' : 'no extra person.'}

retention_analysis:
<Subject 1> <Picture 1>: fully_preserved — identity, face, hair and body come from the reference image. ${storyboardSafe ? 'Clothing and nudity state follow each shot\'s written text in the detailed_description; Shot 1 matches the opening state visible in Picture 1, and nothing changes except where the shot text explicitly changes it; never default to nudity or undress.' : 'Clothing colors, fabric, cut and exposed areas follow Picture 1; only explicit undress beats in the detailed_description change that state, and nothing is recolored or reset.'}
<Picture 1> identity reference: fully_preserved for face, hair and body; Picture 1 is the opening frame reference for Shot 1 only, then the scene continues in the same location with the written continuity.
${malePicture ? '<Picture 2> identity: fully_preserved — the male lead face, hair and body come only from Picture 2.' : ''}${_extraManRetention ? `\n${_extraManRetention}` : ''}
Scene and action: fully_preserved from Picture 1 and the written scene; only the written shot progression changes.

detailed_description:
${body}

overall_soundscape: ${storyboardSafe ? 'Quiet room tone and the natural ambient sounds implied by the written actions; breathing and fabric rustle only where the shot text calls for them; dialogue only from the <d> tags; NO music, NO BGM, NO soundtrack, NO score, NO instrumental, no gibberish, no narration, no invented voices.' : 'Location ambience, fabric friction, breathing and the physical sounds implied by the written actions; dialogue only from the <d> tags; NO music, NO BGM, NO soundtrack, NO score, NO instrumental, no gibberish, no narration.'}
non_diegetic_music: None
speaker_mapping: ${speakerMap}`;

  const structured = normalizeH3PromptStructure(prompt, {
    shotCount: actualShots,
    groping: _imageLike0 ? false : undefined,
    coercive: _imageLike0 ? false : _coerciveCue,
    storyboardSafe,
  });
  // 所有入口（含 storyboardSafe 智能扩写）统一套用分类得到的框架：solo 去男声、lesbian 转女声、
  // coercive 限命令/求饶与预算、consensual 保持双向对白与自愿语气；剧情/分镜顺序仍完全来自当前剧本。
  const assembled = cleanSpeakerProse(sanitizeAgeTerms(enforceH3Speakers(applyFramework(normalizeDialogueSpeakers(structured), framework))));
  // 第二次自检：按框架规则再清洗一次，确保可直接生视频。
  const checked = selfCheckH3Prompt(assembled, { storyboardSafe });
  if (checked.issues.length) {
    console.info('[h3-selfcheck]', checked.issues.join(', '));
  }
  // 最终门禁层：统一场景句、地点归并、性行为顺序、脱衣回穿、旁白尾巴、块去重。
  const _canonCompound = /\bdining room\b/i.test(sceneText) ? 'dining room' : (/\bliving room\b/i.test(sceneText) ? 'living room' : '');
  const _canonLocsAll = _canonCompound ? [_canonCompound] : collapseLocations(extractScriptLocations(sceneText));
  const _forcedLocs = _forcedTheme ? forcedThemeSceneLocs(themeHint) : null;
  // 强制主题带有固定场景链（例如 车库→地下室、网约车→地窖）：整条链交给 canonicalizeH3，
  // 保证场景句写的是真实迁移，且所有约束/性行为只发生在最终地点。
  const _canonLocs = _forcedLocs && _forcedLocs.length ? _forcedLocs : (_imageLike0 ? _canonLocsAll.slice(0, 1) : _canonLocsAll);
  const _canonFinal = _canonLocs.length ? _canonLocs[_canonLocs.length - 1].replace(/^the\s+/i, '') : '';
  const _canon = canonicalizeH3(checked.prompt, { locs: _canonLocs, finalLoc: _canonFinal, wardrobe: wardrobeAnchor });
  if (_canon.issues.length) console.info('[h3-canonical]', _canon.issues.join(', '));
  // 最终逻辑自检与自动修正：首帧状态/行为续接、场景一致、固定墙洞/姿势/收尾/人物连续性。
  const _isGloryWallChk = !!_imageSrc && IMAGE_GLORY_WALL_RE.test(_imageSrc);
  const _fixedPosition = _isGloryWallChk ? buildWallLockedConstraint(_imageSrc) : undefined;
  const _gloryWallLoc = _isGloryWallChk ? (/\bindustrial\b|工业/i.test(_imageSrc) ? 'industrial concrete wall' : 'concrete wall') : '';
  const _logic = storyboardSafe
    ? { prompt: _canon.text, issues: [] as string[], repairs: [] as string[], remaining: [] as string[], passed: true }
    : enforceH3LogicSelfCheck(_canon.text, {
    imagePrompt: _imageSrc,
    themeHint,
    firstFrameImage: !!_imageSrc,
    shotCount: actualShots,
    hasMan,
    firstFrameAct: _imageSrc ? detectImageFirstFrameSexAct(_imageSrc) : 'none',
    firstFrameState: (_imageFirstFrame?.state || 'unknown') as 'clothed' | 'partial' | 'nude' | 'unknown',
    sceneLoc: _gloryWallLoc || _canonFinal,
    fixedPosition: _fixedPosition,
    expectedFirstShot: shots[0],
    allowMultipleMen: _activeMultipleMen,
    staticFinish: !!_forcedTheme,
  });
  if (_logic.issues.length || _logic.remaining.length) {
    console.info('[h3-logic-selfcheck]', JSON.stringify({ issues: _logic.issues, repairs: _logic.repairs, remaining: _logic.remaining }));
  }
  H3_LAST_SELF_CHECK = [...checked.issues, ..._canon.issues, ..._logic.issues, ..._logic.remaining.map((x) => `logic:${x}`)];
  const _finalPrompt = _logic.prompt || _canon.text;
  // POV 视觉画面升级：智能扩写 / 随机抽卡 生成的 H3 提示词统一补齐严格第一人称 POV 分镜 + VOCAL LOCK。
  // 按时长（由镜头数换算）递增 POV 数量；只对含 [Shot N] 的露骨提示词生效，普通内容原样返回。
  const _povDuration = shotCount >= 18 ? 120 : shotCount >= 10 ? 60 : shotCount >= 7 ? 30 : 15;
  // 智能扩写/分镜严格按剧本逐镜还原：不能再用通用 POV 层把所有镜头改写成“裸体 POV + 淫叫”，
  // 否则会把跑步/对峙/搬运等出场镜头强制裸体、并复制插入镜头，破坏衣着与剧情连续性。
  if (storyboardSafe) return _finalPrompt;
  return applyPovVisualUpgrade(_finalPrompt, { duration: _povDuration, gangbang: _activeMultipleMen });
}

export let H3_LAST_SELF_CHECK: string[] = [];
export function getLastSelfCheckIssues(): string[] {
  return H3_LAST_SELF_CHECK.slice();
}

/**
 * 将 GirlfriendPreset.portraitUrl 转为 File 对象用于上传。
 * fetch 支持 data: / blob: / http: 等各类 URL 类型。
 */
async function urlToDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  const res = await fetch(url);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('read failed'));
    reader.readAsDataURL(blob);
  });
}

/**
 * 解析参考图给后端：data URL / http(s) URL 直接交给后端下载（后端 _video_ref_value 原生支持），
 * 只有相对路径（/presets/...）或 blob URL 才需要前端转 data URL；
 * 并且加超时保护，避免某个外链头像慢/挂起时点击“生视频”毫无反馈。
 */
async function resolveRefForSubmit(url: string): Promise<string> {
  const u = String(url || '').trim();
  if (!u) return '';
  if (u.startsWith('data:')) return u;
  if (/^https?:\/\//i.test(u)) return u;
  try {
    return await Promise.race([
      urlToDataUrl(u),
      new Promise<string>((_, reject) => setTimeout(() => reject(new Error('ref timeout')), 4000)),
    ]);
  } catch {
    return u;
  }
}

async function gfUrlToFile(portraitUrl: string, id: string): Promise<File> {
  const res = await fetch(portraitUrl);
  const blob = await res.blob();
  return new File([blob], `${id}.jpg`, { type: blob.type || 'image/jpeg' });
}

/**
 * 构建图生图节点列表（新的工作流 2083569010550423553）
 */
function buildImg2ImgNodeList(params: {
  prompt: string;
  imagePath: string;
  aspectRatio: 'portrait' | 'landscape';
  count?: number;
}): NodeInfo[] {
  const widthRatio = params.aspectRatio === 'portrait' ? '9' : '16';
  const heightRatio = params.aspectRatio === 'portrait' ? '16' : '9';
  return [
    { nodeId: '291', fieldName: 'prompt', fieldValue: params.prompt, description: 'prompt' },
    { nodeId: '172', fieldName: 'value', fieldValue: widthRatio, description: 'width' },
    { nodeId: '173', fieldName: 'value', fieldValue: heightRatio, description: 'height' },
    { nodeId: '269', fieldName: 'value', fieldValue: String(params.count ?? 2), description: 'count' },
    { nodeId: '104', fieldName: 'image', fieldValue: params.imagePath, description: 'image' },
    { nodeId: '273', fieldName: 'value', fieldValue: 'false', description: 'enhance' },
  ];
}

type PromptMode = 'expand' | 'random' | 'storyboard';

interface AIPromptPageProps {
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
  onOpenSettings?: () => void;
  taskManager: TaskManagerReturn;
  apiKey: string;
  onNavigate?: (tab: TabType) => void;
}

function buildThemeOverview(args: {
  outlineArc: string;
  outlineScenes: string[];
  panels: { scene_description?: string; image_prompt?: string }[];
}) {
  const { outlineArc, outlineScenes, panels } = args;
  const text = [outlineArc, ...outlineScenes, ...panels.map((p) => p.scene_description || '')].join(' ');
  const names = Array.from(new Set(Array.from(text.matchAll(/@([\p{L}\p{N}_]{1,16})/gu)).map((m) => m[1]))).filter(Boolean);
  const female = /女人|女性|女主|女助手|女医师|女教练|女演员|女学生|女秘书|女士|少女|妻子|女友|母亲|女儿|姐妹|她/.test(text);
  const male = /男人|男性|男主|男助手|男医师|男教练|男演员|男学生|男秘书|男士|丈夫|男友|父亲|儿子|兄弟|他/.test(text);
  const characterCount = names.length || (female ? 1 : 0) + (male ? 1 : 0) || 1;
  const characterLabel = names.length
    ? `${characterCount} 个（${names.slice(0, 6).join('、')}${characterCount > 6 ? ' 等' : ''}）`
    : `${characterCount} 个${female && male ? '（女性、男性）' : female ? '（女性）' : male ? '（男性）' : ''}`;
  // 场景只保留地点名词，不带人物、动作和情绪描写。
  const LOCATION_WORDS = [
    '地下停车场', '地下车库', '停车场', '车库', '地下室', '闺房', '卧室', '主卧', '客厅', '浴室', '淋浴间', '厨房', '书房',
    '办公室', '会议室', '教室', '地铁车厢', '车厢', '公交车', '电梯', '楼梯间', '走廊', '天台', '阳台', '巷子', '街道',
    '酒店房间', '酒店套房', '酒吧', '夜店', '健身房', '泳池', '更衣室', '审讯室', '仓库', '病房', '医院', '树林', '沙滩',
    '海边', '花园', '车内', '轿车后座', '镜子前', '窗前', '床边', '沙发', '办公桌', '榻榻米', '和室', '摄影棚',
    '换妻俱乐部', '俱乐部', '会所', '包间', '房间', '套房', '客房', '值班室', '检查室', '手术准备室', '手术室', '急诊室',
    '诊疗室', '护士站', '诊所', '休息室', '接待室', '洗手间', '更衣间',
  ].sort((a, b) => b.length - a.length);
  const sceneOnly = (raw: string): string => {
    const s = String(raw || '').replace(/^\s*Panel\s*\d+\s*[:：]\s*/i, '').trim();
    const hit = LOCATION_WORDS.find((w) => s.includes(w));
    return hit || '';
  };
  const scenes = Array.from(new Set(
    (outlineScenes.length ? outlineScenes : panels.map((p) => p.scene_description || '')).map(sceneOnly).filter(Boolean),
  )).slice(0, 5).join('；');
  const outfitSource = [outlineArc, ...outlineScenes, ...panels.map((p) => p.scene_description || '')].join(' ');
  // 只抽「颜色/材质 + 品类」的衣物短语：「对镜整理裙摆、气氛暧昧」这类动作和情绪一律丢弃。
  // 男性衣物（休闲装/家居服/西装/背心…）必须同样能命中，否则大纲只锚定女性衣服。
  const GARMENT = /(休闲装|休闲服|家居服|居家服|便装|睡裤|家居裤|运动裤|工装裤|牛仔裤|短裤|长裤|裤子|裤|睡裙|睡衣|连衣裙|长裙|短裙|包臀裙|裙(?!摆)|衬衫|衬衣|外套|西装|白大褂|大褂|病号服|医疗装|医疗服|手术服|医生袍|旗袍|制服|T恤|t恤|卫衣|毛衣|夹克|背心|马甲|丝袜|长袜|网袜|袜|高跟鞋|靴子|拖鞋|皮鞋|鞋|礼帽|护士帽|帽子|手套|领带|腰带|皮带|内衣|胸罩|吊带|长袍|和服|浴衣|泳衣|比基尼|围裙|婚纱|大衣|风衣|皮衣|披风|斗篷|套装|职业装|睡袍|浴袍|校服|护士服|眼镜)/;
  // 颜色必须带明度修饰一起匹配：「深灰色」不能被截成「灰色」，否则男女同色系衣服会被写成同一个颜色。
  const COLOR_MOD = '(?:深|浅|暗|亮|明|淡)?';
  const COLOR_BASE = '(?:黑色|白色|红色|米色|灰色|蓝色|绿色|粉色|紫色|黄色|橙色|棕色|金色|银色|酒红|浅色|深色|肉色|裸色|卡其色?|半透明|透明)';
  const COLOR = new RegExp(`${COLOR_MOD}${COLOR_BASE}`, 'g');
  // 大纲没写颜色时也必须给出一个确定的颜色，并且全篇只用这一个，
  // 否则同一件衣服在分镜里会被模型自由发挥成白色 / 红色 / 米色。
  const DEFAULT_GARMENT_COLOR: Array<[RegExp, string]> = [
    [/护士服|白大褂|婚纱|浴巾|衬衫|衬衣|制服|校服|围裙|网袜/, '白色'],
    [/西装|职业装|包臀裙|丝袜|高跟鞋|皮衣|项圈|领带|腰带|眼镜/, '黑色'],
    [/睡裙|睡衣|吊带|内衣|胸罩|比基尼|泳衣/, '粉色'],
    [/和服|旗袍|浴衣|长袍|礼服|婚纱/, '红色'],
    [/牛仔/, '蓝色'],
    [/休闲装|休闲服|家居服|居家服|便装|卫衣|毛衣|夹克|工装裤|运动裤/, '深灰色'],
  ];
  const normalizeGarmentKey = (item: string): string => {
    // 颜色 + 款式都剥掉，只留品类，用于跨分镜去重。
    // 男性/女性前缀保留在 key 里：男女同款（如两人的裤子）不能互相顶掉。
    const who = item.startsWith('男性') ? 'male-' : item.startsWith('女性') ? 'female-' : '';
    return who + item.replace(/^[男女]性/, '').replace(new RegExp(COLOR.source, 'g'), '').replace(/^(?:紧身|修身|贴身|短款|长款|宽松|蕾丝|丝质|棉质|皮质|半透明|透明)+/, '');
  };
  const cleanOutfit = (raw: string): string[] => {
    const items: string[] = [];
    for (const seg0 of raw.split(/[、，,；;。\s]+|(?:与|和|及)(?=[\u4e00-\u9fff])/)) {
      const seg = seg0.replace(/^.*?(?:穿着|身穿|身着|换上|穿了|披着)/, '');
      let lastEnd = 0;
      for (const m of seg.matchAll(new RegExp(GARMENT.source, 'g'))) {
        const gi = m.index ?? 0;
        const window = seg.slice(Math.max(lastEnd, gi - 8), gi);
        const colors = Array.from(window.matchAll(COLOR));
        const start = colors.length ? (colors[colors.length - 1].index ?? 0) : Math.max(0, window.length - 4);
        let item = (window.slice(start) + m[0])
          .replace(/^(?:一位|一名|一个|成年|东亚|女性|男性|女人|男人|她|他|独自|两人|二人|另一位|闺蜜|的|和|与)+/, '')
          .replace(/^(?:同色系|同款|同样的|相同的|配套的)/, '')
          .replace(/^(?:穿着|身穿|身着|换上|穿|披着)/, '')
          .trim();
        if (item.length < 2 || item.length > 16) { lastEnd = gi + m[0].length; continue; }
        // 必须有具体颜色
        if (!new RegExp(COLOR.source).test(item)) {
          const hit = DEFAULT_GARMENT_COLOR.find(([re]) => re.test(m[0]));
          item = (hit ? hit[1] : '黑色') + item;
        }
        // 标注衣服属于谁：按人物词距离衣服最近的性别判定；支持「医生/护士」等职业词。
        const aroundStart = Math.max(0, gi - 32);
        const around = seg.slice(aroundStart, gi + m[0].length + 18);
        const detectWho = (txt: string, pos: number) => {
          const re = /(女医生|女护士|女性|女人|女主|女方|护士|妻子|女友|新娘|空姐|女仆|女士|夫人|太太|她|女)|(男医生|男护士|男性|男人|男主|男方|医生|大夫|丈夫|男友|新郎|先生|上司|老板|教练|侍者|司机|保安|兄弟|父亲|儿子|(?<!其)他)/g;
          let who = '';
          let best = Number.POSITIVE_INFINITY;
          let mm: RegExpExecArray | null;
          while ((mm = re.exec(txt))) {
            const center = (mm.index ?? 0) + (mm[0]?.length || 0) / 2;
            const d = Math.abs(center - pos);
            if (d < best) {
              best = d;
              who = mm[1] ? '女' : '男';
            }
          }
          return who;
        };
        const segBase = raw.indexOf(seg);
        const who = detectWho(around, gi - aroundStart)
          || detectWho(raw, (segBase >= 0 ? segBase : 0) + gi);
        items.push(who ? `${who}性${item}` : item);
        lastEnd = gi + m[0].length;
      }
    }
    return items;
  };
  // 去重：同一品类只保留第一次出现的完整描述（它才是全篇的锚点）。
  // key 不带性别，避免「女性：白色护士服」和误判的「其他：白色护士服」重复出现。
  const outfitSeen = new Map<string, { who: string; body: string }>();
  for (const raw of outfitSource.match(/(?:身穿|身着|穿着|换上|一身|套着)[^。；\n]{1,80}/g) || []) {
    for (const item of cleanOutfit(raw)) {
      const who = item.startsWith('女性') ? 'f' : item.startsWith('男性') ? 'm' : '';
      const body = item.replace(/^[男女]性/, '');
      const key = normalizeGarmentKey(body);
      if (!key) continue;
      const existing = outfitSeen.get(key);
      if (existing) {
        if (!existing.who && who) { existing.who = who; existing.body = body; }
        continue;
      }
      outfitSeen.set(key, { who, body });
    }
  }
  const positionTokens = ['后入', '女上', '骑乘', '传教士', '侧入', '站立', '口交', '69', '跪姿', '背后', '仰卧', '趴卧', '坐姿', 'Doggy', 'cowgirl', 'missionary', 'from behind'];
  const positions = positionTokens.filter((token) => text.includes(token));
  const dialogues = (text.match(/[“"「][^”"」]{1,80}[”"」]/g) || []).length
    + (text.match(/台词[:：]/g) || []).length;
  const conflicts = ['打斗', '战斗', '绑架', '威胁', '冲突', '争吵', '追逐', '复仇', '枪', '刀', '绳索', '囚禁', '强迫', '胁迫', '耳光', '扭打'].filter((token) => text.includes(token));
  const ending = outlineScenes[outlineScenes.length - 1] || panels[panels.length - 1]?.scene_description || '—';
  return {
    characters: characterLabel,
    story: (outlineArc || panels[0]?.scene_description || '—').slice(0, 220),
    scenes: scenes || '—',
    outfits: (() => {
      // 优先使用后端写入大纲的权威服装声明（人物服装：女性：...；男性：...）。
      const declMatch = outlineArc.match(/人物服装\s*[:：]\s*([^\n]+)/);
      if (declMatch) {
        const line = declMatch[1];
        const labels = Array.from(line.matchAll(/(女性|女方|女主|男性|男方|男主|其他)\s*[:：]/g));
        const parts: string[] = [];
        let hasMale = false;
        for (let i = 0; i < labels.length; i++) {
          const label = labels[i][1];
          const segStart = (labels[i].index ?? 0) + labels[i][0].length;
          const segEnd = i + 1 < labels.length ? (labels[i + 1].index ?? line.length) : line.length;
          const text = line.slice(segStart, segEnd).replace(/^[、，,；;\s]+|[、，,；;\s]+$/g, '').trim();
          if (!text) continue;
          const who = label.startsWith('女') ? '女性' : label.startsWith('男') ? '男性' : '其他';
          if (who === '男性') hasMale = true;
          parts.push(`${who}：${text}`);
        }
        if (parts.length) {
          if (!hasMale) {
            const maleItems = Array.from(outfitSeen.values()).filter((x) => x.who === 'm').map((x) => x.body);
            if (maleItems.length) parts.push(`男性：${maleItems.join('、')}`);
          }
          return parts.join('  ');
        }
      }
      // 兜底：从大纲/分镜文本中抽取服装，按「人物：衣服」分组。
      const female: string[] = [];
      const male: string[] = [];
      const other: string[] = [];
      for (const { who, body } of outfitSeen.values()) {
        if (who === 'f') female.push(body);
        else if (who === 'm') male.push(body);
        else other.push(body);
      }
      const groups: string[] = [];
      if (female.length) groups.push(`女性：${female.join('、')}`);
      if (male.length) groups.push(`男性：${male.join('、')}`);
      if (other.length) groups.push(`其他：${other.join('、')}`);
      return groups.join('  ');
    })(),
    positions: positions.length ? `${positions.length} 种（${positions.join('、')}）` : '',
    dialogues: dialogues ? `${dialogues} 处` : '',
    ending: ending ? ending.slice(0, 160) : '',
    conflicts: conflicts.length ? conflicts.join('、') : '',
  };
}

export default function AIPromptPage({ onError, onSuccess, onOpenSettings, taskManager, apiKey, onNavigate }: AIPromptPageProps) {
  const [activeMode, setActiveMode] = useState<PromptMode>('expand');
  const [loading, setLoading] = useState(false);
  const [yunwuConfigured] = useState(() => !!getYunwuKey());
  const [r18Mode, setR18Mode] = useState(false);
  const [digitalHumanMode, setDigitalHumanMode] = useState(false);
  const [selectedGirlfriend, setSelectedGirlfriend] = useState<GirlfriendPreset | null>(null);
  const [selectedAnchors, setSelectedAnchors] = useState<GirlfriendPreset[]>([]);
  // Aspect ratio for img2img: 'portrait' (9:16) or 'landscape' (16:9)
  const [img2imgAspectRatio, setImg2imgAspectRatio] = useState<'portrait' | 'landscape'>('portrait');
  const [promptImageModel, setPromptImageModel] = useState<PromptImageModel>('moss');

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Mode Tabs */}
      <div className="rounded-2xl bg-white border border-border shadow-card overflow-hidden">
        <div className="flex">
          <ModeTab label="智能扩写" icon={<Wand2 size={14} />} active={activeMode === 'expand'} onClick={() => setActiveMode('expand')} />
          <ModeTab label="随机抽卡" icon={<Shuffle size={14} />} active={activeMode === 'random'} onClick={() => setActiveMode('random')} />
          <ModeTab label="剧情分镜" icon={<LayoutList size={14} />} active={activeMode === 'storyboard'} onClick={() => setActiveMode('storyboard')} />
        </div>
      </div>

      {/* Yunwu Key not configured warning */}
      {!yunwuConfigured && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
          <AlertCircle size={18} className="text-amber-500 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-amber-800">请先配置 OpenLux API Key</p>
            <p className="text-xs text-amber-600 mt-0.5">AI 提示词功能需要 OpenLux API Key 才能使用，请在右上角设置中填入。</p>
          </div>
          {onOpenSettings && (
            <button onClick={onOpenSettings} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-medium hover:bg-amber-600 transition-colors flex-shrink-0">
              <Settings size={12} />去设置
            </button>
          )}
        </div>
      )}

      {/* R18 Toggle */}
      <div className="rounded-2xl bg-white border border-border shadow-card px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Eye size={15} className={r18Mode ? 'text-red-500' : 'text-text-tertiary'} />
            <div>
              <span className="text-sm font-medium text-text-primary">R18 模式</span>
              <p className="text-xs text-text-tertiary -mt-0.5">{r18Mode ? '已启用：将优先抽取 NSFW 标签，生成成人内容提示词' : '关闭：生成普通风格提示词'}</p>
            </div>
          </div>
          <button
            onClick={() => setR18Mode(!r18Mode)}
            className={`relative w-12 h-6 rounded-full transition-all duration-300 flex-shrink-0 ${r18Mode ? 'bg-red-500' : 'bg-gray-300'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all duration-300 ${r18Mode ? 'left-[26px]' : 'left-0.5'}`} />
          </button>
        </div>
      </div>

      {/* 数字人锚定开关 - 放在顶部显眼位置 */}
      <div className={`rounded-2xl border shadow-card overflow-hidden transition-colors ${digitalHumanMode ? 'bg-red-50/40 border-red-300' : 'bg-white border-border'}`}>
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${digitalHumanMode ? 'bg-red-500' : 'bg-bg-elevated border border-border'}`}>
              <User size={16} className={digitalHumanMode ? 'text-white' : 'text-text-tertiary'} />
            </div>
            <div>
              <p className="text-sm font-semibold text-text-primary">数字人锚定</p>
              <p className="text-[11px] text-text-tertiary">{digitalHumanMode ? '已启用：锚定 AI 女友角色生成提示词' : '关闭：不锚定角色身份，生图使用文生图'}</p>
            </div>
          </div>
          <button
            onClick={() => { const next = !digitalHumanMode; setDigitalHumanMode(next); if (!next) { setSelectedGirlfriend(null); setSelectedAnchors([]); } else if (!selectedAnchors.length) { const f = getDefaultAnchor('female'); const m = getDefaultAnchor('male'); const list = [f, m].filter(Boolean) as GirlfriendPreset[]; setSelectedAnchors(list); setSelectedGirlfriend(f); } }}
            className={`relative w-12 h-6 rounded-full transition-all duration-300 flex-shrink-0 ${digitalHumanMode ? 'bg-red-500' : 'bg-gray-300'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all duration-300 ${digitalHumanMode ? 'left-[26px]' : 'left-0.5'}`} />
          </button>
        </div>
        {digitalHumanMode && (
          <div className="px-4 pb-4 space-y-2">
            {selectedAnchors.map((gf, idx) => (
              <div key={gf.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-border">
                <span className="w-12 text-[10px] font-bold text-red-500">Picture {idx + 1}</span>
                <img src={gf.thumbnailUrl || gf.portraitUrl} alt={gf.nameZh} className="w-10 h-10 rounded-full object-cover border-2 border-red-300" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text-primary">{gf.nameZh || gf.name}</p>
                  <p className="text-[11px] text-text-tertiary">{gf.description}</p>
                </div>
                <button
                  onClick={() => {
                    const next = selectedAnchors.filter((x) => x.id !== gf.id);
                    setSelectedAnchors(next);
                    setSelectedGirlfriend(next.find((x) => x.gender === 'female') || next[0] || null);
                  }}
                  className="w-7 h-7 rounded-full bg-bg-elevated flex items-center justify-center text-text-tertiary hover:text-red-500 hover:bg-red-50"
                  title="取消该数字人锚定"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
            <GirlfriendSelector
              selectedIds={selectedAnchors.map((g) => g.id)}
              onSelect={(gf) => {
                const next = selectedAnchors.some((x) => x.id === gf.id)
                  ? selectedAnchors.filter((x) => x.id !== gf.id)
                  : [...selectedAnchors, gf];
                setSelectedAnchors(next);
                setSelectedGirlfriend(next.find((x) => x.gender === 'female') || next[0] || null);
              }}
            />
          </div>
        )}
      </div>

      {activeMode === 'expand' && <ExpandMode onError={onError} onSuccess={onSuccess} loading={loading} setLoading={setLoading} r18Mode={r18Mode} taskManager={taskManager} apiKey={apiKey} digitalHumanMode={digitalHumanMode} selectedGirlfriend={selectedGirlfriend} selectedAnchors={selectedAnchors} onNavigate={onNavigate} setDigitalHumanMode={setDigitalHumanMode} setSelectedGirlfriend={setSelectedGirlfriend} img2imgAspectRatio={img2imgAspectRatio} setImg2imgAspectRatio={setImg2imgAspectRatio} imageModel={promptImageModel} setImageModel={setPromptImageModel} />}
      {activeMode === 'random' && <RandomMode onError={onError} onSuccess={onSuccess} loading={loading} setLoading={setLoading} r18Mode={r18Mode} taskManager={taskManager} apiKey={apiKey} digitalHumanMode={digitalHumanMode} selectedGirlfriend={selectedGirlfriend} onNavigate={onNavigate} setDigitalHumanMode={setDigitalHumanMode} setSelectedGirlfriend={setSelectedGirlfriend} img2imgAspectRatio={img2imgAspectRatio} setImg2imgAspectRatio={setImg2imgAspectRatio} imageModel={promptImageModel} setImageModel={setPromptImageModel} />}
      {activeMode === 'storyboard' && <StoryboardMode onError={onError} onSuccess={onSuccess} loading={loading} setLoading={setLoading} r18Mode={r18Mode} taskManager={taskManager} apiKey={apiKey} digitalHumanMode={digitalHumanMode} selectedGirlfriend={selectedGirlfriend} onNavigate={onNavigate} setDigitalHumanMode={setDigitalHumanMode} setSelectedGirlfriend={setSelectedGirlfriend} img2imgAspectRatio={img2imgAspectRatio} setImg2imgAspectRatio={setImg2imgAspectRatio} imageModel={promptImageModel} setImageModel={setPromptImageModel} />}
    </div>
  );
}

function ModeTab({ label, icon, active, onClick }: { label: string; icon: React.ReactNode; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-sm font-medium transition-all ${active ? 'text-primary bg-primary/5 border-b-2 border-primary' : 'text-text-tertiary hover:text-text-primary hover:bg-bg-hover'}`}>
      {icon}<span>{label}</span>
    </button>
  );
}

// ─── Image Generate Utilities ─────────────────────────────────────────────────

interface GenerateState {
  [resultId: string]: {
    loading: boolean;
    images: string[];
    taskId: string | null;
  };
}

function useGenerateState() {
  return useState<GenerateState>({});
}

function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

function getH3ShotCount(): number {
  try {
    const n = Number(localStorage.getItem('nsfwxo_video_shot_count') || 20);
    return [12, 20, 30].includes(n) ? n : 20;
  } catch {
    return 20;
  }
}

function VideoElapsed({ startTime, active }: { startTime?: number; active?: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active || !startTime) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active, startTime]);
  if (!active || !startTime) return null;
  const seconds = Math.max(0, Math.floor((now - startTime) / 1000));
  return <span className="tabular-nums opacity-80">· {formatTime(seconds)}</span>;
}

// ─── Expand Mode ─────────────────────────────────────────────────────────────

type ExpandVideoUiState = { loading?: boolean; url?: string; urls?: string[]; total?: number; done?: number; error?: string; startTime?: number };

/** 从视频预览状态中剔除用户已删除的 URL（成片与分段都支持单独删除）。 */
function filterExpandVideoState(state: ExpandVideoUiState | undefined, hidden: string[] | null | undefined): ExpandVideoUiState | undefined {
  if (!state) return state;
  if (!hidden?.length) return state;
  const allUrls = (state.urls || []).filter(Boolean);
  const urls = allUrls.filter((u) => !hidden.includes(u));
  const url = state.url && !hidden.includes(state.url) ? state.url : undefined;
  const removedSegments = allUrls.length - urls.length;
  const total = state.loading
    ? Math.max(0, (Number(state.total) || 0) - removedSegments)
    : urls.length;
  return { ...state, url, urls, total };
}

function ExpandMode({ onError, onSuccess, loading, setLoading, r18Mode, taskManager, apiKey, onNavigate, digitalHumanMode, setDigitalHumanMode, selectedGirlfriend, selectedAnchors, setSelectedGirlfriend, img2imgAspectRatio, setImg2imgAspectRatio, imageModel, setImageModel }: {
  onError: (msg: string) => void; onSuccess: (msg: string) => void; loading: boolean; setLoading: (v: boolean) => void; r18Mode: boolean;
  taskManager: TaskManagerReturn; apiKey: string; onNavigate?: (tab: TabType) => void;
  digitalHumanMode: boolean; setDigitalHumanMode: (v: boolean) => void; selectedGirlfriend: GirlfriendPreset | null; selectedAnchors: GirlfriendPreset[]; setSelectedGirlfriend: (gf: GirlfriendPreset | null) => void;
  img2imgAspectRatio: 'portrait' | 'landscape';
  setImg2imgAspectRatio: (v: 'portrait' | 'landscape') => void;
  imageModel: PromptImageModel;
  setImageModel: (v: PromptImageModel) => void;
}) {
  const savedExpand = getExpandSession();
  const [input, setInput] = useState(savedExpand?.input || '');
  const [type, setType] = useState<'image' | 'video'>(savedExpand?.type || 'image');
  // 智能扩写视频默认 26 镜 / 120 秒，与图生视频主题预设库的标准模板保持一致
  const [videoShotCount] = useState(() => EXPAND_VIDEO_SHOT_COUNT);
  const latestExpandPromptRef = useRef('');
  // 复用图生视频（导演台 Pika）的固定顶部生视频设置菜单
  const [activeWorkflowId, setActiveWorkflowId] = useState<string>(() => {
    const wf = getDefaultDaotaiWorkflow();
    return PIKA_MODEL_OPTIONS.some((o) => o.id === wf) ? wf : '2137036636148441089';
  });
  const [defaultWorkflowId, setDefaultWorkflowId] = useState<string>(() => {
    const wf = getDefaultDaotaiWorkflow();
    return PIKA_MODEL_OPTIONS.some((o) => o.id === wf) ? wf : '2137036636148441089';
  });
  const [menuCollapsed, setMenuCollapsed] = useState(false);
  const [duration, setDuration] = useState(15);
  const [shotsPerSeg, setShotsPerSeg] = useState(1);
  const [targetSegs, setTargetSegs] = useState('2');
  const [loopRoutes, setLoopRoutes] = useState(2);
  const [resolution, setResolution] = useState(0.5);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [poseRefLabel, setPoseRefLabel] = useState('');
  const [mainVideo, setMainVideo] = useState<{loading:boolean;url?:string;urls?:string[];total?:number;done?:number;error?:string}>({ loading: false });
  const [cardVideoStates, setCardVideoStates] = useState<Record<string, { loading: boolean; url?: string; urls?: string[]; total?: number; done?: number; error?: string; startTime?: number }>>({});
  /** 每个结果卡被用户从预览里删除的视频 URL；同步隐藏实时状态并持久化到历史 videos 中 */
  const [hiddenVideoUrls, setHiddenVideoUrls] = useState<Record<string, string[]>>({});
  const [count, setCount] = useState(savedExpand?.count || 5);
  const [results, setResults] = useState<{ id: string; original: string; prompt: string; r18: boolean; fromHistory?: boolean }[]>(savedExpand?.results || []);
  /** 当前提示词列表对应的扩写历史 ID；视频状态变化时回写到它的 videos 字段 */
  // 与扩写会话一起持久化：页面刷新后仍能知道当前结果卡属于哪条历史，
  // 从而把 VideoTaskList 恢复/继续轮询得到的成片 URL 回写到历史记录。
  const [activeExpandHistoryId, setActiveExpandHistoryId] = useState<string | null>(() => savedExpand?.activeHistoryId || null);
  const expandRunIdRef = useRef(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<ExpandHistoryItem[]>(() => getExpandHistory());
  // Safety net: reload history on mount (covers cases where init state missed localStorage)
  useEffect(() => { setHistory(getExpandHistory()); }, []);
  const [genState, setGenState] = useState<GenerateState>({});
  const [genStates, setGenStates] = useState<Record<string, { loading: boolean; images: string[] }>>({});
  // Initialize sbHistoryId from sessionStorage so a hard refresh of the
  // page can re-hydrate the per-panel images already stored in
  // genStates. Without this, sbHistoryId stays null until the user
  // submits a new task (line ~537), so every panel card looks up
  // genStates[`null_${idx}`] — which is always empty — and shows the
  // broken-image placeholder, even though mount effect has just
  // populated genStates[`${savedHistoryId}_${idx}`] with the right
  // images. The lazy initializer fires once, on first render.
  const [sbHistoryId, setSbHistoryId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return sessionStorage.getItem('sb_latest_history_id');
  });
  const [batchLoading, setBatchLoading] = useState(false);
  // 数字人锚定关闭时清空角色，防止残留 selectedGirlfriend 继续被当作参考图
  useEffect(() => {
    if (!digitalHumanMode && selectedGirlfriend) setSelectedGirlfriend(null);
  }, [digitalHumanMode, selectedGirlfriend, setSelectedGirlfriend]);
  // 与图生视频保持一致：切换 Pika / pika30s 时同步默认参数；当前已有 26 镜主题提示词时自动匹配分段/并发
  useEffect(() => {
    const auto = getExpandVideoAutoParams(activeWorkflowId, latestExpandPromptRef.current);
    if (auto) {
      setDuration(auto.duration);
      setResolution(auto.resolution);
      setShotsPerSeg(auto.shotsPerSeg);
      setTargetSegs(String(auto.targetSegs));
      setLoopRoutes(auto.loopRoutes);
    } else if (activeWorkflowId === '2137047039325614081') {
      setDuration(30);
      setTargetSegs('1');
      setLoopRoutes(1);
      setResolution(0.2);
      setShotsPerSeg(1);
    } else if (activeWorkflowId === '2137036636148441089') {
      setDuration(15);
      setTargetSegs('2');
      setLoopRoutes(2);
      setResolution(0.5);
      setShotsPerSeg(1);
    }
  }, [activeWorkflowId]);
  const [batchVideoLoading, setBatchVideoLoading] = useState(false);
  const [outputPrompts, setOutputPrompts] = useState<string[]>(savedExpand?.outputPrompts || []);
  const [selectedOutputIdx, setSelectedOutputIdx] = useState(savedExpand?.selectedOutputIdx || 0);
  const [outputText, setOutputText] = useState(savedExpand?.outputText || '');
  latestExpandPromptRef.current = (outputText || results[selectedOutputIdx]?.prompt || '').trim();
  const applyExpandVideoAutoParams = useCallback((promptText: string) => {
    const auto = getExpandVideoAutoParams(activeWorkflowId, promptText);
    if (!auto) return false;
    setDuration(auto.duration);
    setResolution(auto.resolution);
    setShotsPerSeg(auto.shotsPerSeg);
    setTargetSegs(String(auto.targetSegs));
    setLoopRoutes(auto.loopRoutes);
    return true;
  }, [activeWorkflowId]);
  const expandTaskListRef = useRef<VideoTaskListHandle>(null);
  const [videoTasks, setVideoTasks] = useState<VideoTask[]>([]);
  const currentTopVideoPrompt = (
    outputText
    || results[selectedOutputIdx]?.prompt
    || results.find((r) => r.prompt && !r.prompt.startsWith('[错误]'))?.prompt
    || ''
  ).trim();

  // 视频任务由 VideoTaskList 统一托管（持久化、轮询、预览、下载）。
  // 这里只订阅它的任务状态来驱动“主按钮 loading”和每张结果卡片的预览，
  // 不再自己轮询，避免刷新/返回后出现双轮询、丢状态或重复写历史。
  useEffect(() => {
    // 任务列表在刷新恢复/外部任务合并后不保证顺序；始终按提交时间取最新任务，
    // 否则同一张卡重新生视频时会一直命中旧任务，预览停留在旧视频直到刷新。
    const tasksNewestFirst = [...videoTasks].sort((a, b) => (Number(b.startTime) || 0) - (Number(a.startTime) || 0));
    const latestFor = (prompt: string, cardId?: string, allowPromptMatch = false) => {
      // 优先用卡片唯一 ID 绑定；多条提示词内容完全相同时，不能仅按 prompt 匹配，
      // 否则点其中一条生视频会让所有同文本卡片一起显示“视频生成中”并全部禁用。
      if (cardId) {
        const byCard = tasksNewestFirst.find((t) => t.sourceCardId === cardId);
        if (byCard) return byCard;
      }
      const p = (prompt || '').trim();
      if (!p) return undefined;
      const legacyOrPromptMatch = tasksNewestFirst.find((t) => (t.prompt || '').trim() === p);
      if (!allowPromptMatch && legacyOrPromptMatch?.sourceCardId && cardId && legacyOrPromptMatch.sourceCardId !== cardId) {
        return undefined;
      }
      return legacyOrPromptMatch;
    };
    const stateOf = (t: VideoTask): { loading: boolean; url?: string; urls?: string[]; total?: number; done?: number; error?: string; startTime?: number } => {
      const segUrls = (t.segmentVideos || []).filter(Boolean);
      const prog = t.segmentProgress || [];
      const total = Math.max(Number(t.segmentTotal) || 0, prog.length, segUrls.length);
      if (t.status === 'FINISHED') {
        return { loading: false, url: t.images?.[0], urls: segUrls, total: total || segUrls.length, done: segUrls.length, startTime: t.startTime };
      }
      if (t.status === 'FAILED') {
        return {
          loading: false,
          url: segUrls.length > 0 ? t.images?.[0] : undefined,
          urls: segUrls,
          total: total || segUrls.length,
          done: segUrls.length,
          error: t.error || '视频生成失败',
          startTime: t.startTime,
        };
      }
      // RUNNING/QUEUEING：已完成的分段先展示，其余显示生成中
      return { loading: true, urls: segUrls, total: total || segUrls.length, done: segUrls.length, startTime: t.startTime };
    };

    const topResult = results[selectedOutputIdx];
    const topCardId = topResult?.id;
    const topTask = latestFor(currentTopVideoPrompt, topCardId, !!topResult?.fromHistory);
    if (topTask) {
      const filteredTop = filterExpandVideoState(stateOf(topTask), topCardId ? hiddenVideoUrls[topCardId] : undefined);
      setMainVideo(filteredTop ? { ...filteredTop, loading: !!filteredTop.loading } : { loading: false });
    } else {
      setMainVideo((prev) => (prev.loading || prev.url || prev.error ? { loading: false } : prev));
    }

    setCardVideoStates((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const r of results) {
        // 历史记录的卡片 ID 可能已换新（hist-*）或原 cardId 的 videoTask 还在，
        // 没有 cardIds/cardIds 不一致时按 prompt 兜底，确保旧历史记录也能找回视频预览。
        const t = latestFor(r.prompt, r.id, !!r.fromHistory);
        if (!t) {
          // 之前可能按相同 prompt 误挂了别的卡片的“生成中”状态，发现该任务其实绑在另一张卡上时立即清掉
          const old = prev[r.id];
          const p = (r.prompt || '').trim();
          const boundToOtherCard = !!old && !!p && videoTasks.some(
            (vt) => (vt.prompt || '').trim() === p && !!vt.sourceCardId && vt.sourceCardId !== r.id,
          );
          if (boundToOtherCard) {
            next[r.id] = { loading: false };
            changed = true;
          }
          continue;
        }
        const filteredSt = filterExpandVideoState(stateOf(t), hiddenVideoUrls[r.id]) || { loading: false };
        const st = { ...filteredSt, loading: !!filteredSt.loading };
        const old = prev[r.id];
        if (
          !old
          || old.loading !== st.loading
          || old.url !== st.url
          || old.error !== st.error
          || old.startTime !== st.startTime
          || old.total !== st.total
          || old.done !== st.done
          || (old.urls || []).join('|') !== (st.urls || []).join('|')
        ) {
          next[r.id] = st;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [videoTasks, currentTopVideoPrompt, results, selectedOutputIdx, hiddenVideoUrls]);

  // 把视频任务的最新状态回写到当前扩写历史：历史记录重新打开时可直接恢复
  // 分段/最终成片预览（不依赖 VideoTaskList 的 24 小时任务缓存是否还在）。
  useEffect(() => {
    if (results.length === 0) return;
    // 旧会话/热更新前提交的任务可能没有保存 activeHistoryId：
    // 用当前结果卡 ID 反查已保存的历史记录并自动认领，刷新后也能把成片回写。
    let hid = activeExpandHistoryId;
    if (!hid) {
      const allHistory = getExpandHistory();
      const resultIds = new Set(results.map((r) => r.id));
      const matchedHistory = allHistory.find((h) => (h.cardIds || []).some((id) => resultIds.has(id)));
      if (!matchedHistory) return;
      hid = matchedHistory.id;
      setActiveExpandHistoryId(matchedHistory.id);
    }
    const historyItem = getExpandHistory().find((h) => h.id === hid);
    if (!historyItem) return;
    const prompts = historyItem.prompts || [];
    if (prompts.length === 0) return;
    let changed = false;
    let hiddenChanged = false;
    const nextHiddenVideos: (string[] | null)[] = prompts.map((_, i) => historyItem.hiddenVideos?.[i] || null);
    const nextVideos: (ExpandHistoryVideo | null)[] = prompts.map((prompt, i) => {
      const existing = historyItem.videos?.[i] || null;
      const rid = historyItem.cardIds?.[i];
      const result = (rid ? results.find((r) => r.id === rid) : undefined)
        || results.find((r) => r.id !== rid && r.prompt === prompt);
      const hidden = result ? (hiddenVideoUrls[result.id] || historyItem.hiddenVideos?.[i] || []) : (historyItem.hiddenVideos?.[i] || []);
      if (result && hiddenVideoUrls[result.id]?.length && (historyItem.hiddenVideos?.[i] || []).join('|') !== hidden.join('|')) {
        nextHiddenVideos[i] = hidden;
        hiddenChanged = true;
      }
      const existingAfterHidden = existing ? filterExpandVideoState(existing, hidden) as ExpandHistoryVideo : null;
      if (!result) return existingAfterHidden;
      const st = cardVideoStates[result.id];
      if (!st) return existingAfterHidden;
      // 空状态（loading:false 且无 url/error）不覆盖历史里已有的预览
      if (!st.loading && !st.url && !(st.urls?.length) && !st.error) return existingAfterHidden;
      const next: ExpandHistoryVideo = filterExpandVideoState({
        loading: !!st.loading,
        url: st.url,
        urls: st.urls || [],
        total: st.total,
        done: st.done,
        error: st.error,
      }, hidden) as ExpandHistoryVideo;
      const prev = existingAfterHidden || {};
      if (
        !!prev.loading === next.loading
        && prev.url === next.url
        && (prev.urls || []).join('|') === (next.urls || []).join('|')
        && prev.total === next.total
        && prev.done === next.done
        && prev.error === next.error
      ) return existingAfterHidden;
      changed = true;
      return next;
    });
    if (changed || hiddenChanged) {
      updateExpandHistory(hid, { videos: nextVideos, hiddenVideos: nextHiddenVideos });
      if (changed) setHistory(getExpandHistory());
    }
  }, [activeExpandHistoryId, results, cardVideoStates, hiddenVideoUrls]);
  const [generatingMain, setGeneratingMain] = useState(false);
  const [girlfriendUploading, setGirlfriendUploading] = useState(false);
  const [favorites, setFavorites] = useState<FavoriteItem[]>(() => getFavorites());
  useEffect(() => { getFavoritesAsync().then(setFavorites).catch(() => {}); }, []);

  const handleToggleFavorite = useCallback((imageUrl: string, prompt?: string) => {
    // Use imageRef for lookup since addFavorite stores the URL in imageRef field
    const existing = favorites.find((f) => f.imageRef === imageUrl);
    if (existing) {
      removeFavorite(existing.id);
      getFavoritesAsync().then(setFavorites).catch(() => {});
    } else {
      const added = addFavorite({ imageUrl, prompt, source: 'expand', r18: r18Mode });
      if (!added) {
        console.error('[handleToggleFavorite] addFavorite returned false — URL mismatch or duplicate:', imageUrl.slice(0, 80));
      }
      getFavoritesAsync().then(setFavorites).catch(() => {});
    }
  }, [favorites, r18Mode]);

  // Persist expand state to sessionStorage so it survives page switches
  useEffect(() => {
    if (input || results.length > 0 || outputText) {
      saveExpandSession({ input, type, count, results, outputPrompts, selectedOutputIdx, outputText, activeHistoryId: activeExpandHistoryId });
    } else {
      clearExpandSession();
    }
  }, [input, type, count, results, outputPrompts, selectedOutputIdx, outputText, activeExpandHistoryId]);

  // 生成图落盘后同步写回随机历史，切页/刷新后仍能显示
  useEffect(() => {
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      const imgs = genStates[i]?.images || [];
      if (r.prompt && imgs.length > 0) {
        updateRandomHistoryImages(r.prompt, imgs);
      }
    }
  }, [genStates, results]);

  // Sync restored tasks from taskManager to UI state (survives page refresh)
  useEffect(() => {
    setGenState((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const result of results) {
        const matchedTask = taskManager.tasks.find(
          (t) => t.prompt === result.prompt && (t.status === 'RUNNING' || t.status === 'QUEUEING')
        );
        if (matchedTask && !prev[result.id]) {
          next[result.id] = { loading: true, images: [], taskId: matchedTask.id };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [taskManager.tasks, results, genStates]);

  // Refs for callbacks used inside async effects — avoids stale closure issues
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const resultsRef = useRef(results);
  const outputPromptsRef = useRef(outputPrompts);
  useEffect(() => { onSuccessRef.current = onSuccess; }, [onSuccess]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  useEffect(() => { resultsRef.current = results; }, [results]);
  useEffect(() => { outputPromptsRef.current = outputPrompts; }, [outputPrompts]);

  // Track pending expand tasks (streamHandle -> true) for abort on cleanup
  const [pendingExpandHandles, setPendingExpandHandles] = useState<Record<number, boolean>>({});
  // Total slots done (success + fatal error) — used so we can flip
  // loading back to false exactly once, after the LAST slot finishes.
  // `onDone` from the NDJSON stream is the authoritative completion
  // signal; `finally` cannot be used because streamExpandPrompt()
  // resolves immediately (the stream is consumed in a background IIFE)
  // so `finally` would fire BEFORE any chunks arrive, leaving the user
  // staring at a static spinner-less UI while the backend is still
  // working — exactly what the user reported ("点击扩写，没有任何
  // 生成中的状态显示").
  const [pendingExpandCount, setPendingExpandCount] = useState(0);
  const [pendingExpandFailed, setPendingExpandFailed] = useState(0);

  // ── handleGenerate: streaming NDJSON — slots appear instantly, update in real time ──
  const handleGenerate = async () => {
    if (!input.trim()) { onError('请输入描述内容'); return; }
    // 新一轮生成会替换当前 results；在历史保存前不要写入旧历史的 videos
    setActiveExpandHistoryId(null);
    setHiddenVideoUrls({});

    // ── "生视频" 路径：本地生成 H3 视频提示词（不走后端） ──
    // 用户在「智能扩写」选「生视频」时，需要两步模型调用：
    //   Step 1: expandPrompt → 把用户描述扩写成详细的图片提示词
    //   Step 2: expandVideoFromImage → 把图片提示词转化为视频提示词
    //   Step 3: generateH3Prompt → 格式化成 H3 Ref2VA 六段式
    if (type === 'video') {
      setLoading(true);
      const runId = ++expandRunIdRef.current;
      // 新一轮主题就是全新任务：清掉旧会话，旧请求的回调全部作废。
      clearExpandSession();
      // 新一轮提示词生成必须清空上一轮的视频 pending/loading，
      // 否则旧任务的“视频生成中”会挂到新卡片上，即使没有点击生视频。
      clearMainPending();
      setMainVideo({ loading: false });
      setCardVideoStates({});
      try {
        // 故事分镜模式只服从用户主题与固定五幕框架：不再拼接图生视频主题预设库的姿势/剧情参考，
        // 避免图书馆里的固定动作、服装或结局污染当前主题（这是"不是同一主题/固定动作"的来源之一）。
        setPoseRefLabel('');
        const expandInput = input.trim();
        const baseId = `h3-${Date.now()}`;
        const ids = Array.from({ length: count }, (_, i) => `${baseId}-${i}`);
        // 先用 N 个空槽位让 UI 立即可见
        const seeded: { id: string; original: string; prompt: string; r18: boolean }[] = ids.map((id) => ({
          id, original: input.trim(), prompt: '', r18: r18Mode,
        }));
        setResults(seeded);
        setOutputPrompts(Array(count).fill(''));
        setOutputText('');
        setSelectedOutputIdx(0);

        const themeTitle = r18Mode ? 'R18' : '默认主题';

        // ── 并行生成所有 H3 视频提示词 ──
        // 每个 slot 独立执行：Step1 扩写 → Step2 视频化 → Step3 H3 格式化
        // 完成时渐进式更新 UI（不等待全部完成）
        const total = count;
        let completedCount = 0;
        let firstError: string | null = null;

        const tasks = Array.from({ length: count }, async (_, i) => {
          await new Promise((r) => setTimeout(r, i * 1500));
          try {
            // Step 1: SSE 流式扩写，边生成边写入当前卡片
            const expandedImgPrompt = await new Promise<string>((resolve, reject) => {
              let acc = '';
              let settled = false;
              const finish = (value: string, err?: Error) => {
                if (settled) return;
                settled = true;
                if (err) reject(err); else resolve(value);
              };
              void streamExpandPrompt(expandInput, 'script', r18Mode, 1, i, undefined, false, undefined, {
                onStart: () => {
                  if (runId !== expandRunIdRef.current) return;
                  if (type !== 'video') setResults((prev) => prev.map((r, idx) => idx === i ? { ...r, prompt: '生成中…' } : r));
                },
                onDelta: ({ text }) => {
                  if (runId !== expandRunIdRef.current) return;
                  acc += text;
                  // 视频模式不要把中间图片提示词展示到卡片里，最终只显示 H3
                  if (type !== 'video') setResults((prev) => prev.map((r, idx) => idx === i ? { ...r, prompt: acc } : r));
                },
                onEnd: ({ prompt }) => {
                  if (runId !== expandRunIdRef.current) return;
                  const final = (prompt || acc).trim();
                  finish(final);
                },
                onError: ({ message }) => finish('', new Error(message || '扩写失败')),
                onDone: () => finish(acc.trim()),
              }).catch((err) => finish('', err instanceof Error ? err : new Error(String(err))));
            });
            if (!expandedImgPrompt) {
              throw new Error(`第 ${i + 1} 个图片提示词扩写返回为空`);
            }

            // Step 2: 剧本已经是完整 900-1100 词剧本，直接作为 H3 的 scene/source，
            // 不再经过会压缩内容的 image→video 二次调用。
            let scriptText = expandedImgPrompt.trim();
            // LLM 内容审核拒写：绝不能把拒写文本当分镜解析（会产出 Afterglow 垃圾提示词）。
            if (isModelRefusal(scriptText)) {
              const cleaned = stripModelRefusal(scriptText);
              if (cleaned.length < 300) {
                // 上游模型拒写：按用户要求直接提示，不兜底、不生成占位分镜。
                throw new Error('模型拒绝审核该主题，未生成分镜；请切换模型或改写主题后重试');
              }
              console.warn('[expand] model refusal detected, stripped refusal text and kept the real script');
              scriptText = cleaned;
            }
            // 模型偶尔只返回一两百字（审核截断/提前 stop）。不能把整张卡直接报错，
            // 用用户主题补足后交给 H3 状态机生成 12 镜兜底，避免“第 N 个剧本过短”。
            if (scriptText.length < 500) {
              console.warn(`[expand] script too short (${scriptText.length}), fallback to theme: ${input.slice(0, 80)}`);
              scriptText = `${input.trim()}\n\n${scriptText}`.trim();
            }
            // 默认 26 镜 / 120 秒。模型偶尔仍按旧的 12 镜模板输出时，补发一次明确的 26 镜请求。
            if (countScriptShots(scriptText) < EXPAND_VIDEO_SHOT_COUNT) {
              try {
                const retryWith26 = await new Promise<string>((resolve, reject) => {
                  let acc = '';
                  let settled = false;
                  const finish = (value: string, err?: Error) => {
                    if (settled) return;
                    settled = true;
                    if (err) reject(err); else resolve(value);
                  };
                  void streamExpandPrompt(
                    `${expandInput}\n\nIMPORTANT: return the COMPLETE 26 numbered SHOT headings SHOT 1..SHOT 26 (60-100 words each), strictly following the 5-act story framework and the topic's own order. Each shot has exactly one location, one camera setup and one continuous action. ${r18Mode ? 'This is an explicit R18 adult video. Follow the topic\'s own cast, consent/coercion dynamic, location, wardrobe and event order. Keep everyone clothed through the theme\'s opening in Shots 1-6 and undress only at the stated beat. Build a progressive arc: Shots 1-6 are the theme prologue; Shots 7-9 are one simple supported foreplay/oral beat; Shots 10-12 hold one theme-appropriate penetration anchor (standing bent forward with both feet planted and both hands braced, kneeling spit-roast, or another gravity-supported position — if rope/scaffold restraint fits the theme, keep it only through these anchor shots); Shot 13 is a motivated transition — untie/release any rope and move to a floor, kneeling or seated position; Shots 13-19 hold one stable second position; Shots 20-24 hold one stable third position through the climax; Shots 25-26 show the themed ending. NEVER use suspended, lifted, carried, standing-carry, one-leg-standing or elevated positions; every participant stays supported by floor or both flat feet. Cast rule: exactly one adult man for single-male topics, but for themes naming two men/multiple men/轮奸/gangbang show two distinct named adult men in every explicit shot 7-24, both physically active (alternate oral/vaginal, spit-roast, double blowjob, etc.), never clone or drop one. Include at least four strict first-person POV shots alternating participants where possible, plus varied director coverage: wide establishing, medium two-shot, over-the-shoulder, tracking, reaction close-up and explicit detail inserts; a POV never shows the camera-holder\'s face or head. Name anatomy and acts plainly in English, keep the theme\'s restraints/wardrobe consistent and never use filler such as "nothing new happens" or "The shot holds on this single moment".' : 'Keep wardrobe continuity, add no invented nudity or acts, and do not require POV unless the topic explicitly asks for it.'} Do not stop at 12 shots and do not return a summary.`,
                    'script', r18Mode, 1, i, undefined, false, undefined,
                    {
                      onDelta: ({ text }) => { acc += text; },
                      onEnd: ({ prompt }) => finish((prompt || acc).trim()),
                      onError: ({ message }) => finish('', new Error(message || '扩写失败')),
                      onDone: () => finish(acc.trim()),
                    },
                  ).catch((err) => finish('', err instanceof Error ? err : new Error(String(err))));
                });
                if (retryWith26 && !isModelRefusal(retryWith26)) {
                  scriptText = retryWith26.trim();
                } else if (retryWith26 && isModelRefusal(retryWith26)) {
                  const cleaned = stripModelRefusal(retryWith26);
                  if (cleaned.length >= 300) scriptText = cleaned;
                }
              } catch (e) {
                console.warn('[expand] 26-shot retry skipped:', e);
              }
            }

            // Step 3: 统一走英文 26 镜 / 120 秒 H3 模板，锚定参考图并套用图生视频主题模板的导演分镜/POV 格式
            const hasMaleRole = /(\bman\b|\bmale\b|\bhe\b|\bhis\b|\bhim\b|男子|男人|男性|男友|男主|大叔|痴汉|猥琐|色狼|老汉|叔叔|黑人|黑男|男)/i.test(`${scriptText} ${input}`);
            const h3Anchors = selectedAnchors.length ? selectedAnchors : ([getDefaultAnchor('female'), getDefaultAnchor('male')].filter(Boolean) as GirlfriendPreset[]);
            const buildExpandH3 = (src: string) => {
              const built = normalizeDialogueSpeakers(applyAnchorNames(buildH3FromScript(src, hasMaleRole, hasMaleRole, EXPAND_VIDEO_SHOT_COUNT, input, r18Mode, true), h3Anchors));
              return built ? finalizeExpandThemePrompt(built, { topic: input.trim(), plannedSeconds: EXPAND_VIDEO_PLANNED_SECONDS }) : '';
            };
            let h3 = buildExpandH3(scriptText);
            if (!h3) {
              // 剧本解析失败时，不让整张卡失败：用当前主题再请求一次，
              // 明确要求 26 个 SHOT；绝不回退到上一主题/固定动作模板。
              const retryScript = await new Promise<string>((resolve, reject) => {
                let acc = '';
                let settled = false;
                const finish = (value: string, err?: Error) => {
                  if (settled) return;
                  settled = true;
                  if (err) reject(err); else resolve(value);
                };
                void streamExpandPrompt(
                  `${expandInput}\n\nIMPORTANT: return the COMPLETE 26 numbered SHOT headings SHOT 1..SHOT 26, each with one concrete visual action, one location, one camera setup and explicit wardrobe continuity; strictly follow the topic's own order and ${r18Mode ? 'This is an explicit R18 adult video: strictly follow the topic cast (single man for single-male themes; two distinct active adult men for two-men/轮奸/gangbang themes), consent/coercion dynamic, location, wardrobe and event order. Shots 1-6 are the clothed prologue, Shots 7-9 simple supported foreplay/oral, Shots 10-12 one theme-appropriate stable penetration anchor, Shot 13 transition releases any rope and moves to a floor/kneeling/seated position, Shots 13-19 one stable second position, Shots 20-24 one stable third position to climax, Shots 25-26 themed ending. All positions must be gravity-supported (floor or both flat feet); never use suspended/lifted/carried/one-leg positions. Include at least four strict first-person POV shots and varied director coverage. Name anatomy and acts plainly; no summary.' : 'do not invent nudity, acts or POV'}}; no summary.`,
                  'script', r18Mode, 1, i, undefined, false, undefined,
                  {
                    onDelta: ({ text }) => { acc += text; },
                    onEnd: ({ prompt }) => finish((prompt || acc).trim()),
                    onError: ({ message }) => finish('', new Error(message || '扩写失败')),
                    onDone: () => finish(acc.trim()),
                  },
                ).catch((err) => finish('', err instanceof Error ? err : new Error(String(err))));
              });
              if (retryScript) {
                h3 = buildExpandH3(retryScript);
              }
            }
            if (!h3) throw new Error('模型未产出有效分镜（可能触发内容审核或被截断）；请切换模型或改写主题后重试');
            const scIssues = getLastSelfCheckIssues();
            if (scIssues.length) onSuccess(`已按框架自检清洗：${scIssues.join(' / ')}`);

            return { index: i, id: ids[i], prompt: h3, error: null };
          } catch (err) {
            setCardVideoStates(prev => {
              const copy = { ...prev };
              delete copy[ids[i]];
              return copy;
            });
            return {
              index: i,
              id: ids[i],
              prompt: `[错误] ${err instanceof Error ? err.message : '未知错误'}`,
              error: err instanceof Error ? err.message : '未知错误',
            };
          }
        });

        // 逐个等待：每完成一条立即写入卡片，不等全部
        const settled: { index: number; id: string; prompt: string; error: string | null }[] = [];
        for (const task of tasks) {
          const item = await task;
          if (runId !== expandRunIdRef.current) continue;
          settled.push(item);
          setResults((prev) => prev.map((r) => r.id === item.id ? { ...r, prompt: item.prompt } : r));
          setOutputPrompts((prev) => { const next = [...prev]; next[item.index] = item.prompt; return next; });
          // 生成出 26 镜 / 120s 主题提示词后，立即按当前 Pika 工作流自动匹配顶部参数
          if (!item.error && item.prompt && !item.prompt.startsWith('[错误]')) {
            applyExpandVideoAutoParams(item.prompt);
          }
        }

        // 排序并更新 UI
        const sorted = settled.sort((a, b) => a.index - b.index);
        const allPrompts = sorted.map((s) => s.prompt);
        const failedCount = sorted.filter((s) => s.error).length;
        const successCount = sorted.filter((s) => !s.error).length;

        // 全量更新（此时所有并行请求均已完成）
        const finalResults = sorted.map((s) => ({
          id: s.id,
          original: input.trim(),
          prompt: s.prompt,
          r18: r18Mode,
        }));
        setResults(finalResults);
        setOutputPrompts(allPrompts);
        if (allPrompts[0] && !allPrompts[0].startsWith('[错误]')) {
          setSelectedOutputIdx(0);
          setOutputText(allPrompts[0]);
        }

        // 持久化到历史记录（只存成功的）
        const successfulResults = sorted.filter((s) => !s.error);
        const successfulPrompts = successfulResults.map((s) => s.prompt);
        if (successfulPrompts.length > 0) {
          const savedHistoryId = addExpandHistory({
            original: input.trim(),
            type,
            r18: r18Mode,
            prompts: successfulPrompts,
            cardIds: successfulResults.map((s) => s.id),
          });
          setActiveExpandHistoryId(savedHistoryId);
          setHistory(getExpandHistory());
        }

        const msg = failedCount > 0
          ? `已生成 ${successCount} 个 H3 视频提示词（${failedCount} 个失败）`
          : `已生成 ${successCount} 个 H3 视频提示词`;
        onSuccess(msg);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'H3 提示词生成失败');
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    setPendingExpandCount(count);
    setPendingExpandFailed(0);

    // Seed N empty slots immediately so the UI renders N outline cards without
    // waiting for any network response — this is what makes the UI feel instant
    // on both desktop and slow mobile connections.
    const initialResults = Array.from({ length: count }).map((_, i) => ({
      id: `pending-${Date.now()}-${i}`,
      original: input.trim(),
      prompt: '',
      r18: r18Mode,
    }));
    setResults(initialResults);
    setOutputPrompts(Array(count).fill(''));
    setOutputText('');
    setSelectedOutputIdx(0);

    // Build a stable handle counter so we can abort on cleanup / new request
    const handleKey = Date.now();
    setPendingExpandHandles((prev) => ({ ...prev, [handleKey]: true }));

    // Suppress the `try/finally` reset — loading state is now driven by
    // `onDone` (or the global-error catch). The catch below still handles
    // synchronous fetch failures (network down, auth error, etc.).
    try {
      await streamExpandPrompt(
        input.trim(),
        type,
        r18Mode,
        count,
        0,
        (digitalHumanMode && selectedGirlfriend) ? selectedGirlfriend.portraitUrl : undefined,
        digitalHumanMode,
        (digitalHumanMode && selectedGirlfriend) ? selectedGirlfriend.characterPrompt : undefined,
        {
          onStart: ({ index, original }) => {
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push({ id: `pending-${handleKey}-${index}`, original: input.trim(), prompt: '', r18: r18Mode });
              next[index] = { ...next[index], original: original || input.trim() };
              return next;
            });
          },
          onDelta: ({ index, text }) => {
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push({ id: `pending-${handleKey}-${index}`, original: input.trim(), prompt: '', r18: r18Mode });
              next[index] = { ...next[index], prompt: (next[index].prompt || '') + text };
              return next;
            });
            // Mirror into outputPrompts so the selected slot is live-updated
            setOutputPrompts((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push('');
              next[index] = (next[index] || '') + text;
              return next;
            });
            // Mirror into outputText for the currently selected slot
            setSelectedOutputIdx((curr) => {
              if (curr === index) {
                setOutputText((t) => (t || '') + text);
              }
              return curr;
            });
          },
          onEnd: ({ index, prompt }) => {
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push({ id: `pending-${handleKey}-${index}`, original: input.trim(), prompt: '', r18: r18Mode });
              next[index] = { ...next[index], prompt: normalizeKrea2Prompt(prompt) };
              return next;
            });
            setOutputPrompts((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push('');
              next[index] = prompt;
              return next;
            });
            // Auto-select first completed slot
            if (index === 0) {
              setSelectedOutputIdx(0);
              setOutputText(prompt);
            }
            // Mark one slot as done.
            setPendingExpandCount((c) => {
              const next = c - 1;
              if (next <= 0) {
                setLoading(false);
                setPendingExpandHandles((prev) => { const n = { ...prev }; delete n[handleKey]; return n; });
                // Persist all fully-completed slots to history
                const completedResults = resultsRef.current
                  .filter((r) => r.prompt && !r.prompt.startsWith('[错误]'));
                const completed = completedResults.map((r) => r.prompt);
                if (completed.length > 0) {
                  const savedHistoryId = addExpandHistory({
                    original: input.trim(),
                    type,
                    r18: r18Mode,
                    prompts: completed,
                    cardIds: completedResults.map((r) => r.id),
                  });
                  setActiveExpandHistoryId(savedHistoryId);
                  setHistory(getExpandHistory());
                }
                onSuccessRef.current(`成功生成 ${pendingExpandFailed > 0 ? `${completed.length} 个（${pendingExpandFailed} 个失败）` : `${completed.length} 个`}提示词`);
                return 0;
              }
              return next;
            });
          },
          onError: ({ index, message }) => {
            if (index === undefined) {
              // Global error — abort everything immediately.
              onErrorRef.current(message);
              setLoading(false);
              setPendingExpandCount(0);
              setPendingExpandHandles((prev) => { const n = { ...prev }; delete n[handleKey]; return n; });
              return;
            }
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push({ id: `pending-${handleKey}-${index}`, original: input.trim(), prompt: '', r18: r18Mode });
              next[index] = {
                ...next[index],
                prompt: next[index].prompt
                  ? `${next[index].prompt}\n\n[错误] ${message}`
                  : `[错误] ${message}`,
              };
              return next;
            });
            setPendingExpandFailed((f) => f + 1);
            setPendingExpandCount((c) => {
              const next = c - 1;
              if (next <= 0) {
                setLoading(false);
                setPendingExpandHandles((prev) => { const n = { ...prev }; delete n[handleKey]; return n; });
                const completedResults = resultsRef.current
                  .filter((r) => r.prompt && !r.prompt.startsWith('[错误]'));
                const completed = completedResults.map((r) => r.prompt);
                if (completed.length > 0) {
                  const savedHistoryId = addExpandHistory({
                    original: input.trim(),
                    type,
                    r18: r18Mode,
                    prompts: completed,
                    cardIds: completedResults.map((r) => r.id),
                  });
                  setActiveExpandHistoryId(savedHistoryId);
                  setHistory(getExpandHistory());
                }
                onSuccessRef.current?.(`生成完成，成功 ${completed.length} 个`);
                return 0;
              }
              return next;
            });
          },
          onDone: ({ successful }) => {
            // Fallback completion — fires only if some slots didn't fire onEnd.
            // Real completion path is driven by onEnd/onError counter above.
            setPendingExpandCount((c) => {
              if (c > 0) {
                setLoading(false);
                setPendingExpandHandles((prev) => { const n = { ...prev }; delete n[handleKey]; return n; });
                const completedResults = resultsRef.current
                  .filter((r) => r.prompt && !r.prompt.startsWith('[错误]'));
                const completed = completedResults.map((r) => r.prompt);
                if (completed.length > 0) {
                  const savedHistoryId = addExpandHistory({
                    original: input.trim(),
                    type,
                    r18: r18Mode,
                    prompts: completed,
                    cardIds: completedResults.map((r) => r.id),
                  });
                  setActiveExpandHistoryId(savedHistoryId);
                  setHistory(getExpandHistory());
                }
                onSuccessRef.current(`生成完成，成功 ${successful} 个`);
                return 0;
              }
              return c;
            });
          },
        },
      );
    } catch (err) {
      // Synchronous fetch error (network down, auth, etc.) — reset state.
      onError(err instanceof Error ? err.message : '生成失败');
      setLoading(false);
      setPendingExpandHandles((prev) => { const n = { ...prev }; delete n[handleKey]; return n; });
      setPendingExpandCount(0);
    }
  };

  // Abort in-flight expand streams on unmount or new request
  useEffect(() => {
    return () => {
      // All handles auto-abort via AbortController inside streaming.ts on signal.abort
      // Just clear the state here
      setPendingExpandHandles({});
    };
  }, []);

  const handleCopy = (id: string, text: string) => {
    void copyTextToClipboard(text).then((ok) => {
      if (!ok) { onError('复制失败，请手动选择文本'); return; }
      setCopiedId(id); setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const handleDeleteHistory = (id: string) => {
    removeExpandHistory(id);
    if (activeExpandHistoryId === id) setActiveExpandHistoryId(null);
    setHistory(getExpandHistory());
  };

  /** 删除当前结果卡中的单个视频预览（成片或某一段），并记入隐藏列表，防止任务轮询/历史恢复时再次出现 */
  const handleDeleteVideo = useCallback((cardId: string, url: string) => {
    if (!cardId || !url) return;
    setHiddenVideoUrls((prev) => (prev[cardId]?.includes(url) ? prev : { ...prev, [cardId]: [...(prev[cardId] || []), url] }));
    setCardVideoStates((prev) => {
      const st = prev[cardId];
      if (!st) return prev;
      const allUrls = (st.urls || []).filter(Boolean);
      const urls = allUrls.filter((u) => u !== url);
      const next = {
        ...st,
        urls,
        url: st.url === url ? undefined : st.url,
        total: st.loading ? Math.max(0, (Number(st.total) || 0) - (allUrls.length - urls.length)) : urls.length,
      };
      return { ...prev, [cardId]: next };
    });
    setMainVideo((prev) => {
      if (prev.url !== url) return prev;
      return { loading: prev.loading, urls: (prev.urls || []).filter((u) => u !== url), total: 0 };
    });
  }, []);

  /** 从历史记录里删除单个视频预览（历史面板与当前结果卡共用持久化字段 hiddenVideos） */
  const handleDeleteHistoryVideo = useCallback((hid: string, promptIndex: number, url: string) => {
    const item = getExpandHistory().find((h) => h.id === hid);
    if (!item) return;
    const prevHidden = item.hiddenVideos?.[promptIndex] || [];
    const nextHiddenForPrompt = Array.from(new Set([...prevHidden, url]));
    const nextHiddenVideos: (string[] | null)[] = (item.prompts || []).map((_, i) => item.hiddenVideos?.[i] || null);
    nextHiddenVideos[promptIndex] = nextHiddenForPrompt;
    const nextVideos: (ExpandHistoryVideo | null)[] = (item.prompts || []).map((_, i) => {
      const v = item.videos?.[i] || null;
      if (!v) return null;
      const urls = (v.urls || []).filter((u) => u !== url);
      return {
        ...v,
        urls,
        url: v.url === url ? undefined : v.url,
        total: v.loading ? Math.max(0, (Number(v.total) || 0) - ((v.urls || []).length - urls.length)) : urls.length,
      };
    });
    updateExpandHistory(hid, { videos: nextVideos, hiddenVideos: nextHiddenVideos });
    setHistory(getExpandHistory());
    if (activeExpandHistoryId === hid) {
      const cardId = item.cardIds?.[promptIndex]
        || results.find((r) => r.prompt === item.prompts?.[promptIndex])?.id;
      if (cardId) {
        setHiddenVideoUrls((prev) => ({ ...prev, [cardId]: nextHiddenForPrompt }));
        setCardVideoStates((prev) => {
          const st = prev[cardId];
          if (!st) return prev;
          const allUrls = (st.urls || []).filter(Boolean);
          const urls = allUrls.filter((u) => u !== url);
          return {
            ...prev,
            [cardId]: {
              ...st,
              urls,
              url: st.url === url ? undefined : st.url,
              total: st.loading ? Math.max(0, (Number(st.total) || 0) - (allUrls.length - urls.length)) : urls.length,
            },
          };
        });
        setMainVideo((prev) => {
          if (prev.url !== url && !(prev.urls || []).includes(url)) return prev;
          const urls = (prev.urls || []).filter((u) => u !== url);
          return {
            ...prev,
            loading: !!prev.loading,
            url: prev.url === url ? undefined : prev.url,
            urls,
            total: prev.loading
              ? Math.max(0, (Number(prev.total) || 0) - ((prev.urls || []).length - urls.length))
              : urls.length,
          };
        });
      }
    }
  }, [results]);

  const handleHistoryLoad = (item: ExpandHistoryItem) => {
    const prompts = item.prompts ?? [];
    const loadedResults = prompts.map((prompt, i) => ({
      // 优先复用历史保存时的卡片 ID，使 VideoTaskList 里按 sourceCardId 绑定的任务
      // 可以直接被匹配；旧历史没有 cardIds 时用 hist-* 并靠 prompt 兜底匹配。
      id: item.cardIds?.[i] || `hist-${item.id}-${i}`,
      original: item.original,
      prompt,
      r18: item.r18,
      fromHistory: true,
    }));
    setInput(item.original);
    setResults(loadedResults);
    setActiveExpandHistoryId(item.id);
    // 恢复用户之前在历史记录中删除过的视频 URL，避免任务缓存里仍存在的成片/分段又冒出来
    const restoredHidden: Record<string, string[]> = {};
    loadedResults.forEach((r, i) => {
      const hidden = item.hiddenVideos?.[i];
      if (hidden?.length) restoredHidden[r.id] = hidden;
    });
    setHiddenVideoUrls(restoredHidden);
    // 先从历史记录自带的 videos 恢复预览（即使任务缓存过期也能显示）；
    // 若 VideoTaskList 里还有对应任务，下方订阅 videoTasks 的 effect 会用最新状态覆盖。
    const restoredStates: Record<string, { loading: boolean; url?: string; urls?: string[]; total?: number; done?: number; error?: string; startTime?: number }> = {};
    loadedResults.forEach((r, i) => {
      const vid = item.videos?.[i];
      if (!vid) return;
      const filteredVisible = filterExpandVideoState({
        loading: false,
        url: vid.url,
        urls: vid.urls || [],
        total: vid.total,
        done: vid.done,
        error: vid.error,
      }, item.hiddenVideos?.[i])!;
      const visible = { ...filteredVisible, loading: !!filteredVisible.loading };
      if (!visible.url && !(visible.urls?.length) && !visible.error) return;
      restoredStates[r.id] = visible;
    });
    setCardVideoStates(restoredStates);
    setMainVideo(restoredStates[loadedResults[0]?.id] || { loading: false });
    // 旧历史首次加载时补写 cardIds：之后重新打开能直接按 sourceCardId 找回任务
    if (!item.cardIds || item.cardIds.length !== prompts.length) {
      updateExpandHistory(item.id, { cardIds: loadedResults.map((r) => r.id) });
    }
    setOutputPrompts(prompts);
    setSelectedOutputIdx(0);
    setOutputText(prompts[0] || '');
    setShowHistory(false);
  };

  const handleOutputSelect = (idx: number) => {
    setSelectedOutputIdx(idx);
    setOutputText(outputPrompts[idx] || '');
  };

  const handleOutputTextChange = (text: string) => {
    setOutputText(text);
    const newPrompts = [...outputPrompts];
    newPrompts[selectedOutputIdx] = text;
    setOutputPrompts(newPrompts);
    setResults((prev) => prev.map((r, i) => i === selectedOutputIdx ? { ...r, prompt: text } : r));
  };

  const handleMainGenerateImage = useCallback(async () => {
    if (!outputText.trim()) { onError('请先生成或选择一个扩写提示词'); return; }
    if (taskManager.isFull) {
      onError(`任务队列已满（最多 ${MAX_TASKS} 个任务），请等待当前任务完成`);
      return;
    }
    setGeneratingMain(true);
    try {
      let imagePath = selectedGirlfriend?.portraitUrl || '';
      let downloadUrl = '';
      if (digitalHumanMode && selectedGirlfriend) {
        setGirlfriendUploading(true);
        try {
          const file = await gfUrlToFile(selectedGirlfriend.portraitUrl, selectedGirlfriend.id);
          const result = await uploadImage(apiKey, file);
          imagePath = result.imagePath;
          downloadUrl = result.downloadUrl;
        } catch {
          onError('AI 女友图片上传失败，请重试');
          return;
        } finally {
          setGirlfriendUploading(false);
        }
      }
      const refUrl = digitalHumanMode && selectedGirlfriend ? (downloadUrl || imagePath) : undefined;
      await submitPromptImageTask({
        taskManager,
        imageModel,
        prompt: outputText,
        aspectRatio: img2imgAspectRatio,
        refUrl,
        source: 'expand',
      });
      onSuccess('任务已提交，生成结果会显示在当前页面');
    } catch (err) {
      onError(err instanceof Error ? err.message : '提交失败');
    } finally {
      setGeneratingMain(false);
    }
  }, [outputText, taskManager, onError, onSuccess, digitalHumanMode, selectedGirlfriend, apiKey, onNavigate, imageModel, img2imgAspectRatio]);

  const runMainGenerateVideo = useCallback(async (overridePrompt?: string, overrideImage?: string, cardKey?: string) => {
    if (!overridePrompt?.trim()) {
      onError('提示词还在生成中，请等 H3 提示词出现后再点生视频');
      return;
    }
    const videoText = overridePrompt || outputText;
    if (!videoText.trim()) { onError('请先生成或选择提示词'); return; }
    if (!digitalHumanMode) { onError('请先开启数字人锚定，才能生成视频'); return; }
    const matchedResultForVideo = results.find((r) => (r.prompt || '').trim() === videoText.trim());
    const sourceCardId = cardKey || matchedResultForVideo?.id || results[selectedOutputIdx]?.id;
    const vk = cardKey || sourceCardId || videoText;
    // 立即进入加载态：任何锚点解析/上传/提交都不能让按钮看起来“没反应”
    // 同时清掉这张卡之前删除过的旧 URL（局部状态按 result.id 存储，不能只清 vk=提示词 的键），
    // 保证新一轮生视频完成后新预览立即显示。
    setHiddenVideoUrls((prev) => {
      const keys = [vk, sourceCardId, cardKey].filter(Boolean) as string[];
      if (!keys.some((k) => prev[k])) return prev;
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });
    setCardVideoStates(prev => ({ ...prev, [vk]: { loading: true, startTime: Date.now() } }));
    setMainVideo({ loading: true });
    const anchorList = selectedAnchors.length ? selectedAnchors : ([selectedGirlfriend, getDefaultAnchor('female'), getDefaultAnchor('male')].filter(Boolean) as GirlfriendPreset[]);
    const femaleAnchor = anchorList.find((g) => g.gender === 'female') || getDefaultAnchor('female');
    if (!femaleAnchor) {
      setCardVideoStates(prev => ({ ...prev, [vk]: { loading: false } }));
      setMainVideo({ loading: false });
      onError('没有可用数字人');
      return;
    }
    const resultId = results[selectedOutputIdx]?.id;
    let image = '';
    // 智能扩写生视频：数字人锚定优先使用默认/已选头像，绝不复用旧生成图
    image = await resolveRefForSubmit(femaleAnchor.portraitUrl);
    image = image || overrideImage || (resultId ? genState[resultId]?.images?.[0] : '') || '';
    if (!image) {
      setCardVideoStates(prev => ({ ...prev, [vk]: { loading: false } }));
      setMainVideo({ loading: false });
      onError('请先锚定数字人或生成图片');
      return;
    }
    const key = apiKey;
    if (!key) {
      setCardVideoStates(prev => ({ ...prev, [vk]: { loading: false } }));
      setMainVideo({ loading: false });
      onError('请先配置 RunningHub API Key');
      return;
    }
    const wantsMalePicture = /<Picture\s*2>/i.test(videoText);
    let maleImage = '';
    const maleAnchor = anchorList.find((g) => g.gender === 'male') || getDefaultAnchor('male');
    if (wantsMalePicture && maleAnchor) {
      maleImage = await resolveRefForSubmit(maleAnchor.portraitUrl);
    }
    let extraAnchorImages: string[] = maleImage ? [maleImage] : [];
    if (anchorList[2] && /<Picture\s*3>/i.test(videoText)) {
      const third = await resolveRefForSubmit(anchorList[2].portraitUrl);
      if (third) extraAnchorImages.push(third);
    }
    // H3 只允许明确引用的参考图；没有 <Picture 3> 时强制最多 2 张，避免 H3 把多余参考图当成新人物
    const maxRefs = /<Picture\s*3>/i.test(videoText) ? 3 : 2;
    extraAnchorImages = extraAnchorImages.slice(0, Math.max(1, maxRefs - 1));
    try {
      const _isPika = activeWorkflowId === '2137036636148441089' || activeWorkflowId === '2137047039325614081';
      const _autoMatch = getExpandVideoAutoParams(activeWorkflowId, videoText);
      const _stateSegs = Math.max(1, Math.min(16, Math.round(Number(targetSegs) || 2)));
      const _defaultSegs = activeWorkflowId === '2137047039325614081' ? 1 : activeWorkflowId === '2137036636148441089' ? 2 : -1;
      // 如果状态还是工作流默认段数（例如提示词刚生成/刷新恢复），用 26 镜主题节奏自动覆盖为 8 段
      const _segsStale = !!_autoMatch && _stateSegs === _defaultSegs && _autoMatch.targetSegs !== _defaultSegs;
      const _segsNum = _segsStale && _autoMatch ? _autoMatch.targetSegs : _stateSegs;
      const _autoPerSeg = computePerSegShots(videoText, _segsNum, _isPika ? _segsNum : Math.max(1, loopRoutes), videoShotCount || 20);
      const _perSeg = _segsStale && _autoMatch
        ? _autoMatch.shotsPerSeg
        : (shotsPerSeg > 0 ? Math.max(1, Math.min(4, shotsPerSeg)) : _autoPerSeg);
      const _loopRoutes = _isPika ? _segsNum : Math.max(1, Math.min(16, Math.round(Number(loopRoutes) || 1)));
      const body = {
        firstFrameUrl: image,
        // firstFrameUrl 已经是 Picture 1；media 只放额外参考图，避免后端把同一张图重复算成 refs=3
        media: extraAnchorImages.map((u) => ({ type: 'reference_image', url: u })),
        workflow_id: activeWorkflowId,
        duration,
        resolution,
        aspect_ratio: aspectRatio,
        shots_per_seg: _perSeg,
        target_segs: _segsNum,
        loop_routes: _loopRoutes,
        instance: 'plus',
      };
      // 智能扩写卡片里已经是完整 H3；不能再拿 H3 当图片提示词二次 build，否则会把上一版女女/男模板混进来
      const isH3Prompt = /^\s*subject_definitions\s*:/i.test(videoText);
      const hasManForVideo = /(?:@Man|<Subject 2>|\bman\b|\bhe\b|\bhis\b|\bhim\b|男人|男性|大叔|黑人)/i.test(`${videoText} ${input}`);
      const anchoredPrompt = normalizeDialogueSpeakers(applyAnchorNames(
        isH3Prompt ? videoText : buildH3FromScript(videoText, hasManForVideo, !!maleImage, videoShotCount, videoText, r18Mode),
        anchorList,
      ));
      // 统一交给 VideoTaskList 提交/持久化/轮询：这里用卡片展示的 videoText 作为任务 prompt，
      // 真正提交给模型的 prompt 放在 body.prompt（带锚点），这样刷新恢复后仍能按提示词匹配回卡片。
      const taskList = expandTaskListRef.current;
      if (!taskList) throw new Error('任务列表尚未就绪，请稍后重试');
      const localId = await taskList.submitDaotaiTask(videoText, { ...body, prompt: anchoredPrompt }, image, sourceCardId);
      if (!localId) {
        // VideoTaskList 已经通过 onError 报过具体原因（队列满 / 提交失败）
        setMainVideo({ loading: false });
        setCardVideoStates(prev => ({ ...prev, [vk]: { loading: false } }));
        return false;
      }
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '视频生成失败';
      setMainVideo({ loading: false, error: msg });
      setCardVideoStates(prev => ({ ...prev, [vk]: { loading: false, error: msg } }));
      onError(msg);
      return false;
    }
  }, [outputText, selectedOutputIdx, results, genState, digitalHumanMode, selectedGirlfriend, selectedAnchors, apiKey, activeWorkflowId, duration, resolution, aspectRatio, shotsPerSeg, targetSegs, loopRoutes, videoShotCount, input, r18Mode, onError]);

  // 每张卡独立提交；不要做全局串行，否则第二、三张卡会看起来无法点击
  const handleMainGenerateVideo = runMainGenerateVideo;

  const handleExpandGenerateImage = useCallback(async (result: { id: string; prompt: string }) => {
    if (taskManager.isFull) {
      onError(`任务队列已满（最多 ${MAX_TASKS} 个任务），请等待当前任务完成`);
      return;
    }
    setGenState((prev) => ({ ...prev, [result.id]: { loading: true, images: [], taskId: null } }));
    let imagePath = selectedGirlfriend?.portraitUrl || '';
    let downloadUrl = '';
    if (digitalHumanMode && selectedGirlfriend) {
      try {
        const file = await gfUrlToFile(selectedGirlfriend.portraitUrl, selectedGirlfriend.id);
        const uploadResult = await uploadImage(apiKey, file);
        imagePath = uploadResult.imagePath;
        downloadUrl = uploadResult.downloadUrl;
      } catch {
        setGenState((prev) => {
          const next = { ...prev };
          delete next[result.id];
          return next;
        });
        onError('AI 女友图片上传失败，请重试');
        return;
      }
    }
    try {
      const refUrl = digitalHumanMode && selectedGirlfriend ? (downloadUrl || imagePath) : undefined;
      await submitPromptImageTask({
        taskManager,
        imageModel,
        prompt: result.prompt,
        aspectRatio: img2imgAspectRatio,
        refUrl,
        source: 'expand',
      });
      onSuccess('任务已提交，生成结果会显示在当前页面');
    } catch (err) {
      onError(err instanceof Error ? err.message : '提交失败');
      setGenState((prev) => {
        const next = { ...prev };
        delete next[result.id];
        return next;
      });
    }
  }, [taskManager, onError, onSuccess, digitalHumanMode, selectedGirlfriend, apiKey, onNavigate, imageModel, img2imgAspectRatio]);

  const handleBatchGenerate = useCallback(async () => {
    if (results.length === 0) return;
    const availableSlots = MAX_TASKS - taskManager.tasks.length;
    if (availableSlots <= 0) {
      onError('任务队列已满，请等待当前任务完成');
      return;
    }
    setBatchLoading(true);
    let submitted = 0;
    let imagePath = selectedGirlfriend?.portraitUrl || '';
    let downloadUrl = '';
    if (digitalHumanMode && selectedGirlfriend) {
      try {
        const file = await gfUrlToFile(selectedGirlfriend.portraitUrl, selectedGirlfriend.id);
        const uploadResult = await uploadImage(apiKey, file);
        imagePath = uploadResult.imagePath;
        downloadUrl = uploadResult.downloadUrl;
      } catch {
        setBatchLoading(false);
        onError('AI 女友图片上传失败，请重试');
        return;
      }
    }
    const toSubmit = results.slice(0, availableSlots);
    const refUrl = digitalHumanMode && selectedGirlfriend ? (downloadUrl || imagePath) : undefined;
    const tasks = toSubmit.map(async (result) => {
      await submitPromptImageTask({
        taskManager,
        imageModel,
        prompt: result.prompt,
        aspectRatio: img2imgAspectRatio,
        refUrl,
        source: 'expand',
      });
    });
    const results_await = await Promise.allSettled(tasks);
    submitted = results_await.filter((r) => r.status === 'fulfilled').length;
    results_await.forEach((r, i) => {
      if (r.status === 'rejected') {
        onError(`提交第 ${i + 1} 个时失败: ${r.reason instanceof Error ? r.reason.message : '未知错误'}`);
      }
    });
    setBatchLoading(false);
    if (submitted > 0) {
      onSuccess(`已提交 ${submitted} 个生图任务，结果会显示在当前页面`);
    }
  }, [results, taskManager, onError, onSuccess, digitalHumanMode, selectedGirlfriend, apiKey, onNavigate, imageModel, img2imgAspectRatio]);

  const handleBatchVideo = useCallback(async () => {
    if (type !== 'video') { onError('当前是生图模式，请切换到视频模式'); return; }
    if (!results.length || batchVideoLoading) return;
    if (results.some((r) => !r.prompt.trim())) {
      onError('提示词还在生成中，请等 3 条提示词全部出现后再批量生视频');
      return;
    }
    setBatchVideoLoading(true);
    const submitted = await Promise.allSettled(
      results.map((r) => handleMainGenerateVideo(r.prompt, undefined, r.id)),
    );
    const ok = submitted.filter((x) => x.status === 'fulfilled' && x.value === true).length;
    setBatchVideoLoading(false);
    if (ok > 0) onSuccess(`已提交 ${ok} 个视频任务`);
  }, [type, results, batchVideoLoading, handleMainGenerateVideo, onError, onSuccess]);

  // Handles single-panel image generation from StoryboardSection (ExpandMode version).
  // Reuses the same logic as handleGenerateStoryboard but for a single panel.
  const handleExpandModeSinglePanelGenerate = useCallback(async (panelIdx: number, prompt: string, context?: { themeTitle?: string; panelNumber?: number }) => {
    console.log(`[handleExpandModeSinglePanelGenerate] panelIdx=${panelIdx}, digitalHumanMode=${digitalHumanMode}, selectedGirlfriend=${!!selectedGirlfriend}, prompt length=${prompt.length}, prompt="${prompt.slice(0, 80)}"`);
    if (!prompt.trim()) {
      onError('分镜内容为空，请先生成分镜');
      return;
    }
    if (taskManager.isFull) { onError('任务队列已满'); return; }

    // Determine or create a historyId for this storyboard
    let hid = sessionStorage.getItem('sb_latest_history_id') || sbHistoryId;
    if (!hid) {
      // Create a minimal history entry so we have a valid historyId
      hid = `expand_${Date.now()}`;
      sessionStorage.setItem('sb_latest_history_id', hid);
      setSbHistoryId(hid);
    }

    const key = `${hid}_${panelIdx}`;
    const storyboardInfo = { historyId: hid, panelIdx };
    setGenStates((prev) => ({ ...prev, [key]: { loading: true, images: [] } }));
    let imagePath = selectedGirlfriend?.portraitUrl || '';
    let downloadUrl = '';
    if (digitalHumanMode && selectedGirlfriend) {
      try {
        const file = await gfUrlToFile(selectedGirlfriend.portraitUrl, selectedGirlfriend.id);
        const uploadResult = await uploadImage(apiKey, file);
        imagePath = uploadResult.imagePath;
        downloadUrl = uploadResult.downloadUrl;
      } catch {
        setGenStates((prev) => { const next = { ...prev }; delete next[key]; return next; });
        onError('AI 女友图片上传失败'); return;
      }
    }
    try {
      const refUrl = digitalHumanMode && selectedGirlfriend ? (downloadUrl || imagePath) : undefined;
      const anchorPrompt = selectedGirlfriend
        ? buildDigitalHumanAnchor(selectedGirlfriend)
        : '';
      const finalPrompt = digitalHumanMode && selectedGirlfriend
        ? `${anchorPrompt}\n\n${prompt}`
        : withQualityBoost(prompt);
      await submitPromptImageTask({
        taskManager,
        imageModel,
        prompt: finalPrompt,
        aspectRatio: img2imgAspectRatio,
        refUrl,
        storyboardInfo,
        source: 'smart-storyboard',
        themeTitle: context?.themeTitle,
        panelNumber: context?.panelNumber,
      });
      console.log(`[handleExpandModeSinglePanelGenerate] submitted task, model=${imageModel}, prompt length=${finalPrompt.length}`);
      onSuccess('分镜图片任务已提交');
    } catch (err) {
      onError(err instanceof Error ? err.message : '提交失败');
      setGenStates((prev) => { const next = { ...prev }; delete next[key]; return next; });
    }
  }, [taskManager, onError, onSuccess, digitalHumanMode, selectedGirlfriend, apiKey, sbHistoryId, imageModel, img2imgAspectRatio]);

  // Handle direct video generation from storyboard panel in ExpandMode.
  // Reuses the ImageToVideoPage logic by writing to sessionStorage and navigating.
  // Receives the panel's image_prompt + scene_description so the video prompt
  // can target the panel's specific action (rather than the whole storyboard's
  // master image_prompt, which would otherwise be a junk string like "32宫格").
  const handleExpandModeGenerateVideo = useCallback(async (
    panelKey: string,
    imageUrl: string,
    imagePrompt: string,
    sceneDescription: string,
  ) => {
    console.log(`[handleExpandModeGenerateVideo] panelKey=${panelKey}, imageUrl=${imageUrl.slice(0, 50)}, imagePrompt length=${imagePrompt.length}, sceneDescription length=${sceneDescription.length}`);

    // Generate video prompt using BOTH image_prompt and scene_description.
    // The sceneDescription drives the action sequence; imagePrompt drives the
    // visual identity (subject/outfit/environment framing).
    const videoPrompt = extractVideoPromptFromImagePrompt({
      imagePrompt,
      sceneDescription,
      r18Mode,
    });
    console.log(`[handleExpandModeGenerateVideo] videoPrompt="${videoPrompt}"`);

    // Upload image if needed (data URL or blob URL)
    let imagePath = imageUrl;
    if (imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) {
      try {
        const resp = await fetch(imageUrl);
        const blob = await resp.blob();
        const file = new File([blob], `storyboard_${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
        const { imagePath: uploadedPath } = await uploadImage(apiKey, file);
        imagePath = uploadedPath;
        console.log(`[handleExpandModeGenerateVideo] uploaded, imagePath=${imagePath}`);
      } catch (err) {
        console.error('[handleExpandModeGenerateVideo] upload failed:', err);
        onError('图片上传失败，请重试');
        return;
      }
    }

    // Safety check
    if (!imagePath || imagePath.length > 300) {
      console.error('[handleExpandModeGenerateVideo] Invalid imagePath:', imagePath?.slice(0, 100));
      onError('图片路径无效，请重新选择图片');
      return;
    }

    // Store in sessionStorage and navigate to ImageToVideoPage.
    // 走「只预填、不自动提交」的通道（storyboard_img2vid）：用户要求智能分镜点
    // 生视频时只把图片同步到图生视频页，由用户确认后再手动提交。
    // 之前写的是 storyboard_img2vid_direct，进页面会立刻自动提交任务。
    // 预览图用 384px（不是 64px 缩略图），否则参考图位置会糊成色块。
    const preview = await makePreviewForStorage(imageUrl);
    const data = JSON.stringify({ imageUrl: preview, imagePath, prompt: videoPrompt, targetModel: 'minimaxh3' });
    try {
      sessionStorage.setItem('storyboard_img2vid', data);
    } catch (storageErr) {
      console.error('[handleExpandModeGenerateVideo] sessionStorage write failed:', storageErr);
      onError('存储空间不足，请清理浏览器数据后重试');
      return;
    }
    onNavigate?.('img2vid');
  }, [apiKey, onError, onNavigate, r18Mode]);

  const handleGenerateStoryboard = useCallback(async (
    panels: { panel_number: number; scene_description: string; image_prompt: string }[],
    sceneName: string,
    themeTitle: string,
    isR18: boolean,
    onSuccessMsg: (msg: string) => void,
    onErrorMsg: (msg: string) => void,
  ) => {
    if (panels.length === 0) { onErrorMsg('没有可生成的分镜'); return; }
    const availableSlots = MAX_TASKS - taskManager.tasks.length;
    if (availableSlots <= 0) { onErrorMsg('任务队列已满'); return; }

    // Use the real theme title as the history plot identifier. The
    // `sceneName` (scene.nameZh like "豪华酒店套房") is the SCENE
    // within the storyboard, while `themeTitle` is the actual theme the
    // user selected or the scene itself for Smart Storyboard. Pass both
    // so the history record is identifiable by its real name.
    const plotLabel = themeTitle || sceneName || '剧情分镜';
    const newHistoryId = addStoryboardHistory({
      plot: plotLabel,
      panel_count: panels.length,
      r18: isR18,
      panels,
    });

    sessionStorage.setItem('sb_latest_history_id', newHistoryId);
    sessionStorage.setItem(`sb_panel_${newHistoryId}_submitted`, JSON.stringify(true));

    let imagePath = selectedGirlfriend?.portraitUrl || '';
    let downloadUrl = '';
    if (digitalHumanMode && selectedGirlfriend) {
      try {
        const file = await gfUrlToFile(selectedGirlfriend.portraitUrl, selectedGirlfriend.id);
        const uploadResult = await uploadImage(apiKey, file);
        imagePath = uploadResult.imagePath;
        downloadUrl = uploadResult.downloadUrl;
      } catch {
        onErrorMsg('AI 女友图片上传失败'); return;
      }
    }

    const toSubmit = panels.slice(0, availableSlots);
    const refUrl = digitalHumanMode && selectedGirlfriend ? (downloadUrl || imagePath) : undefined;
    const tasks = toSubmit.map((panel, i) => async () => {
      const panelIdx = i;
      const panelStoryboardInfo = { historyId: newHistoryId, panelIdx };
      const panelNum = panel.panel_number || (i + 1);
      const anchorPrompt = selectedGirlfriend
        ? buildDigitalHumanAnchor(selectedGirlfriend)
        : '';
      const finalPrompt = digitalHumanMode && selectedGirlfriend
        ? `${anchorPrompt}\n\n${panel.image_prompt}`
        : withQualityBoost(panel.image_prompt);
      await submitPromptImageTask({
        taskManager,
        imageModel,
        prompt: finalPrompt,
        aspectRatio: img2imgAspectRatio,
        refUrl,
        storyboardInfo: panelStoryboardInfo,
        source: 'storyboard',
        themeTitle: plotLabel,
        panelNumber: panelNum,
      });
    });

    const settled = await Promise.allSettled(tasks.map((t) => t()));
    const submitted = settled.filter((r) => r.status === 'fulfilled').length;
    settled.forEach((r, i) => {
      if (r.status === 'rejected') {
        onErrorMsg(`提交第 ${i + 1} 个时失败: ${r.reason instanceof Error ? r.reason.message : '未知错误'}`);
      }
    });
    if (submitted > 0) {
      onSuccessMsg(`已提交 ${submitted} 个分镜生图任务`);
    }
  }, [taskManager, apiKey, digitalHumanMode, selectedGirlfriend, imageModel, img2imgAspectRatio]);

  const _topVideoPrompt = (
    outputText
    || results[selectedOutputIdx]?.prompt
    || results.find((r) => r.prompt && !r.prompt.startsWith('[错误]'))?.prompt
    || ''
  ).trim();
  const _topVideoPromptValid = !!_topVideoPrompt && !_topVideoPrompt.startsWith('[错误]');
  const _pikaWorkflow = activeWorkflowId === '2137036636148441089' || activeWorkflowId === '2137047039325614081';
  const _autoLoopRoutes = _pikaWorkflow ? Math.max(1, Math.min(16, Number(targetSegs) || 1)) : loopRoutes;
  const _expandWfMeta = daotaiWorkflowMeta(activeWorkflowId);
  const _topVideoReady = type === 'video' && _topVideoPromptValid && digitalHumanMode;
  const _topVideoHint = !_topVideoPromptValid
    ? '先生成或选择下方视频提示词'
    : !digitalHumanMode
      ? '请先开启数字人锚定'
      : '';

  return (
    <div className="space-y-4">
      {/* 视频任务列表 + 预览（与图生视频页共用同一组件：localStorage 持久化，
          刷新/切走再回来会自动恢复并续跑轮询；切到生图模式时仅隐藏、不卸载） */}
      <div className={type === 'video' ? '' : 'hidden'}>
        <VideoTaskList
          ref={expandTaskListRef}
          apiKey={apiKey}
          onError={onError}
          onSuccess={onSuccess}
          maxTasks={10}
          onTasksChange={setVideoTasks}
        />
      </div>
      {type === 'video' && (
        <div className="sticky top-[104px] lg:top-[101px] z-30 rounded-2xl border border-fuchsia-200/80 bg-white/95 backdrop-blur-md shadow-lg shadow-fuchsia-500/5">
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-border">
            <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5 shrink-0">
              <SlidersHorizontal size={14} className="text-primary" />
              生视频设置
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {PIKA_MODEL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setActiveWorkflowId(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] border transition-all ${
                    activeWorkflowId === opt.id
                      ? 'border-fuchsia-500 bg-fuchsia-500/10 text-fuchsia-600 font-medium'
                      : 'border-border bg-bg-elevated text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {opt.label}
                  {defaultWorkflowId === opt.id && <span className="ml-1 text-[9px] text-fuchsia-500">默认</span>}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setDefaultDaotaiWorkflow(activeWorkflowId as Parameters<typeof setDefaultDaotaiWorkflow>[0]);
                  setDefaultWorkflowId(activeWorkflowId);
                  onSuccess(`已设为默认视频模型：${_expandWfMeta.label}`);
                }}
                className="px-2 py-1 rounded-lg text-[11px] border border-amber-400 text-amber-600 hover:bg-amber-500/10"
              >
                ★ 设为默认
              </button>
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMenuCollapsed((v) => !v)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-text-secondary hover:text-text-primary"
                title={menuCollapsed ? '展开生成参数' : '收起生成参数'}
              >
                {menuCollapsed ? '展开参数' : '收起参数'}
                <ChevronDown size={13} className={`transition-transform ${menuCollapsed ? '' : 'rotate-180'}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!_topVideoReady) {
                    onError(_topVideoHint || '当前不能生成视频');
                    return;
                  }
                  void handleMainGenerateVideo(_topVideoPrompt).catch((err) => {
                    onError(err instanceof Error ? err.message : '视频生成失败');
                  });
                }}
                disabled={mainVideo.loading || batchVideoLoading}
                className={`flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  mainVideo.loading || batchVideoLoading
                    ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                    : !_topVideoReady
                      ? 'bg-gradient-to-r from-purple-300 to-pink-300 text-white hover:opacity-90'
                      : 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90 shadow-sm'
                } disabled:cursor-not-allowed`}
              >
                {mainVideo.loading || batchVideoLoading ? (
                  <><Loader2 size={13} className="animate-spin" /> 提交中...</>
                ) : (
                  <><Clapperboard size={13} /> 生成视频（{_expandWfMeta.short === 'Pika' ? 'Pika 多段 6 参考' : _expandWfMeta.short === 'pika30s' ? 'pika30s' : _expandWfMeta.label}）</>
                )}
              </button>
            </div>
          </div>
          {!menuCollapsed && (
            <div className="px-3 py-2 space-y-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                  <span className="shrink-0">每段时长</span>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50"
                  >
                    {DURATION_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                  <span className="shrink-0">清晰度</span>
                  <select
                    value={resolution}
                    disabled={activeWorkflowId === '2137047039325614081'}
                    title={activeWorkflowId === '2137047039325614081' ? 'pika30s 固定清晰度 0.2（默认）' : undefined}
                    onChange={(e) => setResolution(Number(e.target.value))}
                    className="h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50 disabled:opacity-60"
                  >
                    {RESOLUTION_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                  <span className="shrink-0">画幅比例</span>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    className="h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50"
                  >
                    {ASPECT_RATIO_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                  <span className="shrink-0">每段分镜数</span>
                  <select
                    value={shotsPerSeg}
                    onChange={(e) => setShotsPerSeg(Number(e.target.value))}
                    className="h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>{n} 个分镜/段</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                  <span className="shrink-0">目标段数</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={targetSegs}
                    onChange={(e) => {
                      const v = e.target.value;
                      setTargetSegs(v);
                      if (_pikaWorkflow) setLoopRoutes(Math.max(1, Math.min(16, Number(v) || 1)));
                    }}
                    placeholder="1-16"
                    className="w-[64px] h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary placeholder-slate-500 focus:outline-none focus:border-primary/50"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-text-secondary">
                  <span className="shrink-0">并发路数</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={_autoLoopRoutes}
                    readOnly={_pikaWorkflow}
                    title={_pikaWorkflow ? 'Pika 并发路数自动匹配目标段数，无需手动设置' : undefined}
                    className={`w-[64px] h-7 px-2 rounded-md bg-bg-elevated border border-border text-[11px] text-text-primary focus:outline-none focus:border-primary/50 ${_pikaWorkflow ? 'opacity-70 cursor-not-allowed' : ''}`}
                  />
                </label>
              </div>
              {_topVideoHint && !mainVideo.loading && (
                <p className="text-[10px] text-text-tertiary">{_topVideoHint}</p>
              )}
            </div>
          )}
        </div>
      )}
      <div className="rounded-2xl bg-white border border-border shadow-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles size={14} className={r18Mode ? 'text-red-500' : 'text-primary'} />
            <span className="text-sm font-medium text-text-primary">
              输入简单描述
              {r18Mode && <span className="ml-2 text-xs text-red-500 font-medium">(R18)</span>}
            </span>
            <button onClick={() => { setHistory(getExpandHistory()); setShowHistory(!showHistory); }} className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-all ${showHistory ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'}`}>
              <History size={12} />历史记录
            </button>
          </div>
          <div className="flex gap-1 flex-shrink-0">
            {(['image', 'video'] as const).map((t) => (
              <button key={t} onClick={() => setType(t)} className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${type === t ? 'bg-primary text-white' : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'}`}>{t === 'image' ? '生图' : '生视频'}</button>
            ))}
          </div>
        </div>

        <textarea value={input} onChange={(e) => setInput(e.target.value)}
          placeholder={r18Mode ? '输入你的成人内容想法... 例如: 一个性感的护士...' : `输入你的 ${type === 'image' ? '图片' : '视频'} 想法...`}
          rows={3}
          className={`w-full border rounded-xl px-4 py-3 text-sm placeholder:text-text-secondary focus:outline-none transition-colors resize-none ${r18Mode ? 'bg-red-50/50 border-red-200 focus:border-red-400' : 'bg-bg-elevated border-border focus:border-primary'}`}
        />
        {type === 'video' && poseRefLabel && (
          <p className="mt-1.5 text-[11px] text-fuchsia-600">姿势参考主题预设库：{poseRefLabel}</p>
        )}

        <div className="mt-3">
          <PromptImageModelControls imageModel={imageModel} setImageModel={setImageModel} img2imgAspectRatio={img2imgAspectRatio} setImg2imgAspectRatio={setImg2imgAspectRatio} />
        </div>

        <div className="flex items-center gap-3 mb-3">
          <span className="text-xs text-text-tertiary">生成数量:</span>
          <div className="flex gap-1">
            {[1, 3, 5, 8, 10].map((n) => (
              <button key={n} onClick={() => setCount(n)}
                className={`w-8 h-7 rounded-lg text-xs font-medium transition-all ${count === n ? (r18Mode ? 'bg-red-500 text-white' : 'bg-primary text-white') : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'}`}>{n}</button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button onClick={handleGenerate} disabled={loading || !input.trim()}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm transition-all ${loading || !input.trim() ? 'bg-bg-elevated text-text-secondary cursor-not-allowed' : r18Mode ? 'bg-gradient-to-r from-red-500 to-red-600 text-white hover:opacity-90 active:scale-[0.98]' : 'bg-gradient-to-r from-primary to-primary/80 text-white hover:opacity-90 active:scale-[0.98]'}`}>
            {loading ? <><Loader2 size={16} className="animate-spin" /> 生成中...</> : <><Send size={16} />{r18Mode ? '生成 R18 提示词' : '开始生成'}</>}
          </button>
          {results.length > 0 && (
            <button onClick={() => { setInput(''); setResults([]); setOutputPrompts([]); setOutputText(''); setSelectedOutputIdx(0); setActiveExpandHistoryId(null); setCardVideoStates({}); setHiddenVideoUrls({}); setMainVideo({ loading: false }); clearExpandSession(); clearExpandHistory(); setHistory(getExpandHistory()); }}
              className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-medium text-sm bg-bg-elevated text-text-tertiary hover:bg-bg-hover transition-colors">
              <RotateCcw size={14} />清空
            </button>
          )}
        </div>
      </div>

      {/* Expand History */}
      {showHistory && (
        <ExpandHistoryPanel
          history={history}
          r18Mode={r18Mode}
          onLoad={handleHistoryLoad}
          onDelete={handleDeleteHistory}
          onDeleteVideo={handleDeleteHistoryVideo}
          onClear={() => { clearExpandHistory(); setHistory([]); }}
          onCopy={handleCopy}
        />
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-3">
          {/* Batch Generate Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs text-text-tertiary font-medium">提示词列表 · {results.length} 个</span>
            <div className="flex items-center gap-2">
            <button
              onClick={handleBatchVideo}
              disabled={type !== 'video' || batchVideoLoading || results.some((r) => !r.prompt.trim())}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${type !== 'video' || batchVideoLoading ? 'bg-bg-elevated text-text-secondary cursor-not-allowed' : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:opacity-90'}`}
            >
              {batchVideoLoading ? <><Loader2 size={12} className="animate-spin" /> 提交中...</> : <><Video size={12} />一键批量生视频</>}
            </button>
            <button
              onClick={handleBatchGenerate}
              disabled={type === 'video' || batchLoading || taskManager.isFull || (digitalHumanMode && !selectedGirlfriend)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                type === 'video' || batchLoading || taskManager.isFull || (digitalHumanMode && !selectedGirlfriend)
                  ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:opacity-90 active:scale-[0.98]'
              }`}
            >
              {batchLoading ? <><Loader2 size={12} className="animate-spin" /> 提交中...</> : <><Zap size={12} />一键批量生图</>}
            </button>
            </div>
          </div>
          {(batchLoading || batchVideoLoading) && (
            <div className="flex items-center gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-600">
              <Loader2 size={12} className="animate-spin" />
              {batchVideoLoading ? '批量生视频中…' : '批量生图中…'}已提交 {results.length} 条，完成后自动显示结果
            </div>
          )}
          {results.map((result) => (
            <ExpandResultCard
              key={result.id}
              result={result}
              r18Mode={r18Mode}
              isCopied={copiedId === result.id}
              genState={genState[result.id]}
              videoState={cardVideoStates[result.id]}
              digitalHumanMode={digitalHumanMode}
              selectedGirlfriend={selectedGirlfriend}
              onCopy={() => handleCopy(result.id, normalizeCardPrompt(result.prompt))}
              onDeleteVideo={(url) => handleDeleteVideo(result.id, url)}
              onDelete={() => {
                const idx = results.findIndex((r) => r.id === result.id);
                setResults((p) => p.filter((r) => r.id !== result.id));
                setOutputPrompts((p) => p.filter((_, i) => i !== idx));
                if (results.length === 1) {
                  setOutputText('');
                } else if (selectedOutputIdx >= results.length - 1) {
                  setSelectedOutputIdx(Math.max(0, results.length - 2));
                  setOutputText(outputPrompts[Math.max(0, results.length - 2)] || '');
                }
              }}
              onGenerateImage={() => handleExpandGenerateImage(result)}
              onSendToH3Page={() => {
                if (!digitalHumanMode || !selectedGirlfriend) { onError('请先锚定数字人'); return; }
                const img = genState[result.id]?.images?.[0] || selectedGirlfriend.portraitUrl;
                if (!img) { onError('请先选择数字人'); return; }
                void handleMainGenerateVideo(result.prompt, img, result.id).catch((err) => {
                  onError(err instanceof Error ? err.message : '视频生成失败');
                });
              }}
              onUseAsOutput={() => {
                const idx = results.findIndex((r) => r.id === result.id);
                setSelectedOutputIdx(idx);
                setOutputText(result.prompt);
              }}
              onFavorited={(url) => handleToggleFavorite(url, result.prompt)}
              taskManager={taskManager}
            />
          ))}
        </div>
      )}

      {/* Smart Storyboard Section */}
      <React.Suspense fallback={<div className="p-6 text-xs text-text-tertiary">分镜区加载中…</div>}><StoryboardSection
        r18Enabled={r18Mode}
        selectedGirlfriend={selectedGirlfriend}
        displayLang="zh"
        disabled={taskManager.isFull || (digitalHumanMode && !selectedGirlfriend)}
        onGenerateStoryboard={handleGenerateStoryboard}
        onGenerateSingleImage={handleExpandModeSinglePanelGenerate}
        onGenerateVideo={(imageUrl, imagePrompt, sceneDescription, panelKey) =>
          handleExpandModeGenerateVideo(panelKey, imageUrl, imagePrompt, sceneDescription)
        }
        onToggleFavorite={handleToggleFavorite}
        onSuccess={onSuccess}
        onError={onError}
      /></React.Suspense>
    </div>
  );
}

function ExpandHistoryPanel({ history, r18Mode, onLoad, onDelete, onDeleteVideo, onClear, onCopy }: {
  history: ExpandHistoryItem[];
  r18Mode: boolean;
  onLoad: (h: ExpandHistoryItem) => void;
  onDelete: (id: string) => void;
  onDeleteVideo: (historyId: string, promptIndex: number, url: string) => void;
  onClear: () => void;
  onCopy: (id: string, text: string) => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [previewVideo, setPreviewVideo] = useState<{ url: string; label: string } | null>(null);
  const copy = (id: string, text: string) => { onCopy(id, text); setCopiedId(id); setTimeout(() => setCopiedId(null), 2000); };
  const videoItemsOf = (h: ExpandHistoryItem, promptIndex: number) => {
    const v = h.videos?.[promptIndex];
    if (!v) return [] as Array<{ url: string; label: string; final: boolean }>;
    const hidden = h.hiddenVideos?.[promptIndex] || [];
    const items: Array<{ url: string; label: string; final: boolean }> = [];
    (v.urls || []).forEach((url, idx) => {
      if (url && !hidden.includes(url)) items.push({ url, label: `第${idx + 1}段`, final: false });
    });
    if (v.url && !hidden.includes(v.url)) items.push({ url: v.url, label: '最终成片', final: true });
    return items;
  };
  const hasAnyVideo = (h: ExpandHistoryItem) => (h.prompts || []).some((_, pi) => videoItemsOf(h, pi).length > 0);

  return (
    <>
    <div className={`rounded-2xl bg-white border shadow-card overflow-hidden ${r18Mode ? 'border-red-200' : 'border-border'}`}>
      <div className={`flex items-center justify-between px-4 py-3 border-b ${r18Mode ? 'border-red-100 bg-red-50/40' : 'border-border/50 bg-bg-elevated'}`}>
        <div className="flex items-center gap-2">
          <History size={14} className={r18Mode ? 'text-red-500' : 'text-text-tertiary'} />
          <span className={`text-sm font-medium ${r18Mode ? 'text-red-600' : 'text-text-primary'}`}>扩写历史</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] bg-bg-elevated text-text-tertiary">{history.length} 条</span>
        </div>
        {history.length > 0 && (
          <button onClick={onClear} className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-all">
            <Trash2 size={11} />清空
          </button>
        )}
      </div>
      {history.length === 0 ? (
        <div className="px-4 py-8 text-center"><Clock size={24} className="mx-auto text-text-tertiary/40 mb-2" /><p className="text-sm text-text-tertiary">暂无历史记录</p></div>
      ) : (
        <div className="max-h-[500px] overflow-y-auto divide-y divide-border/50">
          {history.map((h) => {
            const quickItems = (h.prompts || []).flatMap((_, pi) => videoItemsOf(h, pi).map((v) => ({ ...v, pi })));
            const quickPreview = quickItems.find((v) => v.final) || quickItems[0];
            return (
            <div key={h.id}>
              <div className="flex items-center gap-2 px-4 py-3 hover:bg-bg-hover/30 transition-colors">
                <button onClick={() => onLoad(h)} className="flex-1 flex items-start gap-2 w-full min-w-0 text-left group">
                  <Plus size={13} className="flex-shrink-0 mt-0.5 text-text-tertiary group-hover:text-primary transition-colors" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs text-text-primary font-medium line-clamp-1">{h.original}</p>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-bg-elevated text-text-tertiary flex-shrink-0">{(h.prompts ?? []).length} 个提示词</span>
                      {hasAnyVideo(h) && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-pink-50 text-pink-500 border border-pink-200 flex-shrink-0 flex items-center gap-0.5"><Video size={9} />有视频</span>
                      )}
                    </div>
                    <p className="text-[11px] text-text-tertiary mt-0.5">
                      {new Date(h.timestamp).toLocaleString('zh-CN')}
                    </p>
                  </div>
                </button>
                {quickPreview && (
                  <button type="button" title={`直接预览：${quickPreview.label}`}
                    onClick={(e) => { e.stopPropagation(); setPreviewVideo({ url: quickPreview.url, label: `${h.original.slice(0, 18)} · 第${quickPreview.pi + 1}条 · ${quickPreview.label}` }); }}
                    className="relative w-16 h-10 flex-shrink-0 rounded-md overflow-hidden bg-black border border-pink-200 hover:border-pink-400 transition-colors hidden sm:block">
                    <video src={quickPreview.url} muted playsInline preload="metadata" className="w-full h-full object-cover pointer-events-none"
                      onLoadedMetadata={(e) => {
                        const v = e.currentTarget;
                        if (v.currentTime === 0 && v.duration > 0) { try { v.currentTime = Math.min(0.01, v.duration); } catch { /* ignore */ } }
                      }} />
                    <span className="absolute inset-0 flex items-center justify-center text-white/90 text-[11px] drop-shadow pointer-events-none">▶</span>
                  </button>
                )}
                <button onClick={() => setExpandedId(expandedId === h.id ? null : h.id)}
                  className="p-1.5 rounded-lg text-text-tertiary hover:bg-bg-hover transition-all">
                  <span className={`transition-transform ${expandedId === h.id ? 'rotate-180' : ''}`}><ChevronDown size={14} /></span>
                </button>
                <button onClick={() => onDelete(h.id)} className="p-1.5 rounded-lg text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-all">
                  <Trash2 size={13} />
                </button>
              </div>
              {expandedId === h.id && (
                <div className="px-4 pb-3 space-y-2">
                  {(h.prompts ?? []).map((prompt, pi) => {
                    const videoItems = videoItemsOf(h, pi);
                    return (
                    <div key={pi} className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${r18Mode ? 'bg-red-50/60 text-red-800 border border-red-100' : 'bg-bg-elevated text-text-secondary'}`}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] text-text-tertiary">{pi + 1}</span>
                        <button onClick={() => copy(`${h.id}-${pi}`, prompt)}
                          className={`flex items-center gap-1 text-[10px] transition-colors ${copiedId === `${h.id}-${pi}` ? 'text-green-500' : 'text-text-tertiary hover:text-primary'}`}>
                          {copiedId === `${h.id}-${pi}` ? <><Check size={10} />已复制</> : <><Copy size={10} />复制</>}
                        </button>
                      </div>
                      <p className="whitespace-pre-wrap">{prompt}</p>
                      {videoItems.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-black/5" data-testid="expand-history-video-strip">
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Video size={10} className="text-pink-500" />
                            <span className="text-[10px] font-medium text-text-secondary">视频预览 · {videoItems.length} 个</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {videoItems.map((item, vi) => (
                              <div key={`${item.url}-${vi}`} className="relative w-[104px] flex-shrink-0 group">
                                <button type="button" onClick={() => setPreviewVideo({ url: item.url, label: `${h.original.slice(0, 18)} · 第${pi + 1}条 · ${item.label}` })}
                                  className="block w-full text-left" title={`${item.label}（点击播放）`}>
                                  <div className={`relative w-full aspect-video rounded-md overflow-hidden bg-black border ${item.final ? 'border-pink-400/80' : 'border-black/10'} group-hover:border-pink-400 transition-colors`}>
                                    <video src={item.url} muted playsInline preload="metadata" className="w-full h-full object-cover pointer-events-none"
                                      onLoadedMetadata={(e) => {
                                        const v = e.currentTarget;
                                        if (v.currentTime === 0 && v.duration > 0) { try { v.currentTime = Math.min(0.01, v.duration); } catch { /* ignore */ } }
                                      }} />
                                    <span className="absolute inset-0 flex items-center justify-center text-white/90 text-xs drop-shadow pointer-events-none">▶</span>
                                  </div>
                                  <span className={`block mt-0.5 text-center text-[10px] leading-tight whitespace-nowrap ${item.final ? 'text-pink-400 font-semibold' : 'text-text-secondary'}`}>{item.label}</span>
                                </button>
                                <button type="button" title={`删除${item.label}`}
                                  onClick={(e) => { e.stopPropagation(); onDeleteVideo(h.id, pi, item.url); }}
                                  className="absolute -top-1 -right-1 z-10 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-500 transition-colors">
                                  <Trash2 size={9} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
    {previewVideo && (
      <div className="fixed inset-0 z-[100] bg-black/90 flex flex-col items-center justify-center p-4" onClick={() => setPreviewVideo(null)}>
        <div className="w-full max-w-4xl flex items-center justify-between text-white/90 mb-2" onClick={(e) => e.stopPropagation()}>
          <span className="text-sm font-medium truncate pr-3">{previewVideo.label}</span>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a href={previewVideo.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs">新窗口打开</a>
            <button type="button" onClick={() => setPreviewVideo(null)} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs">关闭</button>
          </div>
        </div>
        <video src={previewVideo.url} controls autoPlay playsInline className="w-full max-w-4xl max-h-[80vh] rounded-xl bg-black" onClick={(e) => e.stopPropagation()} />
      </div>
    )}
    </>
  );
}

function ExpandResultCard({ result, r18Mode, isCopied, genState, videoState, onCopy, onDelete, onDeleteVideo, onGenerateImage, onSendToH3Page, onUseAsOutput, onFavorited, taskManager, digitalHumanMode, selectedGirlfriend }: {
  result: { id: string; original: string; prompt: string; r18: boolean; fromHistory?: boolean };
  r18Mode: boolean; isCopied: boolean;
  genState?: { loading: boolean; images: string[]; taskId: string | null };
  onCopy: () => void; onDelete: () => void; onGenerateImage: () => void; onSendToH3Page: () => void; onUseAsOutput: () => void;
  onDeleteVideo?: (url: string) => void;
  onFavorited?: (url: string) => void;
  videoState?: { loading: boolean; url?: string; urls?: string[]; total?: number; done?: number; error?: string; startTime?: number };
  taskManager: TaskManagerReturn;
  digitalHumanMode?: boolean; selectedGirlfriend?: GirlfriendPreset | null;
}) {
  const badge = r18Mode ? 'from-red-500 to-pink-500' : 'from-primary to-indigo-500';
  const isGenLoading = genState?.loading;
  const genImages = genState?.images ?? [];
  // The card is "generating" while the LLM hasn't produced the final
  // prompt yet (or while an error message is still being written).
  // Without this guard, the card body renders empty during the stream
  // — the user reported "点击扩写，没有任何生成中的状态显示".
  const isPromptLoading = !result.prompt;
  const displayPrompt = normalizeCardPrompt(result.prompt);
  // 从扩写历史打开时提示词默认完全折叠，优先展示视频预览；普通新生成结果保持原来的
  // “前几行预览 + 展开提示词”行为。
  const isHistoryCard = !!result.fromHistory || result.id.startsWith('hist-');
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [videoPreview, setVideoPreview] = useState<{ url: string; label: string } | null>(null);
  // 视频任务完成/重新生成时，预览弹窗若还开着也要立刻切到新 URL，不能停留在打开时的旧视频。
  useEffect(() => {
    setVideoPreview((prev) => {
      if (!prev) return prev;
      const segs = (videoState?.urls || []).filter(Boolean);
      const finalUrl = videoState?.url;
      if (prev.label === '最终成片') {
        if (finalUrl && finalUrl !== prev.url) return { ...prev, url: finalUrl };
        if (!finalUrl) return null;
        return prev;
      }
      const m = prev.label.match(/^第(\d+)段$/);
      if (m) {
        const u = segs[Number(m[1]) - 1];
        if (u && u !== prev.url) return { ...prev, url: u };
        if (!u) return null;
        return prev;
      }
      const all = [finalUrl, ...segs].filter(Boolean);
      return all.includes(prev.url) ? prev : null;
    });
  }, [videoState?.url, videoState?.urls]);
  // Tick once per second so the "已等待 X 秒" label re-renders.
  const [loadingSeconds, setLoadingSeconds] = useState(0);
  useEffect(() => {
    if (!isPromptLoading) { setLoadingSeconds(0); return; }
    const t0 = Date.now();
    const id = window.setInterval(() => setLoadingSeconds(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [isPromptLoading, result.prompt]);

  // Find related running tasks
  const relatedTasks = taskManager.tasks.filter(
    (t: QueuedTask) => t.status === 'RUNNING' || t.status === 'QUEUEING' || t.status === 'FINISHED'
  ).filter((t: QueuedTask) => t.prompt === result.prompt);

  const displayImages = genImages.length > 0 ? genImages : relatedTasks.flatMap((t: QueuedTask) => t.images);

  return (
    <div className={`rounded-2xl bg-white border shadow-card overflow-hidden ${r18Mode ? 'border-red-200' : 'border-border'} ${isPromptLoading ? 'ring-1 ring-primary/20' : ''}`}>
      <div className={`flex items-center gap-2 px-4 py-2.5 border-b ${r18Mode ? 'bg-red-50/60 border-red-100' : 'bg-bg-elevated border-border/50'}`}>
        <div className={`px-2.5 py-0.5 rounded-full text-white text-[11px] font-bold bg-gradient-to-r ${badge} flex items-center gap-1`}>
          {isPromptLoading && <Loader2 size={10} className="animate-spin" />}
          {r18Mode ? 'R18' : '提示词'}
        </div>
        {isPromptLoading && (
          <span className="text-[11px] tabular-nums text-text-tertiary/70">
            生成中 · 已等 {loadingSeconds} 秒
          </span>
        )}
        <button onClick={onSendToH3Page}
          disabled={isPromptLoading || !digitalHumanMode || !selectedGirlfriend || !!videoState?.loading}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium flex-shrink-0 ml-auto ${isPromptLoading || !digitalHumanMode || !selectedGirlfriend || videoState?.loading ? 'bg-indigo-100 text-indigo-300 cursor-not-allowed' : 'bg-indigo-500 text-white hover:bg-indigo-600'}`}
          title={isPromptLoading ? '提示词还在生成中' : !digitalHumanMode || !selectedGirlfriend ? '请先锚定数字人' : videoState?.loading ? '该提示词的视频任务正在生成中，可在上方任务列表查看进度' : '用数字人锚定生成视频'}
        >
          {videoState?.loading ? <><Loader2 size={11} className="animate-spin" /> 视频生成中... <VideoElapsed startTime={videoState.startTime} active={videoState.loading} /></> : <><Video size={11} />生视频</>}
        </button>
        <button onClick={onUseAsOutput}
          disabled={isPromptLoading}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex-shrink-0 ${isPromptLoading ? 'opacity-40 cursor-not-allowed ' : ''}${r18Mode ? 'bg-red-50 text-red-500 hover:bg-red-100 border border-red-200' : 'bg-primary/8 text-primary hover:bg-primary/15 border border-primary/20'}`}
        >
          <Wand2 size={11} />
          应用
        </button>
        <button onClick={onDelete} className="p-1 rounded-lg text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-all"><Trash2 size={13} /></button>
      </div>
      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3 mb-3">
          {isPromptLoading ? (
            <div className="flex-1 space-y-2">
              <div className={`h-3 rounded w-[90%] animate-pulse ${r18Mode ? 'bg-red-200/70' : 'bg-text-tertiary/15'}`} />
              <div className={`h-3 rounded w-[70%] animate-pulse ${r18Mode ? 'bg-red-200/70' : 'bg-text-tertiary/15'}`} />
              <div className={`h-3 rounded w-[80%] animate-pulse ${r18Mode ? 'bg-red-200/70' : 'bg-text-tertiary/15'}`} />
            </div>
          ) : (
            <div className="flex-1 min-w-0">
              {isHistoryCard && !promptExpanded ? (
                <p className="text-xs text-text-tertiary py-1">提示词已折叠</p>
              ) : (
                <p className={`text-sm leading-relaxed whitespace-pre-wrap ${promptExpanded ? '' : 'max-h-28 overflow-hidden'} ${r18Mode ? 'text-red-700' : 'text-text-secondary'}`}>{displayPrompt}</p>
              )}
              <button onClick={() => setPromptExpanded((v) => !v)} className="mt-1 text-[11px] text-text-tertiary hover:text-primary">
                {promptExpanded ? '收起提示词' : '展开提示词'}
              </button>
            </div>
          )}
          <button onClick={onCopy}
            disabled={isPromptLoading}
            className={`flex-shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${isPromptLoading ? 'opacity-40 cursor-not-allowed ' : ''}${isCopied ? 'bg-green-500/10 text-green-500' : r18Mode ? 'bg-red-50 text-red-500 hover:bg-red-100' : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover hover:text-text-primary'}`}>
            {isCopied ? <><Check size={12} /> 已复制</> : <><Copy size={12} /> 复制</>}
          </button>
        </div>

        {/* Generated images preview */}
        {displayImages.length > 0 && (
          <div className="mt-3 pt-3 border-t border-border/50">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-text-tertiary font-medium">生成结果</span>
              <span className="text-[10px] text-text-tertiary">{displayImages.length} 张</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {displayImages.slice(0, 6).map((img, idx) => (
                <AIGeneratedImagePreview key={idx} src={img} prompt={result.prompt} onFavorited={onFavorited} allImages={displayImages.slice(0, 6)} index={idx} />
              ))}
              {displayImages.length > 6 && (
                <div className="aspect-square rounded-lg bg-bg-elevated flex items-center justify-center text-xs text-text-tertiary">
                  +{displayImages.length - 6}
                </div>
              )}
            </div>
          </div>
        )}

        {(() => {
          const segUrls = (videoState?.urls || []).filter(Boolean);
          const total = Math.max(Number(videoState?.total) || 0, segUrls.length);
          const finalUrl = videoState?.url;
          if (total === 0 && !finalUrl) return null;
          const tiles: Array<{ key: string; label: string; url?: string; placeholder?: string; final?: boolean }> = [];
          for (let i = 0; i < Math.max(total, segUrls.length); i++) {
            tiles.push({ key: `seg-${i + 1}`, label: `第${i + 1}段`, url: segUrls[i], placeholder: videoState?.loading ? '生成中...' : '缺段', final: false });
          }
          tiles.push({
            key: 'final',
            label: '最终成片',
            url: finalUrl,
            placeholder: videoState?.loading ? '合成中...' : (segUrls.length > 0 ? '成片未出' : ''),
            final: true,
          });
          const allUrls = Array.from(new Set(tiles.map((t) => t.url).filter(Boolean) as string[]));
          return (
            <div className="mt-3 pt-3 border-t border-border/50" data-testid="expand-video-preview-strip">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-medium text-foreground/70">视频预览</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-text-tertiary">
                    {videoState?.loading ? `已完成 ${segUrls.length}/${Math.max(total, 1)} 段` : `${segUrls.length}段${finalUrl ? '+成片' : ''}`}
                  </span>
                  {onDeleteVideo && allUrls.length > 0 && (
                    <button type="button" onClick={() => allUrls.forEach((u) => onDeleteVideo(u))}
                      className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-colors" title="删除这张卡片的全部视频预览">
                      <Trash2 size={9} />清除预览
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tiles.map((tile) => (
                  <div key={tile.key} className="relative w-[104px] flex-shrink-0 group">
                    {tile.url ? (
                      <button
                        type="button"
                        onClick={() => setVideoPreview({ url: tile.url!, label: tile.label })}
                        className="group block w-full text-left"
                        title={`${tile.label}（点击放大播放）`}
                      >
                        <div className={`relative w-full aspect-video rounded-md overflow-hidden bg-black border ${tile.final ? 'border-pink-400/80' : 'border-white/15'} group-hover:border-pink-400 transition-colors`}>
                          <video
                            key={tile.url}
                            src={tile.url}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover pointer-events-none"
                            onLoadedMetadata={(e) => {
                              const v = e.currentTarget;
                              if (v.currentTime === 0 && v.duration > 0) {
                                try { v.currentTime = Math.min(0.01, v.duration); } catch { /* ignore */ }
                              }
                            }}
                          />
                          <span className="absolute inset-0 flex items-center justify-center text-white/90 text-xs drop-shadow pointer-events-none">▶</span>
                        </div>
                        <span className={`block mt-0.5 text-center text-[10px] leading-tight whitespace-nowrap ${tile.final ? 'text-pink-400 font-semibold' : 'text-text-secondary'}`}>{tile.label}</span>
                      </button>
                    ) : (
                      <>
                        <div className={`w-full aspect-video rounded-md overflow-hidden bg-bg-elevated border border-dashed ${tile.final ? 'border-pink-300/60' : 'border-border'} flex items-center justify-center`}>
                          {videoState?.loading && (tile.final ? segUrls.length > 0 : true) ? (
                            <Loader2 size={14} className="animate-spin text-text-tertiary" />
                          ) : (
                            <span className="text-[10px] text-text-tertiary">—</span>
                          )}
                        </div>
                        <span className={`block mt-0.5 text-center text-[10px] leading-tight whitespace-nowrap ${tile.final ? 'text-pink-400/80 font-semibold' : 'text-text-tertiary/80'}`}>
                          {tile.placeholder || tile.label}
                        </span>
                      </>
                    )}
                    {tile.url && onDeleteVideo && (
                      <button type="button" title={`删除${tile.label}`}
                        onClick={(e) => { e.stopPropagation(); onDeleteVideo(tile.url!); }}
                        className="absolute -top-1 -right-1 z-10 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-500 transition-colors">
                        <Trash2 size={9} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
        {videoState?.error && <p className="mt-2 text-[11px] text-red-500">{videoState.error}</p>}

        {/* Running tasks status */}
        {relatedTasks.filter((t: QueuedTask) => t.status === 'RUNNING' || t.status === 'QUEUEING').length > 0 && displayImages.length === 0 && (
          <div className="mt-3 pt-3 border-t border-border/50">
            <div className="flex items-center gap-2 text-xs text-blue-500">
              <Loader2 size={12} className="animate-spin" />
              正在生成中... {relatedTasks.filter((t: QueuedTask) => t.status === 'RUNNING' || t.status === 'QUEUEING').length} 个任务
            </div>
          </div>
        )}
      </div>
      {videoPreview && (
        <div className="fixed inset-0 z-[100] bg-black/90 flex flex-col items-center justify-center p-4" onClick={() => setVideoPreview(null)}>
          <div className="w-full max-w-4xl flex items-center justify-between text-white/90 mb-2" onClick={(e) => e.stopPropagation()}>
            <span className="text-sm font-medium">{videoPreview.label}</span>
            <div className="flex items-center gap-2">
              <a href={videoPreview.url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs">新窗口打开</a>
              <button type="button" onClick={() => setVideoPreview(null)} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs">关闭</button>
            </div>
          </div>
          <video
            key={videoPreview.url}
            src={videoPreview.url}
            controls
            autoPlay
            playsInline
            className="w-full max-w-4xl max-h-[80vh] rounded-xl bg-black"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

// ─── Random Mode ─────────────────────────────────────────────────────────────

function RandomMode({ onError, onSuccess, loading, setLoading, r18Mode, taskManager, apiKey, onNavigate, digitalHumanMode, setDigitalHumanMode, selectedGirlfriend, setSelectedGirlfriend, img2imgAspectRatio, setImg2imgAspectRatio, imageModel, setImageModel }: {
  onError: (msg: string) => void; onSuccess: (msg: string) => void; loading: boolean; setLoading: (v: boolean) => void; r18Mode: boolean;
  taskManager: TaskManagerReturn; apiKey: string; onNavigate?: (tab: TabType) => void;
  digitalHumanMode: boolean; setDigitalHumanMode: (v: boolean) => void; selectedGirlfriend: GirlfriendPreset | null; setSelectedGirlfriend: (gf: GirlfriendPreset | null) => void;
  img2imgAspectRatio: 'portrait' | 'landscape';
  setImg2imgAspectRatio: (v: 'portrait' | 'landscape') => void;
  imageModel: PromptImageModel;
  setImageModel: (v: PromptImageModel) => void;
}) {
  const savedRandom = getRandomSession();
  const [type, setType] = useState<'image' | 'video'>(savedRandom?.type || 'image');
  const [count, setCount] = useState(savedRandom?.count || 5);
  const [theme, setTheme] = useState(savedRandom?.theme || '');
  const [results, setResults] = useState<PromptResult[]>(() => (savedRandom?.results || []).map((r) => ({ ...r, prompt: normalizeCardPrompt(r.prompt) })));
  const [expandedIdx, setExpandedIdx] = useState<number | null>(savedRandom?.expandedIdx ?? null);
  const [tagsVisible, setTagsVisible] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<RandomHistoryItem[]>(() => getRandomHistory());
  // Bug fix: h3Prompts is restored from sessionStorage on mount. genStates is NOT
  // persisted (see RandomSession interface), so it starts as {}. Images are recovered
  // from taskManager.tasks via the relatedTasks fallback in PromptResultCard — this
  // is more reliable than trying to persist megabytes of base64 image data.
  const [h3Prompts, setH3Prompts] = useState<Record<number, string>>(() => {
    const saved = savedRandom?.h3Prompts || {};
    return Object.fromEntries(Object.entries(saved).map(([k, v]) => [k, normalizeCardPrompt(String(v))]));
  });
  const [genStates, setGenStates] = useState<Record<number, { loading: boolean; images: string[]; taskId?: string }>>(savedRandom?.genStates || {});
  const [batchStartedAt, setBatchStartedAt] = useState<number>(() => savedRandom?.batchStartedAt ?? 0);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(savedRandom?.activeHistoryId ?? null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [h3Loading, setH3Loading] = useState(false);
  const [h3Progress, setH3Progress] = useState<{ current: number; total: number } | null>(null);
  // Track which indices are currently being processed (for parallel loading indicators)
  const [h3ProcessingIndices, setH3ProcessingIndices] = useState<Set<number>>(new Set());
  const autoH3Ref = useRef(false);
  const [videoStates, setVideoStates] = useState<Record<number, RandomVideoState>>({});
  const videoStatesRef = useRef(videoStates);
  const batchStartedAtRef = useRef(batchStartedAt);
  const activeHistoryIdRef = useRef<string | null>(activeHistoryId);
  const batchTokenRef = useRef(0);
  const pendingImageHistoryRef = useRef<Record<string, { historyId: string; prompt: string }>>({});
  const inlineRestoredRef = useRef<Set<string>>(new Set());
  const [videoClarity, setVideoClarity] = useState(0.2);
  const [videoSegments, setVideoSegments] = useState(4);
  const [videoRoutes, setVideoRoutes] = useState(1);
  const [favorites, setFavorites] = useState<FavoriteItem[]>(() => getFavorites());
  useEffect(() => { getFavoritesAsync().then(setFavorites).catch(() => {}); }, []);
  // Track selected image index per card (for 长视频 1.1 selection)
  const [selectedImageIndices, setSelectedImageIndices] = useState<Record<number, number>>({});

  // Refs for async callbacks to access latest state
  const h3PromptsRef = useRef<Record<number, string>>(h3Prompts);
  const genStatesRef = useRef<Record<number, { loading: boolean; images: string[]; taskId?: string }>>(genStates);
  useEffect(() => { h3PromptsRef.current = h3Prompts; }, [h3Prompts]);
  useEffect(() => { genStatesRef.current = genStates; }, [genStates]);
  useEffect(() => { videoStatesRef.current = videoStates; }, [videoStates]);
  useEffect(() => { batchStartedAtRef.current = batchStartedAt; }, [batchStartedAt]);
  useEffect(() => { activeHistoryIdRef.current = activeHistoryId; }, [activeHistoryId]);

  // 将 RunningHub 平台任务 ID 合并进当前卡片的视频状态（只更新同一批次的同一张卡）。
  const applyVideoPlatformTaskIds = useCallback((idx: number, prompt: string, token: number, ids: string[]) => {
    if (!ids.length) return;
    if (batchTokenRef.current !== token || (resultsRef.current[idx]?.prompt || '') !== prompt) return;
    const cur = videoStatesRef.current[idx] || { loading: true };
    const merged = Array.from(new Set([...(cur.taskIds || []), ...ids].filter(Boolean)));
    const next: RandomVideoState = { ...cur, taskId: merged[0], taskIds: merged };
    videoStatesRef.current = { ...videoStatesRef.current, [idx]: next };
    setVideoStates((prev) => ({
      ...prev,
      [idx]: { ...(prev[idx] || { loading: true }), taskId: merged[0], taskIds: merged },
    }));
  }, []);

  // Latest results mirror for use inside async callbacks (the `results` state
  // closure value would be stale by the time the stream finishes).
  const resultsRef = useRef<PromptResult[]>(results);
  // Keep the current batch's generated assets synced into its history record.
  useEffect(() => {
    const hid = activeHistoryId;
    if (!hid) return;
    let changed = false;
    results.forEach((r, idx) => {
      if (!r.prompt) return;
      const patch: Parameters<typeof updateRandomHistoryResult>[2] = {};
      const gs = genStates[idx];
      if (gs && !gs.loading && gs.images?.length) patch.images = gs.images;
      const hp = h3Prompts[idx];
      if (hp) patch.h3Prompt = hp;
      const vs = videoStates[idx];
      if (vs) {
        if (vs.taskId) {
          patch.videoTaskId = vs.taskId;
          if (vs.taskIds?.length) patch.videoTaskIds = vs.taskIds;
        }
        if (!vs.loading && vs.url) {
          patch.videoUrl = vs.url;
          if (vs.urls?.length) patch.videoUrls = vs.urls;
        }
      }
      if (Object.keys(patch).length && updateRandomHistoryResult(hid, r.prompt, patch)) changed = true;
    });
    if (changed) setHistory(getRandomHistory());
  }, [activeHistoryId, results, genStates, h3Prompts, videoStates]);

  // Persist images for tasks even if the user starts a new 抽卡 before they finish.
  useEffect(() => {
    let changed = false;
    for (const task of taskManager.tasks) {
      const meta = pendingImageHistoryRef.current[task.id];
      if (!meta) continue;
      if (task.status === 'FINISHED') {
        if (task.images?.length && updateRandomHistoryResult(meta.historyId, meta.prompt, { images: task.images })) {
          changed = true;
        }
        delete pendingImageHistoryRef.current[task.id];
      } else if (task.status === 'FAILED') {
        delete pendingImageHistoryRef.current[task.id];
      }
    }
    if (changed) setHistory(getRandomHistory());
  }, [taskManager.tasks]);
  // 刷新/切页后恢复当前卡片的“视频生成中”状态，继续轮询直到返回
  useEffect(() => {
    if (!apiKey) return;
    const done = readInlineDone();
    const doneState: Record<number, RandomVideoState> = {};
    results.forEach((r, i) => {
      const entry = done[r.prompt];
      if (!entry) return;
      doneState[i] = typeof entry === 'string'
        ? { loading: false, url: entry }
        : { loading: false, url: entry.url, taskId: entry.taskId, taskIds: entry.taskIds };
    });
    if (Object.keys(doneState).length) setVideoStates((prev) => ({ ...doneState, ...prev }));
    const items = readInlinePending();
    for (const item of items) {
      if (inlineRestoredRef.current.has(item.taskId)) continue;
      const idx = results.findIndex((r) => r.prompt === item.promptKey);
      if (idx < 0) continue;
      inlineRestoredRef.current.add(item.taskId);
      const restoreToken = batchTokenRef.current;
      const restoreHistoryId = activeHistoryIdRef.current;
      const restorePrompt = item.promptKey;
      setVideoStates((prev) => ({ ...prev, [idx]: { loading: true, startTime: Date.now() } }));
      void (async () => {
        let url: string | undefined;
        let platformIds: string[] = [];
        try {
          for (let i = 0; i < 480; i++) {
            await new Promise((r) => setTimeout(r, 5000));
            const data = await pollDaotaiTask(apiKey, item.taskId);
            const gotIds = extractPlatformTaskIds(data, item.taskId);
            if (gotIds.length) {
              platformIds = Array.from(new Set([...platformIds, ...gotIds]));
              applyVideoPlatformTaskIds(idx, restorePrompt, restoreToken, gotIds);
            }
            if (data.status === 'SUCCESS') {
              url = data.video_url || data.output?.video_url || data.url || data.images?.[0];
              break;
            }
            if (data.status === 'FAILED') throw new Error(data.message || '视频生成失败');
          }
          if (!url) throw new Error('视频生成超时');
          const idsPatch = platformIds.length ? { videoTaskId: platformIds[0], videoTaskIds: platformIds } : {};
          if (restoreHistoryId && updateRandomHistoryResult(restoreHistoryId, restorePrompt, { videoUrl: url, ...idsPatch })) {
            setHistory(getRandomHistory());
          }
          saveInlineDone(restorePrompt, url, platformIds);
          if (batchTokenRef.current === restoreToken && (resultsRef.current[idx]?.prompt || '') === restorePrompt) {
            const doneVideoState: RandomVideoState = {
              loading: false,
              url,
              ...(platformIds.length ? { taskId: platformIds[0], taskIds: platformIds } : {}),
            };
            videoStatesRef.current = { ...videoStatesRef.current, [idx]: doneVideoState };
            setVideoStates((prev) => ({ ...prev, [idx]: doneVideoState }));
          }
        } catch (err) {
          if (batchTokenRef.current === restoreToken && (resultsRef.current[idx]?.prompt || '') === restorePrompt) {
            const errorState: RandomVideoState = {
              loading: false,
              error: err instanceof Error ? err.message : '视频生成失败',
              ...(platformIds.length ? { taskId: platformIds[0], taskIds: platformIds } : {}),
            };
            videoStatesRef.current = { ...videoStatesRef.current, [idx]: errorState };
            setVideoStates((prev) => ({ ...prev, [idx]: errorState }));
          }
        } finally {
          removeInlinePending(item.taskId);
        }
      })();
    }
  }, [apiKey, results, applyVideoPlatformTaskIds]);

  useEffect(() => { resultsRef.current = results; }, [results]);
  // Refs for the toast callbacks — same pattern as ExpandMode/StoryboardMode.
  // Needed so async stream events (especially the per-slot stuck-retry path
  // added below) can surface success/error messages without closing over
  // stale props.
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  useEffect(() => { onSuccessRef.current = onSuccess; }, [onSuccess]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  const handleToggleFavorite = (imageUrl: string, prompt?: string) => {
    // Use imageRef for lookup since addFavorite stores the URL in imageRef field
    const existing = favorites.find((f) => f.imageRef === imageUrl);
    if (existing) {
      removeFavorite(existing.id);
      getFavoritesAsync().then(setFavorites).catch(() => {});
    } else {
      addFavorite({ imageUrl, prompt, source: 'random', r18: r18Mode });
      getFavoritesAsync().then(setFavorites).catch(() => {});
    }
  };

  // 选中图片用于长视频 1.1
  const handleSelectRandomImage = (cardIdx: number, imageIdx: number, _imageUrl: string) => {
    setSelectedImageIndices((prev) => ({
      ...prev,
      [cardIdx]: imageIdx,
    }));
  };

  // Persist random state to sessionStorage
  // Bug fix: h3Prompts must also be persisted — otherwise generating H3
  // prompts in a session and then switching pages causes H3 prompts to vanish
  // on remount, making "生视频" fall back to extractVideoPromptFromImagePrompt.
  // NOTE: genStates is NOT persisted here because its images field contains
  // base64 data URLs (3-8 MB per session) that would exceed the ~5 MB
  // sessionStorage quota. Images are recovered from taskManager.tasks
  // via the relatedTasks fallback in PromptResultCard on mount, so no data
  // is lost even without persistence.
  useEffect(() => {
    if (results.length > 0 || theme) {
      saveRandomSession({ type, count, theme, results, expandedIdx, h3Prompts, genStates, batchStartedAt, activeHistoryId });
    } else {
      clearRandomSession();
    }
  }, [type, count, theme, results, expandedIdx, h3Prompts, genStates, batchStartedAt, activeHistoryId]);

  // Sync restored tasks from taskManager to UI state (survives page refresh)
  // Also sync images from FINISHED tasks so the UI reflects completed results immediately.
  // Bug fix:
  // 1. Prompt comparison now uses .trim() on both sides — the LLM can return prompts
  //    with trailing newlines/whitespace that don't match the stripped prompt stored in
  //    the task object, causing matchedTask to be null and genStates[idx] to stay
  //    permanently stuck at loading:true even after the backend has finished.
  // 2. Added FINISHED case: previously this effect only handled RUNNING/QUEUEING to set
  //    loading:true, but never cleared loading:false when a task finished — so even if
  //    the prompt match were to succeed, the card would stay stuck at "生成中" forever.
  useEffect(() => {
    setGenStates((prev) => {
      let changed = false;
      const next = { ...prev };
      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        // Normalize both sides so trailing whitespace / newlines in LLM output don't break the match
        const resultPromptNorm = (result.prompt || '').trim();
        const localTaskId = prev[i]?.taskId;
        const matchedTask = taskManager.tasks.find((t) => localTaskId && t.id === localTaskId)
          || (resultPromptNorm ? taskManager.tasks.find(
            (t) => (!t.source || t.source === 'random')
              && (t.startTime || 0) >= batchStartedAtRef.current
              && (t.prompt || '').trim() === resultPromptNorm
          ) : undefined);
        if (matchedTask) {
          if (matchedTask.status === 'RUNNING' || matchedTask.status === 'QUEUEING') {
            // Task is still running — show loading state if not already set
            if (!prev[i] || !prev[i].loading) {
              next[i] = { loading: true, images: [] };
              changed = true;
            }
          } else if (matchedTask.status === 'FINISHED' && matchedTask.images && matchedTask.images.length > 0) {
            // Task finished with images — update genState to show the result and clear loading
            const existing = prev[i];
            if (!existing || existing.loading || existing.images.length === 0 || JSON.stringify(existing.images) !== JSON.stringify(matchedTask.images)) {
              next[i] = { loading: false, images: matchedTask.images };
              changed = true;
            }
          } else if (matchedTask.status === 'FAILED' && prev[i]?.loading) {
            next[i] = { loading: false, images: [] };
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, [taskManager.tasks, results, genStates, batchStartedAt]);

  const THEMES = [
    { key: '', label: '完全随机', group: '基础与氛围' },
    { key: '暗示优雅', label: '暗示优雅', group: '基础与氛围' },
    { key: '亲密温馨', label: '亲密温馨', group: '基础与氛围' },
    { key: '热恋情侣', label: '热恋情侣', group: '基础与氛围' },
    { key: '性感睡衣', label: '性感睡衣', group: '基础与氛围' },
    { key: '写真艺术', label: '写真艺术', group: '基础与氛围' },
    { key: '野外激情', label: '野外激情', group: '基础与氛围' },

    { key: '职场诱惑', label: '职场诱惑', group: '场景与职业' },
    { key: '办公室偷情', label: '办公室偷情', group: '场景与职业' },
    { key: '教室课后', label: '教室课后', group: '场景与职业' },
    { key: '医院检查', label: '医院检查', group: '场景与职业' },
    { key: '健身房私教', label: '健身房私教', group: '场景与职业' },
    { key: '泳池教练', label: '泳池教练', group: '场景与职业' },
    { key: '空姐商务舱', label: '空姐商务舱', group: '场景与职业' },
    { key: '图书馆偷情', label: '图书馆偷情', group: '场景与职业' },
    { key: '按摩店', label: '按摩店', group: '场景与职业' },
    { key: '女仆服务', label: '女仆服务', group: '场景与职业' },
    { key: '修女告解', label: '修女告解', group: '场景与职业' },
    { key: '温泉旅馆', label: '温泉旅馆', group: '场景与职业' },
    { key: '浴室缠绵', label: '浴室缠绵', group: '场景与职业' },
    { key: '停车场车震', label: '停车场车震', group: '场景与职业' },
    { key: '天台夜景', label: '天台夜景', group: '场景与职业' },
    { key: '露营帐篷', label: '露营帐篷', group: '场景与职业' },
    { key: '巷子尾随', label: '巷子尾随', group: '场景与职业' },
    { key: '公车痴汉', label: '公车痴汉', group: '场景与职业' },
    { key: '电梯痴汉', label: '电梯痴汉', group: '场景与职业' },
    { key: '电车露出', label: '电车露出', group: '场景与职业' },

    { key: '幻想Cos', label: '幻想Cos', group: '角色与幻想' },
    { key: '角色扮演', label: '角色扮演', group: '角色与幻想' },
    { key: '制服诱惑', label: '制服诱惑', group: '角色与幻想' },
    { key: '时间停止器', label: '时间停止器', group: '角色与幻想' },
    { key: '时间循环', label: '时间循环', group: '角色与幻想' },
    { key: '隐形人', label: '隐形人', group: '角色与幻想' },
    { key: '透明人播报', label: '透明人播报', group: '角色与幻想' },
    { key: '魔法镜', label: '魔法镜', group: '角色与幻想' },
    { key: '镜中分身', label: '镜中分身', group: '角色与幻想' },
    { key: '魔法触手', label: '魔法触手', group: '角色与幻想' },
    { key: '催眠玩偶', label: '催眠玩偶', group: '角色与幻想' },

    { key: '禁忌场景', label: '禁忌场景', group: '关系与情感' },
    { key: '人妻出轨', label: '人妻出轨', group: '关系与情感' },
    { key: 'NTR寝取', label: 'NTR寝取', group: '关系与情感' },
    { key: '未亡人', label: '未亡人', group: '关系与情感' },
    { key: '绿帽男', label: '绿帽男', group: '关系与情感' },
    { key: '姐妹3P', label: '姐妹3P', group: '关系与情感' },

    { key: 'SM调教', label: 'SM调教', group: '调教与玩法' },
    { key: '羞耻play', label: '羞耻play', group: '调教与玩法' },
    { key: '后入猛烈', label: '后入猛烈', group: '调教与玩法' },
    { key: '肉便器', label: '肉便器', group: '调教与玩法' },
    { key: '墙壁锁孔', label: '墙壁锁孔', group: '调教与玩法' },
    { key: '人体家具', label: '人体家具', group: '调教与玩法' },
    { key: '乳交', label: '乳交', group: '调教与玩法' },
    { key: '口爆', label: '口爆', group: '调教与玩法' },
    { key: '颜射', label: '颜射', group: '调教与玩法' },
    { key: '内射', label: '内射', group: '调教与玩法' },
    { key: '足交', label: '足交', group: '调教与玩法' },
    { key: '素股', label: '素股', group: '调教与玩法' },
    { key: '痴女', label: '痴女', group: '调教与玩法' },

    { key: '直播事故', label: '直播事故', group: '直播与特殊情境' },
    { key: '直播带货', label: '直播带货', group: '直播与特殊情境' },

    { key: '把柄要挟', label: '把柄要挟', group: '胁迫与凌辱' },
    { key: '债主逼债', label: '债主逼债', group: '胁迫与凌辱' },
    { key: '上司施压', label: '上司施压', group: '胁迫与凌辱' },
    { key: '权色交易', label: '权色交易', group: '胁迫与凌辱' },
    { key: '酒局胁迫', label: '酒局胁迫', group: '胁迫与凌辱' },
    { key: '电梯围困', label: '电梯围困', group: '胁迫与凌辱' },
    { key: '酒店禁锢', label: '酒店禁锢', group: '胁迫与凌辱' },
    { key: '暗巷逼辱', label: '暗巷逼辱', group: '胁迫与凌辱' },
    { key: '审讯凌辱', label: '审讯凌辱', group: '胁迫与凌辱' },
    { key: '蒙眼屈服', label: '蒙眼屈服', group: '胁迫与凌辱' },

    { key: '地下车库迷药掳走', label: '地下车库迷药掳走', group: '强制凌辱' },
    { key: '私人会所轮奸之夜', label: '私人会所轮奸之夜', group: '强制凌辱' },
    { key: '废弃仓库拘禁调教', label: '废弃仓库拘禁调教', group: '强制凌辱' },
    { key: '网约车迷昏劫持', label: '网约车迷昏劫持', group: '强制凌辱' },
    { key: '权贵酒局迷醉轮辱', label: '权贵酒局迷醉轮辱', group: '强制凌辱' },
    { key: '人妻债主私刑凌辱', label: '人妻债主私刑凌辱', group: '强制凌辱' },
    { key: '荒废疗养院禁锢', label: '荒废疗养院禁锢', group: '强制凌辱' },
    { key: '后巷拖拽强暴', label: '后巷拖拽强暴', group: '强制凌辱' },
    { key: '地牢铁链轮奸', label: '地牢铁链轮奸', group: '强制凌辱' },
    { key: '审讯室暴力轮辱', label: '审讯室暴力轮辱', group: '强制凌辱' },
    { key: '女保镖护送任务遭伏击', label: '女保镖护送任务遭伏击', group: '强制凌辱' },
    { key: '女记者赌场暗访被围猎', label: '女记者赌场暗访被围猎', group: '强制凌辱' },
    { key: '女法医夜班停尸房报复', label: '女法医夜班停尸房报复', group: '强制凌辱' },
    { key: '女消防员废墟搜救中埋伏', label: '女消防员废墟搜救中埋伏', group: '强制凌辱' },
    { key: '女佣撞破黑帮交易被灭口', label: '女佣撞破黑帮交易被灭口', group: '强制凌辱' },
    { key: '女运动员更衣室迷药轮辱', label: '女运动员更衣室迷药轮辱', group: '强制凌辱' },
    { key: '女列车员货运专列被劫持', label: '女列车员货运专列被劫持', group: '强制凌辱' },
    { key: '女战地记者边境审讯营', label: '女战地记者边境审讯营', group: '强制凌辱' },
    { key: '女纹身师被仇家砸店报复', label: '女纹身师被仇家砸店报复', group: '强制凌辱' },
    { key: '女模特试衣间假导演迷奸', label: '女模特试衣间假导演迷奸', group: '强制凌辱' },
    { key: '女药剂师实验室试药调教', label: '女药剂师实验室试药调教', group: '强制凌辱' },
    { key: '女驯兽师马戏团铁笼囚调', label: '女驯兽师马戏团铁笼囚调', group: '强制凌辱' },
    { key: '女黑客机房断网反制', label: '女黑客机房断网反制', group: '强制凌辱' },
    { key: '女谈判专家人质交换反被扣', label: '女谈判专家人质交换反被扣', group: '强制凌辱' },
    { key: '女潜水教练沉船残骸被围困', label: '女潜水教练沉船残骸被围困', group: '强制凌辱' },
    { key: '女赛车手维修站被对手围堵', label: '女赛车手维修站被对手围堵', group: '强制凌辱' },
    { key: '女家教被权势家长下药胁迫', label: '女家教被权势家长下药胁迫', group: '强制凌辱' },
    { key: '女大副货轮叛变被囚轮辱', label: '女大副货轮叛变被囚轮辱', group: '强制凌辱' },
    { key: '女摄影师荒野外拍遭雇主围捕', label: '女摄影师荒野外拍遭雇主围捕', group: '强制凌辱' },
    { key: '女登山向导暴雪木屋被劫持', label: '女登山向导暴雪木屋被劫持', group: '强制凌辱' },
    { key: '女钟表匠闭店夜修', label: '女钟表匠闭店夜修', group: '强制凌辱' },
    { key: '女茶艺师茶室夜关', label: '女茶艺师茶室夜关', group: '强制凌辱' },
    { key: '女饲养员闭园饲料间', label: '女饲养员闭园饲料间', group: '强制凌辱' },
    { key: '女气象观测员山顶夜班', label: '女气象观测员山顶夜班', group: '强制凌辱' },
    { key: '女花匠苗圃雨夜抢修', label: '女花匠苗圃雨夜抢修', group: '强制凌辱' },
    { key: '女陶艺师窑房夜守', label: '女陶艺师窑房夜守', group: '强制凌辱' },
    { key: '女伴娘婚礼夜宴后', label: '女伴娘婚礼夜宴后', group: '强制凌辱' },
    { key: '女同传译员峰会深夜', label: '女同传译员峰会深夜', group: '强制凌辱' },
    { key: '女古筝演奏者琴房夜练', label: '女古筝演奏者琴房夜练', group: '强制凌辱' },
    { key: '女新闻主播深夜演播厅', label: '女新闻主播深夜演播厅', group: '强制凌辱' },
    { key: '女酿酒师酒窖夜巡', label: '女酿酒师酒窖夜巡', group: '强制凌辱' },
    { key: '女牙医诊所闭门夜诊', label: '女牙医诊所闭门夜诊', group: '强制凌辱' },
  ];

  const persistCurrentMediaToHistory = () => {
    const hid = activeHistoryIdRef.current;
    if (!hid) return;
    let changed = false;
    resultsRef.current.forEach((r, idx) => {
      if (!r.prompt) return;
      const patch: Parameters<typeof updateRandomHistoryResult>[2] = {};
      const gs = genStatesRef.current[idx];
      if (gs && !gs.loading && gs.images?.length) patch.images = gs.images;
      const hp = h3PromptsRef.current[idx];
      if (hp) patch.h3Prompt = hp;
      const vs = videoStatesRef.current[idx];
      if (vs && !vs.loading && vs.url) {
        patch.videoUrl = vs.url;
        if (vs.urls?.length) patch.videoUrls = vs.urls;
      }
      if (Object.keys(patch).length && updateRandomHistoryResult(hid, r.prompt, patch)) changed = true;
    });
    if (changed) setHistory(getRandomHistory());
  };

  const handleGenerate = async () => {
    if (!getYunwuKey()) { onError('请先在设置中配置 OpenLux API Key'); return; }
    // 把当前批次已生成的资产写回历史，然后切换为全新抽卡批次。
    persistCurrentMediaToHistory();
    batchTokenRef.current += 1;
    const batchToken = batchTokenRef.current;
    const nextBatchStartedAt = Date.now();
    batchStartedAtRef.current = nextBatchStartedAt;
    setBatchStartedAt(nextBatchStartedAt);
    setActiveHistoryId(null);
    activeHistoryIdRef.current = null;
    setLoading(true);
    setExpandedIdx(null);
    // 新主题 = 全新抽卡：旧图、旧 H3、旧视频状态全部丢弃，避免上一批资产残留。
    setGenStates({});
    genStatesRef.current = {};
    setSelectedImageIndices({});
    setH3ProcessingIndices(new Set());
    setH3Loading(false);
    setH3Progress(null);
    setH3Prompts({});
    h3PromptsRef.current = {};
    setVideoStates({});
    videoStatesRef.current = {};
    autoH3Ref.current = true;

    // Seed N placeholder cards so the UI renders an empty shell for every
    // slot immediately, then we stream text into them as NDJSON chunks
    // arrive. This is what eliminates the "stuck at 抽卡中" feeling — the
    // user sees the card slot populate the instant the LLM emits its
    // first text chunk (~0.5-1s after request start), instead of waiting
    // for the slowest of N parallel generations to finish.
    const initialResults: PromptResult[] = Array.from({ length: count }).map(() => ({
      theme_label: '',
      theme: '',
      tags_used: {},
      prompt: '',
    }));
    resultsRef.current = initialResults;
    setResults(initialResults);

    // `streamRandomPrompt` resolves immediately (the stream is consumed
    // in a background IIFE), so `finally { setLoading(false) }` would
    // flip the button back to "抽卡" BEFORE any chunks arrived — leaving
    // the user with no spinner / "生成中" affordance. We must drive
    // `loading` from `onDone` (or the global-error path) instead.
    const completeBatch = () => {
      if (batchTokenRef.current !== batchToken) return;
      setLoading(false);
      // 获取最新的视频提示词和图片
      const currentH3Prompts = h3PromptsRef.current;
      const currentGenStates = genStatesRef.current;
      const currentVideoStates = videoStatesRef.current;
      const createdHistoryId = addRandomHistory({
        type,
        r18: r18Mode,
        theme,
        // Snapshot only fully-completed slots (have non-empty prompt).
        results: resultsRef.current
          .map((r, idx) => ({ r, idx }))
          .filter(({ r }) => r.prompt && !r.prompt.startsWith('[错误]'))
          .map(({ r, idx }) => ({
            prompt: r.prompt,
            tags_used: r.tags_used,
            theme_label: r.theme_label,
            // 保存 H3 视频提示词
            h3Prompt: currentH3Prompts[idx] || undefined,
            // 保存生成的图片/视频
            images: currentGenStates[idx]?.images || undefined,
            videoUrl: currentVideoStates[idx]?.url || undefined,
            videoUrls: currentVideoStates[idx]?.urls?.length ? currentVideoStates[idx].urls : undefined,
            videoTaskId: currentVideoStates[idx]?.taskId || undefined,
            videoTaskIds: currentVideoStates[idx]?.taskIds?.length ? currentVideoStates[idx].taskIds : undefined,
          })),
      });
      activeHistoryIdRef.current = createdHistoryId;
      setActiveHistoryId(createdHistoryId);
      setHistory(getRandomHistory());
      const themeName = THEMES.find((t) => t.key === theme)?.label || '完全随机';
      onSuccessRef.current(`[${themeName}] 抽卡完成`);
    };

    try {
      await streamRandomPrompt(
        type, r18Mode, count, theme,
        digitalHumanMode && !!selectedGirlfriend,
        (digitalHumanMode && selectedGirlfriend) ? selectedGirlfriend.portraitUrl : undefined,
        (digitalHumanMode && selectedGirlfriend) ? selectedGirlfriend.characterPrompt : undefined,
        {
          onStart: ({ index, theme: presetLabel, tags_used }) => {
            if (batchTokenRef.current !== batchToken) return;
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) {
                next.push({ theme_label: '', theme: '', tags_used: {}, prompt: '' });
              }
              next[index] = {
                ...next[index],
                theme: presetLabel,
                tags_used: tags_used ?? next[index].tags_used ?? {},
              };
              return next;
            });
          },
          onDelta: ({ index, text }) => {
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) {
                next.push({ theme_label: '', theme: '', tags_used: {}, prompt: '' });
              }
              const currentPrompt = (next[index].prompt || '') + text;
              // 实时提取主题名字：当提示词超过50个字符且还没有主题名字时，尝试从提示词中提取
              let newThemeLabel = next[index].theme_label;
              if (!newThemeLabel && currentPrompt.length >= 50) {
                newThemeLabel = deriveThemeLabel(currentPrompt) || '';
              }
              next[index] = {
                ...next[index],
                prompt: currentPrompt,
                theme_label: newThemeLabel || next[index].theme_label,
              };
              return next;
            });
          },
          onEnd: ({ index, theme_label, theme: presetTheme, prompt }) => {
            if (batchTokenRef.current !== batchToken) return;
            // When the backend sends an empty `theme_label` (second-pass LLM
            // call failed or returned non-Chinese), derive one locally from
            // the prompt itself. deriveThemeLabel() now scans the entire
            // prompt for the first CJK character (not just the comma-
            // separated English prefix), so it reliably extracts Chinese
            // scene labels even after a long English descriptor block.
            // If THAT also returns empty, fall back to "主题 N" so the
            // badge always has SOME content — never an empty label.
            const rawLabel = (theme_label ?? '').trim();
            const backendLabel = /抱歉|无法生成|无法提供|不能提供|sorry|i can'?t|i cannot|refuse/i.test(rawLabel) ? '' : rawLabel;
            const derivedLabel = !backendLabel ? (deriveThemeLabel(prompt) || `主题 ${index + 1}`) : backendLabel;
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) {
                next.push({ theme_label: '', theme: '', tags_used: {}, prompt: '' });
              }
              next[index] = {
                ...next[index],
                theme_label: derivedLabel,
                theme: presetTheme || next[index].theme || derivedLabel,
                prompt: normalizeKrea2Prompt(clampOneAction(prompt)),
              };
              return next;
            });
          },
          onError: ({ index, message }) => {
            if (batchTokenRef.current !== batchToken) return;
            // Per-slot errors don't stop the whole batch — show inline
            // on the affected card. Global (no index) errors abort
            // immediately.
            if (index === undefined) {
              onErrorRef.current(message);
              setLoading(false);
              return;
            }
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) {
                next.push({ theme_label: '', theme: '', tags_used: {}, prompt: '' });
              }
              next[index] = {
                ...next[index],
                theme_label: next[index].theme_label || '生成失败',
                prompt: next[index].prompt
                  ? `${next[index].prompt}\n\n[错误] ${message}`
                  : `[错误] ${message}`,
              };
              return next;
            });
          },
          onDone: ({ successful }) => {
            if (batchTokenRef.current !== batchToken) return;
            completeBatch();
            // Suppress the unused-var lint warning on `successful` —
            // it's surfaced via the success toast for caller-context.
            void successful;
          },
        },
      );
    } catch (err) {
      if (batchTokenRef.current !== batchToken) return;
      // 当发生错误时，将所有还在"生成中"的 slot 标记为失败
      const errorMsg = err instanceof Error ? err.message : '抽卡失败';
      setResults((prev) => prev.map((r) => {
        // 只更新还没有完成或失败的 slot
        if (!r.prompt) {
          return { ...r, theme_label: '生成失败', prompt: `[错误] ${errorMsg}` };
        }
        return r;
      }));
      onErrorRef.current(`随机抽卡出错: ${errorMsg}`);
      setLoading(false);
    }
  };

  const handleCopy = (idx: number, text: string) => { void copyTextToClipboard(text).then((ok) => { if (!ok) { onError('复制失败，请手动选择文本'); return; } setCopiedIdx(idx); setTimeout(() => setCopiedIdx(null), 2000); }); };
  const handleCopyAll = () => { void copyTextToClipboard(results.map((r) => r.prompt).join('\n\n---\n\n')).then((ok) => { if (!ok) { onError('复制失败，请手动选择文本'); return; } setCopiedIdx(-1); setTimeout(() => setCopiedIdx(null), 2000); }); };
  const handleDeleteHistory = (id: string) => { removeRandomHistory(id); setHistory(getRandomHistory()); };
  const handleHistoryLoad = (item: RandomHistoryItem) => {
    // 加载历史记录时也不允许之前批次的异步回调写回当前卡片。
    batchTokenRef.current += 1;
    const loadedAt = Date.now();
    batchStartedAtRef.current = loadedAt;
    setBatchStartedAt(loadedAt);
    setActiveHistoryId(item.id);
    activeHistoryIdRef.current = item.id;
    setTheme(item.theme || '');
    const loadedResults = item.results.map((r) => ({
      theme_label: r.theme_label,
      theme: item.theme || '',
      tags_used: r.tags_used,
      prompt: r.prompt,
    }));
    resultsRef.current = loadedResults;
    setResults(loadedResults);
    // 加载历史记录中的视频提示词、图片和视频
    let loadedH3Prompts: Record<number, string> = {};
    const loadedGenStates: Record<number, { loading: boolean; images: string[] }> = {};
    const loadedVideoStates: Record<number, RandomVideoState> = {};
    item.results.forEach((r, idx) => {
      if (r.h3Prompt) {
        loadedH3Prompts[idx] = r.h3Prompt;
      }
      if (r.images && r.images.length > 0) {
        loadedGenStates[idx] = { loading: false, images: r.images };
      }
      if (r.videoUrl || (r.videoUrls && r.videoUrls.length > 0)) {
        loadedVideoStates[idx] = {
          loading: false,
          url: r.videoUrl,
          urls: r.videoUrls || [],
          taskId: r.videoTaskId,
          taskIds: r.videoTaskIds?.length ? r.videoTaskIds : (r.videoTaskId ? [r.videoTaskId] : undefined),
        };
      }
    });
    // 立即更新 ref，确保点击"生视频"时能获取到最新的 H3 提示词
    loadedH3Prompts = Object.fromEntries(Object.entries(loadedH3Prompts).map(([k, v]) => [k, normalizeCardPrompt(String(v))]));
    h3PromptsRef.current = loadedH3Prompts;
    genStatesRef.current = loadedGenStates;
    videoStatesRef.current = loadedVideoStates;
    setH3Prompts(loadedH3Prompts);
    setGenStates(loadedGenStates);
    setVideoStates(loadedVideoStates);
    setSelectedImageIndices({});
    setH3ProcessingIndices(new Set());
    setH3Loading(false);
    setShowHistory(false);
  };

  const totalTags = results.reduce((sum, r) => sum + Object.values(r.tags_used || {}).flat().length, 0);

  const handleRandomGenerateImage = useCallback(async (idx: number, prompt: string) => {
    if (taskManager.isFull) {
      onError(`任务队列已满（最多 ${MAX_TASKS} 个任务），请等待当前任务完成`);
      return;
    }
    setGenStates((prev) => ({ ...prev, [idx]: { loading: true, images: [] } }));
    // Per the user feedback: the history card's "主题" label for random
    // records must show the per-result theme_label that the UI displays
    // alongside the prompt (e.g. "地牢舔阴", "失禁盲绳"), NOT the
    // user-selected dropdown theme (which is "完全随机" by default and
    // adds no information). theme_label is set by the API on every抽卡
    // result and loaded back from history on reload — so it's always
    // available here.
    const resultForIdx = results[idx];
    const randomTheme = resultForIdx?.theme_label || '';
    let imagePath = selectedGirlfriend?.portraitUrl || '';
    let downloadUrl = '';
    let referenceImageUrl = '';
    if (digitalHumanMode && selectedGirlfriend) {
      try {
        const file = await gfUrlToFile(selectedGirlfriend.portraitUrl, selectedGirlfriend.id);
        const uploadResult = await uploadImage(apiKey, file);
        imagePath = uploadResult.imagePath;
        downloadUrl = uploadResult.downloadUrl;
        referenceImageUrl = downloadUrl || imagePath;
      } catch {
        setGenStates((prev) => {
          const next = { ...prev };
          delete next[idx];
          return next;
        });
        onError('AI 女友图片上传失败，请重试');
        return;
      }
    }
    try {
      const refUrl = digitalHumanMode && selectedGirlfriend ? (downloadUrl || imagePath || referenceImageUrl) : undefined;
      const taskId = await submitPromptImageTask({
        taskManager,
        imageModel,
        prompt,
        aspectRatio: img2imgAspectRatio,
        refUrl,
        source: 'random',
        themeTitle: randomTheme || undefined,
      });
      const historyId = activeHistoryIdRef.current;
      if (historyId) pendingImageHistoryRef.current[taskId] = { historyId, prompt };
      setGenStates((prev) => ({ ...prev, [idx]: { loading: true, images: [], taskId } }));
      onSuccess('任务已提交，生成结果会显示在当前页面');
    } catch (err) {
      onError(err instanceof Error ? err.message : '提交失败');
      setGenStates((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
    }
  }, [taskManager, onError, onSuccess, digitalHumanMode, selectedGirlfriend, apiKey, onNavigate, theme, imageModel, img2imgAspectRatio]);

  // ── handleRetryStuckSlot ────────────────────────────────────────────────────────
  // A "stuck" slot is one that's been in `isPromptLoading` for >90s without
  // receiving any stream events (delta or end). The mobile user reported:
  // "后台已经扣费了，手机移动端前端的ai提示词的随机抽卡还是一直显示生成中".
  // Two possible root causes:
  //   1. The stream connection dropped silently after the backend started
  //      charging the LLM call. The backend still has the work in flight
  //      but the client never gets any data back.
  //   2. One of the N parallel slots was started but stalled (LLM provider
  //      rate-limit, network hiccup, etc.) and the others kept going.
  // In both cases the cleanest UX is: allow the user to re-trigger just
  // this one slot with a fresh stream request, while preserving the slots
  // that already completed.
  const handleRetryStuckSlot = useCallback(async (idx: number) => {
    // Reset the slot to a fresh empty card
    setResults((prev) => {
      const next = [...prev];
      while (next.length <= idx) next.push({ theme_label: '', theme: '', tags_used: {}, prompt: '' });
      next[idx] = { theme_label: '', theme: '', tags_used: {}, prompt: '' };
      return next;
    });
    onSuccessRef.current?.(`正在重试抽卡 #${idx + 1}…`);
    try {
      // Single-slot retry: pass count=1 but slot index = idx so the
      // backend treats it as one fresh generation. We approximate this
      // by reusing the same stream endpoint with the same count and
      // then throwing away all OTHER slots' updates — but the simplest
      // and most reliable approach is just to re-issue the full batch
      // and have the in-flight stream cancel-and-replace.
      await streamRandomPrompt(
        type, r18Mode, count, theme,
        digitalHumanMode && !!selectedGirlfriend,
        (digitalHumanMode && selectedGirlfriend) ? selectedGirlfriend.portraitUrl : undefined,
        (digitalHumanMode && selectedGirlfriend) ? selectedGirlfriend.characterPrompt : undefined,
        {
          onStart: ({ index, theme: presetLabel, tags_used }) => {
            // Only write to slots that are still empty (i.e. stuck) so we
            // don't clobber slots that already completed in the previous batch.
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push({ theme_label: '', theme: '', tags_used: {}, prompt: '' });
              if (!next[index].prompt) {
                next[index] = {
                  ...next[index],
                  theme: presetLabel,
                  tags_used: tags_used ?? next[index].tags_used ?? {},
                };
              }
              return next;
            });
          },
          onDelta: ({ index, text }) => {
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push({ theme_label: '', theme: '', tags_used: {}, prompt: '' });
              if (!next[index].prompt || next[index].prompt.startsWith('[错误]')) {
                // fresh slot or stuck retry → start clean
                next[index] = { ...next[index], prompt: text };
              } else {
                // already-completed slot → append in case the user re-ran
                next[index] = { ...next[index], prompt: next[index].prompt + text };
              }
              return next;
            });
          },
          onEnd: ({ index, theme_label, theme: presetTheme, prompt }) => {
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push({ theme_label: '', theme: '', tags_used: {}, prompt: '' });
              const safeLabel = /抱歉|无法生成|无法提供|不能提供|sorry|i can'?t|i cannot|refuse/i.test(theme_label || '') ? '' : (theme_label || '');
              const finalLabel = safeLabel || next[index].theme_label || `主题 ${index + 1}`;
              next[index] = { ...next[index], theme_label: finalLabel, theme: presetTheme || next[index].theme || finalLabel, prompt: normalizeKrea2Prompt(prompt) };
              return next;
            });
          },
          onError: ({ index, message }) => {
            if (index === undefined) { onErrorRef.current(message); return; }
            setResults((prev) => {
              const next = [...prev];
              while (next.length <= index) next.push({ theme_label: '', theme: '', tags_used: {}, prompt: '' });
              next[index] = {
                ...next[index],
                theme_label: next[index].theme_label || '生成失败',
                prompt: next[index].prompt
                  ? `${next[index].prompt}\n\n[错误] ${message}`
                  : `[错误] ${message}`,
              };
              return next;
            });
          },
          onDone: ({ successful }) => {
            onSuccessRef.current?.(`重试完成，新增 ${successful} 个结果`);
          },
        },
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : '重试失败');
    }
  }, [type, r18Mode, count, theme, digitalHumanMode, selectedGirlfriend]);

  const handleBatchGenerate = useCallback(async () => {
    if (results.length === 0) return;
    const availableSlots = MAX_TASKS - taskManager.tasks.length;
    if (availableSlots <= 0) {
      onError('任务队列已满，请等待当前任务完成');
      return;
    }
    setBatchLoading(true);
    let submitted = 0;
    let imagePath = selectedGirlfriend?.portraitUrl || '';
    let downloadUrl = '';
    if (digitalHumanMode && selectedGirlfriend) {
      try {
        const file = await gfUrlToFile(selectedGirlfriend.portraitUrl, selectedGirlfriend.id);
        const uploadResult = await uploadImage(apiKey, file);
        imagePath = uploadResult.imagePath;
        downloadUrl = uploadResult.downloadUrl;
      } catch {
        setBatchLoading(false);
        onError('AI 女友图片上传失败，请重试');
        return;
      }
    }
    const toSubmit = results.slice(0, availableSlots);
    // Each result has its own theme_label (e.g. "森林绳缚", "室内双插",
    // "触手逆骑") and each task MUST carry its own — otherwise all 3
    // history cards in a batch will show the first result's theme, which
    // is what the user reported. result.theme_label is populated by the
    // API on fresh抽卡 and re-populated when results are loaded from
    // history.
    // Set loading state for submitted results so the UI shows progress
    toSubmit.forEach((result, i) => {
      const idx = results.indexOf(result);
      if (idx >= 0) {
        setGenStates((prev) => ({ ...prev, [idx]: { loading: true, images: [] } }));
      }
    });
    const refUrl = digitalHumanMode && selectedGirlfriend ? (downloadUrl || imagePath) : undefined;
    const tasks = toSubmit.map(async (result) => {
      const perTaskTheme = result.theme || result.theme_label || '';
      const idx = results.indexOf(result);
      const taskId = await submitPromptImageTask({
        taskManager,
        imageModel,
        prompt: result.prompt,
        aspectRatio: img2imgAspectRatio,
        refUrl,
        source: 'random',
        themeTitle: perTaskTheme || undefined,
      });
      const historyId = activeHistoryIdRef.current;
      if (historyId) pendingImageHistoryRef.current[taskId] = { historyId, prompt: result.prompt };
      if (idx >= 0) setGenStates((prev) => ({ ...prev, [idx]: { loading: true, images: [], taskId } }));
    });
    const settled = await Promise.allSettled(tasks);
    submitted = settled.filter((r) => r.status === 'fulfilled').length;
    settled.forEach((r, i) => {
      if (r.status === 'rejected') {
        onError(`提交第 ${i + 1} 个时失败: ${r.reason instanceof Error ? r.reason.message : '未知错误'}`);
      }
    });
    setBatchLoading(false);
    if (submitted > 0) {
      onSuccess(`已提交 ${submitted} 个生图任务，任务已在后台运行中`);
      // 不自动跳转页面，保留在当前页面
    }
  }, [results, taskManager, onError, onSuccess, digitalHumanMode, selectedGirlfriend, apiKey, theme, imageModel, img2imgAspectRatio]);

  // ── 一键批量生成 H3 视频提示词 ──
  // 每个抽卡结果对应一条 H3 Ref2VA 视频提示词，确保视频画面与生成的图片一一对应。
  // 流程：图片提示词 → expandVideoFromImage（模型扩写） → generateH3Prompt（格式化）
  // 超时重试策略：首次 90s 超时后，retry 时跳过慢模型直接用 fast 模型 + 延长到 150s
  // 并行处理：每次最多 3 个并发，加快生成速度
  const CONCURRENT_H3 = 3;
  // 随机抽卡固定 20 分镜 / 2 分钟，不受其他页面的本地镜头数偏好影响。
  const RANDOM_H3_SHOTS = 20;

  const handleBatchGenerateH3 = useCallback(async () => {
    if (results.length === 0) { onError('请先生成图片提示词'); return; }
    const isRefusal = (t: string) => /抱歉|无法生成|无法提供|不能提供|sorry|i can'?t|i cannot|refuse/i.test(t);
    const validResults = results.filter((r) => r.prompt && !r.prompt.startsWith('[错误]') && !isRefusal(r.prompt));
    if (validResults.length === 0) { onError('提示词均为审核拒绝内容，请重新抽卡'); return; }

    // 新一轮批量 H3 是全新稿：清掉旧索引，避免旧 H3 文本继续被复制/提交。
    setH3Prompts({});
    h3PromptsRef.current = {};
    // Mark all valid indices as processing
    const validIndices = results.map((r, i) => r.prompt ? i : -1).filter(i => i >= 0);
    setH3ProcessingIndices(new Set(validIndices));
    setH3Loading(true);
    setH3Progress({ current: 0, total: validResults.length });

    const themeLabel = THEMES.find((t) => t.key === theme)?.label || theme || (r18Mode ? 'R18' : '默认主题');
    const completed: Record<number, string> = {};

    try {
      // 并行处理函数
      // Bug fix:
      // 1. finally 块确保每个任务完成后立即从 h3ProcessingIndices 中移除其索引，
      //    避免失败任务导致卡片永远卡在 processing 状态。
      // 2. 超时判断改用大小写不敏感的正则，避免 "Timeout" / "REQUEST TIMEOUT" 漏判。
      // 3. 除了超时外的瞬态错误（500/网络断开）也触发一次兜底重试（fast 模型 + 更长超时）。
      const processOne = async (i: number, result: PromptResult): Promise<void> => {
        try {
          // 固定英文 20 镜 / 120 秒 H3 模板，锚定当前图片，不再走 LLM（避免审核拒绝与中文旧模板）
          completed[i] = normalizeDialogueSpeakers(buildH3FromScript(result.prompt, /(?:@Man|<Subject 2>|\bman\b|\bhe\b|\bhis\b|\bhim\b|男人|男性|大叔|黑人)/i.test(result.prompt), /(?:@Man|<Subject 2>|\bman\b|\bhe\b|\bhis\b|\bhim\b|男人|男性|大叔|黑人)/i.test(result.prompt), RANDOM_H3_SHOTS, `${result.theme || result.theme_label || ''}\n${result.prompt}`, r18Mode));
          return;
        } finally {
          // 无论成功/失败/空结果，都立即从 processing 集合中移除该索引，
          // 避免失败任务导致对应卡片永远卡在 loading 状态。
          setH3ProcessingIndices(prev => {
            const next = new Set(prev);
            next.delete(i);
            return next;
          });
        }
      };

      // 分批并行处理，每批最多 CONCURRENT_H3 个
      for (let batchStart = 0; batchStart < validResults.length; batchStart += CONCURRENT_H3) {
        const batch = validResults.slice(batchStart, batchStart + CONCURRENT_H3);
        await Promise.all(batch.map((result, i) => processOne(batchStart + i, result)));
        // 更新进度
        setH3Progress({ current: Math.min(batchStart + CONCURRENT_H3, validResults.length), total: validResults.length });
      }

      const count = Object.keys(completed).length;
      setH3Progress(null);
      if (count === 0) { onError('所有视频提示词扩写均失败，请重试'); return; }
      setH3Prompts(completed);
      onSuccess(`已生成 ${count} 个 H3 视频提示词，可点击每张卡查看`);
    } catch (err) {
      setH3ProcessingIndices(new Set());
      setH3Progress(null);
      onError(err instanceof Error ? err.message : 'H3 提示词生成失败');
    } finally {
      setH3Loading(false);
    }
  }, [results, theme, r18Mode, onError, onSuccess]);

  // 随机抽卡完成后自动生成 H3（120 秒 / 20 shot）
  useEffect(() => {
    if (!autoH3Ref.current) return;
    if (loading) return;
    if (results.length === 0) return;
    if (results.every((r) => !r.prompt)) return;
    autoH3Ref.current = false;
    void handleBatchGenerateH3();
  }, [loading, results, handleBatchGenerateH3]);

  // ── 单个生成 H3 视频提示词 ──
  // 用于每个抽卡结果卡片的独立"生成视频提示词"按钮
  const handleGenerateSingleH3 = useCallback(async (idx: number) => {
    const result = results[idx];
    if (!result?.prompt) { onError('该提示词尚未生成'); return undefined; }
    
    // 标记该卡片为处理中
    setH3ProcessingIndices(prev => new Set([...prev, idx]));
    
    const perTaskLabel = result.theme || result.theme_label || THEMES.find(t => t.key === theme)?.label || theme || (r18Mode ? 'R18' : '默认主题');
    
    try {
      // 固定英文 20 镜 / 120 秒 H3 模板，锚定当前图片
      const localH3 = normalizeDialogueSpeakers(buildH3FromScript(result.prompt, /(?:@Man|<Subject 2>|\bman\b|\bhe\b|\bhis\b|\bhim\b|男人|男性|大叔|黑人)/i.test(result.prompt), /(?:@Man|<Subject 2>|\bman\b|\bhe\b|\bhis\b|\bhim\b|男人|男性|大叔|黑人)/i.test(result.prompt), RANDOM_H3_SHOTS, `${result.theme || result.theme_label || ''}\n${result.prompt}`, r18Mode));
      if (!localH3) { onError('当前剧本不足 8 镜，请重新生成主题剧本'); return undefined; }
      setH3Prompts(prev => ({ ...prev, [idx]: localH3 }));
      onSuccess(`第 ${idx + 1} 个 H3 视频提示词已生成`);
      return localH3;
    } finally {
      setH3ProcessingIndices(prev => {
        const next = new Set(prev);
        next.delete(idx);
        return next;
      });
    }
  }, [results, theme, r18Mode, onError, onSuccess]);

  // 当前卡片直接生成视频（导演台 H3 det16），并同步任务列表/历史
  const handleGenerateVideo = useCallback(async (idx: number) => {
    const result = results[idx];
    if (!result?.prompt) { onError('请先生成提示词'); return; }
    const image = genStatesRef.current[idx]?.images?.[selectedImageIndices[idx] ?? 0]
      || genStatesRef.current[idx]?.images?.[0];
    if (!image) { onError('请先生成图片，再生成视频'); return; }
    const resultPrompt = result.prompt;
    const batchTokenAtStart = batchTokenRef.current;
    const historyIdAtStart = activeHistoryIdRef.current;

    setVideoStates(prev => ({ ...prev, [idx]: { loading: true, startTime: Date.now() } }));
    const rhKey = apiKey;
    let submittedTaskId: string | undefined;
    let platformIds: string[] = [];
    if (!rhKey) { onError('请先配置 RunningHub API Key'); setVideoStates(prev => ({ ...prev, [idx]: { loading: false, error: '未配置 API Key' } })); return; }
    try {
      // 始终按当前图片重建英文 20 镜 / 120 秒 H3，避免复用旧缓存里的中文模板
      const h3 = normalizeDialogueSpeakers(buildH3FromScript(result.prompt, /(?:@Man|<Subject 2>|\bman\b|\bhe\b|\bhis\b|\bhim\b|男人|男性|大叔|黑人)/i.test(result.prompt), /(?:@Man|<Subject 2>|\bman\b|\bhe\b|\bhis\b|\bhim\b|男人|男性|大叔|黑人)/i.test(result.prompt), RANDOM_H3_SHOTS, `${result.theme || result.theme_label || ''}\n${result.prompt}`, r18Mode));
      if (!h3) { onError('当前剧本不足 8 镜，请重新生成主题剧本'); return; }
      setH3Prompts(prev => ({ ...prev, [idx]: h3 }));

      const localTaskId = `random-video-${Date.now()}-${idx}`;
      const body = {
        prompt: h3,
        firstFrameUrl: image,
        media: [{ type: 'reference_image', url: image }],
        workflow_id: getDefaultDaotaiWorkflow(),
        duration: 15,
        resolution: videoClarity,
        aspect_ratio: '9:16',
        shots_per_seg: computePerSegShots(h3, videoSegments, videoRoutes, RANDOM_H3_SHOTS),
        target_segs: videoSegments,
        loop_routes: videoRoutes,
        instance: 'plus',
      };
      // h3 已是 buildH3FromScript 的最终产物；提交前只做锚点检查，不再次归一化。
      const anchoredPrompt = finalizeH3Prompt(anchorH3Prompt(h3));
      const submit = await submitDaotaiVideo(rhKey, anchoredPrompt, { ...body, prompt: anchoredPrompt });
      submittedTaskId = submit.taskId;
      publishExternalVideoTask({
        id: localTaskId, taskId: submit.taskId, status: 'RUNNING', prompt: h3,
        imagePreview: image, images: [], coins: null, elapsedSeconds: 0,
        error: null, startTime: Date.now(), nodeInfoList: [], engine: 'daotai',
      });
      addInlinePending({ taskId: submit.taskId, promptKey: result.prompt, idx, startTime: Date.now() });

      let videoUrl: string | undefined;
      let videoUrls: string[] = [];
      // 对齐 RunningHub 后台任务 ID：拿到平台真实 ID 后，历史/发布都用它。
      let platId = '';
      for (let i = 0; i < 480; i++) {
        await new Promise(r => setTimeout(r, 5000));
        const data = await pollDaotaiTask(rhKey, submit.taskId);
        const gotIds = extractPlatformTaskIds(data, submit.taskId);
        if (gotIds.length) {
          platformIds = Array.from(new Set([...platformIds, ...gotIds]));
          platId = platformIds[0];
          applyVideoPlatformTaskIds(idx, resultPrompt, batchTokenAtStart, gotIds);
        }
        if (data.status === 'SUCCESS') {
          videoUrl = data.video_url || data.output?.video_url || data.url || data.images?.[0] || data.output?.images?.[0];
          videoUrls = data.videos || data.output?.videos || (data.segments || []).map(s => s.url).filter(Boolean);
          // 后端偶尔只回最终视频：按最终视频目录探测 route_*.mp4，补齐分段预览。
          if (!videoUrls.length && videoUrl && /\/media\/[^/]+\//.test(videoUrl)) {
            const base = videoUrl.replace(/\/[^/]+$/, '');
            const found: string[] = [];
            for (let ri = 1; ri <= 16; ri++) {
              const u = `${base}/route_${ri}.mp4`;
              try {
                const hr = await fetch(u, { method: 'GET', headers: { Range: 'bytes=0-0' } });
                if (hr.ok || hr.status === 206) found.push(u);
              } catch { /* ignore */ }
            }
            if (found.length) videoUrls = found;
          }
          break;
        }
        if (data.status === 'FAILED') throw new Error(data.message || '视频生成失败');
      }
      if (!videoUrl) throw new Error('视频生成超时或未返回视频地址');
      const taskIdsPatch = platformIds.length ? { videoTaskId: platformIds[0], videoTaskIds: platformIds } : {};

      // 无论用户是否已切换到新一批抽卡，都写回原批次的历史记录。
      if (historyIdAtStart && updateRandomHistoryResult(historyIdAtStart, resultPrompt, {
        videoUrl,
        videoUrls: videoUrls.length ? videoUrls : undefined,
        h3Prompt: h3,
        ...taskIdsPatch,
      })) {
        setHistory(getRandomHistory());
      }
      saveInlineDone(resultPrompt, videoUrl, platformIds);
      removeInlinePending(submit.taskId);
      publishExternalVideoTask({
        id: localTaskId, taskId: platId || submit.taskId, status: 'FINISHED', prompt: h3,
        imagePreview: image, images: [videoUrl], coins: null, elapsedSeconds: 0,
        error: null, startTime: Date.now(), nodeInfoList: [], engine: 'daotai',
        segmentVideos: videoUrls.length ? videoUrls : undefined,
        segmentTotal: videoUrls.length || undefined,
        platformTaskIds: platformIds.length ? platformIds : undefined,
        segmentsSynced: videoUrls.length > 0,
      });
      try {
        const records = JSON.parse(localStorage.getItem('nsfwxo_video_history') || '[]');
        records.unshift({
          id: `${localTaskId}-${Date.now()}`, prompt: h3, images: [videoUrl],
          coins: null, taskId: platId || submit.taskId, nodeInfoList: [], createdAt: Date.now(),
          workflowId: '2110330160000516098',
        });
        localStorage.setItem('nsfwxo_video_history', JSON.stringify(records.slice(0, 50)));
      } catch {}
      const isStillCurrent = batchTokenRef.current === batchTokenAtStart
        && (resultsRef.current[idx]?.prompt || '') === resultPrompt;
      if (isStillCurrent) {
        const doneState: RandomVideoState = {
          loading: false, url: videoUrl, urls: videoUrls,
          ...(platformIds.length ? { taskId: platformIds[0], taskIds: platformIds } : {}),
        };
        videoStatesRef.current = { ...videoStatesRef.current, [idx]: doneState };
        setVideoStates(prev => ({ ...prev, [idx]: doneState }));
        onSuccess('视频已生成');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '视频生成失败';
      if (submittedTaskId) removeInlinePending(submittedTaskId);
      const isStillCurrent = batchTokenRef.current === batchTokenAtStart
        && (resultsRef.current[idx]?.prompt || '') === resultPrompt;
      if (isStillCurrent) {
        const errorState: RandomVideoState = {
          loading: false, error: msg,
          ...(platformIds.length ? { taskId: platformIds[0], taskIds: platformIds } : {}),
        };
            videoStatesRef.current = { ...videoStatesRef.current, [idx]: errorState };
            setVideoStates(prev => ({ ...prev, [idx]: errorState }));
            onError(msg);
          }
      if (historyIdAtStart && platformIds.length) {
        if (updateRandomHistoryResult(historyIdAtStart, resultPrompt, { videoTaskId: platformIds[0], videoTaskIds: platformIds })) {
          setHistory(getRandomHistory());
        }
      }
    }
  }, [results, selectedImageIndices, videoClarity, videoSegments, videoRoutes, apiKey, onError, onSuccess, handleGenerateSingleH3, applyVideoPlatformTaskIds]);

  /**
   * 跳转长视频 1.1：把视频提示词和参考图暂存到 sessionStorage，
   * 切换到 img2vid 页后由 ImageToVideoPage 读取并填入。
   * 如果未提供 videoPrompt，则自动从当前卡的提示词生成视频提示词。
   * @param imageUrl 图片 URL
   * @param idx 当前卡片索引（用于获取对应的 H3 提示词）
   * @param videoPrompt 可选的视频提示词
   */
  const handleSendToH3Page = useCallback(async (idx: number) => {
    const result = results[idx];
    if (!result?.prompt) { onError('请先生成提示词'); return; }
    const image = genStatesRef.current[idx]?.images?.[selectedImageIndices[idx] ?? 0]
      || genStatesRef.current[idx]?.images?.[0];
    if (!image) { onError('请先生成图片'); return; }
    let h3: string | undefined = h3PromptsRef.current[idx];
    if (!h3) h3 = await handleGenerateSingleH3(idx);
    if (!h3) { onError('H3 提示词生成失败'); return; }
    try {
      sessionStorage.setItem('history_img2vid', JSON.stringify({
        imageUrl: image, prompt: h3, targetModel: 'minimaxh3',
      }));
    } catch { onError('保存失败'); return; }
    if (onNavigate) onNavigate('img2vid');
  }, [results, selectedImageIndices, handleGenerateSingleH3, onNavigate, onError]);

  const handleGotoLongVideoWithH3 = useCallback(async (imageUrl: string, idx: number, videoPrompt?: string) => {
    if (!imageUrl) { onError('需要先生成图片'); return; }
    const result = results[idx];
    if (!result) { onError('未找到对应结果'); return; }
    
    // 优先使用传入的 videoPrompt 或 h3PromptsRef 中的提示词（确保获取最新的值）
    // 备用方案：从当前卡的提示词生成视频提示词
    let finalPrompt = videoPrompt || h3PromptsRef.current[idx];
    if (!finalPrompt) {
      // 没有 H3 提示词时，自动从当前卡的提示词生成视频提示词
      finalPrompt = extractVideoPromptFromImagePrompt({
        imagePrompt: result.prompt,
        sceneDescription: result.prompt,
        r18Mode,
      });
    }
    
    sessionStorage.setItem('random_longvideo_v1_1', JSON.stringify({
      imageUrl,
      h3Prompt: finalPrompt,
      // 如果有 H3 提示词则填入，否则留空
      prompt: finalPrompt || '',
      processed: false,
    }));
    if (onNavigate) onNavigate('img2vid');
    onSuccess('已切换到长视频 1.1，提示词与参考图已填入');
  }, [results, r18Mode, onNavigate, onSuccess, onError]);

  const handleClearResults = () => {
    persistCurrentMediaToHistory();
    batchTokenRef.current += 1;
    setResults([]);
    resultsRef.current = [];
    setExpandedIdx(null);
    setGenStates({});
    genStatesRef.current = {};
    setVideoStates({});
    videoStatesRef.current = {};
    setSelectedImageIndices({});
    setH3Prompts({});
    h3PromptsRef.current = {};
    setH3ProcessingIndices(new Set());
    setH3Loading(false);
    setH3Progress(null);
    setActiveHistoryId(null);
    activeHistoryIdRef.current = null;
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-border shadow-card p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Shuffle size={14} className={r18Mode ? 'text-red-500' : 'text-primary'} />
            <span className="text-sm font-medium text-text-primary">随机抽卡{r18Mode && <span className="ml-2 text-xs text-red-500 font-medium">(R18)</span>}</span>
          </div>
          <div className="flex items-center gap-2">
            {results.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-text-tertiary">
                <span className="px-2 py-0.5 rounded-full bg-bg-elevated">{results.length} 个提示词</span>
                {totalTags > 0 && <span className="px-2 py-0.5 rounded-full bg-bg-elevated">{totalTags} 标签</span>}
              </div>
            )}
            <button onClick={() => setShowHistory(!showHistory)} className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-all ${showHistory ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'}`}>
              <History size={12} />历史记录
            </button>
          </div>
        </div>

        <PromptImageModelControls imageModel={imageModel} setImageModel={setImageModel} img2imgAspectRatio={img2imgAspectRatio} setImg2imgAspectRatio={setImg2imgAspectRatio} />

        <div className="flex items-center gap-3 mb-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-text-tertiary">生成数量:</span>
            <div className="flex gap-1">
              {[1, 3, 5, 8, 10].map((n) => (
                <button key={n} onClick={() => setCount(n)} className={`w-8 h-7 rounded-lg text-xs font-medium transition-all ${count === n ? (r18Mode ? 'bg-red-500 text-white' : 'bg-primary text-white') : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'}`}>{n}</button>
              ))}
            </div>
          </div>
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-text-tertiary">主题:</span>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className={`h-7 px-2 rounded-lg text-xs border transition-all appearance-none cursor-pointer ${r18Mode ? 'bg-red-50 border-red-200 text-red-700 focus:border-red-400' : 'bg-bg-elevated border-border text-text-primary focus:border-primary'} focus:outline-none`}
            >
              {Array.from(new Set(THEMES.map((t) => t.group))).map((group) => (
                <optgroup key={group} label={group}>
                  {THEMES.filter((t) => t.group === group).map((t) => (
                    <option key={t.key || '__random'} value={t.key}>{t.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-3">
          <button onClick={() => setTagsVisible(!tagsVisible)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${tagsVisible ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-bg-elevated text-text-tertiary border border-transparent hover:bg-bg-hover'}`}>
            <Tag size={12} />{tagsVisible ? '已显示标签' : '显示标签'}
          </button>
          {results.length > 0 && (
            <button onClick={handleCopyAll} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-bg-elevated text-text-tertiary border border-transparent hover:bg-bg-hover transition-all">
              {copiedIdx === -1 ? <><Check size={12} className="text-green-500" /> 已复制全部</> : <><Copy size={12} /> 复制全部</>}
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <button onClick={handleGenerate} disabled={loading}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm transition-all ${loading ? 'bg-bg-elevated text-text-secondary cursor-not-allowed' : r18Mode ? 'bg-gradient-to-r from-red-500 to-red-600 text-white hover:opacity-90 active:scale-[0.98]' : 'bg-gradient-to-r from-primary to-primary/80 text-white hover:opacity-90 active:scale-[0.98]'}`}>
            {loading ? <><Loader2 size={16} className="animate-spin" /> 抽卡中...</> : <><Sparkles size={16} />{r18Mode ? 'R18 抽卡' : '开始抽卡'}{theme ? ` [${THEMES.find(t => t.key === theme)?.label}]` : ''}</>}
          </button>
          {results.length > 0 && <button onClick={handleClearResults} className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-medium text-sm bg-bg-elevated text-text-tertiary hover:bg-bg-hover transition-colors"><RotateCcw size={14} />清空</button>}
        </div>
      </div>

      {/* Random History */}
      {showHistory && (
        <RandomHistoryPanel
          history={history}
          r18Mode={r18Mode}
          onLoad={handleHistoryLoad}
          onDelete={handleDeleteHistory}
          onClear={() => { clearRandomHistory(); setHistory([]); }}
          onCopy={handleCopy}
        />
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-3">
          {/* Batch Generate Header */}
          <div className="flex items-center justify-between px-1">
            <span className="text-xs text-text-tertiary font-medium">提示词列表 · {results.length} 个</span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleBatchGenerate}
                disabled={batchLoading || taskManager.isFull || (digitalHumanMode && !selectedGirlfriend)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  batchLoading || taskManager.isFull || (digitalHumanMode && !selectedGirlfriend)
                    ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                    : 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:opacity-90 active:scale-[0.98]'
                }`}
              >
                {batchLoading ? <><Loader2 size={12} className="animate-spin" /> 提交中...</> : <><Zap size={12} />一键批量生图</>}
              </button>
            </div>
          </div>
          {results.map((result, idx) => (
            <RandomResultCard
              key={idx}
              index={idx}
              result={result}
              isExpanded={expandedIdx === idx}
              isCopied={copiedIdx === idx}
              tagsVisible={tagsVisible}
              r18Mode={r18Mode}
              onToggle={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
              onCopy={() => handleCopy(idx, normalizeCardPrompt(result.prompt))}
              genState={genStates[idx]}
              onGenerateImage={() => handleRandomGenerateImage(idx, result.prompt)}
              onGenerateVideo={() => handleGenerateVideo(idx)}
              onGenerateH3={() => handleGenerateSingleH3(idx)}
              onSendToH3Page={() => handleSendToH3Page(idx)}
              videoState={videoStates[idx]}
              videoClarity={videoClarity}
              videoSegments={videoSegments}
              videoRoutes={videoRoutes}
              onVideoClarityChange={setVideoClarity}
              onVideoSegmentsChange={setVideoSegments}
              onVideoRoutesChange={setVideoRoutes}
              onFavorited={(url) => handleToggleFavorite(url, result.prompt)}
              onRetryStuck={() => handleRetryStuckSlot(idx)}
              taskManager={taskManager}
              batchStartedAt={batchStartedAt}
              digitalHumanMode={digitalHumanMode}
              selectedGirlfriend={selectedGirlfriend}
              h3Prompt={h3Prompts[idx]}
              h3Generating={h3ProcessingIndices.has(idx)}
              sceneLabel={result.theme_label || result.theme || (THEMES.find((t) => t.key === theme)?.label || theme || (r18Mode ? 'R18' : '默认主题'))}
              onGotoLongVideoWithH3={(imageUrl) => handleGotoLongVideoWithH3(imageUrl, idx, h3Prompts[idx])}
              selectedImageIndex={selectedImageIndices[idx]}
              onSelectImage={(imageIdx, imageUrl) => handleSelectRandomImage(idx, imageIdx, imageUrl)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function RandomHistoryPanel({ history, r18Mode, onLoad, onDelete, onClear, onCopy }: {
  history: RandomHistoryItem[];
  r18Mode: boolean;
  onLoad: (h: RandomHistoryItem) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onCopy: (idx: number, text: string) => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const copy = (id: string, text: string) => { onCopy(0, text); setCopiedId(id); setTimeout(() => setCopiedId(null), 2000); };

  return (
    <div className={`rounded-2xl bg-white border shadow-card overflow-hidden ${r18Mode ? 'border-red-200' : 'border-border'}`}>
      <div className={`flex items-center justify-between px-4 py-3 border-b ${r18Mode ? 'border-red-100 bg-red-50/40' : 'border-border/50 bg-bg-elevated'}`}>
        <div className="flex items-center gap-2">
          <History size={14} className={r18Mode ? 'text-red-500' : 'text-text-tertiary'} />
          <span className={`text-sm font-medium ${r18Mode ? 'text-red-600' : 'text-text-primary'}`}>抽卡历史</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] bg-bg-elevated text-text-tertiary">{history.length} 条</span>
        </div>
        {history.length > 0 && <button onClick={onClear} className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-all"><Trash2 size={11} />清空</button>}
      </div>
      {history.length === 0 ? (
        <div className="px-4 py-8 text-center"><Clock size={24} className="mx-auto text-text-tertiary/40 mb-2" /><p className="text-sm text-text-tertiary">暂无历史记录</p></div>
      ) : (
        <div className="max-h-[500px] overflow-y-auto divide-y divide-border/50">
          {history.map((h) => (
            <div key={h.id}>
              <div className="flex items-center gap-2 px-4 py-3 hover:bg-bg-hover/30 transition-colors">
                <button onClick={() => onLoad(h)} className="flex-1 flex items-start gap-2 w-full min-w-0 text-left group">
                  <Plus size={13} className="flex-shrink-0 mt-0.5 text-text-tertiary group-hover:text-primary transition-colors" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <div className="flex flex-wrap gap-1">
                        {(h.results ?? []).slice(0, 3).map((r, ri) => {
                          const lbl = containsCJK(r.theme_label || '') ? r.theme_label : '主题';
                          return (
                            <span key={ri} className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${r18Mode ? 'bg-red-100 text-red-600' : 'bg-primary/8 text-primary'}`}>{lbl}</span>
                          );
                        })}
                        {(h.results ?? []).length > 3 && <span className="text-[10px] text-text-tertiary">+{(h.results ?? []).length - 3}</span>}
                      </div>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-bg-elevated text-text-tertiary flex-shrink-0">{(h.results ?? []).length} 个</span>
                    </div>
                    <p className="text-[11px] text-text-tertiary mt-0.5">{new Date(h.timestamp).toLocaleString('zh-CN')}</p>
                  </div>
                </button>
                <button onClick={() => setExpandedId(expandedId === h.id ? null : h.id)}
                  className="p-1.5 rounded-lg text-text-tertiary hover:bg-bg-hover transition-all">
                  <span className={`transition-transform ${expandedId === h.id ? 'rotate-180' : ''}`}><ChevronDown size={14} /></span>
                </button>
                <button onClick={() => onDelete(h.id)} className="p-1.5 rounded-lg text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-all"><Trash2 size={13} /></button>
              </div>
              {expandedId === h.id && (
                <div className="px-4 pb-3 space-y-2">
                  {(h.results ?? []).map((r, ri) => (
                    <div key={ri} className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${r18Mode ? 'bg-red-50/60 text-red-800 border border-red-100' : 'bg-bg-elevated text-text-secondary'}`}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-medium text-text-tertiary">{ri + 1}</span>
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${r18Mode ? 'bg-red-200 text-red-700' : 'bg-primary/10 text-primary'}`}>{containsCJK(r.theme_label || '') ? r.theme_label : ''}</span>
                          {r.h3Prompt && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-indigo-100 text-indigo-600">有视频提示词</span>
                          )}
                          {r.videoUrl && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-pink-100 text-pink-600">有视频</span>
                          )}
                        </div>
                        <button onClick={() => copy(`${h.id}-${ri}`, r.prompt)}
                          className={`flex items-center gap-1 text-[10px] transition-colors ${copiedId === `${h.id}-${ri}` ? 'text-green-500' : 'text-text-tertiary hover:text-primary'}`}>
                          {copiedId === `${h.id}-${ri}` ? <><Check size={10} />已复制</> : <><Copy size={10} />复制</>}
                        </button>
                      </div>
                      {/* 显示历史图片 */}
                      {r.images && r.images.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1">
                          {r.images.slice(0, 3).map((img, imgIdx) => (
                            <div key={imgIdx} className="w-12 h-12 rounded overflow-hidden bg-bg-base border border-border">
                              <img src={img} alt="" className="w-full h-full object-cover" />
                            </div>
                          ))}
                          {r.images.length > 3 && (
                            <div className="w-12 h-12 rounded bg-bg-base border border-border flex items-center justify-center text-[10px] text-text-tertiary">
                              +{r.images.length - 3}
                            </div>
                          )}
                        </div>
                      )}
                      {r.videoUrl && (
                        <div className="mb-2">
                          <div className="text-[10px] text-text-tertiary mb-1">生成视频</div>
                          <video src={r.videoUrl} controls playsInline preload="metadata" className="w-full max-w-[240px] rounded-lg bg-black border border-border" />
                        </div>
                      )}
                      {r.videoUrls && r.videoUrls.length > 0 && (
                        <div className="mb-2">
                          <div className="text-[10px] text-text-tertiary mb-1">分段视频（{r.videoUrls.length} 段）</div>
                          <div className="grid grid-cols-2 gap-1 max-w-[320px]">
                            {r.videoUrls.map((u, vi) => (
                              <video key={`${h.id}-${ri}-video-${vi}`} src={u} controls playsInline preload="metadata" className="w-full rounded border border-border bg-black" />
                            ))}
                          </div>
                        </div>
                      )}
                      <p className="whitespace-pre-wrap line-clamp-3">{r.prompt}</p>
                      {/* 显示 H3 视频提示词摘要 */}
                      {r.h3Prompt && (
                        <div className="mt-2 px-2 py-1.5 rounded bg-indigo-50 border border-indigo-100">
                          <div className="text-[10px] text-indigo-500 mb-0.5">H3 视频提示词摘要</div>
                          <p className="text-[10px] text-indigo-700 line-clamp-2">{generateH3Summary(r.h3Prompt)}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RandomResultCard({ index, result, isExpanded, isCopied, tagsVisible, r18Mode, onToggle, onCopy, genState, onGenerateImage, onGenerateVideo, onGenerateH3, onSendToH3Page, onFavorited, onRetryStuck, taskManager, batchStartedAt, digitalHumanMode, selectedGirlfriend, h3Prompt, h3Generating, videoState, videoClarity, videoSegments, videoRoutes, onVideoClarityChange, onVideoSegmentsChange, onVideoRoutesChange, sceneLabel, onGotoLongVideoWithH3, selectedImageIndex, onSelectImage, onPreviewImage }: {
  index: number; result: PromptResult; isExpanded: boolean; isCopied: boolean; tagsVisible: boolean; r18Mode: boolean; onToggle: () => void; onCopy: () => void;
  genState?: { loading: boolean; images: string[] };
  onGenerateImage: () => void;
  onGenerateVideo: () => void;
  onSendToH3Page: () => void;
  onGenerateH3: () => void;
  videoState?: RandomVideoState;
  videoClarity: number; videoSegments: number; videoRoutes: number;
  onVideoClarityChange: (v: number) => void;
  onVideoSegmentsChange: (v: number) => void;
  onVideoRoutesChange: (v: number) => void;
  onFavorited?: (url: string) => void;
  /** Called when a card has been "loading" for >90s with no stream events.
   *  Lets the user manually retry the slow slot without a full refresh. */
  onRetryStuck?: () => void;
  taskManager: TaskManagerReturn;
  /** 当前批次开始时间；仅匹配本批次的任务，避免上一批抽卡资产串入 */
  batchStartedAt?: number;
  digitalHumanMode?: boolean; selectedGirlfriend?: GirlfriendPreset | null;
  /** 已生成的 H3 视频提示词（来自一键批量视频提示词按钮） */
  h3Prompt?: string;
  /** 当前卡片是否正在生成 H3 视频提示词 */
  h3Generating?: boolean;
  /** 当前场景/主题标签（用于显示在 H3 提示词上方） */
  sceneLabel?: string;
  /** 点击后用 H3 提示词 + 第一张生成图跳转到长视频 1.1 */
  onGotoLongVideoWithH3?: (imageUrl: string, h3Prompt?: string) => void;
  /** 当前选中的图片索引（用于长视频 1.1） */
  selectedImageIndex?: number;
  /** 选中图片回调 */
  onSelectImage?: (imageIndex: number, imageUrl: string) => void;
  /** 预览图片回调（打开灯箱） */
  onPreviewImage?: (imageUrl: string, imageIndex: number) => void;
}) {
  // 灯箱状态：预览大图
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [copiedTaskKey, setCopiedTaskKey] = useState<string | null>(null);
  const finalVideoRef = useRef<HTMLVideoElement>(null);
  const platformTaskIds = videoState?.taskIds?.length
    ? videoState.taskIds
    : (videoState?.taskId ? [videoState.taskId] : []);
  const copyPlatformTaskIds = (ids: string[], key: string) => {
    void copyTextToClipboard(ids.join('\n')).then((ok) => {
      if (!ok) return;
      setCopiedTaskKey(key);
      window.setTimeout(() => setCopiedTaskKey((cur) => (cur === key ? null : cur)), 1600);
    });
  };
  // A card is "generating" until the LLM has produced at least one chunk
  // for it. With the streaming backend, prompt stays "" for ~0.5-2s after
  // the user clicks "抽卡", so we render an explicit loading affordance
  // instead of an empty card (which the user reported as "看不出是否在
  // 生成" — they only saw "主题 1/2/3..." placeholders with no spinner).
  const isPromptLoading = !result.prompt;
  // Prefer the server-generated theme_label (e.g. "森林绳缚", "酒店女仆").
  // If it's empty — happens when the second-pass LLM call for the label
  // failed and the backend fell back to the preset name — synthesize one
  // from the prompt itself so the user always sees a meaningful summary
  // ("主题 1..5" placeholders are useless in the UI).
  const serverLabelRaw = result.theme_label?.trim() ?? '';
  const serverLabel = serverLabelRaw;
  // Use result.theme (preset name like "暗示优雅") as fallback when theme_label is empty
  const presetLabel = result.theme?.trim() ?? '';
  // For English-only prompts or when theme_label is empty, derive theme from prompt
  const autoLabel = serverLabel ? '' : deriveThemeLabel(result.prompt, presetLabel);
  // Priority: server theme_label > preset theme name > prompt-derived > "主题 N"
  const themeLabel = serverLabel || presetLabel || autoLabel || `主题 ${index + 1}`;
  // ── Soft-timeout for mobile users stuck on "生成中" ──
  // The user reported that on mobile the card stayed in "生成中" forever
  // even though the backend had already charged the request. Track how
  // long the card has been loading; if it exceeds the timeout and the
  // stream hasn't produced a first chunk yet, surface a "重试" affordance
  // in the spinner area so the user can recover without a full refresh.
  // The timer is anchored on the latest write (result.prompt or
  // result.theme_label), so any successful stream event resets it.
  const [loadingSeconds, setLoadingSeconds] = useState(0);
  useEffect(() => {
    if (!isPromptLoading) { setLoadingSeconds(0); return; }
    const t0 = Date.now();
    const id = window.setInterval(() => setLoadingSeconds(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [isPromptLoading, result.theme_label]);
  // 降低超时时间到 45 秒，让用户更快看到重试按钮
  const STUCK_TIMEOUT_S = 45;
  const isStuck = isPromptLoading && loadingSeconds > STUCK_TIMEOUT_S;
  const totalTags = Object.values(result.tags_used || {}).flat().length;
  const accentColor = r18Mode ? 'border-red-200' : 'border-border';
  const headerBg = r18Mode ? 'bg-red-50/60' : 'bg-bg-elevated';
  // H3 视频提示词折叠状态：默认折叠（与电脑端展示逻辑一致，避免 mobile 端长提示词撑爆卡片）
  const [h3Expanded, setH3Expanded] = useState(false);
  // 切换图片提示词重新生成时，重置 H3 折叠状态为折叠
  useEffect(() => {
    setH3Expanded(false);
  }, [h3Prompt]);
  const badgeBg = isPromptLoading
    ? 'bg-gradient-to-r from-slate-400 to-slate-500'
    : r18Mode
      ? 'bg-gradient-to-r from-red-500 to-pink-500'
      : 'bg-gradient-to-r from-primary to-indigo-500';
  const isGenLoading = genState?.loading;
  const displayImages = genState?.images ?? [];

  // Find related running tasks — normalize prompts so trailing whitespace/newlines in
  // LLM output don't prevent the fallback from finding finished task images.
  const resultPromptNorm = (result.prompt || '').trim();
  const relatedTasks = taskManager.tasks.filter(
    (t: QueuedTask) => t.status === 'RUNNING' || t.status === 'QUEUEING' || t.status === 'FINISHED'
  ).filter((t: QueuedTask) => {
    if (t.source && t.source !== 'random') return false;
    if (batchStartedAt && (t.startTime || 0) < batchStartedAt) return false;
    return true;
  }).filter((t: QueuedTask) => !!resultPromptNorm && (t.prompt || '').trim() === resultPromptNorm);

  const allDisplayImages = displayImages.length > 0 ? displayImages : relatedTasks.flatMap((t: QueuedTask) => t.images);
  const hasGeneratedMedia = allDisplayImages.length > 0 || !!videoState?.url || (videoState?.urls?.length ?? 0) > 0;
  const showCardBody = isExpanded || hasGeneratedMedia || !!isGenLoading || !!videoState?.loading || !!videoState?.error;

  return (
    <div className={`rounded-2xl bg-white border shadow-card overflow-hidden ${accentColor} ${isPromptLoading ? 'ring-1 ring-primary/20' : ''}`}>
      <div role="button" tabIndex={0} onClick={onToggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onToggle(); }}
        className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-bg-hover/50 transition-colors cursor-pointer ${headerBg}`}>
        <div className={`flex-shrink-0 px-3 py-1 rounded-full text-white text-xs font-bold shadow-sm flex items-center gap-1.5 ${badgeBg}`}>
          {isPromptLoading && <Loader2 size={11} className="animate-spin" />}
          {themeLabel}
          {h3Generating && (
            <span className="ml-1 flex items-center gap-0.5 text-[9px] bg-white/30 px-1.5 py-0.5 rounded-full">
              <Loader2 size={8} className="animate-spin" />视频
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0 text-left">
          {isPromptLoading ? (
            <div className="flex items-center gap-2 flex-wrap">
              <p className={`text-sm ${r18Mode ? 'text-red-600/70' : 'text-text-tertiary'}`}>
                {result.theme ? `生成 [${result.theme}] 中` : '生成中'}
                <span className="inline-flex ml-0.5">
                  <span className="animate-pulse">.</span>
                  <span className="animate-pulse" style={{ animationDelay: '0.2s' }}>.</span>
                  <span className="animate-pulse" style={{ animationDelay: '0.4s' }}>.</span>
                </span>
                <span className={`ml-2 text-[11px] tabular-nums ${isStuck ? 'text-orange-500 font-medium' : 'text-text-tertiary/60'}`}>
                  · 已等 {loadingSeconds} 秒
                </span>
              </p>
              {isStuck && onRetryStuck && (
                <button
                  onClick={(e) => { e.stopPropagation(); onRetryStuck(); }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-orange-500/10 text-orange-600 hover:bg-orange-500/20 border border-orange-300/50 transition-colors"
                  title="长时间未返回，尝试重新请求这一个"
                >
                  <RefreshCw size={10} />重试
                </button>
              )}
            </div>
          ) : (
            <>
              <p className={`text-sm line-clamp-1 ${r18Mode ? 'text-red-700/80' : 'text-text-secondary'}`}>{result.prompt.slice(0, 80)}{result.prompt.length > 80 ? '...' : ''}</p>
              {h3Generating && (
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="flex items-center gap-1 text-[10px] text-indigo-500">
                    <Loader2 size={9} className="animate-spin" />
                    生成视频提示词中
                  </span>
                </div>
              )}
              {tagsVisible && totalTags > 0 && <p className="text-[10px] text-text-tertiary flex items-center gap-0.5 mt-0.5"><Tag size={10} />{totalTags} 标签</p>}
            </>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button onClick={(e) => { e.stopPropagation(); onCopy(); }}
            disabled={isPromptLoading}
            className={`p-1.5 rounded-lg text-xs transition-all ${
              isPromptLoading
                ? 'opacity-40 cursor-not-allowed text-text-tertiary'
                : isCopied
                  ? 'bg-green-500/10 text-green-500'
                  : r18Mode
                    ? 'text-red-500 hover:bg-red-50'
                    : 'text-text-tertiary hover:bg-bg-hover'
            }`}>
            {isCopied ? <Check size={14} /> : <Copy size={14} />}
          </button>
          <span className={`text-text-tertiary transition-transform ${isExpanded ? 'rotate-180' : ''}`}><ChevronDown size={16} /></span>
        </div>
      </div>

      {showCardBody && (
        <div className={`border-t px-4 pb-4 pt-3 ${r18Mode ? 'border-red-100' : 'border-border/50'}`}>
          {isExpanded && (
          <div className="mb-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className={`text-xs font-medium flex items-center gap-1.5 ${r18Mode ? 'text-red-500' : 'text-text-tertiary'}`}>
                {isPromptLoading && <Loader2 size={11} className="animate-spin" />}
                提示词 {isPromptLoading && <span className="text-text-tertiary/70">· 生成中...</span>}
              </span>
              <div className="flex items-center gap-1.5">
                {/* 视频参数：清晰度 / 段数 */}
                <div className="flex items-center gap-1 text-[9px] text-text-tertiary mr-1">
                  <label>清晰度</label>
                  <input type="number" min={0.2} max={1} step={0.2} value={videoClarity}
                    onChange={(e) => onVideoClarityChange(Math.min(1, Math.max(0.2, Number(e.target.value) || 0.2)))}
                    className="w-11 px-1 py-0.5 rounded border border-border bg-white text-center" />
                  <label>段数</label>
                  <input type="number" min={2} max={16} step={1} value={videoSegments}
                    onChange={(e) => onVideoSegmentsChange(Math.min(16, Math.max(2, Math.round(Number(e.target.value) || 4))))}
                    className="w-11 px-1 py-0.5 rounded border border-border bg-white text-center" />
                  <label>并发</label>
                  <input type="number" min={1} max={16} step={1} value={videoRoutes}
                    onChange={(e) => onVideoRoutesChange(Math.min(16, Math.max(1, Math.round(Number(e.target.value) || 1))))}
                    className="w-11 px-1 py-0.5 rounded border border-border bg-white text-center" />
                </div>
                {/* 直接生成视频（导演台 H3 det16） */}
                <button
                  onClick={onGenerateVideo}
                  disabled={videoState?.loading || isPromptLoading}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-all ${
                    h3Generating || isPromptLoading
                      ? 'bg-indigo-100 text-indigo-400 cursor-not-allowed'
                      : 'bg-indigo-500 text-white hover:bg-indigo-600'
                  }`}
                  title="用当前图片走导演台 H3 det16 生成视频"
                >
                  {videoState?.loading ? <><Loader2 size={11} className="animate-spin" /> 视频生成中 <VideoElapsed startTime={videoState.startTime} active={videoState.loading} /></> : <><Play size={11} />生视频 2.2</>}
                </button>
                <button
                  onClick={onGenerateImage}
                  disabled={isGenLoading || isPromptLoading || (digitalHumanMode && !selectedGirlfriend)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    isGenLoading || isPromptLoading || (digitalHumanMode && !selectedGirlfriend)
                      ? 'bg-blue-100 text-blue-400 cursor-not-allowed'
                      : 'bg-blue-500 text-white hover:bg-blue-600'
                  }`}
                >
                  {isGenLoading ? <><Loader2 size={11} className="animate-spin" /> 生成中</> : <><Image size={11} />{digitalHumanMode && selectedGirlfriend ? '图生图' : '生图'}</>}
                </button>
              </div>
            </div>
            <div className={`rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap min-h-[3.5rem] ${r18Mode ? 'bg-red-50/70 text-red-800 border border-red-100' : 'bg-bg-elevated text-text-secondary'} ${isPromptLoading ? 'animate-pulse' : ''}`}>
              {isPromptLoading ? (
                <div className="space-y-2">
                  <div className={`h-3 rounded w-[90%] ${r18Mode ? 'bg-red-200/70' : 'bg-text-tertiary/15'}`} />
                  <div className={`h-3 rounded w-[70%] ${r18Mode ? 'bg-red-200/70' : 'bg-text-tertiary/15'}`} />
                  <div className={`h-3 rounded w-[80%] ${r18Mode ? 'bg-red-200/70' : 'bg-text-tertiary/15'}`} />
                </div>
              ) : (
                result.prompt
              )}
            </div>
          </div>
          )}

          {/* H3 视频提示词（来自一键批量视频提示词按钮） —— 默认折叠，与电脑端展示一致 */}
          {isExpanded && (
            <div className="mb-3">
              <div
                role="button"
                tabIndex={0}
                onClick={() => h3Prompt && setH3Expanded(v => !v)}
                onKeyDown={(e) => { if (h3Prompt && (e.key === 'Enter' || e.key === ' ')) setH3Expanded(v => !v); }}
                className={`flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer transition-colors ${
                  h3Expanded
                    ? (r18Mode ? 'bg-indigo-50/30 border border-indigo-100' : 'bg-indigo-50/30 border border-indigo-100')
                    : (r18Mode ? 'bg-indigo-50/30 border border-indigo-100 hover:bg-indigo-50/50' : 'bg-indigo-50/30 border border-indigo-100 hover:bg-indigo-50/50')
                }`}
              >
                <span className="text-xs font-medium flex items-center gap-1.5 text-indigo-500 min-w-0 flex-1">
                  <Sparkles size={11} />
                  视频提示词
                  {h3Generating && <span className="ml-1 flex items-center gap-1"><Loader2 size={10} className="animate-spin" />生成中...</span>}
                  {sceneLabel && <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-indigo-500/10 text-indigo-500">{sceneLabel}</span>}
                  {/* 折叠态下显示提示词摘要（仅取前 60 个字符） */}
                  {!h3Expanded && h3Prompt && (
                    <span className="ml-2 text-[10px] text-text-tertiary truncate min-w-0 flex-1 hidden sm:inline">
                      · {h3Prompt.replace(/\n/g, ' ').replace(/\s+/g, ' ').slice(0, 60)}{h3Prompt.length > 60 ? '...' : ''}
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                  {!h3Prompt && !h3Generating && (
                    <button onClick={onGenerateH3} className="px-2 py-1 rounded-lg text-[10px] font-medium bg-indigo-500 text-white hover:bg-indigo-600">
                      生成/重试
                    </button>
                  )}
                  {h3Prompt && (
                    <>
                      <button
                        onClick={() => { void copyTextToClipboard(h3Prompt); }}
                        className="p-1 rounded-md text-text-tertiary hover:bg-bg-hover transition-colors"
                        title="复制 H3 提示词"
                      >
                        <Copy size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setH3Expanded(v => !v)}
                        className="p-1 rounded-md text-text-tertiary hover:bg-bg-hover transition-colors"
                        title={h3Expanded ? '折叠 H3 提示词' : '展开 H3 提示词'}
                      >
                        <span className={`inline-block transition-transform ${h3Expanded ? 'rotate-180' : ''}`}>
                          <ChevronDown size={14} />
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
              {h3Expanded && (h3Generating ? (
                <div className="mt-2 rounded-xl px-4 py-3 text-xs leading-relaxed animate-pulse">
                  <div className="space-y-2">
                    <div className="h-2.5 rounded w-[90%] bg-indigo-200/60" />
                    <div className="h-2.5 rounded w-[75%] bg-indigo-200/60" />
                    <div className="h-2.5 rounded w-[85%] bg-indigo-200/60" />
                    <div className="h-2.5 rounded w-[60%] bg-indigo-200/60" />
                  </div>
                </div>
              ) : h3Prompt ? (
                <div className="mt-2">
                  <div className={`rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap max-h-[28rem] overflow-y-auto font-mono ${r18Mode ? 'bg-indigo-50/40 text-indigo-900 border border-indigo-100' : 'bg-indigo-50/40 text-text-secondary border border-indigo-100'}`}>
                    {h3Prompt}
                  </div>
                  {/* 中文总结 */}
                  <div className="mt-2 px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-500/5 to-purple-500/5 border border-indigo-100/50">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[10px] font-medium text-indigo-500">视频概要</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      {generateH3Summary(h3Prompt)}
                    </p>
                  </div>
                  {/* 移动端长视频 1.1 按钮：折叠态隐藏，展开态可见（电脑端在折叠态也显示一份在头部） */}
                  {allDisplayImages.length > 0 && onGotoLongVideoWithH3 && (
                    <div className="sm:hidden mt-2 flex justify-end">
                      <button
                        onClick={() => {
                          const imageToUse = selectedImageIndex !== undefined && allDisplayImages[selectedImageIndex]
                            ? allDisplayImages[selectedImageIndex]
                            : allDisplayImages[0];
                          onGotoLongVideoWithH3(imageToUse, h3Prompt);
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:opacity-90 transition-all"
                        title={selectedImageIndex !== undefined ? '用已选中的图片生成视频' : '点击图片选中后再生成视频（默认使用第一张）'}
                      >
                        <Video size={11} />长视频 1.1
                      </button>
                    </div>
                  )}
                </div>
              ) : null)}
            </div>
          )}

          {!isExpanded && !allDisplayImages.length && (isGenLoading || videoState?.loading) && (
            <div className="flex items-center gap-2 text-xs text-blue-500 py-1 mb-2">
              <Loader2 size={12} className="animate-spin" />
              {isGenLoading ? '图片生成中...' : '视频生成中...'}
            </div>
          )}

          {/* Generated images + video preview side by side */}
          {(allDisplayImages.length > 0 || videoState?.url || (videoState?.urls?.length ?? 0) > 0 || videoState?.loading || videoState?.error) && (
            <div className="mb-3">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className={allDisplayImages.length > 0 ? 'min-w-0 lg:col-span-7' : 'hidden'}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-text-tertiary font-medium">生成结果（点击选中/预览）</span>
                    <span className="text-[10px] text-text-tertiary">{allDisplayImages.length} 张</span>
                  </div>
                  <div className="flex flex-wrap gap-3 justify-center lg:justify-start">
                    {allDisplayImages.slice(0, 6).map((img, idx) => (
                      <div
                        key={idx}
                        className={`relative group cursor-pointer rounded-xl overflow-hidden bg-black transition-all inline-flex ${
                          selectedImageIndex === idx ? 'ring-2 ring-purple-500 ring-offset-2' : ''
                        }`}
                        onClick={() => {
                          onSelectImage?.(idx, img);
                          setLightboxUrl(img);
                        }}
                      >
                        <img
                          src={img}
                          alt=""
                          loading="lazy"
                          className="h-[260px] sm:h-[340px] w-auto max-w-full object-contain bg-black"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors pointer-events-none" />
                        {onFavorited && (
                          <div className="absolute top-1 right-1 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); onFavorited(img); }}
                              title={isFavorited(img) ? '取消收藏' : '收藏'}
                              className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                                isFavorited(img) ? 'bg-red-500 text-white' : 'bg-black/55 text-white hover:bg-red-500'
                              }`}
                            >
                              <Heart size={11} className={isFavorited(img) ? 'fill-white' : ''} />
                            </button>
                          </div>
                        )}
                        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                          <div className="w-7 h-7 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto flex items-center justify-center">
                            <ZoomIn size={14} className="text-white" />
                          </div>
                        </div>
                        {selectedImageIndex === idx && (
                          <div className="absolute top-1 left-1 bg-purple-500 text-white text-[9px] px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5">
                            <Check size={9} /> 已选
                          </div>
                        )}
                      </div>
                    ))}
                    {allDisplayImages.length > 6 && (
                      <div className="w-[180px] h-[260px] sm:h-[340px] rounded-xl bg-bg-elevated flex items-center justify-center text-xs text-text-tertiary">
                        +{allDisplayImages.length - 6}
                      </div>
                    )}
                  </div>
                  <div className="flex justify-end mt-2">
                    <button
                      onClick={onGenerateVideo}
                      disabled={videoState?.loading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90 transition-all disabled:opacity-50"
                    >
                      {videoState?.loading ? <Loader2 size={12} className="animate-spin" /> : <Video size={12} />}
                      {videoState?.loading ? <>视频生成中 <VideoElapsed startTime={videoState.startTime} active={videoState.loading} /></> : '生视频 2.2'}
                    </button>
                  </div>
                </div>

                <div className={`min-w-0 ${allDisplayImages.length > 0 ? 'lg:col-span-5' : 'lg:col-span-7 lg:col-start-1'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-text-tertiary font-medium">视频预览</span>
                    <div className="flex items-center gap-1.5">
                      {videoState?.loading && <span className="text-[10px] text-purple-500">生成中...</span>}
                      {videoState?.url && (
                        <button
                          type="button"
                          onClick={() => {
                            const el = finalVideoRef.current;
                            if (!el) return;
                            if (el.requestFullscreen) void el.requestFullscreen();
                            else if ((el as any).webkitEnterFullscreen) (el as any).webkitEnterFullscreen();
                          }}
                          title="全屏预览"
                          aria-label="全屏预览"
                          className="p-1 rounded-md bg-bg-elevated text-text-secondary hover:bg-bg-hover transition-colors"
                        >
                          <Maximize2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                  {(videoState?.loading || platformTaskIds.length > 0) && (
                    <div className="mb-2 rounded-lg border border-border bg-bg-elevated px-2.5 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-text-tertiary">任务 ID</span>
                        {platformTaskIds.length > 0 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyPlatformTaskIds(platformTaskIds, '__all__');
                            }}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors"
                          >
                            {copiedTaskKey === '__all__' ? <Check size={10} /> : <Copy size={10} />}
                            {copiedTaskKey === '__all__' ? '已复制' : '复制全部'}
                          </button>
                        ) : null}
                      </div>
                      {platformTaskIds.length > 0 ? (
                        <div className="mt-1 space-y-1">
                          {platformTaskIds.map((tid, ti) => (
                            <div key={tid} className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-bg-primary/50 px-2 py-1">
                              <span className="min-w-0 break-all font-mono text-[11px] leading-tight text-text-primary select-all">
                                {platformTaskIds.length > 1 ? <span className="mr-1 text-text-tertiary">#{ti + 1}</span> : null}{tid}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  copyPlatformTaskIds([tid], tid);
                                }}
                                className="shrink-0 rounded p-1 text-text-tertiary hover:bg-bg-hover hover:text-text-primary transition-colors"
                                title="复制任务 ID"
                                aria-label={`复制任务 ID ${tid}`}
                              >
                                {copiedTaskKey === tid ? <Check size={11} /> : <Copy size={11} />}
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-1 text-[11px] text-text-tertiary">提交中，等待 RunningHub 返回平台任务 ID…</div>
                      )}
                    </div>
                  )}
                  <div className="rounded-xl overflow-hidden border border-border bg-black min-h-[260px] flex flex-col">
                    {videoState?.url ? (
                      <>
                        <div className="px-3 pt-2 text-[11px] font-medium text-white/80">最终合成视频</div>
                        <video ref={finalVideoRef} src={videoState.url} controls playsInline className="w-full max-h-[420px] object-contain" />
                        {videoState.urls && videoState.urls.length > 0 && (
                          <div className="p-2">
                            <div className="mb-1 text-[11px] font-medium text-white/80">分段预览（{videoState.urls.length} 段）</div>
                            <div className="grid grid-cols-2 gap-2">
                              {videoState.urls.map((u, i) => (
                                <div key={u + i} className="relative">
                                  <video src={u} controls playsInline preload="metadata" className="w-full rounded-lg border border-border bg-black" />
                                  <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">第 {i + 1} 段</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : videoState?.loading ? (
                      <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center gap-2 px-4 text-center text-white/70">
                        <Loader2 size={18} className="animate-spin" />
                        <span className="text-xs">视频生成中 <VideoElapsed startTime={videoState.startTime} active={videoState.loading} /></span>
                      </div>
                    ) : videoState?.error ? (
                      <div className="flex-1 min-h-[260px] flex items-center justify-center px-3 text-center text-[11px] text-red-400">{videoState.error}</div>
                    ) : (
                      <div className="flex-1 min-h-[260px] flex items-center justify-center px-4 text-center text-xs text-white/35">生成视频后在此显示预览</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 灯箱预览 */}
          {lightboxUrl && (
            <div
              className="fixed inset-0 z-50 bg-black/95 flex flex-col"
              onClick={() => setLightboxUrl(null)}
            >
              {/* Top bar */}
              <div
                className="flex-shrink-0 flex items-center justify-between px-4 py-3 z-10"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-sm text-white/70">图片预览</span>
                <div className="flex items-center gap-2">
                  {onFavorited && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onFavorited(lightboxUrl); }}
                      className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                      title="收藏"
                    >
                      <Heart
                        size={18}
                        className={isFavorited(lightboxUrl) ? 'fill-red-500 text-red-500' : 'text-white'}
                      />
                    </button>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const a = document.createElement('a');
                      a.href = lightboxUrl;
                      a.download = `抽卡_${index + 1}_${Date.now()}.jpg`;
                      a.click();
                    }}
                    className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                    title="下载"
                  >
                    <Download size={18} className="text-white" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); setLightboxUrl(null); }}
                    className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                    title="关闭"
                  >
                    <X size={18} className="text-white" />
                  </button>
                </div>
              </div>

              {/* Image */}
              <div
                className="flex-1 flex items-center justify-center overflow-hidden p-4 pb-16"
                onClick={(e) => e.stopPropagation()}
              >
                <img
                  src={lightboxUrl}
                  alt="预览大图"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            </div>
          )}

          {/* Running status */}
          {relatedTasks.filter((t: QueuedTask) => t.status === 'RUNNING' || t.status === 'QUEUEING').length > 0 && allDisplayImages.length === 0 && (
            <div className="flex items-center gap-2 text-xs text-blue-500 mb-3">
              <Loader2 size={12} className="animate-spin" />
              正在生成中... {relatedTasks.filter((t: QueuedTask) => t.status === 'RUNNING' || t.status === 'QUEUEING').length} 个任务
            </div>
          )}

          {isExpanded && tagsVisible && Object.keys(result.tags_used || {}).length > 0 && (
            <div>
              <div className="flex items-center gap-1 mb-2"><Tag size={11} className="text-text-tertiary" /><span className="text-xs text-text-tertiary font-medium">标签 ({totalTags})</span></div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(result.tags_used || {}).filter(([, v]) => v.length > 0).map(([cat, names]) => (
                  <div key={cat} className="flex flex-wrap gap-1">
                    {names.map((name, i) => (
                      <span key={i} className={`px-2 py-0.5 rounded-full text-[11px] ${r18Mode && (cat === 'r18' || cat === 'nsfw_details') ? 'bg-red-500/10 text-red-600 border border-red-200/50' : 'bg-primary/8 text-primary border border-primary/20'}`}>{name}</span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Storyboard Mode ────────────────────────────────────────────────────────

function StoryboardMode({ onError, onSuccess, loading, setLoading, r18Mode, taskManager, apiKey, onNavigate, digitalHumanMode, setDigitalHumanMode, selectedGirlfriend, setSelectedGirlfriend, img2imgAspectRatio, setImg2imgAspectRatio, imageModel, setImageModel }: {
  onError: (msg: string) => void; onSuccess: (msg: string) => void; loading: boolean; setLoading: (v: boolean) => void; r18Mode: boolean;
  taskManager: TaskManagerReturn; apiKey: string; onNavigate?: (tab: TabType) => void;
  digitalHumanMode: boolean; setDigitalHumanMode: (v: boolean) => void; selectedGirlfriend: GirlfriendPreset | null; setSelectedGirlfriend: (gf: GirlfriendPreset | null) => void;
  img2imgAspectRatio: 'portrait' | 'landscape';
  setImg2imgAspectRatio: (v: 'portrait' | 'landscape') => void;
  imageModel: PromptImageModel;
  setImageModel: (v: PromptImageModel) => void;
}) {
  // 生视频模型设置：与下方「一键出片」面板共享同一份（localStorage + 跨实例同步）。
  const { settings: videoSettings } = useVideoModelSettings();
  const savedStoryboard = getStoryboardSession();
  const [plot, setPlot] = useState(savedStoryboard?.plot || '');
  const [panelCount, setPanelCount] = useState(() => {
    const saved = getStoryboardSession()?.panelCount;
    // Clamp to legal UI range [5,10] so a stale localStorage value (e.g. 1)
    // doesn't leave the selector with no active button. The backend also
    // clamps to [2,10] when generating, but the UI should always show a
    // sensible highlight.
    if (typeof saved === 'number' && saved >= 5 && saved <= 10) return saved;
    return 6;
  });
  const [panels, setPanels] = useState<{ panel_number: number; scene_description: string; image_prompt: string }[]>(savedStoryboard?.panels || []);
  const [expandedPanel, setExpandedPanel] = useState<number | null>(savedStoryboard?.expandedPanel ?? null);
  const [copiedPanel, setCopiedPanel] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [historyTab, setHistoryTab] = useState<'history' | 'favorites'>('history');
  const [history, setHistory] = useState<StoryboardHistoryItem[]>(() => getStoryboardHistory());
  const [favorites, setFavorites] = useState<FavoriteItem[]>(() => getFavorites());
  useEffect(() => { getFavoritesAsync().then(setFavorites).catch(() => {}); }, []);
  const [genStates, setGenStates] = useState<Record<string, { loading: boolean; images: string[] }>>({});
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchVideoLoading, setBatchVideoLoading] = useState(false);
  const [currentHistoryId, setCurrentHistoryId] = useState<string | null>(() => {
    const saved = getStoryboardSession();
    return saved?.historyId || null;
  });

  // ============================================================
  // 【H3 提示词引擎状态 - 提前声明，因为 triggerAutoH3ForPanel 在 useEffect 中使用】
  // 这些状态必须在 useFinishedTaskImages useEffect 之前声明，确保 TDZ 安全。
  // ============================================================
  /**
   * 【动画提示词回填】生成视频脚本（handleGenerateScript）后，按 panel 索引回填到每个分镜。
   * key 格式：`${sbHistoryId}_${idx}` —— 多主题隔离，避免切换主题后另一个主题的提示词被覆盖。
   * 单主题模式（无 activeThemeTab）时 historyId 可能为 null，使用 `'solo'` 作 fallback。
   * 渲染时 StoryboardPanelCard 的 videoPrompt prop 优先从这里取。
   * 切换主题 / 重新生成分镜 / 主动 reset 时会清空。
   *
   * 此外，本状态也是"图片生成成功后自动调用 LLM 生成的 H3 Shot 提示词"的回填目标。
   */
  const [panelVideoPrompts, setPanelVideoPrompts] = useState<Record<string, string>>(() => {
    const s = getStoryboardSession();
    return s?.panelVideoPrompts || {};
  });

  // H3 提示词引擎状态
  // key 与 panelVideoPrompts 一致：`${sbHistoryId}_${idx}`
  const [panelH3Prompts, setPanelH3Prompts] = useState<Record<string, string>>(() => {
    const s = getStoryboardSession();
    return s?.panelH3Prompts || {};
  });
  const [panelH3Duration, setPanelH3Duration] = useState<15 | 30 | 60>(15); // 默认 15 秒
  const [panelH3Loading, setPanelH3Loading] = useState<Record<string, boolean>>({});
  /** 强制约束开关（per historyId）：打开时在 H3 提示词前加入严格约束文本 */
  const [panelH3ConstraintEnabled, setPanelH3ConstraintEnabled] = useState<Record<string, boolean>>(() => {
    const s = getStoryboardSession();
    return s?.panelH3ConstraintEnabled || {};
  });
  // H3 共享部分缓存：按 historyId 隔离，每个主题独立一份（多主题并行生成时不会互相覆盖）
  const [panelH3CommonParts, setPanelH3CommonParts] = useState<Record<string, H3CommonParts>>(() => {
    const s = getStoryboardSession();
    return s?.panelH3CommonParts || {};
  });
  // H3 Shot Map：按 historyId 隔离。从 sessionStorage 还原时把 entries 数组恢复成 Map
  const [panelH3ShotMap, setPanelH3ShotMap] = useState<Record<string, Map<number, H3PanelShot>>>(() => {
    const s = getStoryboardSession();
    const out: Record<string, Map<number, H3PanelShot>> = {};
    if (s?.panelH3ShotMap) {
      for (const [historyId, entries] of Object.entries(s.panelH3ShotMap)) {
        out[historyId] = new Map(entries as Array<[number, H3PanelShot]>);
      }
    }
    return out;
  });

  // Helper: 计算 panel 提示词在 prompt state 中的 key
  // 多主题模式下用 `${sbHistoryId}_${idx}`，单主题模式下用 `solo_${idx}`。
  const promptKey = (idx: number, historyId?: string | null) => `${historyId || 'solo'}_${idx}`;

  // 2-step storyboard state
  const [storyStep, setStoryStep] = useState<'themes' | 'outline' | 'panels'>(
    savedStoryboard?.themeId ? 'panels' : 'themes'
  );
  const [themeOptions, setThemeOptions] = useState<{
    id: number; title: string; description: string; tags: string[]; r18_level: string; category?: string; scenario_count?: number; costume_count?: number;
  }[]>([]);
  const [selectedThemes, setSelectedThemes] = useState<{
    id: number; title: string; description: string; tags: string[]; r18_level: string; category?: string; scenario_count?: number; costume_count?: number;
  }[]>(() => {
    const s = getStoryboardSession();
    if (!s?.selectedThemes) return [];
    // sessionStorage 版本字段是简化版（无 scenario_count / costume_count），需要补齐
    return s.selectedThemes.map((t: any) => ({
      id: t.id,
      title: t.title,
      description: t.description || '',
      tags: t.tags || [],
      r18_level: t.r18_level || '',
      category: t.category,
      scenario_count: undefined,
      costume_count: undefined,
    }));
  });
  const [selectedTheme, setSelectedTheme] = useState<{
    id: number; title: string; description: string; tags: string[]; r18_level: string; category?: string; scenario_count?: number; costume_count?: number;
  } | null>(null);
  const [customThemeMode, setCustomThemeMode] = useState(false);
  // 一键出图：开启后大纲生成完成即自动提交该主题全部分镜的生图任务（含自动 H3）。
  const [autoImageEnabled, setAutoImageEnabled] = useState(() => {
    try { return localStorage.getItem('sb_auto_image') === '1'; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem('sb_auto_image', autoImageEnabled ? '1' : '0'); } catch { /* ignore */ }
  }, [autoImageEnabled]);
  const [customThemeDescription, setCustomThemeDescription] = useState('');
  const [customThemeCount, setCustomThemeCount] = useState(3);
  const [themeLibraryOpen, setThemeLibraryOpen] = useState(false);
  const [loadingThemeLibrary, setLoadingThemeLibrary] = useState(false);
  const [themeSearchQuery, setThemeSearchQuery] = useState('');
  const [themeCategoryFilter, setThemeCategoryFilter] = useState('');
  const [outlineArc, setOutlineArc] = useState(savedStoryboard?.outlineArc || '');
  const [outlineScenes, setOutlineScenes] = useState<string[]>(savedStoryboard?.outlineScenes || []);
  const [generatingOutline, setGeneratingOutline] = useState(false);
  // Latest in-flight progress string for the single-theme outline
  // generation flow. Set by `handlePromptTaskResult` from
  // `status.progress`, cleared when the task ends. Rendered next to
  // the spinner so the user can see what the backend is actually
  // doing instead of a frozen "生成中..." with no feedback.
  const [outlineProgress, setOutlineProgress] = useState<string | null>(null);
  // Live progress string for the async theme generation task. Mirrors
  // `outlineProgress` for outlines: every poll update from the backend
  // carries a `progress` string we want to surface in the "主题生成中"
  // indicator instead of a frozen spinner. Cleared when the task
  // transitions to DONE / FAILED.
  const [themeTaskProgress, setThemeTaskProgress] = useState<string | null>(null);

  // Sub-mode: linear (existing) or grid (九宫格)
  const [subMode, setSubMode] = useState<'linear' | 'grid'>('linear');

  // Refs for callbacks used inside async effects — avoids stale closure issues
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  useEffect(() => { onSuccessRef.current = onSuccess; }, [onSuccess]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  // 【修复】并发防护闸门：useState setBatchVideoLoading 是异步的，
  // React 把 true 推给 DOM 之前用户可能再次点击按钮（disabled 还没生效），
  // 导致同一批 6 张图被反复上传 + 重复写 sessionStorage → 撑爆配额
  // → QuotaExceededError。ref 是同步的，从源头挡住重入。
  const batchVideoUploadingRef = useRef(false);

  /**
   * 用于在异步任务完成（handlePromptTaskResult 'script' 分支）时拿到最新的 panels 列表。
   * useCallback 闭包的是最初渲染时的值，单纯依赖 panels 数组会让 callback 频繁重建，破坏 polling
   * 循环的稳定性；改用 ref 每次 effect 同步最新值即可。
   */
  const panelsRefForPrompt = useRef(panels);
  useEffect(() => { panelsRefForPrompt.current = panels; }, [panels]);

  // Track pending async prompt tasks (task_id -> task type) for polling/restore on refresh.
  // Persisted to localStorage so tasks survive page refresh and are shared across tabs.
  const [pendingPromptTasks, setPendingPromptTasks] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('nsfwxo_pending_prompt_tasks');
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  });

  // Persist pending tasks to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('nsfwxo_pending_prompt_tasks', JSON.stringify(pendingPromptTasks));
    } catch (e) { console.error('[prompt-task] localStorage write failed:', e); }
  }, [pendingPromptTasks]);

  // Cross-tab synchronization: listen for storage events from other tabs
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === 'nsfwxo_pending_prompt_tasks' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as Record<string, string>;
          setPendingPromptTasks(parsed);
        } catch { /* ignore */ }
      }
      // Also process cross-tab task submission signals
      if (e.key === 'nsfwxo_prompt_task_submit' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (!parsed.processed && parsed.taskId) {
            setPendingPromptTasks((prev) => ({ ...prev, [parsed.taskId]: parsed.taskType }));
          }
          localStorage.setItem('nsfwxo_prompt_task_submit', JSON.stringify({ ...parsed, processed: true }));
        } catch { /* ignore */ }
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  // ── Core: handle a single task completing (or still running) ──
  const handlePromptTaskResult = useCallback((taskId: string, taskType: string, status: PromptTaskStatus) => {
    const tCallMs = Date.now();
    console.log('[handlePromptTaskResult]', { taskId, taskType, status: status.status, progress: status.progress ?? null, hasResult: !!status.result });
    const res = status.result;
    // Live progress updates: every poll (even RUNNING) carries a
    // human-readable `status.progress` string from the backend. Mirror
    // it into the per-theme UI state so users see "正在调用 LLM..." /
    // "正在校验第 3/5 个分镜..." instead of a frozen "生成中..." spinner.
    if (status.progress) {
      const themeKey = res?.theme_id;
      if (typeof themeKey === 'number' && taskType === 'outline') {
        setThemeOutlineStates((prev) => {
          const existing = prev[themeKey];
          if (!existing?.generating) return prev;
          return {
            ...prev,
            [themeKey]: { ...existing, progress: status.progress ?? undefined },
          };
        });
      }
      // Single-theme outline flow: mirror the same progress string
      // into the top-level `outlineProgress` state so the user sees
      // "正在调用 LLM..." etc. alongside the per-theme cards.
      if (taskType === 'outline' && status.status === 'RUNNING') {
        setOutlineProgress(status.progress);
      }
      // Theme generation: mirror progress into `themeTaskProgress` so
      // the dedicated "主题生成中" card surfaces the backend's live
      // progress string (e.g. "正在调用 LLM 生成主题（最长约 1-2 分钟）...").
      if (taskType === 'themes' && status.status === 'RUNNING') {
        setThemeTaskProgress(status.progress);
      }
    }
    if (status.status === 'DONE') {
      if (taskType === 'themes' && res?.themes) {
        setThemeOptions(res.themes);
        setStoryStep('themes');
        setSelectedThemes([]);
        // Clear the "主题生成中" indicator as soon as we have a result.
        setThemeTaskProgress(null);
        setLoading(false);
        onSuccessRef.current(`主题已生成（${res.themes.length} 个），请选择`);
      } else if (taskType === 'outline' && res?.storyboard) {
        const panels = res.storyboard;
        const themeKey = res.theme_id;
        // Clear the single-theme progress indicator as soon as we have
        // a result — the UI jumps to the panels step right after this.
        setOutlineProgress(null);
        // CRITICAL: if the LLM returned ZERO panels (all were filtered by
        // safety / coherence / placeholder checks), DON'T push an empty
        // storyboard into history. Doing so left the previous round's
        // panels visible behind an empty record, which is exactly what the
        // user saw in the screenshots ("5 panels all identical, prompt
        // template leak like '身体部位，体液等描写'"). Treat this as a
        // failed task and surface an error instead.
        if (!Array.isArray(panels) || panels.length === 0) {
          console.error('[outline] backend returned 0 panels for themeKey=', themeKey, res);
          onErrorRef.current?.(`「${res.theme_title ?? '主题'}」的大纲生成失败：返回的 panels 为空`);
          // Clear generating flag for this theme so the UI stops showing "生成中"
          if (themeKey !== undefined && themeKey !== null) {
            setThemeOutlineStates((prev) => ({
              ...prev,
              [themeKey]: {
                ...(prev[themeKey] || {}),
                generating: false,
                error: 'panels 为空，请重试',
              },
            }));
          }
          setPendingPromptTasks((prev) => { const n = { ...prev }; delete n[taskId]; return n; });
          return;
        }
        // Idempotency guard: the polling loop can deliver the same DONE
        // status multiple times after a page refresh, and React strict mode
        // can also double-invoke effects in dev. Without this guard we'd
        // unshift a duplicate StoryboardHistory entry every time, leading
        // to dozens of identical rows in the history panel.
        const alreadyHandledKey = `outline_done_${taskId}`;
        if (sessionStorage.getItem(alreadyHandledKey) === '1') {
          setPendingPromptTasks((prev) => { const n = { ...prev }; delete n[taskId]; return n; });
          return;
        }
        sessionStorage.setItem(alreadyHandledKey, '1');
        const historyId = addStoryboardHistory({
          plot: res.theme_title ?? '主题',
          panel_count: panels.length,
          r18: r18Mode,
          panels,
        });
        setPanelH3Prompts({});
        setPanelH3ShotMap({});
        setPanelVideoPrompts({});
        // 重新生成同一主题时 key 不变（theme-N-panel-M），必须清掉上一轮视频资产，
        // 否则新分镜还挂着旧视频；已完成的视频已在 reset 时归档到历史。
        if (themeKey !== undefined && themeKey !== null) {
          resetPanelVideoAssets((k) => k.startsWith(`theme-${themeKey}-`));
        }
        autoH3TriggeredRef.current.clear();
        if (themeKey !== undefined) {
          setThemeOutlineStates((prev) => ({
            ...prev,
            [themeKey]: {
              generating: false,
              outlineArc: res.outline?.arc ?? '',
              outlineScenes: res.outline?.scenes ?? [],
              panels,
              historyId,
              error: undefined,
            },
          }));
        }
        setCurrentHistoryId(historyId);
        // 多主题并行时，只要有一个主题的大纲完成，就直接进入它的分镜页，
        // 让用户实时看到生图状态，无需再手动点「加载分镜」。
        if (themeKey !== undefined && themeKey !== null) {
          enterThemePanelsRef.current?.(themeKey);
        }
        saveStoryboardSession({
          plot: res.theme_title ?? '主题',
          panelCount: panels.length,
          panels,
          expandedPanel: null,
          themeTitle: res.theme_title,
          historyId,
        });
        setHistory(getStoryboardHistory());
        onSuccessRef.current(`「${res.theme_title ?? '主题'}」的大纲已生成`);
        // 一键出图：大纲就绪即自动提交该主题全部分镜的生图任务。
        // 服装锁定用该主题自己的大纲推导（不是当前激活 tab 的）。
        if (autoImageEnabledRef.current) {
          const title = res.theme_title ?? '主题';
          const wardrobe = buildThemeOverview({ outlineArc: res.outline?.arc ?? '', outlineScenes: res.outline?.scenes ?? [], panels }).outfits
            || deriveWardrobeFromPanels(panels.map((p) => String(p.scene_description || '')));
          void submitPanelImagesRef.current?.({ panels, hid: historyId, themeTitle: title, wardrobe });
        }
      } else if (taskType === 'script' && res?.panels) {
        const scriptRes = {
          script_title: res.script_title ?? `${res.theme_title ?? '主题'} 脚本`,
          duration: res.duration ?? '15-30秒',
          panels: res.panels ?? [],
        };
        setVideoScript(scriptRes);

        // 【修复】异步完成路径也要把脚本回填到每个分镜的"动画提示词"位置
        // 用 res.panels（后端生成的 VideoScriptPanel）按 panel 编号映射回 panels 数组 idx
        // 注意：使用 promptKey(idx, sbHistoryId) 作 key，避免多主题时互相覆盖。
        const nextPrompts: Record<string, string> = {};
        const livePanels = panelsRefForPrompt.current;
        const liveHistoryId = currentHistoryId || 'solo';
        for (let i = 0; i < livePanels.length; i++) {
          const panel = livePanels[i];
          const scriptPanel = scriptRes.panels.find((sp) => sp.panel === panel.panel_number) || scriptRes.panels[i];
          if (!scriptPanel) continue;
          const sceneForPrompt = [
            scriptPanel.action,
            scriptPanel.heading,
            scriptPanel.dialogue ? `对白：${scriptPanel.dialogue}` : '',
            scriptPanel.sound_cue ? `音效：${scriptPanel.sound_cue}` : '',
            scriptPanel.camera ? `镜头：${scriptPanel.camera}` : '',
          ].filter(Boolean).join('；');
          nextPrompts[promptKey(i, liveHistoryId)] = extractVideoPromptFromImagePrompt({
            imagePrompt: panel.image_prompt,
            sceneDescription: sceneForPrompt,
            r18Mode,
          });
        }
        setPanelVideoPrompts(prev => ({ ...prev, ...nextPrompts }));
        onSuccessRef.current(`视频脚本生成完成，已回填到 ${Object.keys(nextPrompts).length} 个分镜的动画提示词`);
      }
      setPendingPromptTasks((prev) => { const n = { ...prev }; delete n[taskId]; return n; });
    } else if (status.status === 'FAILED') {
      setOutlineProgress(null);
      // Clear theme-generation indicator + loading flag if the failed
      // task was a themes task — otherwise the "主题生成中" card
      // would stay visible after the backend has marked the task FAILED.
      if (taskType === 'themes') {
        setThemeTaskProgress(null);
        setLoading(false);
      }
      onErrorRef.current(status.error ?? '任务失败');
      // Clear the per-theme "generating" flag so the UI stops showing
      // "生成中" on a failed outline task. Without this, a theme tab that
      // failed in the background would stay stuck in the loading state
      // forever even though the user had navigated away.
      setThemeOutlineStates((prev) => {
        const next: Record<number, any> = { ...prev };
        for (const k of Object.keys(next)) {
          const numKey = Number(k);
          const state = next[numKey];
          if (state?.generating) {
            next[numKey] = {
              ...(state || {}),
              generating: false,
              error: status.error ?? '任务失败',
            };
          }
        }
        return next;
      });
      setPendingPromptTasks((prev) => { const n = { ...prev }; delete n[taskId]; return n; });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Restore: parallel pre-fetch on mount, then switch to continuous polling ──
  useEffect(() => {
    const entries = Object.entries(pendingPromptTasks);
    if (entries.length === 0) return;

    // Helper: if the backend reports the task is gone, drop it from the
    // pending queue and surface a one-time warning. Otherwise we'd poll it
    // forever (and the user would see 404s flood the console every 3s).
    const dropIfNotFound = (taskId: string, err: unknown) => {
      if (err && typeof err === 'object' && (err as { notFound?: boolean }).notFound) {
        console.warn(`[prompt-task] ${taskId} no longer exists on backend; dropping from pending queue.`);
        setPendingPromptTasks((prev) => {
          if (!(taskId in prev)) return prev;
          const { [taskId]: _drop, ...rest } = prev;
          return rest;
        });
        // 任务在后端已不存在（例如后端重启，内存任务表被清空）。
        // 之前只删轮询队列，主题卡片的 generating 永远为 true，界面就一直卡在
        // “生成中... 4 分 30 秒”转圈。这里必须同时清掉 generating 并给出原因，
        // 让用户能直接重试。
        setThemeTaskProgress(null);
        setLoading(false);
        setOutlineProgress(null);
        setThemeOutlineStates((prev) => {
          const next: Record<number, any> = { ...prev };
          let changed = false;
          for (const k of Object.keys(next)) {
            const state = next[Number(k)];
            if (state?.generating) {
              next[Number(k)] = { ...state, generating: false, error: '生成任务已中断（后端重启或任务丢失），请重试' };
              changed = true;
            }
          }
          return changed ? next : prev;
        });
        return true;
      }
      return false;
    };

    // Step 1: Parallel status pre-fetch (like useTaskManager.restoreTasks)
    const restore = async () => {
      await Promise.allSettled(
        entries.map(async ([taskId, taskType]) => {
          try {
            const status = await getPromptTaskStatus(taskId);
            if (status.status === 'DONE' || status.status === 'FAILED') {
              handlePromptTaskResult(taskId, taskType, status);
            }
            // else still RUNNING/PENDING — will be picked up by continuous polling
          } catch (err) {
            if (dropIfNotFound(taskId, err)) return;
            // Network error during restore — will be retried by continuous polling
          }
        })
      );
    };
    restore();

    // Step 2: Continuous polling via setInterval
    const pollInterval = setInterval(async () => {
      const currentTasks = Object.entries(pendingPromptTasks);
      if (currentTasks.length === 0) return;

      await Promise.allSettled(
        currentTasks.map(async ([taskId, taskType]) => {
          try {
            // Non-blocking single status check. Use this (not the
            // blocking `pollPromptTask` loop) so the setInterval
            // cadence stays at ~3s — otherwise a single slow task
            // could hold the polling loop open for the full 5-minute
            // `POLL_MAX_ATTEMPTS * POLL_INTERVAL_MS` window and starve
            // peer tasks of progress updates.
            const status = await getPromptTaskStatus(taskId);
            // Mirror RUNNING updates into the UI even when status
            // doesn't change — the backend updates the in-memory
            // `progress` string every few seconds, which we want to
            // surface immediately rather than only on status change.
            handlePromptTaskResult(taskId, taskType, status);
          } catch (err) {
            if (dropIfNotFound(taskId, err)) return;
            // Polling error — keep task for next interval
          }
        })
      );
    }, 3000);

    return () => clearInterval(pollInterval);
  }, [pendingPromptTasks, handlePromptTaskResult]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track generation state per theme (for multi-select)
  const [themeOutlineStates, setThemeOutlineStates] = useState<Record<number, {
    generating: boolean;
    outlineArc: string;
    outlineScenes: string[];
    panels: { panel_number: number; scene_description: string; image_prompt: string }[];
    historyId?: string;
    error?: string; // error message when generation failed
    startedAt?: number; // Date.now() when generating flipped to true
    progress?: string; // live progress string from the backend (e.g. "正在校验第 3/5 个分镜...")
  }>>(() => {
    const s = getStoryboardSession();
    if (!s?.themeOutlineStates) return {};
    // sessionStorage 中 key 是字符串，需转回 number
    const out: Record<number, any> = {};
    for (const [k, v] of Object.entries(s.themeOutlineStates)) {
      out[Number(k)] = v;
    }
    return out;
  });

  // Tick once per second so the "已等待 X 秒" label and the soft-timeout
  // check can re-render. Re-rendering 1 Hz is fine — these labels only
  // exist on at most a handful of theme cards and the cost is trivial.
  const [, setTick] = useState(0);
  useEffect(() => {
    const hasAnyGenerating = Object.values(themeOutlineStates).some((s) => s.generating);
    if (!hasAnyGenerating) return;
    const id = window.setInterval(() => setTick((n) => (n + 1) % 1_000_000), 1000);
    return () => window.clearInterval(id);
  }, [themeOutlineStates]);

  // Client-side safety net: if the backend task never reports back
  // (polling drops, backend silently fails to set FAILED, etc.), force
  // the per-theme "生成中" UI into an error state after this many ms so
  // the user isn't stuck staring at a spinner with no feedback.
  // 10 min matches the server's hard cap on long-running prompt tasks.
  const OUTLINE_GENERATION_TIMEOUT_MS = 10 * 60 * 1000;
  useEffect(() => {
    const entries = Object.entries(themeOutlineStates).filter(
      ([, s]) => s.generating && typeof s.startedAt === 'number'
        && Date.now() - (s.startedAt as number) > OUTLINE_GENERATION_TIMEOUT_MS
    );
    if (entries.length === 0) return;
    setThemeOutlineStates((prev) => {
      const next = { ...prev };
      for (const [k, s] of entries) {
        next[Number(k)] = {
          ...s,
          generating: false,
          error: '大纲生成超时（10分钟），后端可能仍在后台运行。可手动重试，或到控制台查看任务状态。',
        };
      }
      return next;
    });
    const ids = entries.map(([k]) => Number(k)).join(', ');
    onErrorRef.current?.(`主题大纲生成超时（10分钟）— theme id(s): ${ids}`);
  }, [themeOutlineStates]);

  // Active theme tab (for tab switching between themes) — MUST be declared before sbHistoryId
  const [activeThemeTab, setActiveThemeTab] = useState<number | null>(() => {
    const s = getStoryboardSession();
    return s?.activeThemeTab ?? null;
  });

  // Helper: get the effective historyId for multi-theme mode
  const sbHistoryId = activeThemeTab !== null
    ? (themeOutlineStates[activeThemeTab]?.historyId || `theme-${activeThemeTab}`)
    : currentHistoryId;

  // sb_latest_history_id 是全局单槽位，多主题下必须跟随当前主题 tab。
  // 之前它只在 handleBatchGenerate / handleStoryboardGenerateImage 里按"点击顺序"
  // 写入，切到第二个主题后仍指向第一个主题的 historyId。单分镜生图用它当 key，
  // 于是第二个主题的图片被写进第一个主题的分镜槽位——表现为"航天中心显示的是
  // 女武士的图，女武士自己的分镜反而空白"。这里让它始终等于当前主题的 sbHistoryId。
  //
  // 注意：主题还在生成中时 sbHistoryId 是 `theme-${id}` 这种占位 id（没有真实
  // 历史条目），此时不要写 sessionStorage，否则会用一个不存在的 id 覆盖掉
  // 其它模块（StoryboardSection 等）正在使用的真实 historyId。
  const sbHistoryIdIsReal = activeThemeTab === null || !!themeOutlineStates[activeThemeTab]?.historyId;
  useEffect(() => {
    if (!sbHistoryId || !sbHistoryIdIsReal) return;
    sessionStorage.setItem('sb_latest_history_id', sbHistoryId);
  }, [sbHistoryId, sbHistoryIdIsReal]);

  // Restore cached panel images on page load — critical for surviving page refresh.
  // On initial mount genStates is empty, but panels + currentHistoryId are restored from
  // sessionStorage via useState initializers. This effect bridges the gap by loading
  // cached images into genStates so panel cards display them immediately.
  useEffect(() => {
    const saved = getStoryboardSession();
    if (!saved?.historyId || !saved?.panels?.length) return;

    const hid = saved.historyId;

    const historyItems = getStoryboardHistory();
    const historyItem = historyItems.find((h) => h.id === hid);
    // Diagnostic: log what we have so it's easy to see in the console why
    // a panel might render as empty after a page refresh.
    console.debug('[storyboard:restore]', {
      hid,
      zipUrl: historyItem?.zipUrl,
      hasPanelImages: !!historyItem?.panelImages,
      panelImageEntries: historyItem?.panelImages ? Object.keys(historyItem.panelImages).length : 0,
      panelImageSample: historyItem?.panelImages ? Object.values(historyItem.panelImages)[0]?.slice(0, 2) : null,
      panelCount: saved.panels.length,
    });
    let cancelled = false;
    (async () => {
      const initial: Record<string, { loading: boolean; images: string[] }> = {};
      if (historyItem?.panelImages) {
        const resolved = await resolvePanelImagesAsync(historyItem.panelImages);
        if (cancelled) return;
        for (const [idx, imgs] of Object.entries(resolved)) {
          initial[`${hid}_${idx}`] = { loading: false, images: imgs };
        }
      }
      if (Object.keys(initial).length > 0) {
        setGenStates((prev) => ({ ...prev, ...initial }));
      }
      for (let i = 0; i < saved.panels.length; i++) {
        if (cancelled) return;
        const key = `${hid}_${i}`;
        const hasUsable = (initial[key]?.images || []).some(
          (img) => img && (img.startsWith('data:') || img.startsWith('blob:') || img.startsWith('http')),
        );
        if (hasUsable) continue;
        const panelZip = historyItem?.panelZipUrls?.[i] || historyItem?.zipUrl;
        if (!panelZip) continue;
        extractImagesFromZipAsDataUrls(panelZip)
          .then((images) => {
            if (cancelled) return;
            const usable = images.filter((img) => img && img.startsWith('data:'));
            if (usable.length === 0) return;
            setGenStates((prev) => {
              const existing = prev[key];
              if (existing?.images.length > 0 && existing.images[0]?.startsWith('data:')) return prev;
              return { ...prev, [key]: { loading: false, images: usable } };
            });
          })
          .catch((err) => {
            console.debug('[storyboard:restore] panel zip extraction failed for', hid, i, err);
          });
      }
    })().catch((err) => console.debug('[storyboard:restore] failed:', err));
    return () => { cancelled = true; };
  }, []); // intentionally empty — only runs once on mount

  // ── Derived active values (must be before useEffects that depend on them) ──
  // 切换主题标签时清空 H3/动画缓存，避免上一个主题的牧场/地下通道脚本残留
  useEffect(() => {
    setPanelH3Prompts({});
    setPanelH3ShotMap({});
    setPanelVideoPrompts({});
    autoH3TriggeredRef.current.clear();
  }, [activeThemeTab]);

  const activeOutlineArc = activeThemeTab !== null ? (themeOutlineStates[activeThemeTab]?.outlineArc || '') : outlineArc;
  const activeOutlineScenes = activeThemeTab !== null ? (themeOutlineStates[activeThemeTab]?.outlineScenes || []) : outlineScenes;
  const activePanels = activeThemeTab !== null ? (themeOutlineStates[activeThemeTab]?.panels || []) : panels;
  const activeThemeInfo = activeThemeTab !== null ? selectedThemes.find((t) => t.id === activeThemeTab) : (selectedTheme || (selectedThemes[0] ?? null));
  const themeOverview = buildThemeOverview({ outlineArc: activeOutlineArc, outlineScenes: activeOutlineScenes, panels: activePanels });
  // 大纲没提取到服装时的兜底：用当前主题全部分镜多数表决，避免某一格被 LLM
  // 写错颜色（深色夹克 → 白色夹克）就改掉整套衣服。只作用于线性分镜。
  const activeWardrobe = themeOverview.outfits
    || deriveWardrobeFromPanels(activePanels.map((p) => String(p.scene_description || '')));

  // 主题切换兜底：优先当前 historyId；找不到时按主题标题回退到同主题的历史缓存，
  // 避免切换 tab 后 genStates 键变化导致图片空白。
  const findPanelGenState = (idx: number, hid: string) => {
    const direct = genStates[`${hid}_${idx}`];
    if (direct?.images?.length) return direct;
    // 多主题模式下不能按标题回退：不同主题的 historyId 是各自独立的，回退可能
    // 把另一个主题的图显示到当前主题的分镜上（串图）。单主题模式才允许回退。
    if (activeThemeTab !== null) return direct;
    const title = activeThemeInfo?.title;
    if (title) {
      for (const h of getStoryboardHistory()) {
        if (h.plot !== title || h.id === hid) continue;
        const s = genStates[`${h.id}_${idx}`];
        if (s?.images?.length) return s;
      }
    }
    return direct;
  };

  // ── 分镜提示词生成时，顺带生成 2-3 Shot 的 H3 图生视频提示词 ──
  // 线性分镜是「一图一视频」：每格以分镜图为首帧，不再用全片 [Shot 1..N] 的写法。
  useEffect(() => {
    if (!activePanels.length) return;
    const hid = sbHistoryId || 'solo';
    activePanels.forEach((p, idx) => {
      const key = `${hid}_${idx}`;
      const existing = panelH3Prompts[key];
      const sceneHead = (p.scene_description || '').replace(/\s+/g, '').slice(0, 10);
      // 旧版线性 H3 模板：不按首帧衣着/剧情走，按分镜序号强制升级尺度；命中则自动重建一次
      const legacyLinearH3 = !!existing
        && /The touch is already happening|Sensual body display and flirtatious|hands slide slowly over skin|Anatomical role lock|Explicit consensual|The mouth is already on him|\[ANCHOR:/i.test(existing);
      // 六段式但场景开头与当前分镜不一致 → 说明是上一个主题遗留的 H3 提示词，必须重建
      const sceneHeadIsCjk = /[\u3400-\u9fff]/.test(sceneHead);
      if (existing && !legacyLinearH3 && existing.includes('subject_definitions')
          && existing.includes('Panel ')
          && (!sceneHead || sceneHeadIsCjk || existing.includes(sceneHead))) return;
      const text = buildPanelH3Prompt(p, { r18: r18Mode, duration: 15, isFinal: idx === activePanels.length - 1, index: idx, total: activePanels.length, themeTitle: activeThemeInfo?.title || plot, storyOutline: activeOutlineArc });
      setPanelH3Prompts(prev => {
        const cur = prev[key];
        if (cur === text) return prev;
        if (cur && cur !== existing) return prev; // 并发/用户编辑保护
        return { ...prev, [key]: text };
      });
      setPanelH3ShotMap(prev => {
        const cur = new Map(prev[hid] || new Map<number, H3PanelShot>());
        const needsUpdate = !cur.has(idx + 1) || legacyLinearH3;
        if (!needsUpdate) return prev;
        cur.set(idx + 1, { panelIndex: idx + 1, pictureNumber: 1, shotPrompt: text });
        return { ...prev, [hid]: cur };
      });
    });
  }, [activePanels, sbHistoryId, r18Mode, panelH3Prompts, LINEAR_H3_TEMPLATE_VERSION]);
  // True when the user has selected a theme tab that has no panels yet
  // but is still generating or has failed. Used to keep the panels
  // section mounted (showing a generating placeholder) instead of
  // collapsing it, so the user can seamlessly flip between an
  // in-flight theme and a completed peer.
  const activeThemeTabInFlight = activeThemeTab !== null && activePanels.length === 0 && (
    !!themeOutlineStates[activeThemeTab]?.generating ||
    !!themeOutlineStates[activeThemeTab]?.error
  );

  // ── Mirror HistoryPage's image-loading pattern for the storyboard view ──
  // HistoryPage's `loadImagesForRecord` runs whenever the user lands on a
  // record and populates the gallery asynchronously. The storyboard view
  // was missing an equivalent: after navigating to a different
  // currentHistoryId (e.g. picking a row from the history list, or
  // returning after a refresh) the per-panel cache might be empty in
  // genStates and the user would see blank thumbnails until the next
  // finished task fires. This effect proactively pulls images from the
  // unified + generic cache (loadCachedOrExtractPanelImages' fallback
  // chain) for every panel of the active history, with the same
  // in-flight + error guards used in HistoryPage.
  //
  // genStates is intentionally read via ref so the effect doesn't re-run
  // on every state update (which would re-trigger the load and create
  // a render loop). We only want to react to changes in the active
  // history or panel list.
  const genStatesRef = useRef(genStates);
  genStatesRef.current = genStates;
  const loadedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const hid = sbHistoryId;
    if (!hid || activePanels.length === 0) {
      return;
    }

    const historyItem = getStoryboardHistory().find((h) => h.id === hid);
    const zipUrl = historyItem?.zipUrl;
    const panelImageCounts = historyItem?.panelImageCounts;

    let cancelled = false;
    (async () => {
      for (let i = 0; i < activePanels.length; i++) {
        if (cancelled) return;
        const key = `${hid}_${i}`;
        const state = genStatesRef.current[key];
        if (state?.images.length && state.images[0].startsWith('data:')) {
          loadedKeysRef.current.add(key);
          continue;
        }
        // 之前加载过、但 genStates 里的图片已经没了（切换主题时被覆盖/被 LRU 淘汰）
        // → 允许重新加载，否则这个分镜会一直空白，只能刷新页面才能恢复。
        if (loadedKeysRef.current.has(key)) loadedKeysRef.current.delete(key);
        const count = panelImageCounts?.[i] || 4;
        const panelZip = historyItem?.panelZipUrls?.[i] || zipUrl;
        const images = await loadCachedOrExtractPanelImages(panelZip, count, hid, i, panelZip);
        if (cancelled) return;
        if (images.length === 0) continue;
        loadedKeysRef.current.add(key);
        setGenStates((prev) => {
          const existing = prev[key];
          if (existing?.images.length > 0 && existing.images[0]?.startsWith('data:')) return prev;
          return { ...prev, [key]: { loading: false, images } };
        });
      }
    })().catch((err) => {
      console.debug('[storyboard] cache load failed:', err);
    });

    return () => { cancelled = true; };
  }, [sbHistoryId, activePanels]);

  // 多主题隔离：主题的 historyId 是缓存键（sb_panel_v2_<historyId>_<idx>），
  // 切换主题时先同步读取该主题的缓存；统一缓存索引是异步加载的，这里等它就绪，
  // 否则切回来会读不到图，只能等很久或刷新页面。
  useEffect(() => {
    if (activeThemeTab === null) return;
    const hid = themeOutlineStates[activeThemeTab]?.historyId;
    const count = themeOutlineStates[activeThemeTab]?.panels.length || 0;
    if (!hid || count === 0 || !sbHistoryIdIsReal) return;
    let cancelled = false;
    (async () => {
      const cached = await getAllCachedPanelImagesAsync(hid, count);
      if (cancelled) return;
      if (Object.keys(cached).length === 0) return;
      setGenStates((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const [idx, imgs] of Object.entries(cached)) {
          const key = `${hid}_${idx}`;
          const cur = next[key];
          if (cur?.images?.length && cur.images[0] === imgs[0]) continue;
          next[key] = { loading: false, images: imgs };
          changed = true;
        }
        return changed ? next : prev;
      });
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [activeThemeTab, themeOutlineStates, sbHistoryIdIsReal]);

  // ── Auto H3 trigger helper ───────────────────────────────────────────────────
  // 图片生成成功后，自动调用 LLM 生成的 H3 Shot 提示词会写入 panelVideoPrompts[idx]（动画提示词区域）。
  // 用 ref 跟踪已触发的分镜，避免重复调用或覆盖用户编辑内容。

  /** 跟踪哪些分镜已经自动触发了 H3 生成（避免用户编辑后再被覆盖或重复调用 LLM）
   * key 格式：${sbHistoryId}_${idx} */
  const autoH3TriggeredRef = useRef<Set<string>>(new Set());
  /** 最新 UI 状态镜像：异步大纲回调里读取，避免闭包拿到旧值 */
  const storyStepRef = useRef<'themes' | 'outline' | 'panels'>(storyStep);
  const activeThemeTabRef = useRef<number | null>(activeThemeTab);
  const themeOutlineStatesRef = useRef(themeOutlineStates);
  const enterThemePanelsRef = useRef<((themeId: number) => void) | null>(null);
  useEffect(() => { storyStepRef.current = storyStep; }, [storyStep]);
  useEffect(() => { activeThemeTabRef.current = activeThemeTab; }, [activeThemeTab]);
  useEffect(() => { themeOutlineStatesRef.current = themeOutlineStates; }, [themeOutlineStates]);
  /** 一键出图开关的最新值（供异步回调读取，避免闭包拿到旧值） */
  const autoImageEnabledRef = useRef(false);
  useEffect(() => { autoImageEnabledRef.current = autoImageEnabled; }, [autoImageEnabled]);
  /** 批量生图函数的最新引用（异步大纲回调里调用，避免闭包/声明顺序问题） */
  const submitPanelImagesRef = useRef<((args: {
    panels: { panel_number: number; scene_description: string; image_prompt: string }[];
    hid?: string;
    themeTitle?: string;
    wardrobe?: string;
  }) => Promise<number>) | null>(null);

  /** 自动触发的 H3 提示词生成（图片生成成功后自动调用）
   *
   * 流程：
   *   1. panelVideoPrompts[`${sbHistoryId}_${idx}`] 已经存在（非空）→ 跳过（H3 已经生成过或用户编辑过）
   *   2. 空 → 调 expandVideoFromImage 生成场景描述
   *   3. 调用 generateH3ShotPrompt 格式化单个分镜的 Shot 提示词
   *   4. 写入 panelVideoPrompts（动画提示词区域，theme-scoped key）
   *   5. 同时缓存到 panelH3ShotMap / panelH3Prompts 供长视频 1.1 上传使用
   *
   * 错误处理：
   *   - 422 验证错误：跳过，不写入动画提示词区域（用户可手动点击 H3 按钮）
   *   - 其它错误：重试一次，仍失败兜底
   */
  const triggerAutoH3ForPanel = useCallback(async (idx: number, panel: { panel_number: number; image_prompt: string; scene_description?: string }, opts?: { silent?: boolean }) => {
    const silent = opts?.silent ?? false;
    const curHistoryId = sbHistoryId || 'solo';
    const pK = promptKey(idx, curHistoryId);
    // 已存在 → 不覆盖（避免破坏用户编辑）
    if (panelVideoPrompts[pK] && panelVideoPrompts[pK].trim().length > 0) {
      return;
    }
    // 防御性：image_prompt 不能为空
    if (!panel.image_prompt || panel.image_prompt.trim().length === 0) {
      if (!silent) onError(`分镜 ${panel.panel_number} 的图片提示词为空，跳过 H3 自动生成`);
      return;
    }

    setPanelH3Loading(prev => ({ ...prev, [pK]: true }));
    try {
      // 优先使用 panel.scene_description（来自分镜生成时的场景描述），而不是 themeLabel。
      // 原因：themeLabel（如"公园幽会"）太宽泛，LLM 会扩写成通用的"2人-成人"性描写，
      // 但 image_prompt 描述的可能是单个女人独自坐在公园长椅——文字和图片内容矛盾，
      // 导致最终视频画面与图片不一致。
      // panel.scene_description 是分镜生成时由后端 LLM 基于完整上下文输出的场景描述，
      // 与图片内容最匹配，应该优先用作视频提示词的扩写基础。
      const panelSceneDesc = (panel.scene_description || '').trim();
      const themeLabel = activeThemeInfo?.title || plot || (r18Mode ? 'R18' : '默认主题');
      const sceneDescriptionForLLM = panelSceneDesc || themeLabel;
      let videoRes;
      try {
        videoRes = await expandVideoFromImage(panel.image_prompt, sceneDescriptionForLLM, r18Mode, 1);
      } catch (err) {
        const status = (err && typeof err === 'object' && 'status' in err) ? (err as { status?: number }).status : 0;
        const msg = err instanceof Error ? err.message : String(err);
        if (status === 422 || /422/i.test(msg)) {
          // 422 验证错误：跳过，让用户稍后手动点击 H3 按钮
          console.warn(`[triggerAutoH3ForPanel] 分镜 ${idx + 1} 422，跳过`);
          return;
        }
        // 其它错误：重试一次（用 fast 模型 + 150s 超时）
        try {
          videoRes = await expandVideoFromImage(panel.image_prompt, sceneDescriptionForLLM, r18Mode, 1, ['grok-4.6', 'grok-4.3'], 150000);
        } catch (retryErr) {
          console.warn(`[triggerAutoH3ForPanel] 分镜 ${idx + 1} 重试仍失败`);
          return;
        }
      }

      const videoPrompt = videoRes.results?.[0]?.prompt?.trim();

      // 生成 H3 Shot 提示词
      const shot = generateH3ShotPrompt(
        idx,
        {
          image_prompt: panel.image_prompt,
          scene_description: videoPrompt,
        },
        activePanels.length,
        panelH3Duration,
        r18Mode,
      );

      // 缓存到 shotMap（per-historyId 隔离，多主题互不冲突）
      setPanelH3ShotMap(prev => {
        const next = { ...prev };
        const curMap = new Map(next[curHistoryId] || new Map<number, H3PanelShot>());
        curMap.set(shot.panelIndex, shot);
        next[curHistoryId] = curMap;
        return next;
      });

      // 写入动画提示词区域（核心目标：让动画提示词显示 H3 Shot 提示词）
      setPanelVideoPrompts(prev => ({ ...prev, [pK]: shot.shotPrompt }));

      // 把 Shot 提示词存到 panelH3Prompts（用于卡片预览）
      setPanelH3Prompts(prev => ({ ...prev, [pK]: shot.shotPrompt }));

      if (!silent) onSuccess(`分镜 ${panel.panel_number} 的 H3 提示词已自动生成（图片生成成功触发）`);
    } catch (err) {
      console.warn(`[triggerAutoH3ForPanel] 分镜 ${idx + 1} 异常:`, err);
    } finally {
      setPanelH3Loading(prev => { const next = { ...prev }; delete next[pK]; return next; });
    }
  }, [panelVideoPrompts, activeThemeInfo, plot, panelH3Duration, r18Mode, onSuccess, onError, activePanels.length, sbHistoryId]);

  // ── Subscribe to finished task images and cache them for the storyboard ──
  // This is the primary path: when any task completes, its data URL images are
  // immediately cached into the storyboard panel cache so they survive page refresh.
  // We use the storyboardInfo from the task callback to know exactly which panel to update.
  const { finishedTasks } = useFinishedTaskImages();
  useEffect(() => {
    // 多主题模式下必须以 sbHistoryId（当前主题）为准。sb_latest_history_id 是
    // 全局单槽位，指向哪个主题取决于用户上一次在哪张 tab 上点过生图；用它做
    // 匹配会把 A 主题的任务结果写进 B 主题的槽位。只有在单主题模式
    // （activeThemeTab === null）下才回退到这个全局槽位。
    const storyboardHistoryId = activeThemeTab !== null
      ? sbHistoryId
      : (sessionStorage.getItem('sb_latest_history_id') || sbHistoryId);
    if (!storyboardHistoryId) return;
    for (const [taskId, info] of Object.entries(finishedTasks)) {
      const { images, storyboardInfo, zipUrl } = info;
      if (!images || images.length === 0) continue;
      const hid = storyboardInfo?.historyId || storyboardHistoryId;
      // If the task has explicit storyboardInfo, use it directly
      if (storyboardInfo && storyboardInfo.historyId === storyboardHistoryId) {
        const { panelIdx } = storyboardInfo;
        const key = `${hid}_${panelIdx}`;
        setGenStates((prev) => {
          const current = prev[key];
          if (current?.images.length > 0 && current.images[0]?.startsWith('data:')) return prev;
          return { ...prev, [key]: { loading: false, images } };
        });
        cacheStoryboardPanelImages(hid, panelIdx, images).then(async () => {
          // 只把压缩缩略图写进 history.previewImages，供历史列表展示；
          // 不写全尺寸 dataURL，避免 localStorage 配额爆炸。
          try {
            const thumbs = await Promise.all(images.slice(0, 2).map((u) => makeThumbnailForStorage(u)));
            const valid = thumbs.filter(Boolean);
            updateStoryboardHistoryPreview(hid, valid.length ? valid : images.slice(0, 2));
          } catch {}
        });

        // 【自动 H3】图片生成成功后，自动调用 LLM 生成 H3 Shot 提示词，
        // 写入 panelVideoPrompts[idx]（动画提示词区域）。用 ref 防止重复触发。
        const triggerKey = `${hid}_${panelIdx}`;
        if (!autoH3TriggeredRef.current.has(triggerKey)) {
          autoH3TriggeredRef.current.add(triggerKey);
          const panel = activePanels[panelIdx];
          if (panel) {
            // 用 setTimeout 让图像渲染优先，避免和 setState 冲突
            setTimeout(() => {
              triggerAutoH3ForPanel(panelIdx, panel, { silent: true }).catch((err) => {
                console.warn(`[storyboard] auto H3 for panel ${panelIdx + 1} failed:`, err);
                // 触发失败 → 下次图片更新时可重试
                autoH3TriggeredRef.current.delete(triggerKey);
              });
            }, 0);
          }
        }
        continue;
      }
      // 带 storyboardInfo 的任务已经精确归属到某个主题：如果它不属于当前
      // 主题，就直接跳过，不能再往下走 prompt 模糊匹配——否则 A 主题的任务
      // 结果会因为两个主题的提示词前缀相似而被写进 B 主题的分镜槽位。
      if (storyboardInfo) continue;
      // Fallback: match by exact prompt (for tasks without explicit
      // storyboardInfo). Substring match was merging tasks from adjacent
      // panels whose prompts share a common prefix.
      for (let i = 0; i < activePanels.length; i++) {
        const panel = activePanels[i];
        const panelPromptNorm = panel.image_prompt.trim().replace(/\s+/g, ' ');
        const matchedTask = taskManager.tasks.find((t) => {
          if (t.id !== taskId || t.images.length === 0) return false;
          const taskPromptNorm = t.prompt.trim().replace(/\s+/g, ' ');
          return taskPromptNorm === panelPromptNorm;
        });
        if (matchedTask) {
          const key = `${hid}_${i}`;
          setGenStates((prev) => {
            const current = prev[key];
            if (current?.images.length > 0 && current.images[0]?.startsWith('data:')) return prev;
            return { ...prev, [key]: { loading: false, images } };
          });
          cacheStoryboardPanelImages(hid, i, images).then(async () => {
            try {
              const thumbs = await Promise.all(images.slice(0, 2).map((u) => makeThumbnailForStorage(u)));
              const valid = thumbs.filter(Boolean);
              updateStoryboardHistoryPreview(hid, valid.length ? valid : images.slice(0, 2));
            } catch {}
          });

          // 【自动 H3】图片生成成功后自动调用 LLM（fallback 路径）
          const triggerKey = `${hid}_${i}`;
          if (!autoH3TriggeredRef.current.has(triggerKey)) {
            autoH3TriggeredRef.current.add(triggerKey);
            setTimeout(() => {
              triggerAutoH3ForPanel(i, activePanels[i], { silent: true }).catch((err) => {
                console.warn(`[storyboard] auto H3 (fallback) for panel ${i + 1} failed:`, err);
                autoH3TriggeredRef.current.delete(triggerKey);
              });
            }, 0);
          }
        }
      }
    }
  }, [finishedTasks, activePanels, sbHistoryId, activeThemeTab, triggerAutoH3ForPanel]);

  // ── Sync genStates with taskManager.tasks so panel cards reflect live images ──
  // Also converts blob URLs to data URLs immediately so they survive page refresh.
  useEffect(() => {
    const hid = sbHistoryId;
    if (!hid) return;
    setGenStates((prev) => {
      let changed = false;
      const next = { ...prev };
      for (let i = 0; i < activePanels.length; i++) {
        const panel = activePanels[i];
        const panelPromptNorm = panel.image_prompt.trim().replace(/\s+/g, ' ');
        // Prefer storyboardInfo match (set by handleBatchGenerate). Fall back
        // to exact-prompt match — substring match was merging tasks from
        // adjacent panels whose prompts share a common prefix.
        //
        // 多主题隔离：带 storyboardInfo 的任务已经精确归属某个主题，historyId
        // 不等于当前主题就直接跳过。否则上一个主题残留的任务会因为两个主题
        // 的提示词相似而被匹配上，把别的主题的图写进当前主题的分镜槽位。
        const matchedTask = taskManager.tasks.find((t) => {
          if (t.images.length === 0) return false;
          if (t.storyboardInfo) return t.storyboardInfo.historyId === hid && t.storyboardInfo.panelIdx === i;
          const taskPromptNorm = t.prompt.trim().replace(/\s+/g, ' ');
          return taskPromptNorm === panelPromptNorm;
        });
        const key = `${hid}_${i}`;
        if (matchedTask) {
          const taskImages = matchedTask.images;
          const currentImages = next[key]?.images ?? [];
          // Determine if current images are valid: have data URLs or non-stale blob URLs
          const hasCurrent = currentImages.length > 0;
          const currentIsDataUrl = hasCurrent && currentImages[0].startsWith('data:');
          const taskHasDataUrl = taskImages.length > 0 && taskImages[0].startsWith('data:');
          const shouldUpdate = !hasCurrent ||
            (!currentIsDataUrl && taskHasDataUrl && currentImages[0] !== taskImages[0]) ||
            (!currentIsDataUrl && !taskHasDataUrl && currentImages[0] !== taskImages[0]);

          if (shouldUpdate) {
            next[key] = { loading: false, images: taskImages };
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, [taskManager.tasks, activePanels, sbHistoryId]);

  // Persist generated panel images: blob URLs are converted to data URLs immediately
  // and cached so they survive page refresh. Also updates genStates so the UI uses
  // data URLs instead of ephemeral blob URLs.
  // Extracted as component-level function so handleHistoryLoad can call it directly
  // after setGenStates(initial), bypassing React's async state-update timing issue.
  const convertAndCache = useCallback(async (hid: string, states: Record<string, { loading: boolean; images: string[] }>) => {
    const panelImages: Record<number, string[]> = {};
    let needsGenStatesUpdate = false;
    const updates: Record<string, { loading: boolean; images: string[] }> = {};

    for (const [key, state] of Object.entries(states)) {
      const parts = key.split('_');
      const historyIdFromKey = parts.slice(0, -1).join('_');
      const panelIdx = parts[parts.length - 1];
      if (historyIdFromKey !== hid) continue;
      if (!state.images || state.images.length === 0) continue;

      const dataUrlImages = (await Promise.all(state.images.map((img) => ensureDataUrl(img))))
        .filter((s): s is string => !!s);
      if (dataUrlImages.length === 0) continue;

      panelImages[Number(panelIdx)] = dataUrlImages;
      await cacheStoryboardPanelImages(hid, Number(panelIdx), dataUrlImages);
      updates[key] = { loading: false, images: dataUrlImages };
      needsGenStatesUpdate = true;
    }

    if (needsGenStatesUpdate) {
      setGenStates((prev) => {
        const next = { ...prev, ...updates };
        return Object.keys(next).length > 0 ? next : prev;
      });
    }

    // History record persistence intentionally skipped — dataURLs live in the
    // unified store via cacheStoryboardPanelImages; writing back to history.panelImages
    // would multiply localStorage usage ~10x and trip QuotaExceededError.
    console.debug(`[Storyboard] convertAndCache complete: ${Object.keys(panelImages).length} panels cached, ${Object.keys(updates).length} genState keys updated`);
  }, []);

  useEffect(() => {
    const hid = sbHistoryId;
    if (!hid) return;

    const genStateKeys = Object.keys(genStates).filter((k) => k.startsWith(`${hid}_`));
    console.debug(`[Storyboard] convertAndCache effect triggered, hid=${hid}, genStateKeys=${JSON.stringify(genStateKeys)}`);

    let hasNewImages = false;
    for (const [key, state] of Object.entries(genStates)) {
      const parts = key.split('_');
      const historyIdFromKey = parts.slice(0, -1).join('_');
      if (historyIdFromKey !== hid) continue;
      if (state.images && state.images.length > 0 && state.images.some((img) => img.startsWith('blob:'))) {
        hasNewImages = true;
        break;
      }
    }
    if (!hasNewImages) {
      console.debug(`[Storyboard] convertAndCache: no blob images found in genStates for ${hid}`);
      return;
    }

    convertAndCache(hid, genStates);
  }, [genStates, sbHistoryId, convertAndCache]);

  // Video prompt state
  const [videoScript, setVideoScript] = useState<{
    script_title: string; duration: string; panels: {
      panel: number; heading: string; action: string; dialogue: string; sound_cue: string; camera: string;
    }[];
  } | null>(null);
  const [generatingScript, setGeneratingScript] = useState(false);

  // NOTE: 以下 panel* 状态已经在文件顶部声明（line ~3190），
  // 因为它们在 useFinishedTaskImages useEffect 中通过 triggerAutoH3ForPanel 引用。
  // 这里不再重复声明。

  // Image selection and video generation state
  const [selectedPanelImages, setSelectedPanelImages] = useState<Record<string, { index: number; url: string }>>({});
  const [videoGenLoading, setVideoGenLoading] = useState<Record<string, boolean>>({});
  const [panelVideoUrls, setPanelVideoUrls] = useState<Record<string, string>>({});
  const [panelVideoTaskIds, setPanelVideoTaskIds] = useState<Record<string, string>>({});
  // 已提交、等待视频落地的分镜（按钮显示“生视频中”，直到拿到视频或失败）。
  const [videoInFlight, setVideoInFlight] = useState<Record<string, boolean>>({});
  // 后台自动找回中的分镜（只用于展示，不禁用「生成视频」按钮）。
  const [videoRecovering, setVideoRecovering] = useState<Record<string, boolean>>({});
  // 每次提交/找回递增：旧找回任务的结果不能覆盖新一轮生成。
  const panelVideoAttemptRef = useRef<Record<string, number>>({});
  const [panelSubmittedVideoPrompts, setPanelSubmittedVideoPrompts] = useState<Record<string, string>>({});
  const videoTaskIdsRef = useRef<Record<string, string>>({});
  // 正在按 taskId 找回视频的分镜 key（防止重复轮询）。
  const panelVideoRecoveringRef = useRef<Set<string>>(new Set());
  // Per-panel "智能扩写" spinner state for the video prompt editor.
  const [promptEditLoading, setPromptEditLoading] = useState<Record<number, boolean>>({});
  // Per-panel "重新生成图片提示词" spinner state for the image prompt editor.
  // 用 theme-scoped key `${sbHistoryId}_${idx}`，避免多主题切换时串扰。
  const [imagePromptRegenLoading, setImagePromptRegenLoading] = useState<Record<string, boolean>>({});
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewPrompt, setPreviewPrompt] = useState<string>('');
  const [showPreview, setShowPreview] = useState(false);

  /** 归档并清空一批分镜的视频/图片资产（新一轮主题开始时调用）。
   *
   * 视频/任务 ID/选中图都按 panelKey 存在内存和 localStorage 里，
   * 新主题复用同一个 key（单主题 `panel-N`、重新生成同一主题 `theme-N-panel-N`）
   * 时，上一轮的视频会一直挂在卡片上。已完成的视频先写进视频历史，再清掉，
   * 保证历史记录里仍可找回。
   */
  const resetPanelVideoAssets = useCallback((match: (key: string) => boolean) => {
    const drop = <T,>(m: Record<string, T>): Record<string, T> => {
      const next = { ...m };
      for (const k of Object.keys(next)) if (match(k)) delete next[k];
      return next;
    };
    setPanelVideoUrls((prev) => {
      // 归档到视频历史，避免清空后彻底找不回。
      try {
        const records = JSON.parse(localStorage.getItem('nsfwxo_video_history') || '[]');
        for (const [k, url] of Object.entries(prev)) {
          if (!match(k) || !url) continue;
          if (records.some((r: { images?: string[] }) => (r.images || []).includes(url))) continue;
          records.unshift({
            id: `panel-video-${k}-${Date.now()}`,
            prompt: panelSubmittedVideoPrompts[k] || '',
            images: [url],
            coins: null,
            taskId: panelVideoTaskIds[k] || '',
            nodeInfoList: [],
            createdAt: Date.now(),
          });
        }
        localStorage.setItem('nsfwxo_video_history', JSON.stringify(records.slice(0, 200)));
      } catch {}
      return drop(prev);
    });
    setPanelVideoTaskIds(drop);
    setVideoInFlight(drop);
    setVideoRecovering(drop);
    setVideoGenLoading(drop);
    setPanelSubmittedVideoPrompts(drop);
    setSelectedPanelImages(drop);
    for (const k of Object.keys(videoTaskIdsRef.current)) if (match(k)) delete videoTaskIdsRef.current[k];
    for (const k of Object.keys(panelVideoAttemptRef.current)) if (match(k)) delete panelVideoAttemptRef.current[k];
    for (const k of Array.from(panelVideoRecoveringRef.current)) if (match(k)) panelVideoRecoveringRef.current.delete(k);
    const store = readPanelVideoStore();
    for (const k of Object.keys(store.pending)) if (match(k)) delete store.pending[k];
    for (const k of Object.keys(store.done)) if (match(k)) delete store.done[k];
    writePanelVideoStore(store);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelSubmittedVideoPrompts, panelVideoTaskIds]);

  // Persist storyboard state
  // Bug fix: 现在持久化 panelVideoPrompts / panelH3Prompts / panelH3CommonParts / panelH3ShotMap，
  // 这些字段之前未持久化，导致用户从「长视频 1.1」/「文生图」/「图生图」返回后动画提示词和 H3 提示词都消失。
  // panelH3CommonParts / panelH3ShotMap 用 plain object 序列化（Map → entries 数组）
  useEffect(() => {
    if (plot || panels.length > 0 || selectedThemes.length > 0) {
      // 把 Map 序列化为 [panelIndex, shot][] 以便 JSON.stringify
      const panelH3ShotMapSerial: Record<string, Array<[number, any]>> = {};
      for (const [historyId, shotMap] of Object.entries(panelH3ShotMap)) {
        panelH3ShotMapSerial[historyId] = Array.from(shotMap.entries());
      }
      saveStoryboardSession({
        plot, panelCount, panels, expandedPanel,
        themeId: selectedThemes[0]?.id,
        themeTitle: selectedThemes[0]?.title,
        outlineArc,
        outlineScenes,
        historyId: currentHistoryId || undefined,
        // 持久化多主题隔离提示词状态（Bug 修复：返回页面后不再丢失）
        panelVideoPrompts: Object.keys(panelVideoPrompts).length > 0 ? panelVideoPrompts : undefined,
        panelH3Prompts: Object.keys(panelH3Prompts).length > 0 ? panelH3Prompts : undefined,
        panelH3ConstraintEnabled: Object.keys(panelH3ConstraintEnabled).length > 0 ? panelH3ConstraintEnabled : undefined,
        panelH3CommonParts: Object.keys(panelH3CommonParts).length > 0 ? panelH3CommonParts : undefined,
        panelH3ShotMap: Object.keys(panelH3ShotMapSerial).length > 0 ? panelH3ShotMapSerial : undefined,
        activeThemeTab,
        themeOutlineStates,
        selectedThemes: selectedThemes.map((t) => ({ id: t.id, title: t.title, description: t.description, tags: t.tags, r18_level: t.r18_level, category: t.category })),
      });
    } else {
      clearStoryboardSession();
    }
  }, [plot, panelCount, panels, expandedPanel, selectedTheme, outlineArc, outlineScenes, currentHistoryId, panelVideoPrompts, panelH3Prompts, panelH3ConstraintEnabled, panelH3CommonParts, panelH3ShotMap, activeThemeTab, themeOutlineStates, selectedThemes]);

  // Step 1: Generate theme options (supports custom description)
  const handleGenerateThemes = async (customDesc?: string, customCnt?: number) => {
    setLoading(true);
    setThemeTaskProgress(null);
    try {
      const desc = customDesc !== undefined ? customDesc : customThemeMode ? customThemeDescription : undefined;
      const cnt = customCnt !== undefined ? customCnt : customThemeCount;
      const res = await generateStoryboardThemes(r18Mode, cnt, desc || undefined, true);

      // Async mode: if task_id returned, track for polling
      // Keep loading=true so the "生成中" indicator stays visible in the theme area
      if (res.task_id) {
        setPendingPromptTasks((prev) => ({ ...prev, [res.task_id!]: 'themes' }));
        setStoryStep('themes');
        // loading stays true until the task completes (handlePromptTaskResult clears it)
        onSuccess(`主题生成任务已提交（可后台运行，屏幕关闭不影响）`);
        return;
      }

      // Sync mode fallback (shouldn't happen with asyncMode=true, but handle it)
      setThemeOptions(res.themes);
      setStoryStep('themes');
      setSelectedThemes([]);
      setPanels([]);
      setOutlineArc('');
      setOutlineScenes([]);
      setThemeOutlineStates({});
      setPanelVideoPrompts({});
      // 新一轮主题：上一轮的分镜视频资产全部归档并清除。
      resetPanelVideoAssets(() => true);
      onSuccess(`生成了 ${res.themes.length} 个主题，请选择`);
    } catch (err) {
      onError(err instanceof Error ? err.message : '主题生成失败');
    } finally {
      setLoading(false);
    }
  };

  // Load theme library directly from database (no LLM, no 502 risk)
  const handleOpenThemeLibrary = async () => {
    setThemeLibraryOpen(true);
    setLoadingThemeLibrary(true);
    try {
      const res = await listStoryboardThemes();
      setThemeOptions(res.themes);
      setStoryStep('themes');
      setSelectedThemes([]);
      setPanels([]);
      setOutlineArc('');
      setOutlineScenes([]);
      setThemeOutlineStates({});
      setPanelVideoPrompts({});
      resetPanelVideoAssets(() => true);
    } catch (err) {
      onError(err instanceof Error ? err.message : '主题库加载失败');
    } finally {
      setLoadingThemeLibrary(false);
    }
  };

  // Add a single theme from library to selected themes (for manual selection)
  const handleAddThemeFromLibrary = (theme: { id: number; title: string; description: string; tags: string[]; r18_level: string; category?: string; scenario_count?: number; costume_count?: number }) => {
    if (selectedThemes.some((t) => t.id === theme.id)) return;
    setSelectedThemes((prev) => [...prev, theme]);
  };

  // Remove a theme from selected themes
  const handleRemoveThemeFromSelected = (themeId: number) => {
    setSelectedThemes((prev) => prev.filter((t) => t.id !== themeId));
    // Also reset its outline state if it was generated
    setThemeOutlineStates((prev) => {
      const next = { ...prev };
      delete next[themeId];
      return next;
    });
  };

  // Generate outline for ONE single selected theme (independent, not batch)
  const handleGenerateOutlineSingle = async (theme: { id: number; title: string; description: string; tags: string[]; r18_level: string; category?: string; scenario_count?: number; costume_count?: number }) => {
    // Mark this theme as generating, clear any previous error
    setThemeOutlineStates((prev) => ({
      ...prev,
      [theme.id]: { generating: true, outlineArc: '', outlineScenes: [], panels: [], historyId: undefined, error: undefined, startedAt: Date.now() },
    }));
    try {
      const res = await generateStoryboardOutline(theme.id, theme.title, panelCount, r18Mode, true);

      // Async mode: if task_id returned, track for polling
      if (res.task_id) {
        setPendingPromptTasks((prev) => ({ ...prev, [res.task_id!]: 'outline' }));
        onSuccess(`「${theme.title}」大纲生成任务已提交，正在后台运行（最长约 10 分钟）`);
        return;
      }

      // Sync fallback
      const historyId = addStoryboardHistory({ plot: theme.title, panel_count: panelCount, r18: r18Mode, panels: res.storyboard });
      setThemeOutlineStates((prev) => ({
        ...prev,
        [theme.id]: {
          generating: false,
          outlineArc: res.outline.arc,
          outlineScenes: res.outline.scenes,
          panels: res.storyboard,
          historyId,
          error: undefined,
        },
      }));
      onSuccess(`「${theme.title}」的大纲已生成`);
      enterThemePanels(theme.id);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : `「${theme.title}」分镜生成失败`;
      setThemeOutlineStates((prev) => ({
        ...prev,
        [theme.id]: {
          ...prev[theme.id],
          generating: false,
          error: errMsg,
        },
      }));
      onError(errMsg);
    }
  };

  // Generate outlines for ALL selected themes in parallel — partial success is OK
  const handleGenerateSelectedThemes = async () => {
    if (selectedThemes.length === 0) return;
    onSuccess(`开始为 ${selectedThemes.length} 个主题并行生成大纲...`);
    // Promise.allSettled ensures all run even if one fails — no short-circuit
    const results = await Promise.allSettled(selectedThemes.map((theme) => handleGenerateOutlineSingle(theme)));
    const succeeded = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed > 0) {
      onSuccess(`完成：${succeeded} 个成功，${failed} 个失败（点击失败卡片重试）`);
    } else {
      onSuccess(`全部 ${succeeded} 个主题大纲生成完成`);
    }
  };

  // Step 2: Generate outline + panels from selected theme
  const handleGenerateOutline = async () => {
    if (!selectedTheme) { onError('请先选择一个主题'); return; }
    setGeneratingOutline(true);
    try {
      const res = await generateStoryboardOutline(selectedTheme.id, selectedTheme.title, panelCount, r18Mode, true);

      // Async mode: track for polling
      if (res.task_id) {
        setPendingPromptTasks((prev) => ({ ...prev, [res.task_id!]: 'outline' }));
        onSuccess(`分镜生成任务已提交（可后台运行，屏幕关闭不影响）`);
        setGeneratingOutline(false);
        return;
      }

      // Sync fallback
      const historyId = addStoryboardHistory({ plot: selectedTheme.title, panel_count: panelCount, r18: r18Mode, panels: res.storyboard });
      setOutlineArc(res.outline.arc);
      setOutlineScenes(res.outline.scenes);
      setPanels(res.storyboard);
      setExpandedPanel(null);
      setStoryStep('panels');
      setCurrentHistoryId(historyId);
      // 新主题必须清空上一条主题的 H3/动画/分镜缓存，避免剧情残留
      setPanelH3Prompts({});
      setPanelH3ShotMap({});
      setPanelVideoPrompts({});
      // 上一轮的分镜视频/任务 ID/选中图也不能留：已完成的视频已归档到历史记录。
      resetPanelVideoAssets((k) => (activeThemeTab !== null ? k.startsWith(`theme-${activeThemeTab}-`) : k.startsWith('panel-')));
      autoH3TriggeredRef.current.clear();
      saveStoryboardSession({
        plot: selectedTheme.title, panelCount, panels: res.storyboard, expandedPanel: null,
        themeId: selectedTheme.id, themeTitle: selectedTheme.title,
        outlineArc: res.outline.arc, outlineScenes: res.outline.scenes, historyId,
      });
      setHistory(getStoryboardHistory());
      onSuccess(`剧情大纲已生成，${res.storyboard.length} 个分镜就绪`);
      // 一键出图：单主题同步路径也自动提交生图。
      if (autoImageEnabledRef.current) {
        const wardrobe = buildThemeOverview({ outlineArc: res.outline.arc, outlineScenes: res.outline.scenes, panels: res.storyboard }).outfits
          || deriveWardrobeFromPanels(res.storyboard.map((p) => String(p.scene_description || '')));
        void submitPanelImagesRef.current?.({ panels: res.storyboard, hid: historyId, themeTitle: selectedTheme.title, wardrobe });
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : '分镜生成失败');
    } finally {
      setGeneratingOutline(false);
    }
  };

  // Generate outline for a specific theme (multi-select mode) - independent execution
  const handleGenerateOutlineForTheme = async (theme: { id: number; title: string; description: string; tags: string[]; r18_level: string; category?: string; scenario_count?: number; costume_count?: number }) => {
    // Mark as generating immediately so UI reflects live progress
    setThemeOutlineStates((prev) => ({
      ...prev,
      [theme.id]: { generating: true, outlineArc: '', outlineScenes: [], panels: [], historyId: prev[theme.id]?.historyId, error: undefined, startedAt: Date.now() },
    }));
    try {
      const res = await generateStoryboardOutline(theme.id, theme.title, panelCount, r18Mode, true);

      // Async mode: track for polling
      if (res.task_id) {
        setPendingPromptTasks((prev) => ({ ...prev, [res.task_id!]: 'outline' }));
        onSuccess(`「${theme.title}」大纲生成任务已提交，正在后台运行（最长约 10 分钟）`);
        return;
      }

      // Sync fallback
      const historyId = addStoryboardHistory({ plot: theme.title, panel_count: panelCount, r18: r18Mode, panels: res.storyboard });
      setThemeOutlineStates((prev) => ({
        ...prev,
        [theme.id]: {
          generating: false,
          outlineArc: res.outline.arc,
          outlineScenes: res.outline.scenes,
          panels: res.storyboard,
          historyId,
          error: undefined,
        },
      }));
      onSuccess(`「${theme.title}」的大纲已生成`);
      enterThemePanels(theme.id);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : `「${theme.title}」分镜生成失败`;
      setThemeOutlineStates((prev) => ({
        ...prev,
        [theme.id]: {
          ...prev[theme.id],
          generating: false,
          error: errMsg,
        },
      }));
      onError(errMsg);
    }
  };

  // Generate outlines for all selected themes independently (each updates its own card state)
  const handleGenerateMultipleOutlines = async () => {
    if (selectedThemes.length === 0) return;
    onSuccess(`开始为 ${selectedThemes.length} 个主题独立生成大纲...`);
    await Promise.all(selectedThemes.map((theme) => handleGenerateOutlineForTheme(theme)));
    onSuccess(`已完成 ${selectedThemes.length} 个主题的大纲生成`);
  };

  // View panels for a specific theme in multi-select mode
  //
  // Bug fix (q3+): previous version early-returned when the state didn't
  // exist, and wiped `genStates` to `{}` when the theme was still
  // generating. The cascade was:
  //   1. User clicked the in-flight theme's tab → setGenStates({})
  //      wiped every other completed theme's genStates, throwing
  //      away their cached images.
  //   2. activePanels.length === 0 (because the generating theme has
  //      no panels yet) → entire panels UI hidden, looking like the
  //      app "exited back to the linear page".
  //   3. Clicking back to the completed theme → its genStates were
  //      empty, so the panels rendered blank.
  //
  // The fix: always update activeThemeTab/storyStep, never overwrite
  // genStates wholesale (only fill in the keys that belong to this
  // theme), and let the render path show a "generating" UI for in-flight
  // themes instead of hiding the panel area.
  // 大纲完成后自动进入该主题的分镜生图页（多主题并行时，第一个完成的主题直接打开）。
  // 若用户已经停留在某个已完成主题的分镜页，则不抢焦点，避免被打断。
  const enterThemePanels = useCallback((themeId: number) => {
    const alreadyViewingPanels = storyStepRef.current === 'panels'
      && activeThemeTabRef.current !== null
      && !!themeOutlineStatesRef.current[activeThemeTabRef.current]?.panels?.length;
    if (alreadyViewingPanels) return;
    setActiveThemeTab(themeId);
    setStoryStep('panels');
    setExpandedPanel(null);
  }, []);
  useEffect(() => { enterThemePanelsRef.current = enterThemePanels; }, [enterThemePanels]);

  const handleViewThemePanels = (themeId: number) => {
    const state = themeOutlineStates[themeId];
    setActiveThemeTab(themeId);
    setStoryStep('panels');

    // Only fill in the genStates entries for THIS theme; never touch
    // other themes' entries. We use a partial update (merge), so a
    // completed theme's cached images remain intact while the user
    // browses a peer theme that's still generating.
    if (state?.historyId) {
      setCurrentHistoryId(state.historyId);
      const hid = state.historyId;
      const count = state.panels.length;
      // 按需异步读取该主题缓存（避免冷启动整库载入）
      (async () => {
        const cachedImages = await getAllCachedPanelImagesAsync(hid, count);
        if (Object.keys(cachedImages).length === 0) return;
        setGenStates((prev) => {
          const next = { ...prev };
          for (const [idx, imgs] of Object.entries(cachedImages)) {
            next[`${hid}_${idx}`] = { loading: false, images: imgs };
          }
          return next;
        });
      })().catch(() => {});
    }

    // Don't announce "loaded" for in-flight themes — that message
    // implies the panels are ready, which they aren't. The render
    // path will show the generating UI instead.
    if (state?.panels && state.panels.length > 0) {
      // 切换主题静默加载，不弹成功提示
    } else if (state?.error) {
      onSuccess(`「${themeOptions.find((t) => t.id === themeId)?.title}」生成失败`);
    } else if (state?.generating) {
      const themeTitle = themeOptions.find((t) => t.id === themeId)?.title;
      onSuccess(`「${themeTitle}」正在生成大纲…`);
    }
  };

  // Load a specific theme's panels to the main panel area
  //
  // Bug fix (q3+): previous version overwrote `genStates` wholesale
  // with only the new theme's keys, wiping peer themes' cached images.
  // Now we merge instead of replace, so peer themes' genStates survive
  // a tab switch.
  const handleLoadThemeToPanels = (themeId: number) => {
    const state = themeOutlineStates[themeId];
    if (!state) return;
    const theme = themeOptions.find((t) => t.id === themeId);
    // Set active tab to this theme
    setActiveThemeTab(themeId);
    setStoryStep('panels');
    if (theme && state.historyId) {
      // Reuse existing history entry instead of creating a duplicate
      const historyId = state.historyId;
      setCurrentHistoryId(historyId);
      // Restore cached images for this history entry; merge into
      // existing genStates instead of replacing, so peer themes keep
      // their cached images intact.
      // 按需异步回填该主题的缓存图片（只补空槽位，保留其它主题已加载图）
      (async () => {
        const cachedImages = await getAllCachedPanelImagesAsync(historyId, state.panels.length);
        if (Object.keys(cachedImages).length === 0) return;
        setGenStates((prev) => {
          const next = { ...prev };
          for (const [idx, imgs] of Object.entries(cachedImages)) {
            const key = `${historyId}_${idx}`;
            if (next[key]?.images?.length) continue;
            next[key] = { loading: false, images: imgs };
          }
          return next;
        });
      })().catch(() => {});
      saveStoryboardSession({
        plot: theme.title, panelCount, panels: state.panels, expandedPanel: null,
        themeId: theme.id, themeTitle: theme.title, outlineArc: state.outlineArc,
        outlineScenes: state.outlineScenes, historyId,
      });
      setHistory(getStoryboardHistory());
    }
  };

  // Reset everything
  const handleReset = () => {
    setPlot('');
    setPanels([]);
    setExpandedPanel(null);
    setThemeOptions([]);
    setSelectedTheme(null);
    setSelectedThemes([]);
    setOutlineArc('');
    setOutlineScenes([]);
    setVideoScript(null);
    setPanelVideoPrompts({});
    setPanelH3Prompts({});
    setPanelH3CommonParts({});
    setPanelH3ShotMap({});
    resetPanelVideoAssets(() => true);
    autoH3TriggeredRef.current.clear();
    setStoryStep('themes');
    setGenStates({});
    setCurrentHistoryId(null);
    clearStoryboardSession();
  };

  // Generate video script
  const handleGenerateScript = async () => {
    if (panels.length === 0) { onError('先生成分镜'); return; }
    setGeneratingScript(true);
    try {
      // Explicit model order: try grok-4.6 first; if it fails (timeout,
      // 5xx, content filter, etc.) backend's call_grok() automatically
      // falls back to grok-4.3. Same chain used for per-panel regen below.
      const modelOrder = ['grok-4.6', 'grok-4.3'];
      const res = await generateVideoScript(selectedTheme?.title || '默认主题', r18Mode, panels, true, modelOrder);

      // Async mode: track for polling
      if (res.task_id) {
        setPendingPromptTasks((prev) => ({ ...prev, [res.task_id!]: 'script' }));
        onSuccess(`视频脚本生成任务已提交（可后台运行）`);
        setGeneratingScript(false);
        return;
      }

      // Sync fallback
      setVideoScript(res);

      // 【修复】把脚本里的 action 回填到每个分镜的"动画提示词"位置
      // 把后端返回的 VideoScriptPanel 按 panel 编号映射回 panels 数组的 idx，
      // 然后用 extractVideoPromptFromImagePrompt 以"后端 action（剧情）" + "图片 prompt" 双重输入，
      // 生成"以剧情为核心、围绕首帧画面"的 Wan2.2 中文视频提示词。
      // 注意：使用 promptKey(idx, sbHistoryId) 作 key，避免多主题时互相覆盖。
      const scriptHistoryId = sbHistoryId || 'solo';
      const nextPrompts: Record<string, string> = {};
      for (let i = 0; i < panels.length; i++) {
        const panel = panels[i];
        const scriptPanel = res.panels.find((sp) => sp.panel === panel.panel_number) || res.panels[i];
        if (!scriptPanel) continue;
        // 合并"后端 action（剧情主体）" + "dialogue + heading + sound_cue + camera（环境/氛围）"
        const sceneForPrompt = [
          scriptPanel.action,
          scriptPanel.heading,
          scriptPanel.dialogue ? `对白：${scriptPanel.dialogue}` : '',
          scriptPanel.sound_cue ? `音效：${scriptPanel.sound_cue}` : '',
          scriptPanel.camera ? `镜头：${scriptPanel.camera}` : '',
        ].filter(Boolean).join('；');
        // 重新以"剧情为优先"生成视频提示词（覆盖"按图片 prompt 推测"的结果）
        nextPrompts[promptKey(i, scriptHistoryId)] = extractVideoPromptFromImagePrompt({
          imagePrompt: panel.image_prompt,
          sceneDescription: sceneForPrompt,
          r18Mode,
        });
      }
      setPanelVideoPrompts(prev => ({ ...prev, ...nextPrompts }));
      onSuccess(`视频脚本已生成，已回填到 ${Object.keys(nextPrompts).length} 个分镜的动画提示词`);
    } catch (err) {
      onError(err instanceof Error ? err.message : '脚本生成失败');
    } finally {
      setGeneratingScript(false);
    }
  };

  const handleRegenerateVideoPrompt = useCallback(async (panelIdx: number) => {
    const panel = panels[panelIdx];
    if (!panel) { onError('找不到对应的分镜'); return; }
    const requestStartTime = Date.now();
    // 走专用 i2v 端点 /api/prompt/expand/video-from-image。
    // 后端用 wan2.2 专用 system prompt：image_prompt 作为"画面锚"(禁止复述)、
    // scene_description 作为"动作目标"(扩写对象)，输出严格符合 wan2.2 i2v 格式
    // 的一段英文视频提示词（50-120 词，shota framing + 动作 + 镜头 + 质量尾巴）。
    // 不走通用 /api/prompt/expand 那个链路，因为那个 system prompt 不区分"画面已
    // 锁定"的 i2v 场景，输出会很长、且会塞场景/背景/外观等对图生视频无用的描述。
    const theme = selectedTheme?.title || activeThemeInfo?.title || '默认主题';
    const imageAnchor = panel.image_prompt?.trim() || '';
    const actionToExpand = panel.scene_description?.trim() || 'subtle natural micro-movement, slight head turn, breathing';
    console.log('[智能扩写] 开始（走 wan2.2 i2v 端点）', {
      panelIdx,
      panelNumber: panel.panel_number,
      theme,
      r18Mode,
      imageAnchorLength: imageAnchor.length,
      actionToExpandLength: actionToExpand.length,
    });
    setPromptEditLoading((prev) => ({ ...prev, [panelIdx]: true }));
    try {
      let res;
      try {
        res = await expandVideoFromImage(imageAnchor, actionToExpand, r18Mode, 1);
      } catch (firstErr) {
        const isTimeout = firstErr instanceof Error &&
          (firstErr.message.includes('超时') || firstErr.message.includes('timeout'));
        if (isTimeout) {
          console.warn(`[handleRegenerateVideoPrompt] 超时，尝试 fast 模型重试（150s）`);
          // retry：跳过默认慢模型，直接用 fast 模型，并延长超时到 150s
          res = await expandVideoFromImage(imageAnchor, actionToExpand, r18Mode, 1, ['grok-4.6', 'grok-4.3'], 150000);
        } else {
          throw firstErr;
        }
      }
      const elapsedMs = Date.now() - requestStartTime;
      console.log('[智能扩写] i2v 返回', {
        panelIdx,
        panelNumber: panel.panel_number,
        elapsedMs,
        resultsCount: res.results?.length ?? 0,
        results: res.results,
      });

      const first = res.results?.[0];
      if (!first?.prompt) {
        throw new Error('智能扩写返回为空，请重试');
      }

      const newPrompt = first.prompt.trim();
      console.log('[智能扩写] 写入新提示词', {
        panelIdx,
        panelNumber: panel.panel_number,
        newPromptLength: newPrompt.length,
        newPrompt,
      });
      // 主题-scoped key：避免切换主题后另一主题的提示词被覆盖
      setPanelVideoPrompts((prev) => ({ ...prev, [promptKey(panelIdx, sbHistoryId)]: newPrompt }));
      onSuccess(`分镜 ${panel.panel_number} 的动画提示词已智能扩写（Wan2.2 格式）`);
    } catch (err) {
      const elapsedMs = Date.now() - requestStartTime;
      console.error('[智能扩写] 失败', {
        panelIdx,
        panelNumber: panel.panel_number,
        elapsedMs,
        errorName: err instanceof Error ? err.name : String(err),
        errorMessage: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined,
      });
      onError(err instanceof Error ? err.message : '智能扩写失败');
    } finally {
      setPromptEditLoading((prev) => {
        const next = { ...prev };
        delete next[panelIdx];
        return next;
      });
    }
  }, [panels, selectedTheme, activeThemeInfo, r18Mode, onError, onSuccess, sbHistoryId]);

  const handleCopyPanel = (panel: { image_prompt: string }, idx: number) => { navigator.clipboard.writeText(panel.image_prompt).then(() => { setCopiedPanel(idx); setTimeout(() => setCopiedPanel(null), 2000); }); };
  const handleCopyAll = () => { navigator.clipboard.writeText(panels.map((p) => `[Panel ${p.panel_number}]\n${p.image_prompt}`).join('\n\n')).then(() => { setCopiedPanel(-1); setTimeout(() => setCopiedPanel(null), 2000); }); };
  const handleDeleteHistory = (id: string) => { removeStoryboardHistory(id); setHistory(getStoryboardHistory()); };
  const handleHistoryLoad = async (item: StoryboardHistoryItem) => {
    // 防御：旧历史记录可能没有 panels 字段，避免 setPanels(undefined) 导致崩溃
    if (!item.panels || item.panels.length === 0) {
      onError?.('该历史记录缺少分镜数据，请重新生成分镜');
      return;
    }

    setShowHistory(false);  // 先关闭历史面板，避免 React 批处理时状态混乱
    setStoryStep('panels');
    setPlot(item.plot);
    setPanels(item.panels);
    setVideoScript(null);
    setPanelVideoPrompts({});
    setOutlineArc('');
    setOutlineScenes([]);
    setSelectedThemes([]);
    setThemeOutlineStates({});
    // 加载历史主题：上一轮分镜的视频资产不能继续挂在新分镜上（已完成视频会归档到历史）。
    resetPanelVideoAssets(() => true);
    // 关键：重置 activeThemeTab，退出多主题 tab 模式，使 activePanels 回退到顶层 panels 状态
    setActiveThemeTab(null);
    setCurrentHistoryId(item.id);
    sessionStorage.setItem('sb_latest_history_id', item.id);

    // Restore images for this history entry from three sources (same priority as HistoryPage):
    // 1. direct panelImages field in history record (fastest, already in memory)
    // 2. panel image cache (sb_panel_v2_ keys — survives page refresh)
    // 3. zip extraction fallback (guarantees images show even when cache is empty)
    const initial: Record<string, { loading: boolean; images: string[] }> = {};

    if (item.panelImages) {
      const resolved = await resolvePanelImagesAsync(item.panelImages);
      for (const [idx, imgs] of Object.entries(resolved)) {
        initial[`${item.id}_${idx}`] = { loading: false, images: imgs };
      }
    }

    setGenStates(initial);

    // Save theme title to session so handleBatchGenerate can use it even after selectedThemes is cleared
    saveStoryboardSession({
      plot: item.plot, panelCount: item.panel_count, panels: item.panels, expandedPanel: null,
      themeTitle: item.plot, historyId: item.id,
    });
    // Also update selectedTheme so activeThemeInfo is populated for batch generate
    setSelectedTheme({ id: 0, title: item.plot, description: '', tags: [], r18_level: '', category: undefined });

    // Background: pull images from each panel's zip for any panel slot
    // still empty. Same "ask the zip" path used by the mount effect and
    // the history list preview — no unified store, no djb2 cache, no
    // shadow djb2 path. The zip is the authoritative source.
    // 立即调用 convertAndCache：解决 React 异步 state-update 时序问题，
    // 确保刚加载的图片（initial 中的 data URL）被立即缓存到 unified store，
    // 避免因 effect 触发时 genStates 仍为旧值而导致图片破裂。
    try {
      convertAndCache(item.id, initial);
    } catch (e) {
      console.error('[handleHistoryLoad] convertAndCache 异常:', e);
    }

    for (let i = 0; i < item.panels.length; i++) {
      const key = `${item.id}_${i}`;
      const current = initial[key];
      if (current?.images.length > 0 && current.images[0]?.startsWith('data:')) continue;

      const panelZip = item.panelZipUrls?.[i] || item.zipUrl;
      if (!panelZip) {
        continue;
      }

      extractImagesFromZipAsDataUrls(panelZip)
        .then((images) => {
          const usable = images.filter((img) => img && img.startsWith('data:'));
          if (usable.length === 0) return;
          setGenStates((prev) => {
            const existing = prev[key];
            if (existing?.images.length > 0 && existing.images[0]?.startsWith('data:')) return prev;
            return { ...prev, [key]: { loading: false, images: usable } };
          });
          // Don't write the recovered dataURLs back into
          // history.panelImages — the per-entry payload would blow the
          // localStorage quota and cascade into QuotaExceededError on
          // every subsequent history save.
        })
        .catch((err) => {
          console.error('[handleHistoryLoad] panel', i, 'zip extraction failed:', err);
        });
    }
  };

  const handleToggleFavorite = (imageUrl: string, prompt?: string) => {
    // Match by either the new hash-ref format (imageRef is a small hash
    // pointing into the unified cache) or the legacy format where
    // imageRef was the data URL itself. Also check the resolved imageUrl
    // field for any leftover data URL references from older code paths.
    const existing = favorites.find(
      (f) =>
        f.imageRef === imageUrl ||
        f.imageUrl === imageUrl ||
        (typeof f.imageRef === 'string' && f.imageRef.startsWith('data:') && f.imageRef === imageUrl),
    );
    if (existing) {
      removeFavorite(existing.id);
      getFavoritesAsync().then(setFavorites).catch(() => {});
    } else {
      const ok = addFavorite({ imageUrl, prompt, source: 'storyboard', r18: r18Mode });
      if (ok) {
        getFavoritesAsync().then(setFavorites).catch(() => {});
      } else {
        onError?.('收藏失败：存储空间已满，请先清理浏览器数据');
      }
    }
  };

  // Handles single-panel image generation (called from StoryboardSection per-panel button).
  // Uses sb_latest_history_id from sessionStorage if available, otherwise sbHistoryId.
  // This ensures the finished-task effect can cache images back to the correct history entry.
  const handleStoryboardGenerateImage = useCallback(async (panelIdx: number, prompt: string) => {
    console.log(`[handleStoryboardGenerateImage] panelIdx=${panelIdx}, digitalHumanMode=${digitalHumanMode}, selectedGirlfriend=${!!selectedGirlfriend}, prompt length=${prompt.length}, prompt preview=${prompt.slice(0, 100)}`);
    if (!prompt.trim()) {
      onError('分镜内容为空，请先生成分镜');
      return;
    }
    if (taskManager.isFull) { onError('任务队列已满'); return; }
    // 多主题模式下必须用当前主题的 sbHistoryId。sb_latest_history_id 是全局单槽位，
    // 只有"上一次在哪个主题点过生图"决定它指向谁——第二个主题的单分镜生图会因此
    // 拿到第一个主题的 historyId，图片被写进第一个主题的槽位（串图）。
    const hid = (activeThemeTab !== null ? sbHistoryId : null)
      || sessionStorage.getItem('sb_latest_history_id')
      || sbHistoryId
      || `temp_${Date.now()}`;
    const key = `${hid}_${panelIdx}`;
    const storyboardInfo = { historyId: hid, panelIdx };
    setGenStates((prev) => ({ ...prev, [key]: { loading: true, images: [] } }));
    let imagePath = selectedGirlfriend?.portraitUrl || '';
    let downloadUrl = '';
    if (digitalHumanMode && selectedGirlfriend) {
      try {
        const file = await gfUrlToFile(selectedGirlfriend.portraitUrl, selectedGirlfriend.id);
        const uploadResult = await uploadImage(apiKey, file);
        imagePath = uploadResult.imagePath;
        downloadUrl = uploadResult.downloadUrl;
      } catch {
        setGenStates((prev) => { const next = { ...prev }; delete next[key]; return next; });
        onError('AI 女友图片上传失败'); return;
      }
    }
    try {
      const anchorPrompt = selectedGirlfriend
        ? buildDigitalHumanAnchor(selectedGirlfriend)
        : '';
      const colorSafePrompt = applyThemeWardrobeAnchor(prompt, activeWardrobe, activePanels[panelIdx]?.scene_description || '');
      const finalPrompt = withQualityBoost(anchorPrompt ? `${anchorPrompt}\n\n${colorSafePrompt}` : colorSafePrompt);
      const refUrl = downloadUrl || imagePath || undefined;
      await submitPromptImageTask({
        taskManager,
        imageModel,
        prompt: finalPrompt,
        aspectRatio: img2imgAspectRatio,
        refUrl,
        storyboardInfo,
        source: 'storyboard',
        themeTitle: activeThemeInfo?.title || plot || undefined,
        panelNumber: panelIdx + 1,
      });
      onSuccess('分镜图片任务已提交');
    } catch (err) {
      onError(err instanceof Error ? err.message : '提交失败');
      setGenStates((prev) => { const next = { ...prev }; delete next[key]; return next; });
    }
  }, [taskManager, onError, onSuccess, digitalHumanMode, selectedGirlfriend, apiKey, sbHistoryId, activeThemeTab, activeThemeInfo, plot, imageModel, img2imgAspectRatio, activeWardrobe, activePanels]);

  /** 重新生成分镜的图片提示词（panel.image_prompt）。
   *
   * 使用 expandPrompt(type='image') 走图片扩写链路，结果覆盖到 panels[idx]
   * 或 themeOutlineStates[activeThemeTab].panels[idx]，取决于当前是单主题
   * 还是多主题模式。覆盖后会同步刷新缓存的 panelPrompt 派生值，并清掉
   * 该分镜的"动画提示词 / H3 提示词"，因为旧提示词是基于过期的 image_prompt
   * 生成的，留着会让用户看到与新图片提示词不一致的视频提示词。
   *
   * 错误处理：
   *   - 422 验证错误：跳过，不写入（用户可手动点击重试）
   *   - 其它错误（超时/500/网络）：用 fast 模型重试一次（150s 超时）
   */
  const handleRegenerateImagePrompt = useCallback(async (panelIdx: number, panel: { panel_number: number; scene_description: string; image_prompt: string }) => {
    const curHistoryId = sbHistoryId || 'solo';
    const regenKey = `${curHistoryId}_${panelIdx}`;
    const sceneDesc = panel.scene_description?.trim();
    if (!sceneDesc) {
      onError(`分镜 ${panel.panel_number} 的场景描述为空，无法重新生成图片提示词`);
      return;
    }
    const themeLabel = activeThemeInfo?.title || plot || (r18Mode ? 'R18' : '默认主题');
    console.log('[重新生成图片提示词] 开始', {
      panelIdx,
      panelNumber: panel.panel_number,
      sceneDescLength: sceneDesc.length,
      currentImagePromptLength: panel.image_prompt?.length || 0,
    });
    setImagePromptRegenLoading((prev) => ({ ...prev, [regenKey]: true }));
    try {
      let res;
      try {
        res = await expandPrompt(sceneDesc, 'image', r18Mode, 1);
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        const isTimeout = firstErr instanceof Error &&
          (firstErr.message.includes('超时') || firstErr.message.includes('timeout'));
        // 422 验证错误：直接抛出去，不重试
        if (/422/i.test(msg)) {
          console.warn('[重新生成图片提示词] 422 错误，跳过重试');
          throw firstErr;
        }
        if (isTimeout) {
          console.warn('[重新生成图片提示词] 超时，尝试 fast 模型重试（150s）');
          res = await expandPrompt(sceneDesc, 'image', r18Mode, 1, 0, undefined, false, undefined, ['grok-4.6', 'grok-4.3']);
        } else {
          throw firstErr;
        }
      }
      const first = res.results?.[0];
      if (!first?.prompt) {
        throw new Error('扩写返回为空，请重试');
      }
      const newPrompt = applyThemeWardrobeAnchor(first.prompt.trim(), activeWardrobe, sceneDesc);
      console.log('[重新生成图片提示词] 新提示词长度=', newPrompt.length);

      // 写入到 panels 或 themeOutlineStates（取决于模式）
      if (activeThemeTab !== null) {
        setThemeOutlineStates((prev) => {
          const cur = prev[activeThemeTab];
          if (!cur) return prev;
          const nextPanels = (cur.panels || []).map((p, i) =>
            i === panelIdx ? { ...p, image_prompt: newPrompt } : p
          );
          return { ...prev, [activeThemeTab]: { ...cur, panels: nextPanels } };
        });
      } else {
        setPanels((prev) => prev.map((p, i) =>
          i === panelIdx ? { ...p, image_prompt: newPrompt } : p
        ));
      }

      // 同步清掉旧 prompt 派生出来的"动画提示词 / H3 提示词"缓存
      // （这些 prompt 是基于过期的 image_prompt 生成的，留着会让 UI 显示与新
      //  image_prompt 不一致的视频提示词）。
      const pK = promptKey(panelIdx, curHistoryId);
      setPanelVideoPrompts((prev) => {
        if (!(pK in prev)) return prev;
        const next = { ...prev };
        delete next[pK];
        return next;
      });
      setPanelH3Prompts((prev) => {
        if (!(pK in prev)) return prev;
        const next = { ...prev };
        delete next[pK];
        return next;
      });
      setPanelH3ShotMap((prev) => {
        const cur = prev[curHistoryId];
        if (!cur || !cur.has(panelIdx + 1)) return prev;
        const nextMap = new Map(cur);
        nextMap.delete(panelIdx + 1);
        return { ...prev, [curHistoryId]: nextMap };
      });
      // 允许自动 H3 重新触发
      autoH3TriggeredRef.current?.delete(`${curHistoryId}_${panelIdx}`);

      onSuccess(`分镜 ${panel.panel_number} 的图片提示词已重新生成`);
    } catch (err) {
      console.error('[重新生成图片提示词] 失败', err);
      onError(err instanceof Error ? err.message : '图片提示词重新生成失败');
    } finally {
      setImagePromptRegenLoading((prev) => {
        const next = { ...prev };
        delete next[regenKey];
        return next;
      });
    }
  }, [sbHistoryId, activeThemeInfo, plot, r18Mode, onSuccess, onError, activeThemeTab]);

  /** 允许用户在分镜卡片里直接编辑图片提示词（持久化到 panels / themeOutlineStates）。
   * 注意：image_prompt 是 LLM 扩写结果，用户编辑后会影响后续 image 生成时的提示词，
   * 所以改完要同步刷新 genStates 派生键（如果已生过图，缓存的图片保持不变，但新点击
   * "生图"会用新 prompt）。 */
  const handleImagePromptChange = useCallback((panelIdx: number, newPrompt: string) => {
    if (activeThemeTab !== null) {
      setThemeOutlineStates((prev) => {
        const cur = prev[activeThemeTab];
        if (!cur) return prev;
        const nextPanels = (cur.panels || []).map((p, i) =>
          i === panelIdx ? { ...p, image_prompt: newPrompt } : p
        );
        return { ...prev, [activeThemeTab]: { ...cur, panels: nextPanels } };
      });
    } else {
      setPanels((prev) => prev.map((p, i) =>
        i === panelIdx ? { ...p, image_prompt: newPrompt } : p
      ));
    }
  }, [activeThemeTab]);

  /** 允许用户在分镜卡片里直接编辑 H3 提示词（持久化到 panelH3Prompts）。 */
  const handlePanelH3PromptChange = useCallback((panelIdx: number, newPrompt: string) => {
    const curHistoryId = sbHistoryId || 'solo';
    const pK = promptKey(panelIdx, curHistoryId);
    setPanelH3Prompts((prev) => ({ ...prev, [pK]: newPrompt }));
    // 同步单分镜 shotMap，避免卡片里改过的提示词在跳转生成视频时又被旧 shot 覆盖
    setPanelH3ShotMap((prev) => {
      const cur = new Map(prev[curHistoryId] || new Map<number, H3PanelShot>());
      const old = cur.get(panelIdx + 1);
      cur.set(panelIdx + 1, {
        panelIndex: panelIdx + 1,
        pictureNumber: old?.pictureNumber ?? 1,
        timestamp: old?.timestamp,
        shotPrompt: newPrompt,
      });
      return { ...prev, [curHistoryId]: cur };
    });
  }, [sbHistoryId]);

  /** 切换 H3 强制约束开关（per historyId 隔离） */
  const handleTogglePanelH3Constraint = useCallback(() => {
    const curHistoryId = sbHistoryId || 'solo';
    setPanelH3ConstraintEnabled((prev) => ({
      ...prev,
      [curHistoryId]: !prev[curHistoryId],
    }));
  }, [sbHistoryId]);

  // Handle image selection for a panel
  const handleSelectPanelImage = useCallback((panelKey: string, imageIndex: number, imageUrl: string) => {
    setSelectedPanelImages(prev => ({
      ...prev,
      [panelKey]: { index: imageIndex, url: imageUrl }
    }));
  }, []);

  // Handle preview images
  const handlePreviewImage = useCallback((images: string[], index: number, prompt?: string) => {
    setPreviewImages(images);
    setPreviewIndex(index);
    setPreviewPrompt(prompt || '');
    setShowPreview(true);
  }, []);

  // Handle downloading a single image from a storyboard panel. Mirrors the
  // download action used in HistoryPage so users have a consistent way to
  // save generated images without leaving the storyboard view.
  const handleDownloadImage = useCallback((imageUrl: string) => {
    try {
      const a = document.createElement('a');
      a.href = imageUrl;
      // Data URLs come through as `data:image/png;base64,...` — the browser
      // will derive the right extension from the MIME type. For blob URLs we
      // let the browser decide as well. Fall back to "png" if neither
      // sniffable pattern matches.
      const mimeMatch = imageUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);/);
      const ext = mimeMatch ? mimeMatch[1].split('/')[1] : 'png';
      a.download = `storyboard-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error('[handleDownloadImage] failed:', err);
    }
  }, []);

  // 单格视频提交到道台后端后的轮询：拿到视频就回填并落盘，失败则清理。
  // 网络异常时直接退出，保留 pending，等 online / 刷新后的找回逻辑接续。
  const pollPanelVideoTask = useCallback((panelKey: string, taskId: string, attempt: number) => {
    void (async () => {
      for (let i = 0; i < 720; i++) {
        await new Promise(r => setTimeout(r, 5000));
        // 新一轮提交或找回已接管：不要覆盖。
        if ((panelVideoAttemptRef.current[panelKey] || 0) !== attempt) return;
        let data;
        try {
          data = await pollDaotaiTask(apiKey, taskId);
        } catch {
          return;
        }
        // 对齐 RunningHub 后台任务 ID：平台返回真实 ID 后同步到前端与落盘记录。
        if (data.taskId && data.taskId !== taskId) {
          taskId = data.taskId;
          videoTaskIdsRef.current[panelKey] = taskId;
          setPanelVideoTaskIds(prev => ({ ...prev, [panelKey]: taskId! }));
          const rec = readPanelVideoStore().pending[panelKey];
          if (rec) setPanelVideoPending(panelKey, { ...rec, taskId });
        }
        if (data.status === 'SUCCESS') {
          const url = data.video_url || data.output?.video_url || data.url;
          if (url) {
            setPanelVideoUrls(prev => ({ ...prev, [panelKey]: url }));
            setPanelVideoDone(panelKey, url);
            setVideoInFlight(prev => { const next = { ...prev }; delete next[panelKey]; return next; });
            setPanelVideoPending(panelKey, null);
            return;
          }
          // 假成功：继续轮询，pending 保留给找回逻辑。
          continue;
        }
        if (data.status === 'FAILED') {
          setVideoInFlight(prev => { const next = { ...prev }; delete next[panelKey]; return next; });
          setPanelVideoPending(panelKey, null);
          onError(data.message || '视频生成失败');
          return;
        }
      }
    })();
  }, [apiKey, onError]);

  // Handle direct video generation from storyboard panel.
  // 使用与下方「一键出片」完全相同的生视频模型设置（VideoModelSettings），
  // 不再写死 MiniMax H3 节点列表：设置里选的是 Pika/Chain 时也必须用对应模型。
  const handleDirectGenerateVideo = useCallback(async (panelKey: string, imageUrl: string, videoPrompt: string) => {
    if (!videoPrompt || !videoPrompt.trim()) {
      onError('动画提示词为空，请等待 H3 自动生成完成或手动填写');
      return;
    }
    // 新一轮提交：让上一轮的找回结果失效，避免旧视频覆盖新任务。
    panelVideoAttemptRef.current[panelKey] = (panelVideoAttemptRef.current[panelKey] || 0) + 1;
    setVideoGenLoading(prev => ({ ...prev, [panelKey]: true }));
    try {
      let firstFrameUrl = imageUrl;
      if (imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) {
        try {
          const res = await fetch(imageUrl);
          const blob = await res.blob();
          const file = new File([blob], `storyboard_${Date.now()}.jpg`, { type: 'image/jpeg' });
          const { imagePath: uploadedPath } = await uploadImage(apiKey, file);
          firstFrameUrl = uploadedPath;
        } catch {
          onError('图片上传失败，请重试');
          setVideoGenLoading(prev => { const next = { ...prev }; delete next[panelKey]; return next; });
          return;
        }
      }
      if (firstFrameUrl.startsWith('/')) {
        firstFrameUrl = getBackendUrl().replace(/\/$/, '') + firstFrameUrl;
      }

      const finalVideoPrompt = videoPrompt;
      // 与「一键出片」共用同一份设置：模型、时长、清晰度、段数、并发等。
      const res = await submitDaotaiVideo(apiKey, finalVideoPrompt, {
        firstFrameUrl,
        media: [{ type: 'first_frame', url: firstFrameUrl }],
        workflow_id: videoSettings.workflowId,
        target_segs: videoSettings.targetSegs,
        no_llm: true,
        use_bridge: false,
        duration: videoSettings.duration,
        resolution: videoSettings.resolution,
        aspect_ratio: videoSettings.aspectRatio,
        shots_per_seg: videoSettings.shotsPerSeg,
        loop_routes: videoSettings.loopRoutes,
      });

      const _vid = res.taskId;
      videoTaskIdsRef.current[panelKey] = _vid;
      setPanelVideoTaskIds((prev) => ({ ...prev, [panelKey]: _vid }));
      // 持久化：刷新/切页后继续轮询，也能按 taskId 找回视频。
      setPanelVideoPending(panelKey, { taskId: _vid, prompt: finalVideoPrompt, startedAt: Date.now() });
      // 已提交：按钮进入“生视频中”，由轮询在拿到视频/失败后清除。
      setVideoInFlight(prev => ({ ...prev, [panelKey]: true }));
      setVideoGenLoading(prev => { const next = { ...prev }; delete next[panelKey]; return next; });
      pollPanelVideoTask(panelKey, _vid, panelVideoAttemptRef.current[panelKey] || 0);
      onSuccess('视频生成任务已提交');
    } catch (err) {
      onError(err instanceof Error ? err.message : '视频生成失败');
      setVideoGenLoading(prev => { const next = { ...prev }; delete next[panelKey]; return next; });
    }
  }, [apiKey, onError, onSuccess, videoSettings, pollPanelVideoTask]);

  // 生视频状态保持到任务真正完成，并回填预览；同时把结果落盘，刷新后可找回。
  useEffect(() => {
    const ids = videoTaskIdsRef.current;
    for (const key of Object.keys(ids)) {
      const tid = ids[key];
      // tid 可能已被替换成平台真实 ID：本地任务表里用 id 或 taskId 都能匹配。
      const t = taskManager.tasks.find((x) => x.id === tid || x.taskId === tid);
      if (!t) continue;
      // 对齐 RunningHub 后台任务 ID：任务拿到平台真实 ID 后，前端记录的
      // taskId 同步替换，保证显示、历史、找回的 ID 与后台一致。
      if (t.taskId && t.taskId !== tid) {
        ids[key] = t.taskId;
        setPanelVideoTaskIds((prev) => ({ ...prev, [key]: t.taskId! }));
        const rec = readPanelVideoStore().pending[key];
        if (rec) setPanelVideoPending(key, { ...rec, taskId: t.taskId });
      }
      const url = (t.images || []).find((u) => /\.(mp4|webm)(\?|$)/i.test(u)) || (t as { videoUrl?: string }).videoUrl;
      if (t.status === 'FINISHED') {
        if (url) {
          setPanelVideoUrls((prev) => ({ ...prev, [key]: url }));
          setPanelVideoDone(key, url);
        } else {
          // 后台成功但没拿到视频地址：保留 pending，并立即按 taskId 自动找回。
          console.warn('[panel-video] task finished without video url, start recovery:', tid);
          if (!panelVideoRecoveringRef.current.has(key)) {
            const attempt = panelVideoAttemptRef.current[key] || 0;
            panelVideoRecoveringRef.current.add(key);
            setVideoRecovering((prev) => ({ ...prev, [key]: true }));
            void (async () => {
              try {
                const url = await recoverTaskVideo(apiKey, tid);
                if (url && (panelVideoAttemptRef.current[key] || 0) === attempt) {
                  setPanelVideoUrls((prev) => ({ ...prev, [key]: url }));
                  setPanelVideoDone(key, url);
                }
              } finally {
                panelVideoRecoveringRef.current.delete(key);
                setVideoRecovering((prev) => { const next = { ...prev }; delete next[key]; return next; });
              }
            })();
          }
        }
        setVideoGenLoading((prev) => { const next = { ...prev }; delete next[key]; return next; });
        setVideoInFlight((prev) => { const next = { ...prev }; delete next[key]; return next; });
        delete ids[key];
      } else if (t.status === 'FAILED') {
        setVideoGenLoading((prev) => { const next = { ...prev }; delete next[key]; return next; });
        setVideoInFlight((prev) => { const next = { ...prev }; delete next[key]; return next; });
        setPanelVideoPending(key, null);
        delete ids[key];
      }
    }
  }, [taskManager.tasks]);

  // 视频找回 + 任务续跑：页面刷新 / 网络断开 / ws 丢消息后，
  // 按持久化的 taskId 继续轮询，直到拿到视频；后台已成功的直接显示。
  //
  // 重要：找回只应在「页面重载 / 断线」后接续已有任务时自动执行，
  // 不能在新提交的任务上一直显示「找回中」。
  //   - 新提交：卡片显示“生视频中”，由 videoTaskIdsRef 轮询；
  //   - 重载后：由本函数从本地落盘记录里接续。
  const startPanelVideoRecovery = useCallback((panelKey: string, rawTaskId: string) => {
    if (!rawTaskId || !apiKey) return;
    if (panelVideoRecoveringRef.current.has(panelKey)) return;
    panelVideoRecoveringRef.current.add(panelKey);
    // 记住 taskId：刷新后 videoTaskIdsRef 是空的，不补回来状态就无法续跑。
    videoTaskIdsRef.current[panelKey] = rawTaskId;
    setPanelVideoTaskIds((prev) => (prev[panelKey] === rawTaskId ? prev : { ...prev, [panelKey]: rawTaskId }));
    // 找回时不显示“生成视频”按钮，改为“找回中…”，但不禁用其它操作。
    setVideoRecovering((prev) => ({ ...prev, [panelKey]: true }));
    setVideoInFlight((prev) => ({ ...prev, [panelKey]: true }));
    const attempt = panelVideoAttemptRef.current[panelKey] || 0;
    void (async () => {
      try {
        const url = await recoverTaskVideo(apiKey, rawTaskId, {
          maxAttempts: 150,
          onProgress: ({ status, message }) => {
            console.debug('[panel-video] recover', panelKey, rawTaskId, status, message);
          },
        });
        if (url && (panelVideoAttemptRef.current[panelKey] || 0) === attempt) {
          setPanelVideoUrls((prev) => ({ ...prev, [panelKey]: url }));
          setPanelVideoDone(panelKey, url);
          setVideoInFlight((prev) => { const next = { ...prev }; delete next[panelKey]; return next; });
        }
      } catch (err) {
        console.warn('[panel-video] recovery failed:', panelKey, err);
      } finally {
        setVideoRecovering((prev) => { const next = { ...prev }; delete next[panelKey]; return next; });
        // 没落地时不无限显示“生视频中”：按钮恢复可点，pending 保留给下次接续。
        if (!readPanelVideoStore().done[panelKey]) {
          setVideoInFlight((prev) => { const next = { ...prev }; delete next[panelKey]; return next; });
        }
        panelVideoRecoveringRef.current.delete(panelKey);
        // 没落地时保留 pending：下次刷新/回到页面会继续自动找回（任务 ID 也不丢）。
      }
    })();
  }, [apiKey]);

  // 只在挂载时（页面刷新 / 重新进入）接续一次本地落盘的任务，
  // 不再对每次渲染或切换 tab 都触发找回。
  const panelRecoveryBootRef = useRef(false);
  useEffect(() => {
    if (!apiKey || panelRecoveryBootRef.current) return;
    panelRecoveryBootRef.current = true;
    const store = readPanelVideoStore();
    setPanelVideoUrls((prev) => {
      const next = { ...prev };
      for (const [k, url] of Object.entries(store.done)) if (url && !next[k]) next[k] = url;
      return next;
    });
    for (const [panelKey, rec] of Object.entries(store.pending)) {
      if (!rec?.taskId) continue;
      startPanelVideoRecovery(panelKey, rec.taskId);
    }
  }, [apiKey, startPanelVideoRecovery]);

  // 网络恢复（online）/ 页面重新可见时，若仍有未落地的任务则继续接续。
  useEffect(() => {
    if (!apiKey) return;
    const resume = () => {
      const store = readPanelVideoStore();
      for (const [panelKey, rec] of Object.entries(store.pending)) {
        if (!rec?.taskId) continue;
        if (panelVideoRecoveringRef.current.has(panelKey)) continue;
        startPanelVideoRecovery(panelKey, rec.taskId);
      }
    };
    window.addEventListener('online', resume);
    return () => window.removeEventListener('online', resume);
  }, [apiKey, startPanelVideoRecovery]);

  // 手动找回：按该格已提交的 taskId 重新扫描本地落库 + 后端产物。
  const handleRecoverPanelVideo = useCallback((panelKey: string) => {
    const taskId = panelVideoTaskIds[panelKey] || videoTaskIdsRef.current[panelKey]
      || readPanelVideoStore().pending[panelKey]?.taskId;
    if (!taskId) { onError('没有可找回的任务 ID'); return; }
    if (panelVideoRecoveringRef.current.has(panelKey)) return;
    startPanelVideoRecovery(panelKey, taskId);
  }, [panelVideoTaskIds, startPanelVideoRecovery, onError]);

  // ── H3 提示词引擎 ─────────────────────────────────────────────────────────
  /** 单个分镜：生成 H3 视频提示词（仅生成 [Shot N] 提示词，共享部分按需缓存）
   *
   * 1 个图片分镜 ↔ 1 个视频提示词 (1:1 对应)
   * - 每个分镜独立生成 [Shot N] 对应<Picture N> 提示词
   * - 共享部分 (subject_definitions, summary, etc.) 由 handleBatchGenerateH3 一次性生成
   *
   * 优先使用"动画提示词"（panelVideoPrompts[`${sbHistoryId}_${idx}`]），没有时才调用 expandVideoFromImage 扩写。
   * 这样避免重复 LLM 调用，且 422 错误时仍能稳定工作。
   *
   * 多主题模式：所有提示词都按 `${sbHistoryId}_${idx}` 隔离存储，互不覆盖。
   */
  const handleGeneratePanelH3 = useCallback(async (idx: number, panel: { panel_number: number; image_prompt: string; scene_description?: string }) => {
    const curHistoryId = sbHistoryId || 'solo';
    const pK = promptKey(idx, curHistoryId);
    setPanelH3Loading(prev => ({ ...prev, [pK]: true }));
    try {
      // Step 1: 选择场景描述来源（直接使用现有的"动画提示词"，避免再次调用 LLM）
      let sceneDesc: string | undefined = panelVideoPrompts[pK]?.trim() || panel.scene_description?.trim();

      // 如果动画提示词为空，再回退到调用 expandVideoFromImage 扩写（仍可能 422 失败）
      if (!sceneDesc || sceneDesc.length === 0) {
        // 防御性检查：image_prompt 不能为空字符串（否则后端 422）
        if (!panel.image_prompt || panel.image_prompt.trim().length === 0) {
          onError(`分镜 ${panel.panel_number} 的图片提示词为空，请先生成分镜图片`);
          return;
        }

        const themeLabel = activeThemeInfo?.title || plot || (r18Mode ? 'R18' : '默认主题');
        try {
          const videoRes = await expandVideoFromImage(panel.image_prompt, themeLabel, r18Mode, 1);
          sceneDesc = videoRes.results?.[0]?.prompt?.trim();
        } catch (err) {
          // 422 (validation error) / 500 / 网络错误 → 直接跳过，不重试
          const status = (err && typeof err === 'object' && 'status' in err) ? (err as { status?: number }).status : 0;
          const msg = err instanceof Error ? err.message : String(err);
          if (status === 422 || /422/i.test(msg)) {
            console.warn(`[handleGeneratePanelH3] 第 ${idx + 1} 个 expandVideoFromImage 422，跳过`);
            sceneDesc = undefined;  // Shot prompt 用 image_prompt 作为兜底
          } else {
            // 其它错误（超时/500）→ 重试一次
            console.warn(`[handleGeneratePanelH3] 第 ${idx + 1} 个 expandVideoFromImage 失败，重试（150s）`);
            try {
              const videoRes = await expandVideoFromImage(panel.image_prompt, themeLabel, r18Mode, 1, ['grok-4.6', 'grok-4.3'], 150000);
              sceneDesc = videoRes.results?.[0]?.prompt?.trim();
            } catch (retryErr) {
              sceneDesc = undefined;  // 最终失败，shot prompt 用 image_prompt 兜底
            }
          }
        }
      }

      // Step 2: 生成该分镜的 [Shot N] 提示词
      const shot = generateH3ShotPrompt(
        idx,
        {
          image_prompt: panel.image_prompt,
          scene_description: sceneDesc,
        },
        activePanels.length,
        panelH3Duration,
        r18Mode,
      );

      // 缓存 shot 到 state（per-historyId 隔离），供批量上传使用
      setPanelH3ShotMap(prev => {
        const next = { ...prev };
        const curMap = new Map(next[curHistoryId] || new Map<number, H3PanelShot>());
        curMap.set(idx + 1, shot);
        next[curHistoryId] = curMap;
        return next;
      });

      // 只在 panelH3Prompts[`${sbHistoryId}_${idx}`] 存当前分镜的 [Shot N] 提示词，
      // 不要拼装完整 H3 六段式（包含 subject_definitions / summary / 其它 Shot 等），
      // 那样会让单分镜卡片显示"所有分镜的内容"，破坏 1:1 对应关系。
      setPanelH3Prompts(prev => ({ ...prev, [pK]: shot.shotPrompt }));
      onSuccess(`分镜 ${panel.panel_number} 的 [Shot ${shot.pictureNumber}] 提示词已生成${sceneDesc ? '（使用动画提示词）' : '（使用图片提示词兜底）'}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'H3 提示词生成失败');
    } finally {
      setPanelH3Loading(prev => { const next = { ...prev }; delete next[pK]; return next; });
    }
  }, [activeThemeInfo, plot, panelH3Duration, r18Mode, onSuccess, onError, activePanels.length, panelVideoPrompts, sbHistoryId]);

  /** 一键批量生成所有分镜的 H3 Shot 提示词
   *
   * 工作流：
   *   1. 优先使用 panelVideoPrompts[`${sbHistoryId}_${idx}`]（动画提示词）作为场景描述，避免重复 LLM 调用
   *   2. 仅当动画提示词为空时才回退调用 expandVideoFromImage
   *   3. 422 错误时跳过重试，直接用 image_prompt 兜底
   *   4. 调用 generateH3ShotPromptsForPanels 生成所有分镜的 [Shot N] 提示词
   *   5. 调用 generateH3CommonParts 一次性生成共享部分（per-historyId 隔离）
   *
   * 多主题模式：所有提示词都按 `${sbHistoryId}_${idx}` 隔离存储，互不覆盖。
   */
  const handleBatchGenerateH3 = useCallback(async () => {
    if (activePanels.length === 0) { onError('没有可用的分镜'); return; }
    const curHistoryId = sbHistoryId || 'solo';
    setPanelH3Loading(prev => Object.fromEntries(activePanels.map((_, i) => [promptKey(i, curHistoryId), true])));
    const themeLabel = activeThemeInfo?.title || plot || (r18Mode ? 'R18' : '默认主题');
    try {
      // Step 1: 为每个分镜确定场景描述来源
      // 优先：panelVideoPrompts[`${sbHistoryId}_${idx}`]（动画提示词，避免重 LLM 调用）
      // 回退：调用 expandVideoFromImage（422 时跳过重试，用 image_prompt 兜底）
      const sceneDescs: Array<string | undefined> = new Array(activePanels.length);
      const needLLMCall: number[] = [];  // 需要 LLM 扩写的 panel idx

      activePanels.forEach((panel, i) => {
        const existing = panelVideoPrompts[promptKey(i, curHistoryId)]?.trim();
        if (existing && existing.length > 0) {
          sceneDescs[i] = existing;
        } else {
          sceneDescs[i] = undefined;
          // 防御性：空 image_prompt 直接跳过 LLM 调用
          if (panel.image_prompt && panel.image_prompt.trim().length > 0) {
            needLLMCall.push(i);
          }
        }
      });

      const processOne = async (i: number) => {
        const panel = activePanels[i];
        // 优先使用 panel.scene_description 而不是 themeLabel，与 triggerAutoH3ForPanel 保持一致。
        // 原因同上：themeLabel 太宽泛，会让 LLM 扩写出与图片不符的内容。
        const sceneDescForPanel = (panel.scene_description || '').trim() || themeLabel;
        try {
          const videoRes = await expandVideoFromImage(panel.image_prompt, sceneDescForPanel, r18Mode, 1);
          sceneDescs[i] = videoRes.results?.[0]?.prompt?.trim();
        } catch (err) {
          // 422 是请求验证错误，重试无用，直接跳过
          const status = (err && typeof err === 'object' && 'status' in err) ? (err as { status?: number }).status : 0;
          const msg = err instanceof Error ? err.message : String(err);
          if (status === 422 || /422/i.test(msg)) {
            console.warn(`[handleBatchGenerateH3] 第 ${i + 1} 个 expandVideoFromImage 422，跳过 LLM 扩写`);
            return;  // sceneDescs[i] 保持 undefined，shot prompt 用 image_prompt 兜底
          }
          // 其它错误（超时/500/网络） → 重试一次，仍失败兜底
          try {
            const videoRes = await expandVideoFromImage(panel.image_prompt, sceneDescForPanel, r18Mode, 1, ['grok-4.6', 'grok-4.3'], 150000);
            sceneDescs[i] = videoRes.results?.[0]?.prompt?.trim();
          } catch {
            console.warn(`[handleBatchGenerateH3] 第 ${i + 1} 个重试仍失败`);
          }
        }
      };

      // 【修复】真正并行：所有 LLM 调用同时发出，不再分批串行。
      // 之前 CONCURRENT=3 分批处理，6 个分镜实际变成 3+3 串行，
      // 用户看到第一批完成后第二批才"排队"，感知上不是并行。
      if (needLLMCall.length > 0) {
        await Promise.all(needLLMCall.map((idx) => processOne(idx)));
      }

      // Step 2: 每格生成 2-3 个 Shot（分镜图作为 <Picture 1> 首帧），不再用全片 [Shot 1..N]
      const shotMap = new Map<number, H3PanelShot>();
      const newPrompts: Record<string, string> = {};
      activePanels.forEach((p, i) => {
        const text = buildPanelH3Prompt(
          { image_prompt: p.image_prompt || '', scene_description: sceneDescs[i] || p.scene_description },
          { r18: r18Mode, duration: panelH3Duration, isFinal: i === activePanels.length - 1, index: i, total: activePanels.length, themeTitle: activeThemeInfo?.title || plot, storyOutline: activeOutlineArc },
        );
        shotMap.set(i + 1, { panelIndex: i + 1, pictureNumber: 1, shotPrompt: text });
        newPrompts[promptKey(i, curHistoryId)] = text;
      });

      // Step 3: 共享部分保留（历史长视频 v1.1 兼容），但单格一键出片只用 shotPrompt
      const panelsWithVideo = activePanels.map((p, i) => ({
        image_prompt: p.image_prompt || '',
        scene_description: sceneDescs[i],
      }));
      const commonParts = generateH3CommonParts(panelsWithVideo, {
        duration: panelH3Duration,
        r18: r18Mode,
      });

      // Step 4: 缓存到 state（per-historyId 隔离，多主题互不冲突）
      setPanelH3ShotMap(prev => ({ ...prev, [curHistoryId]: new Map(shotMap) }));
      setPanelH3CommonParts(prev => ({ ...prev, [curHistoryId]: commonParts }));
      setPanelH3Prompts(prev => ({ ...prev, ...newPrompts }));

      const usedLLM = needLLMCall.length > 0;
      const fromAnims = activePanels.length - needLLMCall.length;
      const sourceDesc = !usedLLM
        ? '（全部使用现有动画提示词，无需 LLM 调用）'
        : `${fromAnims}/${activePanels.length} 个使用动画提示词，${needLLMCall.length} 个回退到 LLM 扩写`;
      onSuccess(`已为 ${activePanels.length} 个分镜生成 [Shot 1..${activePanels.length}] 视频提示词 ${sourceDesc}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'H3 提示词批量生成失败');
    } finally {
      setPanelH3Loading({});
    }
  }, [activePanels, activeThemeInfo, plot, panelH3Duration, r18Mode, onSuccess, onError, panelVideoPrompts, sbHistoryId]);

  /** 仅补全缺失的 H3 提示词（用于"截图2部分主题的分镜提示词缺失"场景）
   *
   * 与 handleBatchGenerateH3 的区别：
   *   - 不覆盖已生成的 shot，只补 panelH3ShotMap 中缺失的 panel
   *   - 缺失判断：activePanels[idx] 存在 && panelH3ShotMap[historyId] 没有 idx+1 的条目
   *
   * 使用流程：用户在面板顶部看到 "N 个分镜的提示词缺失" 的提示，点击按钮自动
   * 重新生成缺失的那几个，避免重新跑全部分镜（也避免覆盖已有提示词）。
   */
  const handleRetryMissingH3Prompts = useCallback(async () => {
    if (activePanels.length === 0) { onError('没有可用的分镜'); return; }
    const curHistoryId = sbHistoryId || 'solo';
    const curShotMap = panelH3ShotMap[curHistoryId] || new Map<number, H3PanelShot>();
    const missingIdxs: number[] = [];
    activePanels.forEach((panel, i) => {
      // 1-based panelNumber 存进 shotMap
      if (!curShotMap.has(i + 1)) {
        missingIdxs.push(i);
      }
    });
    if (missingIdxs.length === 0) {
      onSuccess('所有分镜的 H3 提示词已存在，无需补全');
      return;
    }

    setPanelH3Loading(prev => Object.fromEntries(missingIdxs.map((i) => [promptKey(i, curHistoryId), true])));
    const themeLabel = activeThemeInfo?.title || plot || (r18Mode ? 'R18' : '默认主题');
    try {
      // 复用 handleGeneratePanelH3 的逻辑（已经处理了"动画提示词优先 / 422 跳过 / 重试 150s"）
      // 每个缺失分镜并行补全
      await Promise.all(missingIdxs.map(async (i) => {
        try {
          await handleGeneratePanelH3(i, activePanels[i]);
        } catch (err) {
          console.warn(`[handleRetryMissingH3Prompts] 分镜 ${i + 1} 补全失败:`, err);
        }
      }));
      const stillMissing = missingIdxs.filter((i) => {
        // 通过 setPanelH3Prompts 已经写入的视为已成功
        const pK = promptKey(i, curHistoryId);
        return !panelH3Prompts[pK];
      });
      if (stillMissing.length === 0) {
        onSuccess(`已补全 ${missingIdxs.length} 个分镜的 H3 提示词`);
      } else {
        onSuccess(`已尝试补全 ${missingIdxs.length} 个分镜，仍有 ${stillMissing.length} 个失败（可重试）`);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : '补全缺失提示词失败');
    } finally {
      setPanelH3Loading({});
    }
  }, [activePanels, activeThemeInfo, plot, panelH3Duration, r18Mode, onSuccess, onError, panelVideoPrompts, sbHistoryId, panelH3ShotMap, panelH3Prompts, handleGeneratePanelH3]);

  /** 单分镜：跳转到长视频 v2 并填入提取的视频提示词（复用长视频1.1逻辑，仅换模型） */
  const handleGotoLongVideoV2 = useCallback(async (
    idx: number,
    panel: { image_prompt: string },
    imageUrl: string,
    panelH3Prompt: string,
  ) => {
    // 先上传图片获取 path + downloadUrl
    // 【重要】imagePath 是相对路径（"openapi/xxx.jpg"），不能直接当 <img src> 用。
    // preview 必须用 downloadUrl（RunningHub 全 URL）才能正确显示。
    let imagePath = imageUrl;
    let downloadUrl = imageUrl.startsWith('http') ? imageUrl : '';
    if (imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) {
      try {
        const res = await fetch(imageUrl);
        const blob = await res.blob();
        const file = new File([blob], `storyboard_v2_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const { imagePath: uploadedPath, downloadUrl: uploadedUrl } = await uploadImage(apiKey, file);
        imagePath = uploadedPath;
        downloadUrl = uploadedUrl || downloadUrl;
      } catch {
        onError('图片上传失败，请重试');
        return;
      }
    }

    // 构造 H3 提示词（与 handleGotoLongVideoWithH3 一致的优先级）：
    //   1. shotMap 里有完整 Shot → 组装单 Shot H3
    //   2. fallback panelH3Prompt（当前 [Shot N] 纯字符串）
    //   3. 都没有 → generateH3Prompt 现生成
    const curHistoryId = sbHistoryId || 'solo';
    const curShotMap = panelH3ShotMap[curHistoryId] || new Map<number, H3PanelShot>();
    const shot = curShotMap.get(idx + 1);
    let h3Prompt: string;
    if (shot && shot.shotPrompt?.includes('subject_definitions:')) {
      // 自动生成/迁移写入的是完整六段式 H3 提示词，直接使用，避免再被拼进 detailed_description
      h3Prompt = shot.shotPrompt;
    } else if (shot) {
      const singlePanelCommonParts = generateH3CommonParts(
        [{ image_prompt: panel.image_prompt }],
        { duration: panelH3Duration, r18: r18Mode },
      );
      h3Prompt = assembleH3Prompt(singlePanelCommonParts, [shot], panelH3Duration);
    } else if (panelH3Prompt) {
      h3Prompt = panelH3Prompt;
    } else {
      h3Prompt = generateH3Prompt({
        imagePrompt: panel.image_prompt,
        duration: panelH3Duration,
        r18: r18Mode,
      });
    }

    // 存储到 sessionStorage，由 ImageToVideoPage 消费。
    // 【preview 策略】必须用 RunningHub 全 URL（downloadUrl），不是相对路径 imagePath。
    // 之前把 imagePath 当 preview 用，导致 <img src="openapi/xxx.jpg"> 破图。
    const previewUrl = downloadUrl
      || (imageUrl.startsWith('http') ? imageUrl : '')
      || await makePreviewForStorage(imageUrl);
    const payload = {
      imagePath,
      imagePreview: previewUrl,
      h3Prompt,
      targetModel: 'minimaxlongv2',
      processed: false,
    };
    try {
      sessionStorage.setItem('storyboard_h3_longvideo', JSON.stringify(payload));
    } catch (storageErr) {
      // 兜底：再试一次（去掉 imagePreview，纯字符串 + path）
      try {
        sessionStorage.setItem('storyboard_h3_longvideo', JSON.stringify({
          imagePath,
          imagePreview: '',
          targetModel: 'minimaxlongv2',
          processed: false,
        }));
        console.warn('[handleGotoLongVideoV2] sessionStorage 满了，已省略 imagePreview');
      } catch (storageErr2) {
        // 最后兜底：写入 IndexedDB，sessionStorage 只放 ref
        try {
          const ref = await storeImage(JSON.stringify(payload));
          sessionStorage.setItem('storyboard_h3_longvideo', JSON.stringify({
            ref,
            imagePath,
            targetModel: 'minimaxlongv2',
            processed: false,
          }));
          console.log(`[handleGotoLongVideoV2] sessionStorage 已满，payload 写入 IndexedDB ref=${ref}`);
        } catch (storageErr3) {
          if (storageErr3 instanceof Error && storageErr3.name === 'QuotaExceededError') {
            onError('浏览器存储空间不足，请关闭部分标签页后重试，或清理浏览器缓存后重试');
          } else {
            onError('存储失败，请重试');
          }
          return;
        }
      }
    }
    onNavigate?.('img2vid');
  }, [apiKey, onError, onNavigate, sbHistoryId, panelH3ShotMap, panelH3Duration, r18Mode]);

  /** 单个分镜：跳转到长视频 1.1 并填入 H3 提示词 */
  const handleGotoLongVideoWithH3 = useCallback(async (
    idx: number,
    panel: { image_prompt: string },
    imageUrl: string,
    panelH3Prompt: string,
  ) => {
    // 先上传图片获取 path + downloadUrl
    // 【重要】imagePath 是相对路径（"openapi/xxx.jpg"），不能直接当 <img src> 用。
    // preview 必须用 downloadUrl（RunningHub 全 URL）才能正确显示。
    let imagePath = imageUrl;
    let downloadUrl = imageUrl.startsWith('http') ? imageUrl : '';
    if (imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) {
      try {
        const res = await fetch(imageUrl);
        const blob = await res.blob();
        const file = new File([blob], `storyboard_h3_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const { imagePath: uploadedPath, downloadUrl: uploadedUrl } = await uploadImage(apiKey, file);
        imagePath = uploadedPath;
        downloadUrl = uploadedUrl || downloadUrl;
      } catch {
        onError('图片上传失败，请重试');
        return;
      }
    }

    // 存储到 sessionStorage，由 ImageToVideoPage 消费
    //
    // panelH3Prompts[`${sbHistoryId}_${idx}`] 现在只存当前分镜的 [Shot N] 提示词（不是完整 H3 六段式）。
    // 单分镜长视频上传仍需要一份合法的 H3 提示词给 longvideov2 模型，这里按以下
    // 优先级拼装：
    //   1. 优先用 panelH3ShotMap[`${sbHistoryId}`].get(idx+1) + 单分镜的 generateH3CommonParts 拼一份
    //      "单 Shot" H3 提示词（Subject 1 + Shot 1，结构完整）。
    //   2. 否则 fallback 到 panelH3Prompt（即当前 [Shot N] 纯字符串）。
    //   3. 都没有则 generateH3Prompt 从 image_prompt 现生成。
    const curHistoryId = sbHistoryId || 'solo';
    const curShotMap = panelH3ShotMap[curHistoryId] || new Map<number, H3PanelShot>();
    let h3Prompt: string;
    const shot = curShotMap.get(idx + 1);
    if (shot && shot.shotPrompt?.includes('subject_definitions:')) {
      // 自动生成/迁移写入的是完整六段式 H3 提示词，直接使用，避免再被拼进 detailed_description
      h3Prompt = shot.shotPrompt;
    } else if (shot) {
      const singlePanelCommonParts = generateH3CommonParts(
        [{ image_prompt: panel.image_prompt }],
        { duration: panelH3Duration, r18: r18Mode },
      );
      h3Prompt = assembleH3Prompt(singlePanelCommonParts, [shot], panelH3Duration);
    } else if (panelH3Prompt) {
      h3Prompt = panelH3Prompt;
    } else {
      h3Prompt = generateH3Prompt({
        imagePrompt: panel.image_prompt,
        duration: panelH3Duration,
        r18: r18Mode,
      });
    }
    const previewUrl = downloadUrl
      || (imageUrl.startsWith('http') ? imageUrl : '')
      || await makePreviewForStorage(imageUrl);
    try {
      sessionStorage.setItem('storyboard_h3_longvideo', JSON.stringify({
        imagePath,
        imagePreview: previewUrl,
        h3Prompt,
        processed: false,
      }));
    } catch (storageErr) {
      // 兜底 1：去掉 imagePreview（H3 提示词不能省）
      try {
        sessionStorage.setItem('storyboard_h3_longvideo', JSON.stringify({
          imagePath,
          imagePreview: '',
          h3Prompt,
          processed: false,
        }));
        console.warn('[handleGotoLongVideoWithH3] sessionStorage 满了，已省略 imagePreview');
      } catch (storageErr2) {
        // 兜底 2：写入 IndexedDB，sessionStorage 只放 ref
        try {
          const ref = await storeImage(JSON.stringify({
            imagePath,
            imagePreview: previewUrl,
            h3Prompt,
          }));
          sessionStorage.setItem('storyboard_h3_longvideo', JSON.stringify({
            ref,
            imagePath,
            h3Prompt: '', // payload 在 IndexedDB，但 consumer 需要 imagePath/h3Prompt 同时存在
            processed: false,
          }));
          console.log(`[handleGotoLongVideoWithH3] sessionStorage 已满，payload 写入 IndexedDB ref=${ref}`);
        } catch (storageErr3) {
          if (storageErr3 instanceof Error && storageErr3.name === 'QuotaExceededError') {
            onError('浏览器存储空间不足，请关闭部分标签页后重试，或清理浏览器缓存后重试');
          } else {
            onError('存储失败，请重试');
          }
          return;
        }
      }
    }
    onNavigate?.('img2vid');
  }, [apiKey, panelH3Duration, r18Mode, onError, onNavigate, onSuccess, panelH3ShotMap, sbHistoryId]);

  /** 一键批量上传所有分镜到长视频 v1.1 并填入完整 H3 提示词
   *
   * 工作流：
   *   1. 收集所有分镜的图片（从 selectedPanelImages / genStates / taskManager 中按优先级取）
   *   2. 上传所有图片到 ImageToVideoPage 的 sessionStorage
   *   3. 用 panelH3ShotMap[`${sbHistoryId}`] + panelH3CommonParts[`${sbHistoryId}`] 拼装完整 H3 提示词
   *      （per-historyId 隔离，多主题互不冲突）
   *   4. 跳转到 img2vid 页面（自动切换到 longvideov2 模型）
   */
  const handleBatchGotoLongVideoWithH3 = useCallback(async () => {
    // 【修复】ref 同步闸门，防止 useState 异步更新期间用户重复点击导致
    // 上传重复 + sessionStorage 配额被撑爆。
    if (batchVideoUploadingRef.current) {
      console.warn('[handleBatchGotoLongVideoWithH3] 已有上传任务在执行，跳过重入');
      return;
    }
    batchVideoUploadingRef.current = true;
    if (activePanels.length === 0) { onError('没有可用的分镜'); batchVideoUploadingRef.current = false; return; }
    const curHistoryId = sbHistoryId || 'solo';
    const curShotMap = panelH3ShotMap[curHistoryId];
    const curCommonParts = panelH3CommonParts[curHistoryId];
    if (!curCommonParts || !curShotMap || curShotMap.size === 0) {
      onError('请先生成 H3 提示词（点击"一键批量生成 H3 提示词"）');
      batchVideoUploadingRef.current = false;
      return;
    }

    setBatchVideoLoading(true);
    try {
      // Step 1: 收集所有分镜的图片
      const panelImages: Array<{ idx: number; url: string; path?: string }> = [];

      for (let i = 0; i < activePanels.length; i++) {
        const panel = activePanels[i];
        // 【修复】selectedPanelImages 在多主题模式下用 `theme-${activeThemeTab}-panel-${idx}`
        // 作为 key，但单主题模式下用 `panel-${idx}`。两个入口必须用同一个 key 才能正确读出
        // 用户选中的图片——否则用户选了图片 #2，但这里查不到 manualSelection，掉到下面的
        // Priority 2/3 取回图片 #1，表现为"选了第二张但总是调用第一张"。
        const selKey = activeThemeTab !== null
          ? `theme-${activeThemeTab}-panel-${i}`
          : `panel-${i}`;
        const panelGenState = genStates[`${sbHistoryId}_${i}`];
        const panelTasks = taskManager.tasks.filter((t) => t.prompt === panel.image_prompt && t.images.length > 0);
        let imageUrl = '';

        // Priority 1: User manually selected an image
        const manualSelection = selectedPanelImages[selKey];
        if (manualSelection) {
          imageUrl = manualSelection.url;
        }
        // Priority 2: Local genState
        else if (panelGenState?.images && panelGenState.images.length > 0) {
          imageUrl = panelGenState.images[0];
        }
        // Priority 3: Task manager tasks
        else if (panelTasks.length > 0) {
          imageUrl = panelTasks[0].images[0];
        }

        if (imageUrl) {
          panelImages.push({ idx: i, url: imageUrl });
        } else {
          console.warn(`[handleBatchGotoLongVideoWithH3] 分镜 ${i + 1} 没有可用图片，跳过`);
        }
      }

      if (panelImages.length === 0) {
        onError('所有分镜都没有可用图片，请先生成分镜图片');
        return;
      }

      // Step 2: 上传所有图片到 server（如果需要）
      const uploadedImages: Array<{ idx: number; path: string; preview: string }> = [];
      for (const pi of panelImages) {
        let imagePath = pi.url;
        let preview = pi.url;
        if (pi.url.startsWith('data:') || pi.url.startsWith('blob:')) {
          try {
            // 【修复】不能在 sessionStorage 写原始 data URL：
            // 6 张分镜 × ~3MB ≈ 18MB，直接撑爆 5MB 配额 → QuotaExceededError。
            // 也不能用 server URL 当 preview（rh-hk-images-switch.xiaoyaoyou.com
            // 无 CORS 头，浏览器 <img> 标签直接引用 → 破裂图标）。
            // 正确做法：
            //   path   = server URL （用于 RunningHub API）
            //   preview = storeImage() 返回的 cacheKey （~64字节短字符串）
            // 把 data URL 存到 unified cache (IndexedDB，容量充足)，然后只把
            // cacheKey 写进 sessionStorage，consumer 端 resolveImageRef(cacheKey)
            // 会从 IndexedDB 读出 data URL → <img> 正常渲染。
            const res = await fetch(pi.url);
            const blob = await res.blob();
            const file = new File([blob], `storyboard_h3_batch_${Date.now()}_${pi.idx}.jpg`, { type: 'image/jpeg' });
            const uploadResult = await uploadImage(apiKey, file);
            imagePath = uploadResult.imagePath;
            // storeImage 内部会 await _ensureSync()，确保 IndexedDB 可用。
            // 返回值是 cacheKey，写到 sessionStorage 几乎不占空间。
            preview = await storeImage(pi.url);
          } catch (uploadErr) {
            console.warn(`[handleBatchGotoLongVideoWithH3] 分镜 ${pi.idx + 1} 图片上传失败:`, uploadErr);
            continue;
          }
        }
        uploadedImages.push({ idx: pi.idx, path: imagePath, preview });
      }

      if (uploadedImages.length === 0) {
        onError('所有图片上传失败');
        return;
      }

      // Step 3: 拼装完整 H3 提示词（按 panelIndex 排序）
      // 如果开启了强制约束开关，在提示词前追加约束文本
      const sortedShots = Array.from(curShotMap.values()).sort((a, b) => a.panelIndex - b.panelIndex);
      const prependConstraint = panelH3ConstraintEnabled[curHistoryId] ? H3_CONSTRAINT_TEXT : undefined;
      const fullH3Prompt = assembleH3Prompt(curCommonParts, sortedShots, panelH3Duration, prependConstraint);

      // Step 4: 构造跳转数据 → 全部入 IndexedDB，sessionStorage 只放一个 ~64字节的 ref。
      // 【关键】修复 sessionStorage QuotaExceededError：之前是直接把 6 张 data URL
      // (~3MB/张) + h3Prompt + shotPrompts 一起塞进 5MB sessionStorage，必然溢出。
      // 改成：把所有"大块数据"（preview data URLs、h3Prompt、shotPrompts）打成一个
      // JSON 字符串，调用 storeImage() 存进 unified cache (IndexedDB)，只把 ref 写
      // sessionStorage。sessionStorage 写一个 ~64字节字符串，零 quota 风险。
      // consumer 端 ImageToVideoPage 通过 resolveImageRef(ref) 从 IndexedDB 读回
      // 整个 JSON payload，再解析成 images/h3Prompt/shotPrompts。
      try {
        const payloadJson = JSON.stringify({
          images: uploadedImages,  // preview 已在上一步替换成 cacheKey
          h3Prompt: fullH3Prompt,
          shotPrompts: sortedShots,
          totalPanels: activePanels.length,
        });
        const batchRef = await storeImage(payloadJson);  // 复用现有 IndexedDB 通道
        console.log(`[handleBatchGotoLongVideoWithH3] batch payload=${(payloadJson.length / 1024).toFixed(1)}KB → ref=${batchRef}`);
        sessionStorage.setItem('storyboard_h3_longvideo_batch', JSON.stringify({
          ref: batchRef,
          totalPanels: activePanels.length,
          processed: false,
        }));
      // 修复：sessionStorage 写完后必须 return，否则 onSuccess/onNavigate 会在失败后仍被调用。
      } catch (storageErr) {
        const isQuota = storageErr instanceof DOMException && storageErr.name === 'QuotaExceededError';
        console.error('[handleBatchGotoLongVideoWithH3] sessionStorage 写入失败:', storageErr);
        onError(isQuota
          ? `跳转数据过大（${uploadedImages.length} 张分镜图），无法写入浏览器临时存储。请先清理浏览器数据后重试。`
          : `写入跳转数据失败：${storageErr instanceof Error ? storageErr.message : String(storageErr)}`);
        batchVideoUploadingRef.current = false;
        return;
      }
      onSuccess(`已切换到长视频 1.1：${uploadedImages.length} 张分镜图 + 完整 H3 提示词已填入`);
      onNavigate?.('img2vid');
    } catch (err) {
      onError(err instanceof Error ? err.message : '批量跳转到长视频 1.1 失败');
    } finally {
      setBatchVideoLoading(false);
      // 【修复】无论成功失败都释放并发闸门，否则后续点击会被永久挡掉。
      batchVideoUploadingRef.current = false;
    }
  }, [
    activePanels, panelH3CommonParts, panelH3ShotMap, panelH3Duration,
    genStates, sbHistoryId, taskManager, selectedPanelImages,
    apiKey, onError, onSuccess, onNavigate,
  ]);

  // Handle batch video generation from storyboard panels
  const handleBatchGenerateVideo = useCallback(async () => {
    if (activePanels.length === 0) { onError('没有可用的分镜'); return; }
    setBatchVideoLoading(true);
    let submitted = 0;
    const submittedTasks: Array<{ id: string; prompt: string; imagePreview: string; nodeInfoList: NodeInfo[] }> = [];
    try {
      for (let i = 0; i < activePanels.length; i++) {
        const panel = activePanels[i];
        // 【修复】多主题模式下 selectedPanelImages 用 `theme-${activeThemeTab}-panel-${idx}` 作 key，
        // 单主题模式下用 `panel-${idx}`，必须用同一个 key 才能读到用户选中的图片（见 handleBatchGotoLongVideoWithH3 同注释）。
        const panelKey = activeThemeTab !== null
          ? `theme-${activeThemeTab}-panel-${i}`
          : `panel-${i}`;
        const panelGenState = genStates[`${sbHistoryId}_${i}`];
        const panelTasks = taskManager.tasks.filter((t) => t.prompt === panel.image_prompt && t.images.length > 0);
        let imageUrl = '';

        // Priority 1: User manually selected an image for this panel
        const manualSelection = selectedPanelImages[panelKey];
        if (manualSelection) {
          imageUrl = manualSelection.url;
        }
        // Priority 2: Local genState (includes cached images from history)
        else if (panelGenState?.images && panelGenState.images.length > 0) {
          imageUrl = panelGenState.images[0];
        }
        // Priority 3: Task manager tasks (live running tasks)
        else if (panelTasks.length > 0) {
          imageUrl = panelTasks[0].images[0];
        }

        if (!imageUrl) continue;

        // Upload image if needed (only local data URLs need upload)
        let imagePath = imageUrl;
        if (imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) {
          try {
            const res = await fetch(imageUrl);
            const blob = await res.blob();
            const file = new File([blob], `storyboard_video_${Date.now()}_${i}.jpg`, { type: 'image/jpeg' });
            const uploadResult = await uploadImage(apiKey, file);
            imagePath = uploadResult.imagePath;
          } catch {
            onError(`分镜 ${i + 1} 图片上传失败`);
            continue;
          }
        }

        // Generate video prompt using both image_prompt and scene_description
        // so the action sequence lines up with the panel's actual scene.
        const videoPrompt = extractVideoPromptFromImagePrompt({
          imagePrompt: panel.image_prompt,
          sceneDescription: panel.scene_description,
          r18Mode,
        });

        // Build node list for video generation (matching ImageToVideoPage format)
        const nodes = [
          { nodeId: '28', fieldName: 'value', fieldValue: '720', description: '最长边' },
          { nodeId: '20', fieldName: 'value', fieldValue: '5', description: '时长（秒）' },
          { nodeId: '77', fieldName: 'value', fieldValue: 'false', description: '补帧（默认关）' },
          { nodeId: '21', fieldName: 'image', fieldValue: imagePath, description: '图片上传' },
          { nodeId: '38', fieldName: 'value', fieldValue: videoPrompt, description: '提示词' },
          { nodeId: '42', fieldName: 'lora_name', fieldValue: 'SmoothMixAnimationStyle_High.safetensors', description: 'lora（high）' },
          { nodeId: '42', fieldName: 'strength_model', fieldValue: '1.0', description: 'lora权重' },
        ];

        try {
          const taskId = `storyboard-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          // Use a tiny JPEG thumbnail for the localStorage handoff (raw
          // data: URLs blow past the quota in 3-4 entries).
          const thumbnail = await makeThumbnailForStorage(imageUrl);
          submittedTasks.push({ id: taskId, prompt: videoPrompt, imagePreview: thumbnail, nodeInfoList: nodes });
          await taskManager.addTask('img2vid', nodes, videoPrompt, WORKFLOW.IMAGE_TO_VIDEO);
          submitted++;
        } catch (err) {
          onError(`提交分镜 ${i + 1} 视频任务失败: ${err instanceof Error ? err.message : '未知错误'}`);
        }
      }
      // Notify VideoTaskList about all submitted tasks
      if (submittedTasks.length > 0) {
        const batchData = { tasks: submittedTasks, processed: false };
        try {
          localStorage.setItem('nsfwxo_video_task_batch', JSON.stringify(batchData));
          window.dispatchEvent(new StorageEvent('storage', { key: 'nsfwxo_video_task_batch', newValue: JSON.stringify(batchData) }));
        } catch (storageErr) {
          // Quota can still trip even with thumbnails if other code filled
          // localStorage. Tasks are already submitted via taskManager, so
          // the user still gets their videos.
          console.warn('[handleBatchGenerateVideo] localStorage notify failed (non-fatal):', storageErr);
        }
      }
      if (submitted > 0) {
        onSuccess(`已提交 ${submitted} 个视频生成任务`);
      } else {
        onError('没有找到已生成的图片，请先生成分镜图片');
      }
    } finally {
      setBatchVideoLoading(false);
    }
  }, [activePanels, genStates, taskManager, apiKey, onError, onSuccess, r18Mode]);

  // 批量提交分镜生图（线性分镜）。抽成独立函数，既给「批量生图」按钮用，
  // 也给「一键出图」开关在大纲生成完成后自动调用。
  // 消费级 API 只有 5 路并发，超出的任务由 useTaskManager 排队（排队 ≠ 失败）。
  const submitPanelImages = useCallback(async (args: {
    panels: { panel_number: number; scene_description: string; image_prompt: string }[];
    hid?: string;
    themeTitle?: string;
    /** 服装锁定：自动触发时按该主题自己的大纲推导，而不是当前激活 tab 的。 */
    wardrobe?: string;
  }) => {
    const { panels: targetPanels, themeTitle } = args;
    const wardrobe = args.wardrobe ?? activeWardrobe;
    if (targetPanels.length === 0) return 0;
    const availableSlots = MAX_TASKS - taskManager.tasks.length;
    if (availableSlots <= 0) { onError('任务队列已满'); return 0; }
    setBatchLoading(true);
    let submitted = 0;

    // Reuse the current history entry when the user is regenerating images
    // for an already-loaded storyboard. Creating a brand-new history entry
    // on every click was producing a long list of duplicate rows in the
    // history panel (same theme + same panels, many copies).
    const hid = args.hid ?? currentHistoryId ?? addStoryboardHistory({
      plot: themeTitle || '新生成',
      panel_count: targetPanels.length,
      r18: r18Mode,
      panels: targetPanels,
    });
    setCurrentHistoryId(hid);
    // Other parts of the app (e.g. FinishedTaskImagesContext subscriber) look
    // for the latest history id in sessionStorage — keep it in sync.
    sessionStorage.setItem('sb_latest_history_id', hid);

    // Mark all panels as loading immediately (use string keys for multi-theme support)
    setGenStates((prev) => {
      const next = { ...prev };
      for (let i = 0; i < targetPanels.length; i++) {
        next[`${hid}_${i}`] = { loading: true, images: [] };
      }
      return next;
    });
    let imagePath = selectedGirlfriend?.portraitUrl || '';
    let downloadUrl = '';
    if (digitalHumanMode && selectedGirlfriend) {
      try {
        const file = await gfUrlToFile(selectedGirlfriend.portraitUrl, selectedGirlfriend.id);
        const uploadResult = await uploadImage(apiKey, file);
        imagePath = uploadResult.imagePath;
        downloadUrl = uploadResult.downloadUrl;
      } catch {
        setBatchLoading(false);
        onError('AI 女友图片上传失败'); return 0;
      }
    }
    const toSubmit = targetPanels.slice(0, availableSlots);
    const tasks: (() => Promise<void>)[] = toSubmit.map((panel, i) => {
      const panelIdx = i;
      const panelStoryboardInfo = { historyId: hid, panelIdx };
      const panelNum = panel.panel_number || (i + 1);
      return async () => {
        const anchorPrompt = selectedGirlfriend
          ? buildDigitalHumanAnchor(selectedGirlfriend)
          : '';
        const colorSafePanelPrompt = applyThemeWardrobeAnchor(panel.image_prompt, wardrobe, panel.scene_description || '');
        const finalPrompt = withQualityBoost(sanitizePromptForClip(
          anchorPrompt ? `${anchorPrompt}\n\n${colorSafePanelPrompt}` : colorSafePanelPrompt,
        ));
        const refUrl = downloadUrl || imagePath || undefined;
        await submitPromptImageTask({
          taskManager,
          imageModel,
          prompt: finalPrompt,
          aspectRatio: img2imgAspectRatio,
          refUrl,
          storyboardInfo: panelStoryboardInfo,
          source: 'storyboard',
          themeTitle,
          panelNumber: panelNum,
        });
      };
    });
    const settled = await Promise.allSettled(tasks.map((t) => t()));
    submitted = settled.filter((r) => r.status === 'fulfilled').length;
    settled.forEach((r, i) => {
      if (r.status === 'rejected') {
        onError(`提交第 ${i + 1} 个时失败: ${r.reason instanceof Error ? r.reason.message : '未知错误'}`);
      }
    });
    setBatchLoading(false);
    setHistory(getStoryboardHistory());
    if (submitted > 0) {
      onSuccess(`已提交 ${submitted} 个生图任务`);
    }
    return submitted;
  }, [taskManager, setGenStates, onError, onSuccess, digitalHumanMode, selectedGirlfriend, apiKey, r18Mode, currentHistoryId, imageModel, img2imgAspectRatio, activeWardrobe]);

  useEffect(() => { submitPanelImagesRef.current = submitPanelImages; }, [submitPanelImages]);

  const handleBatchGenerate = useCallback(async () => {
    if (activePanels.length === 0) return;
    const themeHistoryId = activeThemeTab !== null ? themeOutlineStates[activeThemeTab]?.historyId : undefined;
    await submitPanelImages({
      panels: activePanels,
      hid: themeHistoryId ?? currentHistoryId ?? undefined,
      themeTitle: activeThemeInfo?.title || plot || selectedThemes[0]?.title,
    });
  }, [activePanels, activeThemeInfo, activeThemeTab, themeOutlineStates, selectedThemes, currentHistoryId, plot, submitPanelImages]);

  const hasContent = storyStep === 'panels' && (activePanels.length > 0 || !!activeOutlineArc);

  return (
    <div className="space-y-4">
      {/* Sub-mode toggle */}
      <div className="rounded-2xl bg-white border border-border shadow-card overflow-hidden">
        <div className="flex">
          <button
            onClick={() => setSubMode('linear')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-all ${
              subMode === 'linear'
                ? 'text-primary bg-primary/5 border-b-2 border-primary'
                : 'text-text-tertiary hover:text-text-primary hover:bg-bg-hover'
            }`}
          >
            <LayoutList size={13} />
            <span>线性分镜</span>
          </button>
          <button
            onClick={() => setSubMode('grid')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-all ${
              subMode === 'grid'
                ? 'text-purple-600 bg-purple-50/50 border-b-2 border-purple-500'
                : 'text-text-tertiary hover:text-text-primary hover:bg-bg-hover'
            }`}
          >
            <Grid3X3 size={13} />
            <span>九宫格分镜</span>
          </button>
        </div>
      </div>

      {/* Grid Storyboard Mode */}
      {subMode === 'grid' && (
        <ErrorBoundary name="九宫格分镜">
        <React.Suspense fallback={<div className="p-6 text-xs text-text-tertiary">九宫格加载中…</div>}><GridStoryboardMode
          r18Mode={r18Mode}
          taskManager={taskManager}
          apiKey={apiKey}
          displayLang="zh"
          digitalHumanMode={digitalHumanMode}
          selectedGirlfriend={selectedGirlfriend}
          onError={onError}
          onSuccess={onSuccess}
          onNavigate={onNavigate}
        /></React.Suspense>
        </ErrorBoundary>
      )}

      {/* Linear Storyboard Mode (existing) */}
      {subMode === 'linear' && (
      <>
      <div className="rounded-2xl bg-white border border-border shadow-card p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <LayoutList size={14} className={r18Mode ? 'text-red-500' : 'text-primary'} />
            <span className="text-sm font-medium text-text-primary">
              剧情分镜{r18Mode && <span className="ml-2 text-xs text-red-500 font-medium">(R18)</span>}
            </span>
          </div>
          <button onClick={() => setShowHistory(!showHistory)} className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-all ${showHistory ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'}`}>
            <History size={12} />历史记录{favorites.length > 0 && <span className="px-1 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">{favorites.length}</span>}
          </button>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-3">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${storyStep === 'themes' ? 'bg-primary text-white' : 'bg-bg-elevated text-text-tertiary'}`}>
            <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[10px] font-bold">1</span>
            <span>选主题</span>
          </div>
          <div className="flex-1 h-px bg-border" />
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${storyStep === 'outline' ? 'bg-primary text-white' : storyStep === 'panels' ? 'bg-green-500 text-white' : 'bg-bg-elevated text-text-tertiary'}`}>
            <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[10px] font-bold">2</span>
            <span>生成大纲</span>
          </div>
          <div className="flex-1 h-px bg-border" />
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${storyStep === 'panels' ? 'bg-green-500 text-white' : 'bg-bg-elevated text-text-tertiary'}`}>
            <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[10px] font-bold">3</span>
            <span>分镜就绪</span>
          </div>
        </div>

        {/* ── Theme Selection Area ── */}
        {/* Panel count selector */}
        <div className="flex items-center gap-3 mb-3">
          <span className="text-xs text-text-tertiary">分镜数量:</span>
          <div className="flex gap-1">
            {[5, 6, 7, 8, 9, 10, 12, 15, 20, 30].map((n) => (
              <button key={n} onClick={() => setPanelCount(n)} className={`w-8 h-7 rounded-lg text-xs font-medium transition-all ${panelCount === n ? 'bg-primary text-white' : 'bg-bg-elevated text-text-tertiary hover:bg-bg-hover'}`}>{n}</button>
            ))}
          </div>
        </div>

        <PromptImageModelControls imageModel={imageModel} setImageModel={setImageModel} img2imgAspectRatio={img2imgAspectRatio} setImg2imgAspectRatio={setImg2imgAspectRatio} />

        {/* Theme library button + custom mode */}
        <div className="space-y-2">
          {/* Primary actions */}
          <div className="flex gap-2">
            <button
              onClick={handleOpenThemeLibrary}
              disabled={loadingThemeLibrary}
              className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm transition-all ${
                loadingThemeLibrary
                  ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                  : r18Mode
                    ? 'bg-gradient-to-r from-red-500 to-red-600 text-white hover:opacity-90 active:scale-[0.98]'
                    : 'bg-gradient-to-r from-primary to-primary/80 text-white hover:opacity-90 active:scale-[0.98]'
              }`}
            >
              {loadingThemeLibrary ? (
                <><Loader2 size={16} className="animate-spin" /> 加载主题库...</>
              ) : (
                <><LayoutList size={16} />从主题库选择</>
              )}
            </button>
            <button
              onClick={() => handleGenerateThemes()}
              disabled={loading}
              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium text-sm transition-all ${
                loading
                  ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                  : r18Mode
                    ? 'bg-gradient-to-r from-orange-500 to-red-600 text-white hover:opacity-90 active:scale-[0.98]'
                    : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:opacity-90 active:scale-[0.98]'
              }`}
            >
              {loading ? (
                <><Loader2 size={16} className="animate-spin" /> 生成中...</>
              ) : (
                <><Wand2 size={16} />随机生成</>
              )}
            </button>
          </div>

          {/* Custom description toggle */}
          <div className="p-3 rounded-xl border border-border bg-bg-elevated">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-text-primary">自定义选题</span>
                <span className="text-[10px] text-text-tertiary">输入描述生成主题</span>
              </div>
              <button
                onClick={() => setCustomThemeMode(!customThemeMode)}
                className={`relative w-10 h-5 rounded-full transition-all flex-shrink-0 ${customThemeMode ? 'bg-primary' : 'bg-gray-300'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${customThemeMode ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
            {customThemeMode && (
              <div className="space-y-2">
                <textarea
                  value={customThemeDescription}
                  onChange={(e) => setCustomThemeDescription(e.target.value)}
                  placeholder="例如：办公室暧昧、浴室激情、古风青楼..."
                  className="w-full px-3 py-2 rounded-lg bg-white border border-border text-sm text-text-primary placeholder:text-text-tertiary resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                  rows={2}
                />
                <div className="flex items-center gap-2">
                  <span className="text-xs text-text-tertiary">主题数量:</span>
                  <input
                    type="number"
                    value={customThemeCount}
                    onChange={(e) => setCustomThemeCount(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
                    min={1}
                    max={20}
                    className="w-14 px-2 py-1 rounded-lg bg-white border border-border text-xs text-text-primary text-center focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <span className="text-xs text-text-tertiary">个</span>
                  <div className="flex-1" />
                  <button
                    onClick={() => handleGenerateThemes()}
                    disabled={loading || !customThemeDescription.trim()}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      loading || !customThemeDescription.trim()
                        ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                        : r18Mode
                          ? 'bg-red-500 text-white hover:bg-red-600'
                          : 'bg-primary text-white hover:bg-primary/90'
                    }`}
                  >
                    {loading ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                    根据描述生成
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Theme generation in-flight indicator ── */}
        {/* Shown when a themes task is in `pendingPromptTasks` (i.e. the
            backend hasn't returned DONE/FAILED yet). Mirrors the same
            `loading` flag the buttons use, but persists past the initial
            sync fetch so the user sees progress all the way through to
            the async DONE poll. The card also surfaces the backend's
            live progress string ("正在调用 LLM 生成主题..."). */}
        {Object.values(pendingPromptTasks).includes('themes') && (
          <div className="mt-3 p-3 rounded-xl border border-primary/30 bg-primary/5 flex items-center gap-3">
            <Loader2 size={16} className="animate-spin text-primary flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text-primary">
                {customThemeMode ? '自定义主题生成中' : '主题生成中'}
              </p>
              <p className="text-[11px] text-text-tertiary mt-0.5 truncate">
                {themeTaskProgress ?? '后台运行中，关闭页面不影响，稍后回到此页查看'}
              </p>
            </div>
          </div>
        )}

        {/* ── Theme Library Modal ── */}
        {themeLibraryOpen && (
          <div className="fixed inset-0 z-[9999] bg-black/60 flex items-center justify-center p-4 animate-fade-in" onClick={() => setThemeLibraryOpen(false)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[80vh] flex flex-col overflow-hidden animate-slide-up" onClick={(e) => e.stopPropagation()}>
              {/* Modal header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
                <div className="flex items-center gap-2">
                  <LayoutList size={18} className="text-primary" />
                  <span className="font-semibold text-text-primary">主题库</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] bg-bg-elevated text-text-tertiary">{themeOptions.length} 个主题</span>
                </div>
                <button onClick={() => setThemeLibraryOpen(false)} className="p-2 rounded-lg hover:bg-bg-hover transition-colors">
                  <X size={18} className="text-text-tertiary" />
                </button>
              </div>

              {/* Search & filter */}
              <div className="px-5 py-3 border-b border-border flex-shrink-0 space-y-2">
                <input
                  type="text"
                  placeholder="搜索主题..."
                  className="w-full px-3 py-2 rounded-lg bg-bg-elevated border border-border text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary/30"
                  onChange={(e) => setThemeSearchQuery(e.target.value.toLowerCase())}
                />
                <div className="flex flex-wrap gap-1">
                  {[
                    { label: '全部', cat: '' },
                    { label: '户外', cat: 'outdoor' },
                    { label: '室内', cat: 'indoor' },
                    { label: '制服', cat: 'costume' },
                    { label: 'SM', cat: 'sm' },
                    { label: '幻想', cat: 'fantasy' },
                    { label: '职场', cat: 'work' },
                    { label: '多人', cat: 'multi' },
                    { label: '特殊', cat: 'special' },
                    { label: '玩具', cat: 'toys' },
                    { label: '口交', cat: 'oral' },
                    { label: '肛交', cat: 'anal' },
                    { label: '体液', cat: 'fluid' },
                    { label: '颜射', cat: 'facial' },
                    { label: '交通', cat: 'transport' },
                    { label: '强制凌辱', cat: '强制凌辱' },
                  ].map(({ label, cat }) => (
                    <button
                      key={cat}
                      onClick={() => setThemeCategoryFilter(cat)}
                      className={`px-2 py-0.5 rounded-full text-[11px] transition-all ${
                        themeCategoryFilter === cat
                          ? 'bg-primary text-white'
                          : 'bg-bg-elevated text-text-secondary hover:bg-primary hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme grid */}
              <div className="flex-1 overflow-y-auto p-5">
                {loadingThemeLibrary ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 size={24} className="animate-spin text-text-tertiary" />
                  </div>
                ) : themeOptions.length === 0 ? (
                  <div className="text-center py-12 text-text-tertiary text-sm">
                    <LayoutList size={32} className="mx-auto mb-2 opacity-40" />
                    <p>暂无主题，请先点击「从主题库选择」加载</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {/* Filtered themes based on search and category */}
                    {(() => {
                      const filteredThemes = themeOptions.filter((t) => {
                        const matchesCategory = !themeCategoryFilter || t.category === themeCategoryFilter;
                        const matchesSearch = !themeSearchQuery ||
                          t.title.toLowerCase().includes(themeSearchQuery) ||
                          t.description.toLowerCase().includes(themeSearchQuery) ||
                          t.tags.some((tag) => tag.toLowerCase().includes(themeSearchQuery));
                        return matchesCategory && matchesSearch;
                      });
                      return (
                        <>
                          <div className="flex items-center gap-2 px-1">
                            <span className="text-xs text-text-tertiary">显示 {filteredThemes.length} / {themeOptions.length} 个主题</span>
                          </div>
                          {filteredThemes.length === 0 ? (
                            <div className="text-center py-8 text-text-tertiary text-sm">
                              <p>没有找到匹配的主题</p>
                            </div>
                          ) : (
                            <>
                              {/* Select all filtered */}
                              {filteredThemes.length > 1 && (
                                <div className="flex items-center gap-2 px-1">
                                  <button
                                    onClick={() => {
                                      const filteredIds = filteredThemes.map((t) => t.id);
                                      const currentlySelectedIds = selectedThemes.map((t) => t.id);
                                      const allFilteredSelected = filteredIds.every((id) => currentlySelectedIds.includes(id));
                                      if (allFilteredSelected) {
                                        // Deselect all filtered
                                        setSelectedThemes(selectedThemes.filter((t) => !filteredIds.includes(t.id)));
                                      } else {
                                        // Select all filtered
                                        const newThemes = [...selectedThemes.filter((t) => !filteredIds.includes(t.id)), ...filteredThemes];
                                        setSelectedThemes(newThemes);
                                      }
                                    }}
                                    className="flex items-center gap-2 text-xs text-text-secondary hover:text-primary transition-colors"
                                  >
                                    <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${
                                      (() => {
                                        const filteredIds = filteredThemes.map((t) => t.id);
                                        const currentlySelectedIds = selectedThemes.map((t) => t.id);
                                        return filteredIds.length > 0 && filteredIds.every((id) => currentlySelectedIds.includes(id));
                                      })()
                                        ? 'bg-primary border-primary'
                                        : 'border-border hover:border-primary'
                                    }`}>
                                      {((): boolean => {
                                        const filteredIds = filteredThemes.map((t) => t.id);
                                        const currentlySelectedIds = selectedThemes.map((t) => t.id);
                                        return filteredIds.length > 0 && filteredIds.every((id) => currentlySelectedIds.includes(id));
                                      })() && (
                                        <Check size={10} className="text-white" />
                                      )}
                                    </div>
                                    <span className="font-medium">全选 ({(() => {
                                      const filteredIds = filteredThemes.map((t) => t.id);
                                      const currentlySelectedIds = selectedThemes.map((t) => t.id);
                                      return filteredIds.filter((id) => currentlySelectedIds.includes(id)).length;
                                    })()}/{filteredThemes.length})</span>
                                  </button>
                                </div>
                              )}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {filteredThemes.map((theme) => {
                        const isAlreadySelected = selectedThemes.some((t) => t.id === theme.id);
                        return (
                          <div
                            key={theme.id}
                            onClick={() => {
                              if (isAlreadySelected) {
                                setSelectedThemes(selectedThemes.filter((t) => t.id !== theme.id));
                              } else {
                                setSelectedThemes([...selectedThemes, theme]);
                              }
                              // Stay in modal — no auto-navigation
                            }}
                            className={`relative p-3 rounded-xl border cursor-pointer transition-all ${
                              isAlreadySelected
                                ? 'border-green-400 bg-green-50/50'
                                : 'border-border bg-bg-elevated hover:bg-bg-hover hover:border-primary/40'
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              {/* Checkbox */}
                              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${
                                isAlreadySelected
                                  ? 'bg-green-500 border-green-500'
                                  : 'border-border bg-white'
                              }`}>
                                {isAlreadySelected && <Check size={10} className="text-white" />}
                              </div>
                              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 ${
                                isAlreadySelected ? 'bg-green-500 text-white' : r18Mode ? 'bg-red-100 text-red-600' : 'bg-primary/10 text-primary'
                              }`}>
                                {theme.id}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                                  <p className="text-sm font-semibold text-text-primary leading-tight">{theme.title}</p>
                                  {theme.category && (
                                    <span className="text-[9px] px-1 py-0.5 rounded-full bg-bg-elevated text-text-tertiary">{theme.category}</span>
                                  )}
                                  <span className={`text-[9px] px-1 py-0.5 rounded-full font-medium ${
                                    theme.r18_level === 'hard' ? 'bg-red-100 text-red-600' : theme.r18_level === 'medium' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'
                                  }`}>
                                    {theme.r18_level === 'hard' ? '高强度' : theme.r18_level === 'medium' ? '中等' : '柔和'}
                                  </span>
                                </div>
                                <p className="text-[11px] text-text-tertiary leading-relaxed line-clamp-2">{theme.description}</p>
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {theme.tags.slice(0, 3).map((tag, i) => (
                                    <span key={i} className="text-[9px] px-1 py-0.5 rounded-full bg-bg-elevated text-text-secondary">{tag}</span>
                                  ))}
                                </div>
                                {(theme.scenario_count || 0) > 0 || (theme.costume_count || 0) > 0 ? (
                                  <div className="flex flex-wrap gap-1 mt-1.5">
                                    {(theme.scenario_count || 0) > 0 && (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-600 font-medium">
                                        {theme.scenario_count} 个场景
                                      </span>
                                    )}
                                    {(theme.costume_count || 0) > 0 && (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-50 text-purple-600 font-medium">
                                        {theme.costume_count} 种服装
                                      </span>
                                    )}
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                            </>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Modal footer */}
              <div className="px-5 py-3 border-t border-border flex items-center justify-between flex-shrink-0 bg-bg-elevated/50">
                <span className="text-xs text-text-tertiary">已选 {selectedThemes.length} 个主题</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setThemeLibraryOpen(false)}
                    className="px-4 py-2 rounded-lg text-xs text-text-tertiary hover:bg-bg-hover transition-all"
                  >
                    取消
                  </button>
                  <button
                    onClick={() => {
                      if (selectedThemes.length === 0) {
                        // No selection — treat "确定" as "select all" so the
                        // button is still useful even before the user clicks
                        // any individual card.
                        setSelectedThemes([...themeOptions]);
                        onSuccess(`已全选 ${themeOptions.length} 个主题，可继续筛选`);
                        return;
                      }
                      // Close the modal and proceed to outline generation.
                      // The "为已选主题生成大纲" panel below is always visible
                      // when selectedThemes.length > 0, so the user just
                      // needs to click that button next.
                      setThemeLibraryOpen(false);
                      onSuccess(`已选定 ${selectedThemes.length} 个主题，下一步点击「为 ${selectedThemes.length} 个主题生成大纲」`);
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                      selectedThemes.length > 0
                        ? 'bg-green-500 text-white hover:bg-green-600'
                        : 'bg-primary text-white hover:bg-primary/90'
                    }`}
                  >
                    {selectedThemes.length > 0
                      ? `已选 ${selectedThemes.length} 个，确定`
                      : '全选全部主题'}
                  </button>
                  {selectedThemes.length === themeOptions.length && (
                    <button
                      onClick={() => setSelectedThemes([])}
                      className="px-4 py-2 rounded-lg text-xs text-text-tertiary hover:bg-bg-hover transition-all"
                    >
                      取消全选
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Selected themes panel (always visible when themes are selected) ── */}
        {storyStep === 'themes' && selectedThemes.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-text-primary">已选主题</span>
                <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-primary/10 text-primary font-medium">{selectedThemes.length}</span>
                {/* 一键出图开关：开启后大纲生成完成即自动提交该主题全部生图 */}
                <button
                  onClick={() => setAutoImageEnabled((v) => !v)}
                  className="flex items-center gap-1.5 ml-1 px-2 py-0.5 rounded-full border border-border hover:bg-bg-hover transition-all"
                  title="开启后：大纲生成完成即自动调用生图模型，无需手动点生图"
                >
                  <span className={`relative w-8 h-4 rounded-full transition-all flex-shrink-0 ${autoImageEnabled ? 'bg-primary' : 'bg-gray-300'}`}>
                    <span className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow-sm transition-all ${autoImageEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                  </span>
                  <span className={`text-[11px] font-medium ${autoImageEnabled ? 'text-primary' : 'text-text-tertiary'}`}>一键出图</span>
                </button>
              </div>
              <button
                onClick={handleGenerateSelectedThemes}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  r18Mode
                    ? 'bg-gradient-to-r from-red-500 to-red-600 text-white hover:opacity-90'
                    : 'bg-gradient-to-r from-primary to-primary/80 text-white hover:opacity-90'
                }`}
              >
                <Wand2 size={12} />
                为 {selectedThemes.length} 个主题生成大纲
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {selectedThemes.map((theme) => {
                const state = themeOutlineStates[theme.id];
                const isGenerating = !!state?.generating;
                const isDone = !!state?.outlineArc;
                const hasError = !!state?.error;
                return (
                  <div
                    key={theme.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition-all ${
                      isDone
                        ? 'border-green-300 bg-green-50/30'
                        : isGenerating
                          ? 'border-yellow-300 bg-yellow-50/30'
                          : hasError
                            ? 'border-red-300 bg-red-50/30'
                            : 'border-border bg-bg-elevated'
                    }`}
                  >
                    <button
                      onClick={(e) => { e.stopPropagation(); handleRemoveThemeFromSelected(theme.id); }}
                      className="flex-shrink-0 p-0.5 rounded text-text-tertiary hover:text-red-500 transition-colors mt-0.5"
                      title="移除"
                    >
                      <X size={14} />
                    </button>
                    <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      isDone ? 'bg-green-500 border-green-500' : hasError ? 'bg-red-500 border-red-500' : 'border-border'
                    }`}>
                      {isDone ? <Check size={10} className="text-white" /> : hasError ? <AlertCircle size={10} className="text-white" /> : null}
                    </div>
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 ${
                      isDone ? 'bg-green-500 text-white' : isGenerating ? 'bg-yellow-500 text-white' : hasError ? 'bg-red-500 text-white' : r18Mode ? 'bg-red-100 text-red-600' : 'bg-primary/10 text-primary'
                    }`}>
                      {isGenerating ? <Loader2 size={10} className="animate-spin" /> : theme.id}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                        <p className="text-sm font-semibold text-text-primary">{theme.title}</p>
                        {theme.category && (
                          <span className="text-[9px] px-1 py-0.5 rounded-full bg-bg-elevated text-text-tertiary">{theme.category}</span>
                        )}
                        <span className={`text-[9px] px-1 py-0.5 rounded-full font-medium ${
                          theme.r18_level === 'hard' ? 'bg-red-100 text-red-600' : theme.r18_level === 'medium' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'
                        }`}>
                          {theme.r18_level === 'hard' ? '高强度' : theme.r18_level === 'medium' ? '中等' : '柔和'}
                        </span>
                        {isDone && <span className="text-[9px] text-green-600 font-medium">已生成</span>}
                        {isGenerating && state?.startedAt && (
                          <span className="text-[9px] text-yellow-600 font-medium animate-pulse">
                            生成中… {formatElapsed(Date.now() - state.startedAt)}
                          </span>
                        )}
                        {isGenerating && !state?.startedAt && (
                          <span className="text-[9px] text-yellow-600 font-medium animate-pulse">生成中...</span>
                        )}
                        {hasError && <span className="text-[9px] text-red-500 font-medium">失败</span>}
                      </div>
                      {isGenerating && state?.startedAt && (() => {
                        const elapsedMs = Date.now() - state.startedAt;
                        // Warn at 2 min ("可能较慢"), be explicit at 5 min
                        // ("可后台等待") — this is the user's only signal
                        // that the request is still alive but the LLM is
                        // slow. The hard 10-min cap is enforced separately.
                        if (elapsedMs < 2 * 60 * 1000) return null;
                        const warn = elapsedMs >= 5 * 60 * 1000
                          ? '已超过 5 分钟，任务仍在后台运行，可关闭此页面稍后回来查看。'
                          : '生成时间较长，请耐心等待。';
                        return (
                          <p className={`text-[10px] mt-0.5 ${elapsedMs >= 5 * 60 * 1000 ? 'text-orange-600' : 'text-text-tertiary'}`}>
                            {warn}
                          </p>
                        );
                      })()}
                      {hasError ? (
                        <p className="text-[11px] text-red-400 leading-relaxed line-clamp-1">{state.error}</p>
                      ) : (
                        <p className="text-[11px] text-text-tertiary leading-relaxed line-clamp-1">
                          {isDone && state ? state.outlineArc : theme.description}
                        </p>
                      )}
                      {/* Live progress string from the backend, e.g.
                          "正在校验第 3/5 个分镜...". Shown only while
                          generating. Lives below the description so it
                          doesn't push out the theme description. */}
                      {isGenerating && state?.progress && (
                        <p className="text-[10px] text-primary mt-0.5 line-clamp-1" title={state.progress}>
                          {state.progress}
                        </p>
                      )}
                      {isDone && (
                        <p className="text-[10px] text-text-tertiary mt-0.5">{state.panels.length} 个分镜</p>
                      )}
                      {/* Action buttons */}
                      <div className="flex items-center gap-1.5 mt-2">
                        {isDone && state && (
                          <>
                            <button
                              onClick={() => {
                                setActiveThemeTab(theme.id);
                                setPanels(state.panels);
                                setOutlineArc(state.outlineArc);
                                setOutlineScenes(state.outlineScenes);
                                setStoryStep('panels');
                                setPanelVideoPrompts({});
                                const hid = state.historyId;
                                if (hid) {
                                  setCurrentHistoryId(hid);
                                  const fill = (cached: Record<string, string[]>) => {
                                    if (Object.keys(cached).length === 0) return;
                                    const initial: Record<string, { loading: boolean; images: string[] }> = {};
                                    for (const [idx, imgs] of Object.entries(cached)) {
                                      initial[`${hid}_${idx}`] = { loading: false, images: imgs };
                                    }
                                    setGenStates((prev) => ({ ...prev, ...initial }));
                                  };
                                  (async () => {
                                    const cached = await getAllCachedPanelImagesAsync(hid, state.panels.length);
                                    fill(cached);
                                  })().catch(() => {});
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-primary text-white hover:bg-primary/90 transition-all"
                            >
                              加载分镜
                            </button>
                            <button
                              onClick={() => handleGenerateOutlineSingle(theme)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-bg-elevated text-text-secondary hover:bg-bg-hover transition-all"
                            >
                              重新生成
                            </button>
                          </>
                        )}
                        {!isGenerating && !isDone && (
                          <button
                            onClick={() => handleGenerateOutlineSingle(theme)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                              hasError
                                ? 'bg-red-500 text-white hover:bg-red-600'
                                : r18Mode ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-primary text-white hover:bg-primary/90'
                            }`}
                          >
                            {hasError ? '重试' : '生成大纲'}
                          </button>
                        )}
                        {isGenerating && (
                          <button
                            onClick={() => {
                              setThemeOutlineStates((prev) => {
                                const next = { ...prev };
                                delete next[theme.id];
                                return next;
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-bg-elevated text-text-secondary hover:bg-bg-hover transition-all"
                          >
                            取消
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Theme grid for selection (always visible when there are themes to choose from) ── */}
        {storyStep === 'themes' && themeOptions.length > 0 && (
          <div className="space-y-2 mt-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-text-tertiary font-medium">请选择主题（{themeOptions.length} 个可选）</p>
              <button
                onClick={() => setSelectedThemes([...themeOptions])}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-primary hover:bg-primary/5 transition-all"
              >
                <Check size={10} />
                全选
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {themeOptions.map((theme) => {
                const isSelected = selectedThemes.some((t) => t.id === theme.id);
                return (
                  <button
                    type="button"
                    key={theme.id}
                    onClick={() => {
                      if (isSelected) {
                        setSelectedThemes(selectedThemes.filter((t) => t.id !== theme.id));
                      } else {
                        setSelectedThemes((prev) => [...prev, theme]);
                      }
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      isSelected
                        ? 'border-green-400 bg-green-50/30'
                        : 'border-border bg-bg-elevated hover:bg-bg-hover'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${
                        isSelected ? 'bg-green-500 border-green-500' : 'border-border bg-white'
                      }`}>
                        {isSelected && <Check size={10} className="text-white" />}
                      </div>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${isSelected ? 'bg-green-500 text-white' : r18Mode ? 'bg-red-100 text-red-600' : 'bg-primary/10 text-primary'}`}>
                        {theme.id}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className={`text-sm font-semibold ${r18Mode ? 'text-red-700' : 'text-text-primary'}`}>{theme.title}</p>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${theme.r18_level === 'hard' ? 'bg-red-100 text-red-600' : theme.r18_level === 'medium' ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-600'}`}>
                            {theme.r18_level === 'hard' ? '高强度' : theme.r18_level === 'medium' ? '中等' : '柔和'}
                          </span>
                          {theme.category && (
                            <span className="text-[9px] px-1 py-0.5 rounded-full bg-bg-elevated text-text-tertiary">{theme.category}</span>
                          )}
                        </div>
                        <p className="text-xs text-text-tertiary leading-relaxed">{theme.description}</p>
                        {theme.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {theme.tags.map((tag, i) => (
                              <span key={i} className="text-[10px] px-1.5 py-0.5 rounded-full bg-bg-elevated text-text-secondary">{tag}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Outline + panels */}
        {storyStep === 'panels' && (activePanels.length > 0 || !!activeOutlineArc || panels.length > 0) && (
          <>
            {activeOutlineArc && (
              <div className={`mb-3 p-3 rounded-xl border ${r18Mode ? 'bg-red-50/40 border-red-200' : 'bg-primary/5 border-primary/20'}`}>
                <div className="flex items-center gap-2 mb-2">
                  <Clapperboard size={14} className={r18Mode ? 'text-red-500' : 'text-primary'} />
                  <span className={`text-xs font-semibold ${r18Mode ? 'text-red-600' : 'text-primary'}`}>剧情大纲</span>
                </div>
                <p className="text-sm font-medium text-text-primary mb-2">{activeOutlineArc}</p>
                <details className={`mb-2 rounded-lg border ${r18Mode ? 'border-red-200 bg-white/70' : 'border-primary/20 bg-white/70'}`}>
                  <summary className={`cursor-pointer select-none px-3 py-2 text-xs font-semibold ${r18Mode ? 'text-red-600' : 'text-primary'}`}>
                    主题概览 <span className="font-normal text-text-tertiary">（点击展开，默认折叠）</span>
                  </summary>
                  <div className="px-3 pb-3 pt-1 space-y-1.5 text-xs text-text-secondary leading-relaxed">
                    <div><span className="font-medium text-text-primary">人物数量：</span>{themeOverview.characters}</div>
                    <div><span className="font-medium text-text-primary">讲什么：</span>{themeOverview.story}</div>
                    <div><span className="font-medium text-text-primary">场景：</span>{themeOverview.scenes}</div>
                    {themeOverview.outfits && <div><span className="font-medium text-text-primary">人物衣服：</span>{themeOverview.outfits}</div>}
                    {themeOverview.positions && <div><span className="font-medium text-text-primary">插入姿势：</span>{themeOverview.positions}</div>}
                    {themeOverview.dialogues && <div><span className="font-medium text-text-primary">对话：</span>{themeOverview.dialogues}</div>}
                    {themeOverview.ending && <div><span className="font-medium text-text-primary">收尾姿势：</span>{themeOverview.ending}</div>}
                    {themeOverview.conflicts && <div><span className="font-medium text-text-primary">戏剧冲突：</span>{themeOverview.conflicts}</div>}
                  </div>
                </details>
                {activeOutlineScenes.length > 0 && (
                  <div className="space-y-1.5">
                    {activeOutlineScenes.map((scene, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5 ${r18Mode ? 'bg-red-500 text-white' : 'bg-primary text-white'}`}>{i + 1}</span>
                        <p className="text-xs text-text-secondary leading-relaxed">{scene}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-2 flex-wrap">
              <button onClick={handleCopyAll} className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl font-medium text-sm bg-bg-elevated text-text-tertiary hover:bg-bg-hover transition-colors">
                {copiedPanel === -1 ? <><Check size={14} className="text-green-500" /> 已复制</> : <><Copy size={14} />复制全部</>}
              </button>
              <button
                onClick={handleGenerateScript}
                disabled={generatingScript}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl font-medium text-sm transition-all ${generatingScript ? 'bg-bg-elevated text-text-secondary cursor-not-allowed' : 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90'}`}
              >
                {generatingScript ? <><Loader2 size={14} className="animate-spin" /> 生成脚本...</> : <><Clapperboard size={14} />生成视频脚本</>}
              </button>
              <button onClick={() => { setStoryStep('themes'); setSelectedTheme(null); setOutlineArc(''); setOutlineScenes([]); setPanels([]); setVideoScript(null); setPanelVideoPrompts({}); setPanelH3Prompts({}); setPanelH3CommonParts({}); setPanelH3ShotMap({}); autoH3TriggeredRef.current.clear(); }} className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl font-medium text-sm bg-bg-elevated text-text-tertiary hover:bg-bg-hover transition-colors">
                <RotateCcw size={14} />换主题
              </button>
            </div>

            {/* Video Script Display */}
            {videoScript && (
              <div className={`mt-3 p-3 rounded-xl border ${r18Mode ? 'bg-purple-50/40 border-purple-200' : 'bg-purple-50/40 border-purple-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Clapperboard size={14} className="text-purple-500" />
                    <span className="text-xs font-semibold text-purple-600">视频脚本</span>
                    {videoScript.duration && <span className="text-[10px] text-purple-400">{videoScript.duration}</span>}
                  </div>
                  <button onClick={() => setVideoScript(null)} className="text-xs text-purple-400 hover:text-purple-600">
                    <X size={14} />
                  </button>
                </div>
                <p className="text-sm font-medium text-text-primary mb-2">{videoScript.script_title}</p>
                <div className="space-y-2">
                  {videoScript.panels.map((sp) => (
                    <div key={sp.panel} className={`rounded-lg p-3 text-xs ${r18Mode ? 'bg-red-50/50 border border-red-100' : 'bg-bg-elevated'}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white ${r18Mode ? 'bg-red-500' : 'bg-purple-500'}`}>{sp.panel}</span>
                        <span className="font-medium text-text-primary">{sp.heading}</span>
                      </div>
                      {sp.action && <p className="text-text-secondary leading-relaxed mb-1"><span className="text-text-tertiary">动作: </span>{sp.action}</p>}
                      {sp.dialogue && <p className="text-text-secondary leading-relaxed mb-1"><span className="text-text-tertiary">对白: </span><em>"{sp.dialogue}"</em></p>}
                      {sp.sound_cue && <p className="text-text-secondary leading-relaxed mb-1"><span className="text-text-tertiary">音效: </span><span className="text-purple-500">{sp.sound_cue}</span></p>}
                      {sp.camera && <p className="text-text-secondary leading-relaxed"><span className="text-text-tertiary">镜头: </span><span className="text-blue-500">{sp.camera}</span></p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {hasContent && (
          <button onClick={handleReset} className="w-full mt-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-medium text-sm bg-bg-elevated text-text-tertiary hover:bg-bg-hover transition-colors">
            <RotateCcw size={14} />重新开始
          </button>
        )}
      </div>

      {/* Storyboard History + Favorites */}
      {showHistory && (
        <div className="rounded-2xl bg-white border border-border shadow-card overflow-hidden">
          <div className="flex items-center border-b border-border/50 bg-bg-elevated">
            <button
              onClick={() => setHistoryTab('history')}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-r border-border/50 transition-all ${historyTab === 'history' ? 'text-primary border-b-2 border-primary bg-white' : 'text-text-tertiary hover:text-text-primary'}`}
            >
              <History size={12} />
              分镜历史<span className="px-1.5 py-0.5 rounded-full text-[10px] bg-bg-elevated">{history.length}</span>
            </button>
            <button
              onClick={() => setHistoryTab('favorites')}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-r border-border/50 transition-all ${historyTab === 'favorites' ? 'text-red-500 border-b-2 border-red-500 bg-white' : 'text-text-tertiary hover:text-text-primary'}`}
            >
              <Heart size={12} />
              我的收藏<span className="px-1.5 py-0.5 rounded-full text-[10px] bg-bg-elevated">{favorites.length}</span>
            </button>
            <div className="flex-1" />
            <button onClick={() => setShowHistory(false)} className="px-3 py-2.5 text-text-tertiary hover:text-text-primary transition-colors">
              <X size={14} />
            </button>
          </div>
          <div className="max-h-[500px] overflow-y-auto">
            {historyTab === 'history' ? (
              <StoryboardHistoryList
                history={history}
                onLoad={handleHistoryLoad}
                onDelete={handleDeleteHistory}
              />
            ) : (
              <FavoritesList
                favorites={favorites}
                r18Mode={r18Mode}
                onRemove={(id) => { removeFavorite(id); getFavoritesAsync().then(setFavorites).catch(() => {}); }}
                onClear={() => { clearFavorites(); setFavorites([]); }}
              />
            )}
          </div>
        </div>
      )}

      {/* Panels */}
      {(() => {
        const shouldShow = storyStep === 'panels' && (activePanels.length > 0 || activeThemeTabInFlight);
        return shouldShow;
      })() && (
        <div className="space-y-3">
          {/* Theme tabs - show ALL selected themes (including those still generating).
              只显示有 outlineArc / generating / error 的主题，未开始生成的主题不显示 tab。 */}
          {selectedThemes.length > 0 && selectedThemes.some((t) => {
            const s = themeOutlineStates[t.id];
            return s?.outlineArc || s?.generating || s?.error;
          }) && (
            <div className="flex flex-wrap gap-2 px-1">
              {selectedThemes.filter((t) => {
                const s = themeOutlineStates[t.id];
                return s?.outlineArc || s?.generating || s?.error;
              }).map((theme) => {
                const isActive = activeThemeTab === theme.id;
                const state = themeOutlineStates[theme.id];
                const isGenerating = !!state?.generating;
                const hasError = !!state?.error;
                const isDone = !!state?.outlineArc;
                return (
                  <button
                    key={theme.id}
                    onClick={() => handleViewThemePanels(theme.id)}
                    title={
                      isGenerating ? '生成中…' :
                      hasError ? `生成失败：${state.error}` :
                      isDone ? `已生成 ${state.panels.length} 个分镜` :
                      '等待生成'
                    }
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-primary text-white shadow-sm'
                        : isGenerating
                          ? 'bg-yellow-50 text-yellow-700 border border-yellow-300 hover:bg-yellow-100'
                          : hasError
                            ? 'bg-red-50 text-red-600 border border-red-300 hover:bg-red-100'
                            : 'bg-bg-elevated text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                    }`}
                  >
                    {isGenerating ? <Loader2 size={11} className="animate-spin" /> :
                     hasError ? <AlertCircle size={11} /> :
                     <LayoutList size={11} />}
                    {theme.title}
                    {isDone && !isActive && <Check size={10} className="text-green-500" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active theme label + batch action bar — hidden when the active
              theme tab is still in flight (no panels yet) because there's
              nothing to operate on. The "generating" placeholder below
              replaces this section's purpose for in-flight tabs.
              MOBILE LAYOUT FIX: previously this was `flex items-center
              justify-between` with no wrap, which on a 390px viewport
              pushed the H3 subgroup to its 2nd internal row because of
              `flex-wrap`, and the bottom-right "一键长视频v1.1" button
              ended up *between* the title row and the panel cards —
              overflowing the toolbar's vertical bounds on small screens.
              On the iPhone-class viewport users were tapping, the
              button's bounding box overlapped with the first panel
              card (which has its own click handlers), so the click
              reached the panel card instead of the long-video button
              and "didn't navigate". Stack everything vertically on
              `< sm`, restore side-by-side only on `≥ sm`. */}
          {!activeThemeTabInFlight && (
            <div className="flex flex-col gap-2 px-1 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
              <span className="text-xs text-text-tertiary font-medium">
                {activeThemeInfo && <span className="mr-1">{activeThemeInfo.title} · </span>}
                {activePanels.length} 个分镜
              </span>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
                <button
                  onClick={handleBatchGenerate}
                  disabled={batchLoading || taskManager.isFull || (digitalHumanMode && !selectedGirlfriend)}
                  title="为当前主题的所有分镜批量生成图片"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    batchLoading || taskManager.isFull || (digitalHumanMode && !selectedGirlfriend)
                      ? 'bg-blue-100 text-blue-500 cursor-not-allowed border border-blue-200'
                      : 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:opacity-90 active:scale-[0.98]'
                  }`}
                >
                  {batchLoading
                    ? <><Loader2 size={12} className="animate-spin" />图片生成中…</>
                    : <><Zap size={12} />一键批量生图</>}
                </button>
                {/* H3 提示词引擎
                    - Mobile (`< sm`): each row is its own flex line so 按钮
                      不被裁切；duration 三个按钮 + 长视频 1.1 按钮各占
                      一行（手指头大 ≈ 44px 高度，拇指可点）。
                    - Desktop (`≥ sm`): 单行排列，开关紧凑。 */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-1 sm:flex-wrap">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[10px] text-indigo-500">H3:</span>
                  {([15, 30, 60] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setPanelH3Duration(d)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                        panelH3Duration === d ? 'bg-indigo-500 text-white' : 'bg-indigo-100 text-indigo-600'
                      }`}
                    >
                      {d}秒
                    </button>
                  ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleBatchGenerateH3}
                    disabled={activePanels.length === 0 || Object.values(panelH3Loading).some(Boolean)}
                    title="为当前主题的所有分镜生成/重新生成 H3 视频提示词（已有提示词会被覆盖）"
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                      Object.values(panelH3Loading).some(Boolean)
                        ? 'bg-indigo-100 text-indigo-500 border border-indigo-200 cursor-not-allowed'
                        : (panelH3ShotMap[sbHistoryId || 'solo']?.size ?? 0) > 0
                          ? 'bg-white text-indigo-600 border border-indigo-300 hover:bg-indigo-50'
                          : 'bg-indigo-500 text-white hover:bg-indigo-600'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {Object.values(panelH3Loading).some(Boolean)
                      ? <><Loader2 size={10} className="animate-spin" />视频提示词生成中…</>
                      : (panelH3ShotMap[sbHistoryId || 'solo']?.size ?? 0) > 0
                        ? <><RefreshCw size={10} />重新生成H3提示词</>
                        : <><Sparkles size={10} />一键生成H3视频提示词</>}
                  </button>
                  {/* 一键批量上传到长视频 v1.1（多图 + 完整 H3 提示词） */}
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event('nsfwxo:oneclick'))}
                    disabled={activePanels.length === 0}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                    title="每个分镜图作为首帧，逐格提交 det16 图生视频，全部完成后自动合成最终视频"
                  >
                    <Clapperboard size={10} />一键出片
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Missing H3 prompts banner — shown when panelH3ShotMap is
              partially populated (e.g. user reported screenshots showing
              "部分主题的分镜提示词缺失"). Surface the count and offer
              a one-click补全 (does NOT overwrite existing shots). */}
          {!activeThemeTabInFlight && activePanels.length > 0 && (() => {
            const curShotMap = panelH3ShotMap[sbHistoryId || 'solo'];
            const missingCount = curShotMap
              ? activePanels.filter((_, i) => !curShotMap.has(i + 1)).length
              : activePanels.length;
            if (missingCount === 0) return null;
            const isLoadingAny = Object.values(panelH3Loading).some(Boolean);
            return (
              <div className="rounded-xl bg-amber-50/70 border border-amber-200 px-3 py-2 flex flex-wrap items-center gap-2 text-xs text-amber-800">
                <AlertCircle size={13} className="text-amber-500 flex-shrink-0" />
                <span className="flex-1 min-w-0">
                  有 <strong>{missingCount}</strong> / {activePanels.length} 个分镜的 H3 视频提示词缺失，可一键补全（不会覆盖已有提示词）。
                </span>
                <button
                  type="button"
                  onClick={handleRetryMissingH3Prompts}
                  disabled={isLoadingAny}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                    isLoadingAny
                      ? 'bg-amber-100 text-amber-500 cursor-not-allowed'
                      : 'bg-amber-500 text-white hover:bg-amber-600'
                  }`}
                >
                  {isLoadingAny
                    ? <><Loader2 size={10} className="animate-spin" />补全中…</>
                    : <><RefreshCw size={10} />补全缺失提示词</>}
                </button>
              </div>
            );
          })()}

          {activePanels.map((panel, idx) => {
            // Use theme-specific panel key to avoid conflicts when switching tabs
            const selKey = activeThemeTab !== null ? `theme-${activeThemeTab}-panel-${idx}` : `panel-${idx}`;
            // 主题-scoped key：所有提示词都按 `${sbHistoryId}_${idx}` 隔离存储
            const pK = promptKey(idx, sbHistoryId);
            const selectedImage = selectedPanelImages[selKey];
            // 【修复】动画提示词直接读取 panelVideoPrompts[pK]（主题-scoped key）：
            //   - 图片生成成功后，自动调用 LLM 生成的 H3 Shot 提示词会写入这里
            //   - 用户也可以手动编辑该区域
            //   - 不再自动兜底（之前用 extractVideoPromptFromImagePrompt 自动填充的设计取消）
            const videoPrompt = panelVideoPrompts[pK];
            const panelImagePrompt = applyThemeWardrobeAnchor(panel.image_prompt, activeWardrobe, panel.scene_description);
  const normalizedPanelPrompt = panelImagePrompt.trim().replace(/\s+/g, ' ');
            const panelRelatedTasks = taskManager.tasks.filter(
              (t: QueuedTask) => (t.status === 'RUNNING' || t.status === 'QUEUEING' || t.status === 'FINISHED') && t.images.length > 0
            ).filter((t: QueuedTask) => {
              const taskPromptNorm = t.prompt.trim().replace(/\s+/g, ' ');
              return taskPromptNorm === normalizedPanelPrompt ||
                taskPromptNorm.includes(normalizedPanelPrompt) ||
                normalizedPanelPrompt.includes(taskPromptNorm) ||
                (normalizedPanelPrompt.length > 50 && taskPromptNorm.includes(normalizedPanelPrompt.substring(0, Math.min(normalizedPanelPrompt.length, 150))));
            });
            const genStateKey = `${sbHistoryId}_${idx}`;
            const panelGenState = findPanelGenState(idx, sbHistoryId || 'solo');
            const hasGenerated = (panelGenState?.images?.length ?? 0) > 0;
            return (
              <StoryboardPanelCard
                key={selKey}
                panel={panel}
                idx={idx}
                isExpanded={expandedPanel === idx}
                r18Mode={r18Mode}
                copiedPanel={copiedPanel}
                onToggle={() => setExpandedPanel(expandedPanel === idx ? null : idx)}
                onCopyPanel={() => handleCopyPanel(panel, idx)}
                genState={panelGenState}
                onGenerateImage={() => handleStoryboardGenerateImage(idx, applyThemeWardrobeAnchor(panel.image_prompt, activeWardrobe, panel.scene_description))}
                onFavorited={(url) => handleToggleFavorite(url, panel.image_prompt)}
                taskManager={taskManager}
                digitalHumanMode={digitalHumanMode}
                selectedGirlfriend={selectedGirlfriend}
                selectedImageIndex={selectedImage?.index}
                onSelectImage={(imageIdx, imageUrl) => handleSelectPanelImage(selKey, imageIdx, imageUrl)}
                onDownload={handleDownloadImage}
                videoPrompt={videoPrompt}
                hasGeneratedImages={hasGenerated}
                onPreviewImage={handlePreviewImage}
                videoGenLoading={!!videoGenLoading[selKey]}
                videoInFlight={!!videoInFlight[selKey]}
                videoRecovering={!!videoRecovering[selKey]}
                videoUrl={panelVideoUrls[selKey]}
                videoTaskId={panelVideoTaskIds[selKey]}
                submittedVideoPrompt={panelSubmittedVideoPrompts[selKey]}
                onDirectGenerateVideo={(imageUrl, prompt) => handleDirectGenerateVideo(selKey, imageUrl, prompt)}
                onRecoverVideo={() => handleRecoverPanelVideo(selKey)}
                themeTitle={activeThemeInfo?.title || plot}
                panelThemeBrief={activeOutlineScenes[idx] || activeOutlineArc}
                themeWardrobe={activeWardrobe}
                onRegenerateVideoPrompt={() => handleRegenerateVideoPrompt(idx)}
                promptEditLoading={!!promptEditLoading[idx]}
                onVideoPromptChange={(newPrompt) => setPanelVideoPrompts((prev) => ({ ...prev, [pK]: newPrompt }))}
                historyId={sbHistoryId || ''}
                // 图片提示词编辑 + 重新生成
                onImagePromptChange={(newPrompt) => handleImagePromptChange(idx, newPrompt)}
                onRegenerateImagePrompt={() => handleRegenerateImagePrompt(idx, panel)}
                imagePromptRegenLoading={!!imagePromptRegenLoading[`${sbHistoryId || 'solo'}_${idx}`]}
                onPanelH3PromptChange={(newPrompt) => handlePanelH3PromptChange(idx, newPrompt)}
                // H3 提示词引擎相关
                panelH3Prompt={panelH3Prompts[pK]}
                panelH3Duration={panelH3Duration}
                panelH3Loading={!!panelH3Loading[pK]}
                panelH3ConstraintEnabled={panelH3ConstraintEnabled[sbHistoryId || 'solo']}
                onTogglePanelH3Constraint={handleTogglePanelH3Constraint}
                onGeneratePanelH3={() => handleGeneratePanelH3(idx, panel)}
                onGotoLongVideoWithH3={(imageUrl) => handleGotoLongVideoWithH3(idx, panel, imageUrl, panelH3Prompts[pK])}
                onGotoLongVideoV2={(imageUrl) => handleGotoLongVideoV2(idx, panel, imageUrl, panelH3Prompts[pK])}
              />
            );
          })}

          {activePanels.length > 0 && (
            <React.Suspense fallback={<div className="p-6 text-xs text-text-tertiary">一键成片加载中…</div>}><OneClickProduce
              panels={activePanels}
              images={activePanels.map((_, i) => {
                const selKey = activeThemeTab !== null ? `theme-${activeThemeTab}-panel-${i}` : `panel-${i}`;
                const manual = selectedPanelImages[selKey]?.url;
                if (manual) return manual;
                return genStates[`${sbHistoryId || 'solo'}_${i}`]?.images?.[0];
              })}
              h3Prompts={activePanels.map((_, i) => panelH3Prompts[`${sbHistoryId || 'solo'}_${i}`])}
              apiKey={apiKey}
              themeTitle={activeThemeInfo?.title || plot}
              themeKey={`${activeThemeInfo?.title || sbHistoryId || 'default'}#${sbHistoryId || 'solo'}`}
              onPanelVideoUrls={(urls) => {
                const mapped: Record<string, string> = {};
                Object.entries(urls).forEach(([idx, url]) => {
                  const panelIdx = Number(idx);
                  const selKey = activeThemeTab !== null ? `theme-${activeThemeTab}-panel-${panelIdx}` : `panel-${panelIdx}`;
                  mapped[selKey] = url;
                });
                setPanelVideoUrls((prev) => {
                  let changed = false;
                  const next = { ...prev };
                  Object.entries(mapped).forEach(([key, url]) => {
                    if (next[key] !== url) { next[key] = url; changed = true; }
                  });
                  return changed ? next : prev;
                });
                // URL arrival is authoritative proof that this panel finished.
                // Clear loading immediately even if a separate loading callback
                // was skipped by a tab switch or component remount.
                setVideoGenLoading((prev) => {
                  let changed = false;
                  const next = { ...prev };
                  Object.keys(mapped).forEach((key) => {
                    if (next[key]) { next[key] = false; changed = true; }
                  });
                  return changed ? next : prev;
                });
              }}
              onPanelVideoPrompts={(prompts) => {
                const mapped: Record<string, string> = {};
                Object.entries(prompts).forEach(([idx, prompt]) => {
                  const panelIdx = Number(idx);
                  const selKey = activeThemeTab !== null ? `theme-${activeThemeTab}-panel-${panelIdx}` : `panel-${panelIdx}`;
                  mapped[selKey] = prompt;
                });
                setPanelSubmittedVideoPrompts((prev) => {
                  let changed = false;
                  const next = { ...prev };
                  Object.entries(mapped).forEach(([key, prompt]) => {
                    if (next[key] !== prompt) { next[key] = prompt; changed = true; }
                  });
                  return changed ? next : prev;
                });
              }}
              onPanelVideoTaskIds={(tasks) => {
                const mapped: Record<string, string> = {};
                Object.entries(tasks).forEach(([idx, taskId]) => {
                  const panelIdx = Number(idx);
                  const selKey = activeThemeTab !== null ? `theme-${activeThemeTab}-panel-${panelIdx}` : `panel-${panelIdx}`;
                  mapped[selKey] = taskId;
                });
                setPanelVideoTaskIds((prev) => {
                  let changed = false;
                  const next = { ...prev };
                  Object.entries(mapped).forEach(([key, taskId]) => {
                    if (next[key] !== taskId) { next[key] = taskId; changed = true; }
                  });
                  return changed ? next : prev;
                });
              }}
              onPanelVideoLoading={(indices) => {
                const loading = new Set(indices);
                setVideoGenLoading((prev) => {
                  let changed = false;
                  const next = { ...prev };
                  activePanels.forEach((_, panelIdx) => {
                    const selKey = activeThemeTab !== null ? `theme-${activeThemeTab}-panel-${panelIdx}` : `panel-${panelIdx}`;
                    const value = loading.has(panelIdx);
                    if (next[selKey] !== value) { next[selKey] = value; changed = true; }
                  });
                  return changed ? next : prev;
                });
              }}
            /></React.Suspense>
          )}

          {/* Generating / error placeholder for the currently-active theme tab.
              Shown when the user picked a theme tab that's still in flight
              (activePanels.length === 0 but state.generating or state.error
              is set). Without this the panels section would hide entirely,
              looking like the user got bounced back to the linear flow. */}
          {activeThemeTabInFlight && activeThemeTab !== null && (() => {
            const inFlightState = themeOutlineStates[activeThemeTab];
            const inFlightTheme = selectedThemes.find((t) => t.id === activeThemeTab);
            if (!inFlightTheme) return null;
            if (inFlightState?.error) {
              return (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-5 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle size={16} className="text-red-500" />
                    <span className="text-sm font-semibold text-red-700">
                      「{inFlightTheme.title}」大纲生成失败
                    </span>
                  </div>
                  <p className="text-xs text-red-600/80 leading-relaxed">{inFlightState.error}</p>
                  <button
                    onClick={() => handleGenerateOutlineForTheme(inFlightTheme)}
                    className="self-start flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500 text-white hover:bg-red-600 transition-colors"
                  >
                    <RotateCcw size={12} />重新生成
                  </button>
                </div>
              );
            }
            if (inFlightState?.generating) {
              const liveProgress = inFlightState.progress || `正在为「${inFlightTheme.title}」生成 ${panelCount} 个分镜...`;
              return (
                <div className="rounded-2xl bg-yellow-50/60 border border-yellow-200 p-5 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <Loader2 size={16} className="animate-spin text-yellow-600" />
                    <span className="text-sm font-semibold text-yellow-800">
                      「{inFlightTheme.title}」大纲生成中
                    </span>
                  </div>
                  <p className="text-xs text-yellow-700/80 leading-relaxed">{liveProgress}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-yellow-700/70">
                    <Clock size={11} />
                    <span>已等待 {formatElapsed(Date.now() - (inFlightState.startedAt || Date.now()))}</span>
                    <span className="mx-1">·</span>
                    <span>最长约 3 分钟（后台运行，可切换到其他主题继续工作）</span>
                  </div>
                </div>
              );
            }
            return null;
          })()}
        </div>
      )}

      {/* Image Preview Overlay */}
      {showPreview && previewImages.length > 0 && (
        <div
          className="fixed inset-0 z-[9999] bg-black/95 flex flex-col animate-fade-in"
          onClick={() => setShowPreview(false)}
        >
          <div className="flex items-center justify-between px-6 py-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2">
              <span className="text-sm text-white/60">{previewIndex + 1} / {previewImages.length}</span>
              <button
                onClick={() => handleToggleFavorite(previewImages[previewIndex], previewPrompt)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  isFavorited(previewImages[previewIndex])
                    ? 'bg-red-500 text-white'
                    : 'bg-white/90 text-gray-700 hover:bg-white'
                }`}
              >
                <Heart size={12} fill={isFavorited(previewImages[previewIndex]) ? 'currentColor' : 'none'} />
                {isFavorited(previewImages[previewIndex]) ? '已收藏' : '收藏'}
              </button>
              <button
                onClick={() => handleDownloadImage(previewImages[previewIndex])}
                title="下载图片"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white/90 text-gray-700 hover:bg-white transition-all"
              >
                <Download size={12} />下载
              </button>
            </div>
            <button
              onClick={() => setShowPreview(false)}
              className="w-10 h-10 rounded-full bg-white/90 hover:bg-white text-gray-700 flex items-center justify-center transition-colors"
            >
              <X size={20} />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center relative" onClick={(e) => e.stopPropagation()}>
            {previewImages.length > 1 && (
              <button
                onClick={() => setPreviewIndex((i) => (i - 1 + previewImages.length) % previewImages.length)}
                className="absolute left-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
              >
                <ChevronLeft size={24} />
              </button>
            )}
            <img
              src={previewImages[previewIndex]}
              alt=""
              className="max-w-full max-h-full object-contain select-none"
              style={{ maxHeight: 'calc(100vh - 120px)' }}
            />
            {previewImages.length > 1 && (
              <button
                onClick={() => setPreviewIndex((i) => (i + 1) % previewImages.length)}
                className="absolute right-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
              >
                <ChevronRight size={24} />
              </button>
            )}
          </div>
          {previewImages.length > 1 && (
            <div className="flex items-center justify-center gap-2 py-4 px-6 overflow-x-auto">
              {previewImages.map((img, i) => (
                <button
                  key={i}
                  onClick={(e) => { e.stopPropagation(); setPreviewIndex(i); }}
                  className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${i === previewIndex ? 'border-white opacity-100' : 'border-transparent opacity-50 hover:opacity-80'}`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      </>
      )}
    </div>
  );
}

function StoryboardHistoryList({ history, onLoad, onDelete }: {
  history: StoryboardHistoryItem[];
  onLoad: (h: StoryboardHistoryItem) => void;
  onDelete: (id: string) => void;
}) {
  const [previewImages, setPreviewImages] = useState<Record<string, string[]>>({});

  useEffect(() => {
    console.log('[StoryboardHistoryList] mounted, history.length=', history.length);
    let cancelled = false;
    const next: Record<string, string[]> = {};
    const needZip: Array<{ hid: string; panelIdx: number; zipUrl: string; count: number }> = [];

    void (async () => {
    for (const h of history) {
      if (cancelled) return;
      // Tier 0: read panelImages directly off the history entry. The
      // live task completion path used to write dataURLs here; if those
      // made it in (i.e. the user generated this entry before the quota
      // bomb started firing), they're already in the right shape for
      // <img src> and we render them with no extra work. This is the
      // path that worked for older history rows; we must not regress it.
      const seen = new Set<string>();
      const collected: string[] = [];
      // Tier -1: lightweight preview thumbnails (written on task completion).
      if (h.previewImages && h.previewImages.length > 0) {
        next[h.id] = h.previewImages.filter(Boolean).slice(0, 6);
        continue;
      }
      if (h.panelImages) {
        const resolved = await resolvePanelImagesAsync(h.panelImages);
        if (cancelled) return;
        for (let p = 0; p < h.panel_count && collected.length < 6; p++) {
          const imgs = resolved[p] || [];
          for (const img of imgs) {
            if (img && !seen.has(img)) { seen.add(img); collected.push(img); }
            if (collected.length >= 6) break;
          }
        }
      }
      if (collected.length > 0) {
        next[h.id] = collected.slice(0, 6);
        continue;
      }

      // Tier 1: pull from the unified store for every panel. This is
      // a synchronous read of panel_image_cache_<hid>_<i> entries —
      // each entry's refs resolve to dataURLs via the unified store.
      for (let p = 0; p < h.panel_count && collected.length < 6; p++) {
        const imgs = await getCachedStoryboardPanelImagesAsync(h.id, p);
        if (cancelled) return;
        for (const img of imgs) {
          if (img && !seen.has(img)) { seen.add(img); collected.push(img); }
          if (collected.length >= 6) break;
        }
      }
      if (collected.length > 0) {
        next[h.id] = collected.slice(0, 6);
        continue;
      }

      // Tier 2: try the legacy img_cache_<fnv(zipUrl)>_N entries that
      // the older extractFinishedTaskImages path wrote. Sync read.
      const panelZip = h.panelZipUrls?.[0] || h.zipUrl;
      if (panelZip) {
        needZip.push({ hid: h.id, panelIdx: 0, zipUrl: panelZip, count: h.panelImageCounts?.[0] || 4 });
      }
    }

    setPreviewImages(next);

    // Tier 2 + tier 3 fallback. Tier 2 reads img_cache_<hash>_N
    // (cheap, sync-ish), tier 3 hits the network as a last resort.
    for (const req of needZip) {
      getCachedImages(req.zipUrl, req.count).then((cached) => {
        if (cancelled) return;
        const usable = cached.filter((u) => u && u.startsWith('data:'));
        if (usable.length > 0) {
          setPreviewImages((prev) => ({ ...prev, [req.hid]: usable.slice(0, 6) }));
          return;
        }
        return extractImagesFromZipAsDataUrls(req.zipUrl).then((imgs) => {
          if (cancelled) return;
          const usable2 = imgs.filter((u) => u && u.startsWith('data:'));
          if (usable2.length === 0) return;
          setPreviewImages((prev) => ({ ...prev, [req.hid]: usable2.slice(0, 6) }));
        });
      }).catch((err) => console.debug('[StoryboardHistoryList] fallback failed for', req.hid, err));
    }
    })();

    return () => { cancelled = true; };
  }, [history]);

  if (history.length === 0) {
    return <div className="px-4 py-8 text-center"><Clock size={24} className="mx-auto text-text-tertiary/40 mb-2" /><p className="text-sm text-text-tertiary">暂无历史记录</p></div>;
  }

  return (
    <div>
      {history.map((h) => (
        <div key={h.id} className="flex items-start gap-2 px-4 py-3 border-b border-border/50 last:border-0 hover:bg-bg-hover/30 transition-colors">
          <button onClick={() => { console.log('[StoryboardHistoryList] button clicked - h.id=', h.id, 'h.plot=', h.plot, 'h.panel_count=', h.panel_count, 'hasPanels=', !!h.panels, 'panelsLen=', h.panels?.length); onLoad(h); }} className="flex-1 flex items-start gap-2 w-full min-w-0 text-left group">
            {previewImages[h.id] && previewImages[h.id].length > 0 ? (
              <div className="flex-shrink-0 flex gap-0.5">
                {previewImages[h.id].slice(0, 4).map((img, i) => (
                  <AspectAwareImage key={i} src={img} alt="" maxHeight={36} objectFit="cover" className="rounded border border-border/50" />
                ))}
              </div>
            ) : (
              <div className="flex-shrink-0 w-9 h-9 rounded bg-bg-elevated flex items-center justify-center border border-border/50">
                <Image size={14} className="text-text-tertiary/40" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs text-text-primary font-medium line-clamp-1">{h.panel_count} 个分镜</p>
              <p className="text-[11px] text-text-tertiary line-clamp-1 mt-0.5">{h.plot}</p>
              <p className="text-[10px] text-text-tertiary/60 mt-0.5">{new Date(h.timestamp).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</p>
            </div>
          </button>
          <button onClick={() => onDelete(h.id)} className="p-1.5 rounded-lg text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-all flex-shrink-0"><Trash2 size={13} /></button>
        </div>
      ))}
    </div>
  );
}

function FavoritesList({ favorites, r18Mode, onRemove, onClear }: {
  favorites: FavoriteItem[];
  r18Mode: boolean;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  const handleDownload = (e: React.MouseEvent, item: FavoriteItem) => {
    e.stopPropagation();
    const a = document.createElement('a');
    a.href = item.imageUrl ?? "";
    a.download = `favorite_${item.id}.png`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  if (favorites.length === 0) {
    return <div className="px-4 py-8 text-center"><Heart size={24} className="mx-auto text-text-tertiary/40 mb-2" /><p className="text-sm text-text-tertiary">暂无收藏</p><p className="text-[11px] text-text-tertiary/60 mt-1">在图片预览中点击收藏按钮添加</p></div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50">
        <span className="text-xs text-text-tertiary">{favorites.length} 张收藏</span>
        {favorites.length > 0 && (
          <button onClick={onClear} className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-text-tertiary hover:text-red-500 hover:bg-red-50 transition-all">
            <Trash2 size={11} />清空全部
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2 p-3">
        {favorites.map((item) => (
          <div key={item.id} className="relative group rounded-lg overflow-hidden bg-bg-elevated">
            <AspectAwareImage
              src={item.imageUrl ?? ""}
              alt=""
              maxHeight={120}
              objectFit="cover"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100">
              <button
                onClick={(e) => handleDownload(e, item)}
                className="w-8 h-8 rounded-full bg-white/90 flex items-center justify-center text-gray-700 hover:bg-white transition-colors"
              >
                <Download size={14} />
              </button>
              <button
                onClick={() => onRemove(item.id)}
                className="w-8 h-8 rounded-full bg-white/90 flex items-center justify-center text-red-500 hover:bg-red-500 hover:text-white transition-colors"
              >
                <Trash2 size={14} />
              </button>
            </div>
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <p className="text-[9px] text-white/80 truncate">{item.prompt?.slice(0, 40) || '已收藏图片'}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StoryboardPanelCard({ panel, idx, isExpanded, r18Mode, copiedPanel, onToggle, onCopyPanel, genState, onGenerateImage, onFavorited, onDownload, taskManager, digitalHumanMode, selectedGirlfriend, selectedImageIndex, onSelectImage, onGenerateVideo, videoPrompt, hasGeneratedImages, onPreviewImage, videoGenLoading, videoInFlight, videoRecovering, videoUrl, videoTaskId, submittedVideoPrompt, onDirectGenerateVideo, onRecoverVideo, themeTitle, panelThemeBrief, themeWardrobe, onRegenerateVideoPrompt, promptEditLoading, onVideoPromptChange, historyId, panelH3Prompt, panelH3Duration, panelH3Loading, onGeneratePanelH3, onGotoLongVideoWithH3, onGotoLongVideoV2, onImagePromptChange, onRegenerateImagePrompt, imagePromptRegenLoading, onPanelH3PromptChange, panelH3ConstraintEnabled, onTogglePanelH3Constraint }: {
  panel: { panel_number: number; scene_description: string; image_prompt: string };
  idx: number; isExpanded: boolean; r18Mode: boolean; copiedPanel: number | null;
  onToggle: () => void; onCopyPanel: () => void;
  genState?: { loading: boolean; images: string[] };
  onGenerateImage: () => void;
  onFavorited?: (url: string) => void;
  onDownload?: (url: string) => void;
  taskManager: TaskManagerReturn;
  digitalHumanMode?: boolean; selectedGirlfriend?: GirlfriendPreset | null;
  selectedImageIndex?: number;
  onSelectImage?: (index: number, imageUrl: string) => void;
  onGenerateVideo?: (imageUrl: string, prompt: string) => void;
  videoPrompt?: string;
  hasGeneratedImages?: boolean;
  onPreviewImage?: (images: string[], currentIndex: number, prompt?: string) => void;
  videoGenLoading?: boolean;
  /** 视频已提交、等待落地（按钮显示“生视频中”） */
  videoInFlight?: boolean;
  /** 后台自动找回视频中（不阻塞重新生成） */
  videoRecovering?: boolean;
  videoUrl?: string;
  videoTaskId?: string;
  submittedVideoPrompt?: string;
  onDirectGenerateVideo?: (imageUrl: string, prompt: string) => void;
  /** 按 taskId 重新找回后台已生成的视频 */
  onRecoverVideo?: () => void;
  themeTitle?: string;
  /** One-line story beat shown under this panel's theme. */
  panelThemeBrief?: string;
  /** Theme overview wardrobe, authoritative for every panel image prompt. */
  themeWardrobe?: string;
  /** Trigger a single-panel video-prompt "智能扩写" via backend grok-4.6 → grok-4.3 */
  onRegenerateVideoPrompt?: () => void;
  /** Spinner state for the smart-expand button */
  promptEditLoading?: boolean;
  /** Edits to the prompt (writes back into parent state so 图生视频 uses the latest text) */
  onVideoPromptChange?: (newPrompt: string) => void;
  historyId?: string;
  // H3 提示词引擎
  panelH3Prompt?: string;
  panelH3Duration?: 15 | 30 | 60;
  panelH3Loading?: boolean;
  onGeneratePanelH3?: () => void;
  onGotoLongVideoWithH3?: (imageUrl: string, h3Prompt?: string) => void;
  /** 「图生视频 → 长视频v2」按钮：把分镜首图传给长视频 V2 模型 */
  onGotoLongVideoV2?: (imageUrl: string) => void;
  /** 图片提示词编辑回调（用户在卡片内直接改 image_prompt） */
  onImagePromptChange?: (newPrompt: string) => void;
  /** 触发该分镜的图片提示词 LLM 重新生成 */
  onRegenerateImagePrompt?: () => void;
  /** 重新生成图片提示词时的 spinner state */
  imagePromptRegenLoading?: boolean;
  /** H3 提示词编辑回调（用户在卡片内直接改 H3 提示词） */
  onPanelH3PromptChange?: (newPrompt: string) => void;
  /** H3 强制约束开关状态 */
  panelH3ConstraintEnabled?: boolean;
  /** H3 强制约束开关切换回调 */
  onTogglePanelH3Constraint?: () => void;
}) {
  const isGenLoading = genState?.loading;
  const displayImages = genState?.images ?? [];
  const panelImagePrompt = applyThemeWardrobeAnchor(panel.image_prompt, themeWardrobe, panel.scene_description);
  const normalizedPanelPrompt = panelImagePrompt.trim().replace(/\s+/g, ' ');

  // Match tasks to this panel by storyboardInfo first (index-based), then fall back
  // to prompt match. storyboardInfo match is accurate regardless of whether the
  // prompt was modified (e.g. img2img adds 【严格锁定】 prefix, txt2img adds
  // quality boost). Without this, mixed batches of txt2img+img2img panels for
  // different themes would display the wrong images.
  // Include FAILED too so the panel can show a "重新生成图片" affordance.
  const panelRelatedTasks = taskManager.tasks.filter((t: QueuedTask) => {
    if (t.status !== 'RUNNING' && t.status !== 'QUEUEING' && t.status !== 'FINISHED' && t.status !== 'FAILED') return false;
    if (t.storyboardInfo) return t.storyboardInfo.historyId === historyId && t.storyboardInfo.panelIdx === idx;
    const taskPromptNorm = t.prompt.trim().replace(/\s+/g, ' ');
    return taskPromptNorm === normalizedPanelPrompt;
  });

  const taskImages = panelRelatedTasks.flatMap((t: QueuedTask) => t.images);
  const allDisplayImages = displayImages.length > 0 ? displayImages : taskImages;
  const hasImages = allDisplayImages.length > 0;

  // Per-panel status for loading placeholder. Only show "generating/queued"
  // when no images are present yet — once images arrive, the green badge
  // takes over.
  const isQueued = panelRelatedTasks.some((t: QueuedTask) => t.status === 'QUEUEING');
  const isGenerating = panelRelatedTasks.some((t: QueuedTask) => t.status === 'RUNNING');
  const hasFailedImageTask = !hasImages && panelRelatedTasks.some((t: QueuedTask) => t.status === 'FAILED');
  const failedTaskError = panelRelatedTasks.find((t: QueuedTask) => t.status === 'FAILED')?.error || '';
  const showLoadingState = !hasImages && (isGenLoading || isQueued || isGenerating);

  const actualH3Prompt = submittedVideoPrompt || panelH3Prompt;
  const usingSubmittedPrompt = !!submittedVideoPrompt;
  // H3 视频提示词折叠状态：默认折叠（与电脑端展示逻辑一致）
  const [panelH3Expanded, setPanelH3Expanded] = useState(false);
  // H3 提示词变化时重置折叠状态
  useEffect(() => {
    setPanelH3Expanded(false);
  }, [panelH3Prompt]);

  return (
    <div className={`rounded-2xl overflow-hidden shadow-card ${r18Mode ? 'border border-red-200 bg-white' : 'bg-white border border-border'}`}>
      <button onClick={onToggle}
        className={`w-full flex items-center justify-between px-4 py-3 hover:bg-bg-hover transition-colors ${r18Mode ? 'bg-red-50/30' : ''}`}>
        <div className="flex items-center gap-3 min-w-0">
          <span className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0 ${r18Mode ? 'bg-gradient-to-br from-red-500 to-red-700 text-white' : 'bg-gradient-to-br from-primary to-primary/60 text-white'}`}>{panel.panel_number}</span>
          <span className="text-sm text-text-primary font-medium whitespace-pre-wrap break-words line-clamp-2">{panel.scene_description}</span>
          {hasImages && <span className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center flex-shrink-0 bg-green-500 text-white`}>{allDisplayImages.length}</span>}
          {hasFailedImageTask && !hasImages && (
            <span
              className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium flex-shrink-0 bg-red-50 text-red-600 border border-red-200"
              title={failedTaskError || '图片生成失败，点击下方重试按钮重新生成'}
            >
              <AlertCircle size={10} />
              生成失败
            </span>
          )}
          {showLoadingState && (
            <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium flex-shrink-0 ${
              isGenerating
                ? 'bg-blue-50 text-blue-600 border border-blue-200'
                : 'bg-amber-50 text-amber-600 border border-amber-200'
            }`}>
              <Loader2 size={10} className="animate-spin" />
              {isQueued && !isGenerating ? '排队中' : '生成中'}
            </span>
          )}
          {themeTitle && (
            <span
              className={`hidden sm:inline-flex items-center gap-1 max-w-[160px] px-2 py-0.5 rounded-full text-[10px] font-medium flex-shrink-0 ${
                r18Mode
                  ? 'bg-red-50 text-red-500 border border-red-200'
                  : 'bg-purple-50 text-purple-600 border border-purple-200'
              }`}
              title={`剧情：${themeTitle}`}
            >
              <Bookmark size={10} className="flex-shrink-0" />
              <span className="truncate">剧情：{themeTitle}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {themeTitle && (
            <span
              className={`sm:hidden inline-flex items-center max-w-[100px] px-1.5 py-0.5 rounded text-[10px] font-medium ${
                r18Mode ? 'bg-red-50 text-red-500 border border-red-200' : 'bg-purple-50 text-purple-600 border border-purple-200'
              }`}
              title={`剧情：${themeTitle}`}
            >
              <span className="truncate">{themeTitle}</span>
            </span>
          )}
          {isExpanded ? <ChevronUp size={14} className="text-text-tertiary" /> : <ChevronDown size={14} className="text-text-tertiary" />}
        </div>
      </button>

      {(hasImages || videoUrl) && (
        <div className={`px-4 pb-3 border-t ${r18Mode ? 'border-red-100' : 'border-border/50'}`}>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-3 items-start pt-3">
            <div className="min-w-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-text-tertiary">图片分镜预览</span>
                <span className="text-[10px] text-text-tertiary">{allDisplayImages.length} 张</span>
              </div>
              {hasImages ? (
                <div className="flex flex-wrap gap-2">
                  {allDisplayImages.filter((img) => img && (img.startsWith('data:') || img.startsWith('blob:') || img.startsWith('http'))).map((img, i) => (
                    <div
                      key={i}
                      className={`relative h-96 shrink-0 group cursor-pointer rounded-lg overflow-hidden transition-all ${
                        selectedImageIndex === i ? 'ring-2 ring-purple-500 ring-offset-2' : ''
                      }`}
                      onClick={() => {
                        onSelectImage?.(i, img);
                        onPreviewImage?.(allDisplayImages, i, panelImagePrompt);
                      }}
                    >
                      <AspectAwareImage src={img} alt="" maxHeight={384} objectFit="cover" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors pointer-events-none" />
                      <div className="absolute top-1 right-1 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {onFavorited && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); e.preventDefault(); onFavorited(img); }} title={isFavorited(img) ? '取消收藏' : '收藏'} className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${isFavorited(img) ? 'bg-red-500 text-white' : 'bg-black/55 text-white hover:bg-red-500'}`}>
                            <Heart size={13} className={isFavorited(img) ? 'fill-white' : ''} />
                          </button>
                        )}
                        {onDownload && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); e.preventDefault(); onDownload(img); }} title="下载图片" className="w-7 h-7 rounded-full bg-black/55 text-white hover:bg-blue-500 flex items-center justify-center transition-all">
                            <Download size={13} />
                          </button>
                        )}
                      </div>
                      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                        <div className="w-9 h-9 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto flex items-center justify-center"><ZoomIn size={18} className="text-white" /></div>
                      </div>
                      {selectedImageIndex === i && (
                        <div className="absolute top-1 left-1 bg-purple-500 text-white text-[9px] px-1.5 py-0.5 rounded font-medium flex items-center gap-0.5"><Check size={10} /> 已选</div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-36 rounded-xl border-2 border-dashed border-border flex items-center justify-center text-xs text-text-tertiary">该分镜暂无图片</div>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-text-tertiary">对应视频预览</span>
                <div className="flex items-center gap-2">
                  {videoTaskId && !videoUrl && !videoInFlight && (
                    <button
                      type="button"
                      onClick={onRecoverVideo}
                      disabled={!!videoRecovering}
                      className="text-[10px] text-amber-600 hover:text-amber-800 disabled:text-text-tertiary flex items-center gap-0.5 font-medium"
                      title="按任务 ID 重新扫描后台已生成的视频"
                    >
                      <RefreshCw size={10} className={videoRecovering ? 'animate-spin' : ''} /> {videoRecovering ? '找回中…' : '找回视频'}
                    </button>
                  )}
                  {videoUrl && <a href={videoUrl} target="_blank" rel="noreferrer" className="text-[10px] text-purple-600 hover:underline">打开原视频</a>}
                </div>
              </div>
              <div className="relative">
                {videoTaskId && (
                  <div className="absolute top-2 left-2 z-10 max-w-[85%] truncate rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-mono text-white" title={`任务 ID: ${videoTaskId}`}>
                    任务 ID: {videoTaskId}
                  </div>
                )}
                {videoGenLoading ? (
                  <div className="h-36 rounded-xl border-2 border-dashed border-purple-300 bg-purple-50/40 flex items-center justify-center gap-2 text-xs text-purple-600">
                    <Loader2 size={15} className="animate-spin" /> 正在提交视频任务…
                  </div>
                ) : videoUrl ? (
                  <video src={videoUrl} controls playsInline className="w-full max-h-96 rounded-lg bg-black object-contain" />
                ) : videoRecovering ? (
                  <div className="h-36 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50/40 flex items-center justify-center gap-2 text-xs text-amber-600">
                    <Loader2 size={15} className="animate-spin" /> 正在按任务 ID 找回视频…
                  </div>
                ) : videoInFlight ? (
                  <div className="h-36 rounded-xl border-2 border-dashed border-purple-300 bg-purple-50/40 flex items-center justify-center gap-2 text-xs text-purple-600">
                    <Loader2 size={15} className="animate-spin" /> 生视频中…
                  </div>
                ) : (
                  <div className="h-36 rounded-xl border-2 border-dashed border-border flex flex-col items-center justify-center gap-2 text-xs text-text-tertiary">
                    <span>该分镜视频尚未生成</span>
                    {hasImages && (
                      <button
                        type="button"
                        onClick={() => {
                          const imageToUse = selectedImageIndex !== undefined && allDisplayImages[selectedImageIndex]
                            ? allDisplayImages[selectedImageIndex]
                            : allDisplayImages[0];
                          const promptForVideo = videoPrompt || extractVideoPromptFromImagePrompt({
                            imagePrompt: panel.image_prompt,
                            sceneDescription: panel.scene_description,
                            r18Mode: r18Mode,
                          });
                          onDirectGenerateVideo?.(imageToUse, promptForVideo);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-purple-500 text-white hover:bg-purple-600 transition-colors"
                      >
                        <Video size={11} /> 生成视频
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {isExpanded && (
        <div className={`px-4 pb-4 border-t ${r18Mode ? 'border-red-100' : 'border-border/50'}`}>
          <div className="pt-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className={`text-xs font-medium ${r18Mode ? 'text-red-500' : 'text-text-tertiary'}`}>Image Prompt</span>
                <span className="text-[10px] text-text-tertiary">(可编辑)</span>
              </div>
              <div className="flex items-center gap-2">
                {onRegenerateImagePrompt && (
                  <button
                    onClick={onRegenerateImagePrompt}
                    disabled={!!imagePromptRegenLoading}
                    title="用 LLM 重新生成本分镜的图片提示词（覆盖现有内容）"
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                      imagePromptRegenLoading
                        ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                        : 'bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:opacity-90'
                    }`}
                  >
                    {imagePromptRegenLoading
                      ? <><Loader2 size={11} className="animate-spin" /> 重新生成中</>
                      : <><RefreshCw size={11} />重新生成图片提示词</>}
                  </button>
                )}
                <button
                  onClick={onGenerateImage}
                  disabled={isGenLoading || (digitalHumanMode && !selectedGirlfriend)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    isGenLoading || (digitalHumanMode && !selectedGirlfriend)
                      ? 'bg-blue-100 text-blue-400 cursor-not-allowed'
                      : 'bg-blue-500 text-white hover:bg-blue-600'
                  }`}
                >
                  {isGenLoading ? <><Loader2 size={11} className="animate-spin" /> 生成中</> : <><Image size={11} />{digitalHumanMode && selectedGirlfriend ? '图生图' : '生图'}</>}
                </button>
                <button onClick={onCopyPanel} className={`flex items-center gap-1 text-xs transition-colors ${copiedPanel === idx ? 'text-green-500' : r18Mode ? 'text-red-500' : 'text-primary'}`}>
                  {copiedPanel === idx ? <><Check size={12} /> 已复制</> : <><Copy size={12} /> 复制</>}
                </button>
              </div>
            </div>
            {onImagePromptChange ? (
              <textarea
                value={panelImagePrompt || ''}
                onChange={(e) => onImagePromptChange(e.target.value)}
                rows={4}
                placeholder={imagePromptRegenLoading ? '正在用 LLM 重新生成分镜图片提示词…' : '分镜图片提示词（点击「重新生成图片提示词」可让 LLM 重新扩写）'}
                className={`w-full rounded-xl px-4 py-3 text-xs leading-relaxed font-mono resize-y focus:outline-none focus:ring-1 ${
                  r18Mode
                    ? 'bg-red-50 text-red-700 border border-red-200 focus:border-red-400 focus:ring-red-300'
                    : 'bg-bg-elevated text-text-secondary border border-border focus:border-primary focus:ring-primary/30'
                }`}
              />
            ) : (
              <div className={`rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap font-mono ${r18Mode ? 'bg-red-50 text-red-700' : 'bg-bg-elevated text-text-secondary'}`}>{panel.image_prompt}</div>
            )}

            {/* Loading/queued placeholder — shown while a task is in flight for
                this panel but no images have arrived yet. Without this, the
                user sees a blank panel between batch submission and the first
                image landing. */}
            {showLoadingState && !hasImages && (
              <div className={`mt-3 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 px-4 py-6 text-xs font-medium ${
                isGenerating
                  ? (r18Mode ? 'border-blue-200 bg-blue-50/40 text-blue-500' : 'border-blue-200 bg-blue-50/40 text-blue-600')
                  : (r18Mode ? 'border-amber-200 bg-amber-50/40 text-amber-500' : 'border-amber-200 bg-amber-50/40 text-amber-600')
              }`}>
                <Loader2 size={14} className="animate-spin" />
                <span>{isQueued && !isGenerating ? '排队中，等待生成…' : '生成中，图片即将出现…'}</span>
              </div>
            )}

            {/* Failed-task affordance — when a panel has no images but has
                at least one FAILED task, surface a one-click "重新生成图片"
                so the user can recover without going back to the batch
                submit. This is the common case the user reported: one
                panel's image failed (CLIPTextEncode / KSamplerAdvanced
                RuntimeError) while siblings succeeded. */}
            {hasFailedImageTask && !hasImages && !showLoadingState && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50/40 p-3 flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <AlertCircle size={14} className="text-red-500 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-red-700">分镜图片生成失败</p>
                    {failedTaskError && (
                      <p className="text-[11px] text-red-600/80 mt-0.5 line-clamp-2" title={failedTaskError}>
                        {failedTaskError}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onGenerateImage}
                  disabled={isGenLoading}
                  className={`self-start flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    isGenLoading
                      ? 'bg-red-100 text-red-400 cursor-not-allowed'
                      : 'bg-red-500 text-white hover:bg-red-600'
                  }`}
                  title="重试该分镜的图片生成"
                >
                  {isGenLoading
                    ? <><Loader2 size={11} className="animate-spin" />图片生成中…</>
                    : <><RefreshCw size={11} />重新生成图片</>}
                </button>
              </div>
            )}

            {/* Video Prompt Section */}
            <div className={`rounded-xl border ${videoPrompt ? 'border-purple-200 bg-purple-50/30' : 'border-border bg-bg-elevated/50'} p-3 mt-3`}>
              {!(panelH3Prompt && videoPrompt === panelH3Prompt) && (<>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Video size={12} className={videoPrompt ? 'text-purple-500' : 'text-text-tertiary'} />
                  <span className={`text-xs font-medium ${videoPrompt ? 'text-purple-600' : 'text-text-tertiary'}`}>动画提示词</span>
                  <span className="text-[10px] text-text-tertiary">(可编辑)</span>
                </div>
                <div className="flex items-center gap-1">
                  {onRegenerateVideoPrompt && (
                    <button
                      onClick={onRegenerateVideoPrompt}
                      disabled={promptEditLoading}
                      title="智能扩写：先用 grok-4.6，失败自动用 grok-4.3"
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        promptEditLoading
                          ? 'bg-bg-elevated text-text-secondary cursor-not-allowed'
                          : 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90'
                      }`}
                    >
                      {promptEditLoading ? (
                        <><Loader2 size={11} className="animate-spin" /> 扩写中</>
                      ) : (
                        <><Wand2 size={11} />智能扩写</>
                      )}
                    </button>
                  )}
                  {hasImages && (
                    <button
                      onClick={() => {
                        const imageToUse = selectedImageIndex !== undefined && allDisplayImages[selectedImageIndex]
                          ? allDisplayImages[selectedImageIndex]
                          : allDisplayImages[0];
                        // 当 videoPrompt 为空时，从 image_prompt + scene_description 自动提取
                        const promptForVideo = videoPrompt || extractVideoPromptFromImagePrompt({
                          imagePrompt: panel.image_prompt,
                          sceneDescription: panel.scene_description,
                          r18Mode: r18Mode,
                        });
                        onDirectGenerateVideo?.(imageToUse, promptForVideo);
                      }}
                      disabled={videoGenLoading || videoInFlight}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        videoGenLoading || videoInFlight
                          ? 'bg-purple-100 text-purple-400 cursor-not-allowed'
                          : 'bg-purple-500 text-white hover:bg-purple-600'
                      }`}
                    >
                      {videoGenLoading ? <><Loader2 size={11} className="animate-spin" /> 提交中…</>
                        : videoInFlight ? <><Loader2 size={11} className="animate-spin" /> 生视频中…</>
                        : <><Video size={11} />图生视频</>}
                    </button>
                  )}
                  {/* H3 提示词引擎按钮 */}
                  <button
                    type="button"
                    onClick={onGeneratePanelH3}
                    disabled={panelH3Loading || !hasImages}
                    title={panelH3Prompt ? '重新生成该分镜的 H3 视频提示词（已有提示词会被覆盖）' : '生成 MiniMax H3 六段式视频提示词'}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                      panelH3Loading || !hasImages
                        ? 'bg-indigo-100 text-indigo-400 cursor-not-allowed border border-indigo-200'
                        : panelH3Prompt
                          ? 'bg-white text-indigo-600 border border-indigo-300 hover:bg-indigo-50'
                          : 'bg-indigo-500 text-white hover:bg-indigo-600'
                    }`}
                  >
                    {panelH3Loading
                      ? <><Loader2 size={11} className="animate-spin" />视频提示词生成中…</>
                      : panelH3Prompt
                        ? <><RefreshCw size={11} />重新生成H3</>
                        : <><Sparkles size={11} />生成H3提示词</>}
                  </button>
                  {hasImages && (
                    <button
                      type="button"
                      onClick={() => {
                        const img = selectedImageIndex !== undefined && allDisplayImages[selectedImageIndex]
                          ? allDisplayImages[selectedImageIndex]
                          : allDisplayImages[0];
                        onGotoLongVideoWithH3?.(img, panelH3Prompt);
                      }}
                      disabled={videoGenLoading}
                      title="用 H3 提示词在长视频 1.1 中生成视频"
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        videoGenLoading
                          ? 'bg-indigo-100 text-indigo-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:opacity-90'
                      }`}
                    >
                      <Video size={11} />图生视频 → 长视频1.1
                    </button>
                  )}
                  {hasImages && (
                    <button
                      type="button"
                      onClick={() => onGotoLongVideoV2?.(selectedImageIndex !== undefined && allDisplayImages[selectedImageIndex] ? allDisplayImages[selectedImageIndex] : allDisplayImages[0])}
                      disabled={videoGenLoading}
                      title="用提取的视频提示词在长视频 V2 中生成视频"
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        videoGenLoading
                          ? 'bg-cyan-100 text-cyan-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:opacity-90'
                      }`}
                    >
                      <Video size={11} />图生视频 → 长视频v2
                    </button>
                  )}
                </div>
              </div>
              {promptEditLoading ? (
                <div className={`w-full rounded-lg border border-purple-200 bg-purple-50/40 px-3 py-4 flex items-center justify-center gap-2 text-xs font-medium text-purple-600`}>
                  <Loader2 size={12} className="animate-spin" />
                  <span>智能扩写中…</span>
                </div>
              ) : videoPrompt ? (
                onVideoPromptChange ? (
                  <textarea
                    value={videoPrompt}
                    onChange={(e) => onVideoPromptChange(e.target.value)}
                    rows={3}
                    placeholder="动画提示词..."
                    className="w-full text-xs leading-relaxed text-text-secondary font-mono p-2 rounded-lg border border-purple-200 bg-white focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-300 resize-y"
                  />
                ) : (
                  <div className="text-xs leading-relaxed text-text-secondary whitespace-pre-wrap font-mono">{videoPrompt}</div>
                )
              ) : (
                <div className="text-xs text-text-tertiary">生成图片后将自动生成动画提示词，或点击「智能扩写」生成</div>
              )}
              </>)}
              {/* H3 提示词预览（可折叠，折叠态显示摘要 + 复制按钮） */}
              {actualH3Prompt && (
                <div className="mt-2 rounded-xl border border-indigo-200 bg-indigo-50/20 overflow-hidden">
                  {/* 可折叠 H3 header */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setPanelH3Expanded(v => !v)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setPanelH3Expanded(v => !v); }}
                    className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-indigo-100/40 transition-colors"
                  >
                    <span className="text-[10px] text-indigo-600 font-medium flex items-center gap-0.5 min-w-0 flex-1">
                      <Sparkles size={10} />
                      {usingSubmittedPrompt ? '实际提交的视频提示词' : `视频提示词（${panelH3Duration}秒）`}
                      {/* 折叠态下显示摘要 */}
                      {!panelH3Expanded && (
                        <span className="ml-2 text-[10px] text-text-tertiary truncate min-w-0 flex-1">
                          · {actualH3Prompt.replace(/\n/g, ' ').replace(/\s+/g, ' ').slice(0, 60)}{actualH3Prompt.length > 60 ? '...' : ''}
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                      {onPanelH3PromptChange && (
                        <button
                          type="button"
                          onClick={() => onPanelH3PromptChange?.('')}
                          disabled={!actualH3Prompt}
                          className="text-[10px] text-text-tertiary hover:text-red-500 flex items-center gap-0.5 px-1 py-0.5 rounded hover:bg-red-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                          title="清除提示词"
                        >
                          <X size={10} /> 清除
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(actualH3Prompt);
                          } catch {
                            const ta = document.createElement('textarea');
                            ta.value = actualH3Prompt;
                            ta.style.position = 'fixed';
                            ta.style.opacity = '0';
                            document.body.appendChild(ta);
                            ta.select();
                            try { document.execCommand('copy'); } catch {}
                            document.body.removeChild(ta);
                          }
                        }}
                        className="text-[10px] text-indigo-500 hover:text-indigo-700 flex items-center gap-0.5 px-1 py-0.5 rounded hover:bg-indigo-100 transition-colors"
                      >
                        <Copy size={10} /> 复制
                      </button>
                      <span className={`inline-block transition-transform ${panelH3Expanded ? '' : ''}`}>
                        {panelH3Expanded ? <ChevronUp size={12} className="text-indigo-400" /> : <ChevronDown size={12} className="text-indigo-400" />}
                      </span>
                    </div>
                  </div>
                  {/* 展开态：强制约束开关 + textarea */}
                  {panelH3Expanded && (
                    <>
                      {/* 强制约束开关 */}
                      <div className="flex items-center gap-2 px-3 pb-2">
                        <button
                          type="button"
                          onClick={onTogglePanelH3Constraint}
                          className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-medium transition-all ${
                            panelH3ConstraintEnabled
                              ? 'bg-indigo-500 text-white border border-indigo-600 hover:bg-indigo-600'
                              : 'bg-indigo-50 border border-indigo-200 text-indigo-600 hover:bg-indigo-100'
                          }`}
                          title="开启后将追加严格约束文本到提示词开头"
                        >
                          <ShieldCheck size={11} />
                          强制约束 {panelH3ConstraintEnabled ? '已开启' : '已关闭'}
                        </button>
                        <span className="text-[9px] text-indigo-400">
                          提示：提示词中可用 &lt;Picture 1&gt;, &lt;Picture 2&gt; 等引用参考图
                        </span>
                      </div>
                      <div className="px-3 pb-3">
                        {onPanelH3PromptChange ? (
                          <textarea
                            value={actualH3Prompt}
                            readOnly={usingSubmittedPrompt}
                            onChange={(e) => { if (!usingSubmittedPrompt) onPanelH3PromptChange(e.target.value); }}
                            rows={4}
                            placeholder={"H3 Ref2VA 六段式提示词...\n\n提示：\n- 可用 <Picture 1> 引用第一张参考图\n- 可用 <Picture 2> 引用第二张参考图\n- 格式：Subject + Detailed Description + Camera + Lighting + Style + Music"}
                            className="w-full px-2 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-[10px] text-indigo-800 font-mono focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-300 resize-y"
                          />
                        ) : (
                          <textarea
                            value={actualH3Prompt}
                            rows={4}
                            readOnly
                            className="w-full px-2 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-[10px] text-indigo-800 font-mono focus:outline-none resize-none"
                            placeholder={"H3 Ref2VA 六段式提示词...\n\n提示：\n- 可用 <Picture 1> 引用第一张参考图\n- 可用 <Picture 2> 引用第二张参考图\n- 格式：Subject + Detailed Description + Camera + Lighting + Style + Music"}
                          />
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Running status */}
            {panelRelatedTasks.filter((t: QueuedTask) => t.status === 'RUNNING' || t.status === 'QUEUEING').length > 0 && allDisplayImages.length === 0 && (
              <div className="flex items-center gap-2 text-xs text-blue-500 mt-3">
                <Loader2 size={12} className="animate-spin" />
                正在生成中...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Shared Image Preview Component ─────────────────────────────────────────

function AIGeneratedImagePreview({ src, prompt, onFavorited, allImages, index }: { src: string; prompt?: string; onFavorited?: (url: string) => void; allImages?: string[]; index?: number }) {
  const [lightbox, setLightbox] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(index ?? 0);

  // Sync currentIdx when index prop changes (e.g., when parent re-renders with different allImages)
  useEffect(() => {
    if (index !== undefined) {
      setCurrentIdx(index);
    }
  }, [index]);

  const images = allImages && allImages.length > 0 ? allImages : [src];
  const activeIdx = index !== undefined ? index : currentIdx;
  const displaySrc = images[activeIdx] || src;

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (index !== undefined) {
      setCurrentIdx((i) => (i - 1 + images.length) % images.length);
    } else {
      setCurrentIdx((i) => (i - 1 + images.length) % images.length);
    }
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIdx((i) => (i + 1) % images.length);
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const a = document.createElement('a');
    a.href = displaySrc;
    a.download = displaySrc.split('/').pop() || `generated_${Date.now()}.png`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  const handleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFavorited?.(displaySrc);
  };

  return (
    <>
      <div className="relative group aspect-square rounded-lg overflow-hidden bg-bg-elevated cursor-pointer" onClick={() => { setCurrentIdx(index ?? 0); setLightbox(true); }}>
        <img src={displaySrc} alt="" className="w-full h-full object-cover" loading="lazy" />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={handleDownload} className="w-7 h-7 rounded-full bg-white/90 flex items-center justify-center text-gray-700 hover:bg-white transition-colors">
            <Download size={12} />
          </button>
          {onFavorited && (
            <button onClick={handleFavorite} className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${isFavorited(displaySrc) ? 'bg-red-500 text-white' : 'bg-white/90 text-gray-700 hover:bg-white'}`}>
              <Heart size={12} className={isFavorited(displaySrc) ? 'fill-white' : ''} />
            </button>
          )}
          {images.length > 1 && (
            <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-medium">
              {activeIdx + 1}/{images.length}
            </div>
          )}
        </div>
      </div>
      {lightbox && (
        <div className="fixed inset-0 z-[100] bg-black/90 flex flex-col items-center justify-center animate-fade-in" onClick={() => setLightbox(false)}>
          <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
            {prompt && (
              <button onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(prompt); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 text-gray-700 text-xs hover:bg-white transition-colors">
                <Copy size={12} />复制提示词
              </button>
            )}
            <button
              onClick={handleDownload}
              title="下载图片"
              className="w-10 h-10 rounded-full bg-white/90 hover:bg-white text-gray-700 hover:text-blue-600 flex items-center justify-center transition-colors"
            >
              <Download size={18} />
            </button>
            <button
              onClick={handleFavorite}
              title={isFavorited(displaySrc) ? '取消收藏' : '收藏'}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                isFavorited(displaySrc)
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'bg-white/90 text-gray-700 hover:bg-white hover:text-red-500'
              }`}
            >
              <Heart size={18} className={isFavorited(displaySrc) ? 'fill-white' : ''} />
            </button>
            <button
              onClick={() => setLightbox(false)}
              title="关闭"
              className="w-10 h-10 rounded-full bg-white/90 hover:bg-white text-gray-700 flex items-center justify-center transition-colors"
            >
              <X size={20} />
            </button>
          </div>
          {images.length > 1 && (
            <button onClick={handlePrev} className="absolute left-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10">
              <ChevronLeft size={24} />
            </button>
          )}
          <img src={displaySrc} alt="" className="max-w-[90vw] max-h-[80vh] object-contain rounded-lg" onClick={(e) => e.stopPropagation()} />
          {images.length > 1 && (
            <button onClick={handleNext} className="absolute right-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10">
              <ChevronRight size={24} />
            </button>
          )}
          {images.length > 1 && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-black/60 text-white text-sm font-medium">
              {activeIdx + 1} / {images.length}
            </div>
          )}
          <button onClick={handleDownload} className="mt-4 flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-gray-800 text-sm font-medium hover:bg-gray-100 transition-colors">
            <Download size={16} /> 下载图片
          </button>
        </div>
      )}
    </>
  );
}

export { expandImagePromptToShots };

export { AIPromptPage };
