import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Film, Copy, Check, Wand2, Trash2, ChevronDown, ChevronUp,
  Loader2, Heart, Video,
} from 'lucide-react';
import { generateStoryboard, type GeneratedStoryboard } from '../services/storyboardGenerator';
import {
  getStoryboardHistory,
  resolvePanelImages,
  cacheStoryboardPanelImages,
  getCachedStoryboardPanelImages,
  type StoryboardHistoryItem,
} from '../services/storage';
import { useFinishedTaskImages } from '../contexts/FinishedTaskImagesContext';
import { extractVideoPromptFromImagePrompt } from '../utils/videoPromptExtractor';
import { ImageGrid } from './ImageGrid';
import type { GirlfriendPreset } from '../data/girlfriendPresets';

interface StoryboardSectionProps {
  r18Enabled: boolean;
  selectedGirlfriend: GirlfriendPreset | null;
  displayLang: 'en' | 'zh';
  disabled?: boolean;
  onGenerateStoryboard: (
    panels: GeneratedStoryboard['panels'],
    sceneName: string,
    themeTitle: string,
    isR18: boolean,
    onSuccess: (msg: string) => void,
    onError: (msg: string) => void
  ) => void;
  onGenerateSingleImage?: (panelIdx: number, prompt: string, context?: { themeTitle?: string; panelNumber?: number }) => void;
  onGenerateVideo?: (imageUrl: string, imagePrompt: string, sceneDescription: string, panelKey: string) => void;
  onToggleFavorite?: (url: string, prompt?: string) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const PANEL_LOG_PREFIX = '[StoryboardSection]';

export function StoryboardSection({
  r18Enabled,
  selectedGirlfriend,
  displayLang,
  disabled = false,
  onGenerateStoryboard,
  onGenerateSingleImage,
  onGenerateVideo,
  onToggleFavorite,
  onSuccess,
  onError,
}: StoryboardSectionProps) {
  const noopSingleImage = useCallback((panelIdx: number, prompt: string, _context?: { themeTitle?: string; panelNumber?: number }) => {
    console.log(`${PANEL_LOG_PREFIX} noopSingleImage called: panelIdx=${panelIdx}, prompt length=${prompt.length}`);
    onError?.('请前往「剧情分镜」页面使用单图生成功能');
  }, [onError]);

  const noopVideo = useCallback((_imageUrl: string, _imagePrompt: string, _sceneDescription: string, _panelKey: string) => {
    onError?.('智能分镜模式暂不支持图生视频，请切换到剧情分镜页面使用');
  }, [onError]);

  const actualSingleImage = onGenerateSingleImage ?? noopSingleImage;
  const actualVideo = onGenerateVideo ?? noopVideo;

  const [isOpen, setIsOpen] = useState(true);
  const [panelCount, setPanelCount] = useState<5 | 9 | 12 | 20>(9);
  const [poseMode, setPoseMode] = useState(false);
  const [smIntensity, setSmIntensity] = useState(1);
  const [result, setResult] = useState<GeneratedStoryboard | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Per-panel submitted flag — only used to show the "生成中" badge
  // until images arrive (either from the live finishedTasks path or from
  // the initial history restore).
  const [submittedPanels, setSubmittedPanels] = useState<Set<number>>(new Set());

  // Per-panel image cache: { [panelIdx]: string[] }.
  // Source of truth for the UI. Filled in two ways:
  //   1. Initial restore: read the same field the history page reads
  //      (history.panelImages via resolvePanelImages, or the per-panel
  //      unified cache via getCachedStoryboardPanelImages). This is
  //      exactly what HistoryPage does for its image tab.
  //   2. Live updates: useFinishedTaskImages fires when a task completes
  //      and we splice its images in.
  // That's it — no separate polling, no djb2 legacy path, no zip
  // extraction, no multi-tier chain. If the history record has images,
  // they show up; if a task completes, it shows up. Same display logic
  // as the history page (ImageGrid).
  const [panelImages, setPanelImages] = useState<Record<number, string[]>>({});
  // 本轮分镜刚随机生成、尚未提交生图：此时不能从上一轮的历史记录里恢复图片，
  // 否则新场景/新姿势旁边挂着的是旧主题的图（用户看到的「场景、提示词、图片对不上」）。
  const freshResultRef = useRef(false);

  // Per-panel image generation loading state (per-panel button click).
  const [generatingPanel, setGeneratingPanel] = useState<number | null>(null);
  const generatingPanelRef = useRef<number | null>(null);

  // Per-panel selected image index: { [panelIdx]: number }
  const [selectedPanelImages, setSelectedPanelImages] = useState<Record<number, number>>({});

  // Per-panel video generation loading state
  const [videoLoadingPanel, setVideoLoadingPanel] = useState<number | null>(null);

  const panelsRef = useRef<GeneratedStoryboard['panels'] | null>(null);

  const handleGenerate = () => {
    setIsGenerating(true);
    try {
      const generated = generateStoryboard(panelCount, r18Enabled, selectedGirlfriend, poseMode, smIntensity);
      setResult(generated);
      panelsRef.current = generated.panels;
      // Don't clear sessionStorage here — if the user is regenerating
      // after viewing a history record, we want to keep the historyId
      // until the new "一键生成" creates a fresh one. The render effect
      // below will detect the (still-empty) panel images and leave them
      // empty; the user is expected to click "一键生成" to actually
      // produce images for the new layout.
      setPanelImages({});
      setSubmittedPanels(new Set());
      setIsOpen(true);
      freshResultRef.current = true;
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyPrompt = async (prompt: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = prompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    }
  };

  const handleCopyAll = async () => {
    if (!result) return;
    const text = result.panels
      .map((p) => `【第${p.panel_number}镜】\n${p.scene_description}\n\nPrompt:\n${p.image_prompt}`)
      .join('\n\n---\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(-1);
      setTimeout(() => setCopiedIdx(null), 3000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedIdx(-1);
      setTimeout(() => setCopiedIdx(null), 3000);
    }
  };

  const handleClear = () => {
    setResult(null);
    setCopiedIdx(null);
    setPanelImages({});
    setSubmittedPanels(new Set());
    setGeneratingPanel(null);
    generatingPanelRef.current = null;
    panelsRef.current = null;
  };

  const handleGenerateImages = () => {
    if (!result) return;
    setIsSubmitting(true);
    setSubmittedPanels(new Set(result.panels.map((_, i) => i)));
    panelsRef.current = result.panels;
    onGenerateStoryboard(result.panels, result.scene.nameZh, result.scene.nameZh, result.is_r18, (msg) => {
      onSuccess(msg);
      setIsSubmitting(false);
    }, (msg) => {
      onError(msg);
      setIsSubmitting(false);
    });
  };

  // Generate video for a specific panel image — uses selected image if available.
  // Pass both image_prompt AND scene_description so the video prompt extractor
  // can target the panel's actual action, not the whole storyboard's master
  // image_prompt (which would otherwise be a junk "32宫格" string).
  const handleGenerateVideo = (panelIdx: number) => {
    const imgs = panelImages[panelIdx] ?? [];
    if (imgs.length === 0) return;
    const selectedIdx = selectedPanelImages[panelIdx] ?? 0;
    const imageUrl = imgs[selectedIdx] ?? imgs[0];
    setVideoLoadingPanel(panelIdx);
    try {
      const panel = result?.panels[panelIdx];
      actualVideo(
        imageUrl,
        panel?.image_prompt ?? '',
        panel?.scene_description ?? '',
        `panel-${panelIdx}`,
      );
      onSuccess('视频生成任务已提交');
    } catch (err) {
      onError(err instanceof Error ? err.message : '视频生成失败');
    } finally {
      setTimeout(() => setVideoLoadingPanel(null), 2000);
    }
  };

  // ─────────────────────────────────────────────────────────────────────
  // Single source of truth for restoring images when `result` changes.
  // Reads from the same field HistoryPage reads (panelImages via
  // resolvePanelImages), then falls back to the per-panel unified cache
  // (getCachedStoryboardPanelImages) — exactly the same chain the main
  // storyboard page uses in StoryboardMode (AIPromptPage.tsx). No
  // separate cache, no djb2, no zip extraction in the UI thread.
  // ─────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!result) {
      console.debug(`${PANEL_LOG_PREFIX} result cleared, resetting panelImages`);
      setPanelImages({});
      return;
    }
    // 刚随机生成的新分镜：只显示本轮提交后返回的图片，不回填上一轮历史缓存。
    if (freshResultRef.current) {
      console.debug(`${PANEL_LOG_PREFIX} fresh storyboard result — skip history restore`);
      return;
    }
    const historyId = sessionStorage.getItem('sb_latest_history_id');
    if (!historyId) {
      console.debug(`${PANEL_LOG_PREFIX} no sb_latest_history_id in sessionStorage — fresh storyboard, no images yet`);
      setPanelImages({});
      return;
    }

    let cancelled = false;
    const historyItems = getStoryboardHistory();
    const historyItem = historyItems.find((h) => h.id === historyId);
    if (!historyItem) {
      console.warn(`${PANEL_LOG_PREFIX} historyId=${historyId} not found in getStoryboardHistory() (have ${historyItems.length} entries). Clearing panel images.`);
      setPanelImages({});
      return;
    }

    console.debug(`${PANEL_LOG_PREFIX} restoring images for historyId=${historyId}, plot="${historyItem.plot}", panels=${historyItem.panels.length}, hasPanelImages=${!!historyItem.panelImages}, hasPanelZipUrls=${!!historyItem.panelZipUrls}`);

    // Tier 1: history.panelImages (data: URLs that survive page refresh).
    // resolvePanelImages already strips orphan hash refs and empty
    // strings, so the result is safe to use directly as <img src=...>.
    const inline: Record<number, string[]> = historyItem.panelImages
      ? resolvePanelImages(historyItem.panelImages)
      : {};
    const inlineKeys = Object.keys(inline);
    if (inlineKeys.length > 0) {
      console.debug(`${PANEL_LOG_PREFIX} tier-1 hit (history.panelImages): ${inlineKeys.length} panels with data URLs (${inlineKeys.map((k) => `${k}=${inline[Number(k)].length}`).join(', ')})`);
    } else {
      console.debug(`${PANEL_LOG_PREFIX} tier-1 miss: history.panelImages empty or all orphan refs`);
    }

    // Tier 2: per-panel unified cache. Same function used everywhere
    // else in the app. Only fall back to it for panels that tier 1
    // didn't satisfy.
    const restoreFromCache = async () => {
      const next: Record<number, string[]> = { ...inline };
      let fromCache = 0;
      for (let i = 0; i < result.panels.length; i++) {
        if (next[i] && next[i].length > 0) continue;
        const cached = getCachedStoryboardPanelImages(historyId, i);
        if (cached.length > 0) {
          next[i] = cached;
          fromCache++;
        }
      }
      if (fromCache > 0) {
        console.debug(`${PANEL_LOG_PREFIX} tier-2 hit (per-panel cache): ${fromCache} additional panels restored`);
      } else if (inlineKeys.length === 0) {
        console.debug(`${PANEL_LOG_PREFIX} tier-2 miss: per-panel cache empty (history will show empty previews until a task completes)`);
      }
      if (cancelled) return;
      setPanelImages(next);
    };
    restoreFromCache();

    return () => { cancelled = true; };
  }, [result]);

  // ─────────────────────────────────────────────────────────────────────
  // Live updates: when a task completes for one of our panels, splice
  // its images into panelImages. Mirrors the finishedTasks effect the
  // main storyboard page (StoryboardMode) uses, but simplified — we
  // just write into the same Record the restore effect populates, and
  // we let the image cache service handle persistence (the data: URL
  // is good enough to display immediately; the unified cache write is
  // a fire-and-forget that won't block the render).
  // ─────────────────────────────────────────────────────────────────────
  const { finishedTasks } = useFinishedTaskImages();
  useEffect(() => {
    if (!result) return;
    const historyId = sessionStorage.getItem('sb_latest_history_id');
    if (!historyId) return;

    const updates: Record<number, string[]> = {};
    let matched = 0;
    for (const [taskId, info] of Object.entries(finishedTasks)) {
      const { images, storyboardInfo } = info;
      if (!images || images.length === 0) continue;
      const hid = storyboardInfo?.historyId;
      if (hid !== historyId) continue;
      const { panelIdx } = storyboardInfo ?? {};
      if (panelIdx === undefined) continue;
      updates[panelIdx] = images;
      matched++;
      // Fire-and-forget cache write so a future page load finds the
      // image in the unified store too. Failures here are not user-
      // facing because the image is already in panelImages for this
      // session.
      cacheStoryboardPanelImages(historyId, panelIdx, images).catch((err) => {
        console.debug(`${PANEL_LOG_PREFIX} cache write failed for panel ${panelIdx} (non-fatal):`, err);
      });
    }

    if (matched === 0) {
      console.debug(`${PANEL_LOG_PREFIX} finishedTasks effect: no matching tasks for historyId=${historyId} (finishedTasks keys: ${Object.keys(finishedTasks).join(',') || 'none'})`);
      return;
    }

    console.debug(`${PANEL_LOG_PREFIX} finishedTasks effect: applying ${matched} panel(s) from completed tasks (${Object.entries(updates).map(([k, v]) => `${k}=${v.length}`).join(', ')})`);

    setPanelImages((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const [idx, imgs] of Object.entries(updates)) {
        const k = Number(idx);
        // Don't overwrite existing data-URL images with anything less.
        // The finishedTasks effect can fire multiple times for the same
        // taskId, and a later hash-ref-only delivery should not clobber
        // an earlier data-URL delivery.
        const existing = next[k];
        if (existing && existing.length > 0 && existing[0]?.startsWith('data:')) {
          console.debug(`${PANEL_LOG_PREFIX} skipping overwrite of panel ${k} (already has data URLs)`);
          continue;
        }
        next[k] = imgs;
        changed = true;
        // Clear per-panel "生成中" badge once images arrive.
        if (generatingPanelRef.current === k) {
          setGeneratingPanel(null);
          generatingPanelRef.current = null;
        }
      }
      return changed ? next : prev;
    });
  }, [finishedTasks, result]);

  const displayImages = (idx: number) => panelImages[idx] ?? [];

  return (
    <div className="border border-purple-200/50 rounded-xl overflow-hidden bg-gradient-to-br from-purple-50/30 to-indigo-50/20">
      {/* Header */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-purple-50/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <div className="flex items-center gap-2">
          <Film size={14} className="text-purple-500" />
          <span className="text-xs font-medium text-purple-700">
            {displayLang === 'zh' ? '智能分镜' : 'Smart Storyboard'}
          </span>
          {selectedGirlfriend && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-600 text-[10px] font-medium">
              {selectedGirlfriend.nameZh || selectedGirlfriend.name}
            </span>
          )}
          {smIntensity > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-500 text-[10px] font-medium flex items-center gap-0.5">
              SM:{smIntensity}
            </span>
          )}
          {r18Enabled && (
            <span className="px-1.5 py-0.5 rounded-full bg-red-100 text-red-500 text-[10px] font-medium">R18</span>
          )}
          {poseMode && (
            <span className="px-1.5 py-0.5 rounded-full bg-red-100 text-red-500 text-[10px] font-medium flex items-center gap-0.5">
              <Heart size={8} />姿势
            </span>
          )}
          {result && (
            <span className="px-1.5 py-0.5 rounded-full bg-green-100 text-green-600 text-[10px] font-medium">
              {result.panels.length}镜
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!isOpen && result && (
            <span className="text-[10px] text-text-tertiary">{result.scene.nameZh}</span>
          )}
          {isOpen ? (
            <ChevronUp size={14} className="text-purple-400" />
          ) : (
            <ChevronDown size={14} className="text-purple-400" />
          )}
        </div>
      </button>

      {/* Content */}
      {isOpen && (
        <div className="px-4 pb-4 space-y-3">
          {/* Control row */}
          <div className="flex items-center gap-3 pt-1 flex-wrap">
            {/* Panel count selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-text-secondary">
                {displayLang === 'zh' ? '分镜数' : 'Panels'}:
              </span>
              <div className="flex rounded-lg border border-border overflow-hidden">
                {([5, 9, 12, 20] as const).map((n) => (
                  <button
                    key={n}
                    onClick={() => setPanelCount(n)}
                    disabled={disabled || isGenerating}
                    className={`px-3 py-1 text-[10px] font-medium transition-colors ${
                      panelCount === n
                        ? 'bg-purple-500 text-white'
                        : 'bg-white text-text-secondary hover:bg-purple-50'
                    } disabled:opacity-50`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {/* Pose mode toggle */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-text-secondary">
                {displayLang === 'zh' ? '姿势分镜' : 'Pose'}:
              </span>
              <button
                onClick={() => setPoseMode(!poseMode)}
                disabled={disabled}
                className={`relative w-10 h-5 rounded-full transition-all duration-300 flex-shrink-0 ${
                  poseMode ? 'bg-red-500' : 'bg-gray-300'
                } disabled:opacity-50`}
              >
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-300 ${
                  poseMode ? 'left-[22px]' : 'left-0.5'
                }`} />
              </button>
            </div>

            {/* SM intensity slider */}
            <div className="flex items-center gap-1.5">
              <span className={`text-[10px] font-medium ${smIntensity > 0 ? 'text-orange-500' : 'text-text-secondary'}`}>
                SM:
              </span>
              <input
                type="range"
                min={0}
                max={10}
                value={smIntensity}
                onChange={(e) => setSmIntensity(Number(e.target.value))}
                disabled={disabled}
                className={`w-20 h-1.5 rounded-full appearance-none cursor-pointer disabled:opacity-50`}
                style={{
                  background: `linear-gradient(to right, ${smIntensity > 0 ? '#f97316' : '#d1d5db'} 0%, ${smIntensity > 0 ? '#f97316' : '#d1d5db'} ${smIntensity * 10}%, #e5e7eb ${smIntensity * 10}%, #e5e7eb 100%)`,
                }}
              />
              <span className={`text-[10px] font-bold min-w-[16px] ${smIntensity > 0 ? 'text-orange-500' : 'text-text-tertiary'}`}>
                {smIntensity}
              </span>
            </div>

            {/* Generate button */}
            <button
              onClick={handleGenerate}
              disabled={disabled || isGenerating}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium bg-gradient-to-r from-purple-500 to-indigo-500 text-white hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {isGenerating ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <Wand2 size={11} />
              )}
              <span>{displayLang === 'zh' ? '随机生成分镜' : 'Generate'}</span>
            </button>

            {result && (
              <>
                <button
                  onClick={handleCopyAll}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-medium bg-white border border-border text-text-secondary hover:text-purple-600 hover:border-purple-300 transition-colors"
                >
                  {copiedIdx === -1 ? <Check size={10} /> : <Copy size={10} />}
                  <span>{displayLang === 'zh' ? '复制全部' : 'Copy All'}</span>
                </button>
                <button
                  onClick={handleClear}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-medium text-text-tertiary hover:text-red-400 transition-colors"
                >
                  <Trash2 size={10} />
                </button>
              </>
            )}
          </div>

          {/* Scene info */}
          {result && (
            <div className="bg-white/60 rounded-lg px-3 py-2 border border-purple-100">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-medium text-purple-600">
                  {displayLang === 'zh' ? '场景' : 'Scene'}:
                </span>
                <span className="text-[10px] text-text-primary font-medium">
                  {result.scene.nameZh}
                </span>
                <span className="text-[9px] text-text-tertiary">—</span>
                <span className="text-[10px] text-text-secondary">
                  {result.scene.locationZh}
                </span>
                <div className="ml-auto flex items-center gap-2">
                  {poseMode && (
                    <span className="text-[9px] text-red-400">姿势分镜</span>
                  )}
                  {smIntensity > 0 && (
                    <span className="text-[9px] text-orange-400">SM强度 {smIntensity}</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Panels list */}
          {result && (
            <div className="space-y-2">
              {result.panels.map((panel, idx) => {
                const imgs = displayImages(idx);
                const isSubmitted = submittedPanels.has(idx);
                const isLoading = (isSubmitted && imgs.length === 0) || (generatingPanel === idx);

                return (
                  <div
                    key={panel.panel_number}
                    className="bg-white/70 rounded-lg p-3 border border-purple-100/60 hover:border-purple-200 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-purple-500 text-white text-[9px] font-bold">
                          {panel.panel_number}
                        </span>
                        <span className="text-[10px] text-purple-600 font-medium">
                          {panel.shooting_angle}
                        </span>
                        <span className="text-[9px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">
                          {panel.pose}
                        </span>
                        {isLoading && (
                          <span className="flex items-center gap-0.5 text-[9px] text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                            <Loader2 size={8} className="animate-spin" />
                            生成中
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {/* Per-panel generate button */}
                        {imgs.length === 0 && (
                          <button
                            onClick={() => {
                              console.log(`${PANEL_LOG_PREFIX} per-panel Gen button clicked: idx=${idx}, prompt length=${panel.image_prompt.length}`);
                              setGeneratingPanel(idx);
                              generatingPanelRef.current = idx;
                              if (result) panelsRef.current = result.panels;
                              actualSingleImage(idx, panel.image_prompt, {
                                themeTitle: result?.scene?.nameZh,
                                panelNumber: panel.panel_number,
                              });
                            }}
                            disabled={disabled || generatingPanel === idx}
                            className="flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] bg-indigo-500 text-white hover:bg-indigo-600 transition-colors disabled:opacity-50"
                          >
                            {generatingPanel === idx ? (
                              <Loader2 size={8} className="animate-spin" />
                            ) : (
                              <Film size={9} />
                            )}
                            {displayLang === 'zh' ? '生成' : 'Gen'}
                          </button>
                        )}
                        <button
                          onClick={() => handleCopyPrompt(panel.image_prompt, idx)}
                          className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] text-text-tertiary hover:text-purple-500 transition-colors"
                        >
                          {copiedIdx === idx ? (
                            <><Check size={10} className="text-green-400" /> {displayLang === 'zh' ? '已复制' : 'Copied'}</>
                          ) : (
                            <><Copy size={10} /> {displayLang === 'zh' ? '复制' : 'Copy'}</>
                          )}
                        </button>
                        {/* Video generation button */}
                        {imgs.length > 0 && (
                          <button
                            onClick={() => handleGenerateVideo(idx)}
                            disabled={videoLoadingPanel === idx}
                            className="flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] bg-purple-500 text-white hover:bg-purple-600 transition-colors disabled:opacity-60"
                          >
                            {videoLoadingPanel === idx ? (
                              <><Loader2 size={8} className="animate-spin" /></>
                            ) : (
                              <Video size={10} />
                            )}
                            {displayLang === 'zh' ? '图生视频' : 'Video'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 强制分屏显示：图片在左，文字描述在右，避免画面冲突。 */}
                    {imgs.length > 0 ? (
                      <div className="flex gap-3 mt-2">
                        {/* 左侧：图片 */}
                        <div className="w-1/3 flex-shrink-0">
                          <ImageGrid
                            images={imgs}
                            selectedIndex={selectedPanelImages[idx] ?? null}
                            onSelectImage={(imgIdx) => setSelectedPanelImages(prev => ({ ...prev, [idx]: imgIdx }))}
                            onToggleFavorite={onToggleFavorite ? (url) => onToggleFavorite(url, panel.image_prompt) : undefined}
                          />
                        </div>
                        {/* 右侧：场景描述 + 图生视频提示词（不再重复显示英文 image_prompt） */}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <p className="text-[10px] text-text-secondary leading-relaxed line-clamp-3">
                            {panel.scene_description}
                          </p>
                          <div>
                            <div className="flex items-center gap-1 mb-0.5">
                              <Video size={8} className="text-blue-400" />
                              <span className="text-[8px] text-blue-400 font-medium">动画提示词</span>
                            </div>
                            <p className="text-[8px] text-blue-500/80 font-mono leading-relaxed line-clamp-3 bg-blue-50 rounded px-1.5 py-1">
                              {extractVideoPromptFromImagePrompt({
                                imagePrompt: panel.image_prompt,
                                sceneDescription: panel.scene_description,
                                r18Mode: r18Enabled,
                              })}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 space-y-1.5">
                        {/* 无图时：仅显示场景描述 + 英文 image_prompt（保留原行为，
                            用户没图时本来也看不到视频提示词） */}
                        <p className="text-[10px] text-text-secondary leading-relaxed">
                          {panel.scene_description}
                        </p>
                        <p className="text-[9px] text-text-tertiary font-mono leading-relaxed line-clamp-3">
                          {panel.image_prompt}
                        </p>
                        <p className="text-[9px] text-text-tertiary italic mt-1">
                          {isLoading
                            ? (displayLang === 'zh' ? '图片生成中...' : 'Generating...')
                            : (displayLang === 'zh' ? '点击下方"一键生成"获取预览图' : 'Click "Generate All" below to get previews')}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Empty state */}
          {!result && (
            <div className="text-center py-6">
              <Film size={24} className="mx-auto mb-2 text-purple-300" />
              <p className="text-[11px] text-text-tertiary">
                {displayLang === 'zh'
                  ? '点击「随机生成分镜」，从场景库中随机生成连续分镜提示词'
                  : 'Click "Generate" to randomly create a coherent storyboard'}
              </p>
            </div>
          )}

          {/* Batch generate images */}
          {result && (
            <div className="pt-1">
              <button
                onClick={handleGenerateImages}
                disabled={disabled || isSubmitting}
                className="w-full py-2 rounded-lg text-[11px] font-medium bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                <span className="flex items-center justify-center gap-1.5">
                  {isSubmitting ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Film size={12} />
                  )}
                  {displayLang === 'zh'
                    ? `一键生成全部 ${result.panels.length} 张分镜图片`
                    : `Generate All ${result.panels.length} Panel Images`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
