import React, { useState, useCallback, useEffect, useRef, Suspense, lazy, useMemo } from 'react';
import { Header } from './components/Header';
import { TabNavigation } from './components/TabNavigation';
import { Toast } from './components/Toast';
import { useApiKey } from './hooks/useApiKey';
import { useHotkeys } from './hooks/useHotkeys';
import { getDefaultWorkflow } from './services/modelDefaultsService';
import { buildUnifiedTxt2ImgOptions } from './utils/txt2imgDefaults';
import { useYunwuKey } from './hooks/useYunwuKey';
import { useBackendUrl } from './hooks/useBackendUrl';
import { useToast } from './hooks/useToast';
import { useTaskManager, loadPersistedTasks, unpersistTask, type PersistedTaskEntry } from './hooks/useTaskManager';
import { saveTaskToHistory, type HistoryRecord } from './services/historyService';
import { migrateLegacyStorageData } from './services/storage';
import { migrateLegacyImageCache } from './services/imageCacheService';
import { DEFAULT_GIRLFRIEND_PRESETS } from './data/girlfriendPresets';
import { buildTxt2ImgNodeList } from './utils/txt2imgNodeBuilder';
import { WORKFLOW } from './services/runninghub';
import type { TabType, QueuedTask } from './types';
import { Eye, EyeOff, Check, Trash2, X, Zap, Server, Image } from 'lucide-react';
import { FinishedTaskImagesContext } from './contexts/FinishedTaskImagesContext';

// 路由级代码分割：每个页面单独打包成 chunk，仅在用户切换 Tab 时按需加载
// 收益：AIPromptPage (8k 行) / ImageToVideoPage (4k 行) / GridStoryboardMode 等
//       大模块不再阻塞首屏，首屏 JS 体积预计下降 60-70%
const TextToImagePage = lazy(() =>
  import('./pages/TextToImagePage').then((m) => ({ default: m.TextToImagePage }))
);
const ImageToImagePage = lazy(() =>
  import('./pages/ImageToImagePage').then((m) => ({ default: m.ImageToImagePage }))
);
const ImageToVideoPage = lazy(() =>
  import('./pages/ImageToVideoPage').then((m) => ({ default: m.ImageToVideoPage }))
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const AIPromptPage = lazy(() =>
  import('./pages/AIPromptPage').then((m) => ({ default: m.AIPromptPage }))
);
const GPTImage2Page = lazy(() =>
  import('./pages/GPTImage2Page').then((m) => ({ default: m.GPTImage2Page }))
);
// useHotkeys 需要在 useMemo 里包装 bindings，避免每次 render 重建数组导致
// useHotkeys 内部 useEffect 反复执行 add/remove listener。

function App() {
  const { apiKey, maskedKey, hasApiKey, isLoaded, saveApiKey, removeApiKey, apiTier, setApiTier, consumerKey, maskedConsumerKey, saveConsumerKey, removeConsumerKey } = useApiKey();
  const { yunwuKey, maskedYunwuKey, hasYunwuKey, saveYunwuKey, removeYunwuKey } = useYunwuKey();
  const { backendUrl, saveBackendUrl, resetBackendUrl, defaultUrl } = useBackendUrl();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TabType>('txt2img');
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [img2imgPendingPrompt, setImg2imgPendingPrompt] = useState<string>('');
  const [regenerateWithGirlfriendId, setRegenerateWithGirlfriendId] = useState<string>('');
  const [img2imgInitialImageUrl, setImg2imgInitialImageUrl] = useState<string>('');
  // One-time migration: strip legacy data URLs from favorites and storyboard history,
  // and move legacy localStorage img_cache_* base64 entries into IndexedDB.
  useEffect(() => {
    const result = migrateLegacyStorageData();
    if (result.favoritesCleaned > 0 || result.storyboardsCleaned > 0) {
      console.log('[App] Legacy storage migration complete:', result);
    }
    // 延迟到首屏空闲再迁移旧版图片缓存，避免启动阶段占用主线程与内存
    const w = window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
    let timer: number | undefined;
    let idleId: number | undefined;
    const run = () => { void migrateLegacyImageCache(); };
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(run, { timeout: 4000 });
    } else {
      timer = window.setTimeout(run, 2500);
    }
    return () => {
      const wc = window as unknown as { cancelIdleCallback?: (id: number) => void };
      if (idleId !== undefined && typeof wc.cancelIdleCallback === 'function') wc.cancelIdleCallback(idleId);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  // Read history_img2edit from sessionStorage when navigating to img2img tab
  useEffect(() => {
    if (activeTab !== 'img2img') return;
    try {
      const raw = sessionStorage.getItem('history_img2edit');
      if (raw) {
        const { imageUrl } = JSON.parse(raw);
        if (imageUrl) {
          setImg2imgInitialImageUrl(imageUrl);
          sessionStorage.removeItem('history_img2edit');
        }
      }
    } catch {
      // ignore corrupt data
    }
  }, [activeTab]);

  // ── Finished task images registry ──
  // Updated whenever any task completes, so pages can subscribe and cache images
  const [finishedTaskImages, setFinishedTaskImages] = useState<Record<string, { images: string[]; storyboardInfo?: { historyId: string; panelIdx: number }; zipUrl?: string }>>({});
  const registerTaskImages = useCallback((taskId: string, images: string[], storyboardInfo?: { historyId: string; panelIdx: number }, zipUrl?: string) => {
    setFinishedTaskImages((prev) => {
      // 内存封顶：只保留最近完成的任务，旧条目的 data URL 立即释放。
      // 旧实现无限累积，是批量生图后页面内存暴涨 / 被浏览器回收的主因之一。
      const MAX_ENTRIES = 24;
      const keys = Object.keys(prev);
      let next: Record<string, { images: string[]; storyboardInfo?: { historyId: string; panelIdx: number }; zipUrl?: string }> = prev;
      if (!prev[taskId] && keys.length >= MAX_ENTRIES) {
        next = {};
        const keep = keys.slice(keys.length - (MAX_ENTRIES - 1));
        for (const k of keep) next[k] = prev[k];
      }
      return { ...next, [taskId]: { images, storyboardInfo, zipUrl } };
    });
  }, []);

  const handleTaskError = useCallback(
    (taskId: string, message: string) => {
      toast.error(message);
    },
    [toast]
  );

  const handleTaskComplete = useCallback(
    (task: QueuedTask, elapsed: number) => {
      toast.success(`生成完成！用时 ${formatTime(elapsed)}${task.coins ? `，消耗 ${task.coins} 币` : ''}`);
      saveTaskToHistory(task);
      // 任务完成后增量刷新历史页（HistoryPage 通过 refreshKey prop 触发 useEffect 重新拉取记录）
      setHistoryRefreshKey((k) => k + 1);
    },
    [toast]
  );

  const taskManager = useTaskManager({
    apiKey,
    onError: handleTaskError,
    onTaskComplete: handleTaskComplete,
    onTaskImagesReady: registerTaskImages,
  });

  // P3.1 全局键盘快捷键：
  //   - Cmd/Ctrl + K : 唤起/关闭设置面板
  //   - Cmd/Ctrl + . : 跳到图片历史
  //   - Esc          : 关闭打开的设置面板
  // 通过 useMemo 缓存 bindings 数组，避免 useHotkeys 内部 effect 反复注册/注销
  const hotkeyBindings = useMemo(
    () => [
      {
        key: 'k',
        cmdOrCtrl: true,
        handler: () => setIsSettingsOpen((v) => !v),
      },
      {
        key: '.',
        cmdOrCtrl: true,
        handler: () => setActiveTab('history' as TabType),
      },
      {
        key: 'Escape',
        handler: () => setIsSettingsOpen(false),
      },
    ],
    []
  );
  useHotkeys(hotkeyBindings, isLoaded);

  // Auto-restore in-progress tasks from localStorage on mount
  useEffect(() => {
    if (!apiKey) return;
    const entries = loadPersistedTasks();
    if (entries.length === 0) return;

    // Filter to only tasks with a RunningHub taskId and younger than 24 hours
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const validEntries = entries.filter((e) => e.taskId && e.timestamp > cutoff);
    const staleEntries = entries.filter((e) => !e.taskId || e.timestamp <= cutoff);

    if (staleEntries.length > 0) {
      // 只删过期/无 taskId 的条目。之前是 clearPersistedTasks() 整表清空，
      // 一个过期条目就会把同时还在跑的有效任务一起抹掉，刷新后任务全丢。
      for (const e of staleEntries) unpersistTask(e.id);
    }

    if (validEntries.length > 0) {
      taskManager.restoreTasks(validEntries);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  const handleRegenerateFromHistory = useCallback(
    (record: HistoryRecord) => {
      const prompt = record.prompt || '';

      if (!prompt.trim()) {
        toast.error('该记录没有提示词，无法重新生成');
        return;
      }

      if (record.workflowType === 'txt2img') {
        // 文生图：直接本地构建节点列表并提交任务
        if (taskManager.isFull) {
          toast.error('任务队列已满，请等待');
          return;
        }
        const nodes = buildTxt2ImgNodeList(buildUnifiedTxt2ImgOptions(prompt));
        taskManager.addTaskWithNodeList('txt2img', nodes, prompt, getDefaultWorkflow());
        toast.success('任务已提交，请到文生图查看生成结果');
        setActiveTab('txt2img');
        return;
      }

      if (record.workflowType === 'img2img') {
        // 图生图：需要参考图片，检查 nodeInfoList 中是否有参考图
        if (taskManager.isFull) {
          toast.error('任务队列已满，请等待');
          return;
        }

        // 从 nodeInfoList 获取参考图片
        const imageNode = record.nodeInfoList?.find(n => n.fieldName === 'image' && n.fieldValue);
        const referenceImageUrl = imageNode?.fieldValue;

        if (!referenceImageUrl) {
          toast.error('该图生图记录没有参考图片，无法重新生成');
          return;
        }

        // 检查数字人锚定
        const anchorMatch = prompt.match(/ID:([A-Za-z0-9_]+)/);
        const anchorId = anchorMatch ? anchorMatch[1].toUpperCase() : null;
        let matchedGirlfriendId: string | undefined;
        if (anchorId) {
          const match = DEFAULT_GIRLFRIEND_PRESETS.find(
            (gf) => gf.id.toUpperCase() === anchorId || gf.name.toUpperCase() === anchorId
          );
          if (match) matchedGirlfriendId = match.id;
        }

        if (matchedGirlfriendId) {
          // 有锚定数字人：自动跳转 img2img 并自动生成
          setImg2imgPendingPrompt(prompt);
          setRegenerateWithGirlfriendId(matchedGirlfriendId);
          setActiveTab('img2img');
          toast.success('已检测到数字人锚定，正在自动重新生成');
        } else {
          // 无锚定但有参考图：直接提交任务
          const widthRatio = '9'; // 默认竖屏
          const heightRatio = '16';
          const nodeList = [
            { nodeId: '291', fieldName: 'prompt', fieldValue: prompt, description: 'prompt' },
            { nodeId: '172', fieldName: 'value', fieldValue: widthRatio, description: 'width' },
            { nodeId: '173', fieldName: 'value', fieldValue: heightRatio, description: 'height' },
            { nodeId: '269', fieldName: 'value', fieldValue: '2', description: 'count' },
            { nodeId: '104', fieldName: 'image', fieldValue: referenceImageUrl, description: 'image' },
            { nodeId: '273', fieldName: 'value', fieldValue: 'false', description: 'enhance' },
          ];
          taskManager.addTask('img2img', nodeList, prompt, WORKFLOW.IMAGE_TO_IMAGE);
          toast.success('任务已提交，请到图生图查看生成结果');
          setActiveTab('img2img');
        }
        return;
      }

      toast.error('该记录类型不支持重新生成');
    },
    [taskManager, toast]
  );

  const handleTabChange = useCallback((tab: TabType) => {
    setActiveTab(tab);
  }, []);

  const renderPage = () => {
    if (!apiKey) {
      return <InlineApiKeySetup onClose={() => setIsSettingsOpen(false)} />;
    }

    switch (activeTab) {
      case 'txt2img':
        return (
          <TextToImagePage
            apiKey={apiKey}
            onError={toast.error}
            onSuccess={toast.success}
            taskManager={taskManager}
          />
        );
      case 'img2img':
        return (
          <ImageToImagePage
            apiKey={apiKey}
            onError={toast.error}
            onSuccess={toast.success}
            taskManager={taskManager}
            initialPrompt={img2imgPendingPrompt}
            onPromptConsumed={() => setImg2imgPendingPrompt('')}
            regenerateWithGirlfriendId={regenerateWithGirlfriendId}
            onRegenerateConsumed={() => setRegenerateWithGirlfriendId('')}
            initialImageUrl={img2imgInitialImageUrl}
            onImageUrlConsumed={() => setImg2imgInitialImageUrl('')}
          />
        );
      case 'img2vid':
        return (
          <ImageToVideoPage
            apiKey={apiKey}
            onError={toast.error}
            onSuccess={toast.success}
          />
        );
      case 'history':
        return <HistoryPage onRegenerate={handleRegenerateFromHistory} onSuccess={toast.success} onError={toast.error} onNavigate={(tab) => setActiveTab(tab)} refreshKey={historyRefreshKey} />;
      case 'aiprompt':
        return (
          <AIPromptPage
            onError={toast.error}
            onSuccess={toast.success}
            onOpenSettings={() => setIsSettingsOpen(true)}
            taskManager={taskManager}
            apiKey={apiKey}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        );
      case 'gptimg2':
        return (
          <GPTImage2Page
            yunwuKey={yunwuKey}
            onError={toast.error}
            onSuccess={toast.success}
            historyRefreshKey={historyRefreshKey}
            onGenerate={() => setHistoryRefreshKey((k) => k + 1)}
            onNavigate={(tab: 'txt2img' | 'img2img' | 'img2vid' | 'aiprompt' | 'history') => setActiveTab(tab)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <FinishedTaskImagesContext.Provider value={{ finishedTasks: finishedTaskImages, registerTaskImages }}>
        <div className="min-h-screen bg-bg-base">
          <Header onSettingsClick={() => setIsSettingsOpen(true)} hasApiKey={hasApiKey} />
          <TabNavigation activeTab={activeTab} onTabChange={handleTabChange} />

          {/* Responsive container: mobile=max-w-[480px], desktop=full */}
          <main className="max-w-[480px] lg:max-w-none mx-auto px-4 lg:px-6 pt-24 lg:pt-20 pb-8">
          {!isLoaded ? (
            <div className="flex items-center justify-center min-h-[40vh]">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            // Suspense 包裹懒加载页面：切换 Tab 时显示轻量级骨架屏
            // 首屏加载只下载当前 Tab 所需 chunk，其余页面按需懒加载
            <Suspense fallback={<PageLoadingFallback />}>
              {renderPage()}
            </Suspense>
          )}
        </main>


      {/* Mobile: full-screen drawer (not the half-cover sheet from earlier) */}
      {isSettingsOpen && isLoaded && (
        <div className="lg:hidden fixed inset-0 z-50 bg-bg-surface flex flex-col">
          <div className="flex-shrink-0 flex items-center justify-between px-4 py-3 border-b border-border bg-bg-surface">
            <h2 className="text-base font-semibold text-text-primary">API 设置</h2>
            <button onClick={() => setIsSettingsOpen(false)} className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-bg-elevated transition-colors" aria-label="Close">
              <X size={18} className="text-text-secondary" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            <InlineApiKeyEditor
              // RunningHub
              apiKey={apiKey}
              maskedKey={maskedKey}
              onSaveApiKey={saveApiKey}
              onClearApiKey={removeApiKey}
              apiTier={apiTier}
              onChangeTier={setApiTier}
              maskedConsumerKey={maskedConsumerKey}
              onSaveConsumerKey={saveConsumerKey}
              onClearConsumerKey={removeConsumerKey}
              // OpenLux
              yunwuKey={yunwuKey}
              maskedYunwuKey={maskedYunwuKey}
              onSaveYunwuKey={saveYunwuKey}
              onClearYunwuKey={removeYunwuKey}
              // Backend URL
              backendUrl={backendUrl}
              onSaveBackendUrl={saveBackendUrl}
              onResetBackendUrl={resetBackendUrl}
              defaultBackendUrl={defaultUrl}
              onClose={() => setIsSettingsOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Desktop: full overlay drawer */}
      {isSettingsOpen && isLoaded && (
        <div className="hidden lg:block fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/60 animate-fade-in" onClick={() => setIsSettingsOpen(false)} />
          <div className="relative w-full max-w-sm h-full bg-bg-surface border-l border-border animate-slide-in-right flex flex-col">
            <div className="flex-shrink-0 flex items-center justify-between px-4 py-3 border-b border-border bg-bg-surface z-10">
              <h2 className="text-base font-semibold text-text-primary">API 设置</h2>
              <button onClick={() => setIsSettingsOpen(false)} className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-bg-elevated transition-colors">
                <X size={18} className="text-text-secondary" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              <InlineApiKeyEditor
                // RunningHub
                apiKey={apiKey}
                maskedKey={maskedKey}
                onSaveApiKey={saveApiKey}
                onClearApiKey={removeApiKey}
                apiTier={apiTier}
                onChangeTier={setApiTier}
                maskedConsumerKey={maskedConsumerKey}
                onSaveConsumerKey={saveConsumerKey}
                onClearConsumerKey={removeConsumerKey}
                // OpenLux
                yunwuKey={yunwuKey}
                maskedYunwuKey={maskedYunwuKey}
                onSaveYunwuKey={saveYunwuKey}
                onClearYunwuKey={removeYunwuKey}
                // Backend URL
                backendUrl={backendUrl}
                onSaveBackendUrl={saveBackendUrl}
                onResetBackendUrl={resetBackendUrl}
                defaultBackendUrl={defaultUrl}
                onClose={() => setIsSettingsOpen(false)}
              />
            </div>
          </div>
        </div>
      )}

      <Toast toasts={toast.toasts} onRemove={toast.removeToast} />
      </div>
      </FinishedTaskImagesContext.Provider>
  );
}

function InlineApiKeySetup({ onClose }: { onClose: () => void }) {
  const { apiKey, maskedKey, saveApiKey, apiTier, setApiTier, maskedConsumerKey, saveConsumerKey } = useApiKey();
  const { yunwuKey, maskedYunwuKey, saveYunwuKey } = useYunwuKey();
  const { backendUrl, saveBackendUrl, defaultUrl } = useBackendUrl();
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh]">
      <InlineApiKeyEditor
        apiKey={apiKey}
        maskedKey={maskedKey}
        onSaveApiKey={saveApiKey}
        onClearApiKey={() => {}}
        apiTier={apiTier}
        onChangeTier={setApiTier}
        maskedConsumerKey={maskedConsumerKey}
        onSaveConsumerKey={saveConsumerKey}
        onClearConsumerKey={() => {}}
        yunwuKey={yunwuKey}
        maskedYunwuKey={maskedYunwuKey}
        onSaveYunwuKey={saveYunwuKey}
        onClearYunwuKey={() => {}}
        backendUrl={backendUrl}
        onSaveBackendUrl={saveBackendUrl}
        onResetBackendUrl={() => {}}
        defaultBackendUrl={defaultUrl}
        onClose={onClose}
      />
    </div>
  );
}

interface InlineApiKeyEditorProps {
  apiKey: string | null;
  maskedKey: string;
  onSaveApiKey: (key: string) => void;
  onClearApiKey: () => void;
  apiTier: 'enterprise' | 'consumer';
  onChangeTier: (tier: 'enterprise' | 'consumer') => void;
  maskedConsumerKey: string;
  onSaveConsumerKey: (key: string) => void;
  onClearConsumerKey: () => void;
  yunwuKey: string | null;
  maskedYunwuKey: string;
  onSaveYunwuKey: (key: string) => void;
  onClearYunwuKey: () => void;
  backendUrl: string;
  onSaveBackendUrl: (url: string) => void;
  onResetBackendUrl: () => void;
  defaultBackendUrl: string;
  onClose: () => void;
}

function InlineApiKeyEditor({
  apiKey,
  maskedKey,
  onSaveApiKey,
  onClearApiKey,
  apiTier,
  onChangeTier,
  maskedConsumerKey,
  onSaveConsumerKey,
  onClearConsumerKey,
  yunwuKey,
  maskedYunwuKey,
  onSaveYunwuKey,
  onClearYunwuKey,
  backendUrl,
  onSaveBackendUrl,
  onResetBackendUrl,
  defaultBackendUrl,
  onClose,
}: InlineApiKeyEditorProps) {
  const [rhInput, setRhInput] = useState('');
  const [rhShow, setRhShow] = useState(false);
  const [rhSaved, setRhSaved] = useState(false);
  const [consInput, setConsInput] = useState('');
  const [consShow, setConsShow] = useState(false);
  const [consSaved, setConsSaved] = useState(false);
  const [yunwuInput, setYunwuInput] = useState('');
  const [yunwuShow, setYunwuShow] = useState(false);
  const [yunwuSaved, setYunwuSaved] = useState(false);
  const [urlInput, setUrlInput] = useState(backendUrl);
  const [urlSaved, setUrlSaved] = useState(false);
  const rhRef = useRef<HTMLInputElement>(null);
  const yunwuRef = useRef<HTMLInputElement>(null);

  const handleSaveRh = () => {
    const trimmed = rhInput.trim();
    if (!trimmed) return;
    onSaveApiKey(trimmed);
    setRhSaved(true);
    setRhInput('');
    setTimeout(() => setRhSaved(false), 2000);
  };

  const handleSaveConsumer = () => {
    const trimmed = consInput.trim();
    if (!trimmed) return;
    onSaveConsumerKey(trimmed);
    setConsSaved(true);
    setConsInput('');
    setTimeout(() => setConsSaved(false), 2000);
  };

  const handleSaveYunwu = () => {
    const trimmed = yunwuInput.trim();
    if (!trimmed) return;
    onSaveYunwuKey(trimmed);
    setYunwuSaved(true);
    setYunwuInput('');
    setTimeout(() => setYunwuSaved(false), 2000);
  };

  const handleSaveUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    onSaveBackendUrl(trimmed);
    setUrlSaved(true);
    setTimeout(() => setUrlSaved(false), 2000);
  };

  const handleResetUrl = () => {
    onResetBackendUrl();
    setUrlInput(defaultBackendUrl);
  };

  const isUrlModified = urlInput !== defaultBackendUrl && urlInput !== '';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-text-primary">API 设置</h2>
        <button
          onClick={onClose}
          className="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg hover:bg-bg-elevated transition-colors"
        >
          <X size={16} className="text-text-secondary" />
        </button>
      </div>

      {/* RunningHub */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-blue-500/10 flex items-center justify-center">
            <Image size={13} className="text-blue-500" />
          </div>
          <h3 className="text-sm font-semibold text-text-primary">RunningHub API</h3>
        </div>
        <p className="text-[11px] text-text-tertiary -mt-1">用于文生图、图生图、图生视频</p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChangeTier('enterprise')}
            className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${apiTier === 'enterprise' ? 'border-primary bg-primary/10' : 'border-border bg-bg-elevated hover:border-primary/50'}`}
          >
            <div className="text-xs font-semibold text-text-primary">企业级 API</div>
            <div className="text-[10px] text-text-tertiary mt-0.5">现有自杀节点，免扣费</div>
          </button>
          <button
            type="button"
            onClick={() => onChangeTier('consumer')}
            className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${apiTier === 'consumer' ? 'border-primary bg-primary/10' : 'border-border bg-bg-elevated hover:border-primary/50'}`}
          >
            <div className="text-xs font-semibold text-text-primary">消费级 API</div>
            <div className="text-[10px] text-text-tertiary mt-0.5">正常扣费 · 5 并发排队</div>
          </button>
        </div>
        <p className="text-[10px] text-text-tertiary">
          {apiTier === 'consumer'
            ? '消费级提交会自动摘除自杀链节点，按平台正常计费；超过 5 个任务排队。'
            : '企业级保留工作流原有自杀节点，不触发平台扣费。'}
        </p>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-text-primary">企业级 API Key</label>
          {maskedKey && apiTier === 'enterprise' && (
            <div className="flex items-center gap-2 text-xs text-green-400 bg-green-400/10 px-3 py-2 rounded-lg">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-shrink-0" />
              <span className="truncate">已保存: {maskedKey}</span>
            </div>
          )}
          <div className="relative">
            <input
              ref={rhRef}
              type={rhShow ? 'text' : 'password'}
              value={rhInput}
              onChange={(e) => setRhInput(e.target.value)}
              placeholder="请输入企业级 RunningHub API Key"
              className="w-full bg-bg-elevated border border-border rounded-xl px-4 py-3 pr-12 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors"
              autoComplete="off"
              spellCheck={false}
            />
            <button type="button" onClick={() => setRhShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
              {rhShow ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <div className="flex gap-2">
            <button onClick={handleSaveRh} disabled={!rhInput.trim()} className={`flex-1 py-2.5 rounded-xl font-medium text-xs transition-all ${rhInput.trim() ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:opacity-90' : 'bg-bg-elevated text-text-secondary cursor-not-allowed'}`}>
              {rhSaved ? <><Check size={14} className="inline mr-1" />已保存</> : '保存企业级 Key'}
            </button>
            {apiTier === 'enterprise' && maskedKey && (
              <button onClick={onClearApiKey} className="px-3 py-2.5 rounded-xl text-xs bg-red-500/10 text-red-400 hover:bg-red-500/20"><Trash2 size={14} /></button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-text-primary">消费级 API Key</label>
          {maskedConsumerKey && apiTier === 'consumer' && (
            <div className="flex items-center gap-2 text-xs text-green-400 bg-green-400/10 px-3 py-2 rounded-lg">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-shrink-0" />
              <span className="truncate">已保存: {maskedConsumerKey}</span>
            </div>
          )}
          <div className="relative">
            <input
              type={consShow ? 'text' : 'password'}
              value={consInput}
              onChange={(e) => setConsInput(e.target.value)}
              placeholder="请输入消费级 RunningHub API Key"
              className="w-full bg-bg-elevated border border-border rounded-xl px-4 py-3 pr-12 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors"
              autoComplete="off"
              spellCheck={false}
            />
            <button type="button" onClick={() => setConsShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
              {consShow ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <div className="flex gap-2">
            <button onClick={handleSaveConsumer} disabled={!consInput.trim()} className={`flex-1 py-2.5 rounded-xl font-medium text-xs transition-all ${consInput.trim() ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:opacity-90' : 'bg-bg-elevated text-text-secondary cursor-not-allowed'}`}>
              {consSaved ? <><Check size={14} className="inline mr-1" />已保存</> : '保存消费级 Key'}
            </button>
            {apiTier === 'consumer' && maskedConsumerKey && (
              <button onClick={onClearConsumerKey} className="px-3 py-2.5 rounded-xl text-xs bg-red-500/10 text-red-400 hover:bg-red-500/20"><Trash2 size={14} /></button>
            )}
          </div>
        </div>
        <p className="text-[11px] text-text-secondary">获取: RunningHub → 右上角头像 → API 控制台</p>
      </div>

      <div className="border-t border-border" />

      {/* OpenLux */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center">
            <Zap size={13} className="text-primary" />
          </div>
          <h3 className="text-sm font-semibold text-text-primary">OpenLux API Key</h3>
        </div>
        <p className="text-[11px] text-text-tertiary -mt-1">用于 AI 提示词推理（智能扩写 / 随机抽卡 / 剧情分镜）</p>
        {yunwuKey && (
          <div className="flex items-center gap-2 text-xs text-green-400 bg-green-400/10 px-3 py-2 rounded-lg">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-shrink-0" />
            <span className="truncate">已保存: {maskedYunwuKey}</span>
          </div>
        )}
        <div className="relative">
          <input
            ref={yunwuRef}
            type={yunwuShow ? 'text' : 'password'}
            value={yunwuInput}
            onChange={(e) => setYunwuInput(e.target.value)}
            placeholder="请输入 OpenLux API Key"
            className="w-full bg-bg-elevated border border-border rounded-xl px-4 py-3 pr-12 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={() => setYunwuShow((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors"
          >
            {yunwuShow ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <p className="text-[11px] text-text-secondary">
          获取: <a href="https://api.openlux.ai" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">api.openlux.ai</a> → API Keys 页面
        </p>
        <div className="flex gap-3">
          <button
            onClick={handleSaveYunwu}
            disabled={!yunwuInput.trim()}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm transition-all ${yunwuInput.trim() ? 'bg-gradient-to-r from-primary to-primary/80 text-white hover:opacity-90 active:scale-[0.98]' : 'bg-bg-elevated text-text-secondary cursor-not-allowed'}`}
          >
            {yunwuSaved ? <><Check size={16} /> 已保存</> : '保存 Key'}
          </button>
          {yunwuKey && (
            <button
              onClick={onClearYunwuKey}
              className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-medium text-sm bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
            >
              <Trash2 size={15} />清除
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-border" />

      {/* Backend URL */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-amber-500/10 flex items-center justify-center">
            <Server size={13} className="text-amber-500" />
          </div>
          <h3 className="text-sm font-semibold text-text-primary">后端服务地址</h3>
        </div>
        <p className="text-[11px] text-text-tertiary -mt-1">本地开发默认 localhost:9000，部署到 Railway 后填入其分配的域名</p>
        {isUrlModified && (
          <div className="flex items-center gap-2 text-xs text-amber-400 bg-amber-400/10 px-3 py-2 rounded-lg">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />
            <span className="truncate">已修改: {backendUrl}</span>
          </div>
        )}
        <div className="relative">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => { setUrlInput(e.target.value); setUrlSaved(false); }}
            placeholder={defaultBackendUrl}
            className="w-full bg-bg-elevated border border-border rounded-xl px-4 py-3 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-primary transition-colors font-mono"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <p className="text-[11px] text-text-secondary">示例: <span className="font-mono text-[10px]">https://nsfwxo-prompt-engine.up.railway.app</span></p>
        <div className="flex gap-3">
          <button
            onClick={handleSaveUrl}
            disabled={!urlInput.trim()}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm transition-all ${urlInput.trim() ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:opacity-90 active:scale-[0.98]' : 'bg-bg-elevated text-text-secondary cursor-not-allowed'}`}
          >
            {urlSaved ? <><Check size={16} /> 已保存</> : '保存地址'}
          </button>
          {isUrlModified && (
            <button
              onClick={handleResetUrl}
              className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-medium text-sm bg-bg-elevated text-text-tertiary hover:bg-bg-hover transition-colors"
              title="恢复默认地址"
            >
              <Server size={15} />重置
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-border pt-4 space-y-1.5">
        <p className="text-xs font-medium text-text-secondary">使用说明</p>
        <ol className="space-y-1 text-[11px] text-text-secondary">
          <li className="flex gap-2"><span className="text-blue-500 font-medium">1.</span> RunningHub Key 用于调用 Flux/SD 生图、Wan2.1 生视频</li>
          <li className="flex gap-2"><span className="text-primary font-medium">2.</span> OpenLux Key 用于 AI 提示词智能生成（grok-4-20-reasoning）</li>
          <li className="flex gap-2"><span className="text-amber-500 font-medium">3.</span> 本地开发使用 localhost:9000，部署 Railway 后替换为分配的域名</li>
        </ol>
      </div>
    </div>
  );
}

function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

/** 懒加载页面的占位骨架屏：
 *  - 比传统 spinner 感知更快（用户能"看到"页面在加载）
 *  - 避免布局抖动：保留与主页面相同的容器宽度和 padding
 *  - 浅灰色块用 animate-pulse 暗示"内容即将到来" */
function PageLoadingFallback() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-live="polite">
      <div className="h-8 w-32 bg-bg-elevated rounded-lg" />
      <div className="h-40 w-full bg-bg-elevated rounded-2xl" />
      <div className="grid grid-cols-3 gap-3">
        <div className="h-24 bg-bg-elevated rounded-xl" />
        <div className="h-24 bg-bg-elevated rounded-xl" />
        <div className="h-24 bg-bg-elevated rounded-xl" />
      </div>
      <div className="h-32 w-full bg-bg-elevated rounded-2xl" />
      <span className="sr-only">页面加载中...</span>
    </div>
  );
}

export default App;
