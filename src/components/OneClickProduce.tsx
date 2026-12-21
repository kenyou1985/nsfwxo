import { daotaiWorkflowMeta } from '../utils/daotaiWorkflow';
import { VideoModelSettings, useVideoModelSettings } from './VideoModelSettings';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Clapperboard, Loader2, Maximize2, Video } from 'lucide-react';
import { uploadImage } from '../services/runninghub';
import { submitDaotaiVideo, pollDaotaiTask, concatDaotaiVideos } from '../services/daotai';
import { buildPanelH3Prompt } from '../services/h3PromptService';
import { getBackendUrl } from '../services/storage';

type PanelLike = { panel_number: number; scene_description?: string; image_prompt?: string };
type ItemState = { status: 'idle' | 'running' | 'done' | 'error'; url?: string; error?: string; taskId?: string; prompt?: string };

interface Props {
  panels: PanelLike[];
  images: (string | undefined)[];
  h3Prompts: (string | undefined)[];
  apiKey: string;
  themeTitle?: string;
  themeKey?: string;
  /** report successful per-panel video URLs so the linear cards can preview them */
  onPanelVideoUrls?: (urls: Record<number, string>) => void;
  onPanelVideoLoading?: (indices: number[]) => void;
  onPanelVideoPrompts?: (prompts: Record<number, string>) => void;
  onPanelVideoTaskIds?: (tasks: Record<number, string>) => void;
}

function saveLinearVideoHistory(url: string, prompt: string, taskId: string, title: string, workflowId?: string) {
  if (!url) return;
  try {
    const key = 'nsfwxo_video_history';
    const records = JSON.parse(localStorage.getItem(key) || '[]');
    if (records.some((r: any) => r.taskId === taskId && r.images?.[0] === url)) return;
    records.unshift({
      id: `${taskId}-${Date.now()}`,
      prompt: prompt || title,
      images: [url],
      coins: 0,
      taskId,
      createdAt: Date.now(),
      workflowId: workflowId || '',
      title,
    });
    localStorage.setItem(key, JSON.stringify(records.slice(0, 50)));
  } catch {}
}

function dataUrlToFile(dataUrl: string, name: string): File {
  const [meta, b64] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(meta)?.[1] || 'image/png';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new File([arr], name, { type: mime });
}

type ThemeState = { items: Record<number, ItemState>; busy: boolean; finalUrl: string; error: string };
const EMPTY_THEME: ThemeState = { items: {}, busy: false, finalUrl: '', error: '' };

export function OneClickProduce({ panels, images, h3Prompts, apiKey, themeTitle, themeKey, onPanelVideoUrls, onPanelVideoLoading, onPanelVideoPrompts, onPanelVideoTaskIds }: Props) {
  const key = themeKey || themeTitle || 'default';
  const { settings, update: updateSettings } = useVideoModelSettings();
  const [states, setStates] = useState<Record<string, ThemeState>>(() => {
    try {
      const raw = localStorage.getItem('nsfwxo_oneclick_states');
      const parsed: Record<string, ThemeState> = raw ? JSON.parse(raw) : {};
      // 残留清理：busy 是内存里的循环标记，刷新后不可能还在跑。
      // 之前把它一起持久化，重新进入同名主题时会恢复成“生成中”，
      // 并继续轮询上一轮的 taskId，看起来像没点就自动生视频。
      const sanitized: Record<string, ThemeState> = {};
      for (const [k, s] of Object.entries(parsed || {})) {
        if (!s) continue;
        sanitized[k] = { ...s, busy: false, error: '' };
      }
      return sanitized;
    } catch { return {}; }
  });
  useEffect(() => {
    try { localStorage.setItem('nsfwxo_oneclick_states', JSON.stringify(states)); } catch {}
  }, [states]);
  const current = states[key] || EMPTY_THEME;
  const { items, busy, finalUrl, error } = current;
  useEffect(() => {
    const urls: Record<number, string> = {};
    Object.entries(items).forEach(([idx, item]) => {
      if (item.status === 'done' && item.url) urls[Number(idx)] = item.url;
    });
    // Always report the current completed URLs. The parent reconciles by key
    // and bails out if nothing changed, so tab switches/remounts cannot leave
    // a card stuck on its previous loading state.
    onPanelVideoUrls?.(urls);
  }, [items, onPanelVideoUrls]);
  useEffect(() => {
    const loading = Object.entries(items)
      .filter(([, item]) => item.status === 'running')
      .map(([idx]) => Number(idx));
    onPanelVideoLoading?.(loading);
  }, [items, onPanelVideoLoading]);
  useEffect(() => {
    const prompts: Record<number, string> = {};
    const tasks: Record<number, string> = {};
    Object.entries(items).forEach(([idx, item]) => {
      if (item.prompt) prompts[Number(idx)] = item.prompt;
      if (item.taskId) tasks[Number(idx)] = item.taskId;
    });
    onPanelVideoPrompts?.(prompts);
    onPanelVideoTaskIds?.(tasks);
  }, [items, onPanelVideoPrompts, onPanelVideoTaskIds]);
  const setItems = (updater: React.SetStateAction<Record<number, ItemState>>) => {
    setStates(prev => {
      const s = prev[key] || EMPTY_THEME;
      const nextItems = typeof updater === 'function'
        ? (updater as (old: Record<number, ItemState>) => Record<number, ItemState>)(s.items)
        : updater;
      return { ...prev, [key]: { ...s, items: nextItems } };
    });
  };
  const setBusy = (v: boolean) => setStates(prev => ({ ...prev, [key]: { ...(prev[key] || EMPTY_THEME), busy: v } }));
  const setFinalUrl = (v: string) => setStates(prev => ({ ...prev, [key]: { ...(prev[key] || EMPTY_THEME), finalUrl: v } }));
  const setError = (v: string) => setStates(prev => ({ ...prev, [key]: { ...(prev[key] || EMPTY_THEME), error: v } }));
  const fetchingPromptRef = useRef<Set<number>>(new Set());
  // Older persisted tasks have taskId/url but no prompt. Recover the exact
  // submitted prompt from /query (job.cfg.global_prompt) for the card viewer.
  useEffect(() => {
    const missing = Object.entries(items).filter(([idx, it]) => {
      const n = Number(idx);
      return !!it.taskId && !it.prompt && !fetchingPromptRef.current.has(n);
    });
    if (!missing.length) return;
    let cancelled = false;
    void (async () => {
      for (const [idx, it] of missing) {
        const n = Number(idx);
        fetchingPromptRef.current.add(n);
        try {
          const st = await pollDaotaiTask(apiKey, it.taskId!);
          if (!cancelled && st.prompt) {
            setItems(prev => prev[n] ? { ...prev, [n]: { ...prev[n], prompt: st.prompt } } : prev);
          }
        } catch {}
        finally { fetchingPromptRef.current.delete(n); }
      }
    })();
    return () => { cancelled = true; };
  }, [items, apiKey]);
  // 页面刷新后继续轮询已有的 taskId，任务不会因为组件重挂载而丢失。
  // 扫描所有主题的持久化状态（不只是当前主题），切主题也不会丢失轮询。
  const statesRef = useRef(states);
  useEffect(() => { statesRef.current = states; }, [states]);
  const h3PromptsRef = useRef(h3Prompts);
  useEffect(() => { h3PromptsRef.current = h3Prompts; }, [h3Prompts]);
  useEffect(() => {
    if (!apiKey) return;
    const polling = new Map<string, string>(); // `${themeKey}:${idx}` → taskId
    let cancelled = false;
    const tick = async () => {
      // 同步当前所有 running 中的任务（跨主题）。
      Object.entries(statesRef.current).forEach(([tk, s]) => {
        Object.entries(s.items || {}).forEach(([i, it]) => {
          const k = `${tk}:${i}`;
          if (it.status === 'running' && it.taskId) polling.set(k, it.taskId);
          else polling.delete(k);
        });
      });
      for (const [k, taskId] of Array.from(polling)) {
        if (cancelled) return;
        const [themeKey, idxStr] = k.split(':');
        const idx = Number(idxStr);
        try {
          const st = await pollDaotaiTask(apiKey, taskId);
          // 对齐 RunningHub 后台任务 ID：平台返回真实 ID 时替换内部 job.id。
          const platId = st.taskId && st.taskId !== taskId ? st.taskId : taskId;
          if (platId !== taskId) {
            polling.set(k, platId);
            setStates((prev) => {
              const s = prev[themeKey];
              if (!s?.items[idx]) return prev;
              return { ...prev, [themeKey]: { ...s, items: { ...s.items, [idx]: { ...s.items[idx], taskId: platId } } } };
            });
          }
          const url = st.video_url || st.final_url || st.url || st.output?.video_url || st.output?.final_url
            || st.videos?.[0] || (st.images || []).find((u) => /\.(mp4|webm)(\?|$)/i.test(u)) || '';
          if (st.status === 'SUCCESS' && url) {
            polling.delete(k);
            setStates((prev) => {
              const s = prev[themeKey];
              if (!s?.items[idx]) return prev;
              return { ...prev, [themeKey]: { ...s, items: { ...s.items, [idx]: { ...s.items[idx], status: 'done', url } } } };
            });
            saveLinearVideoHistory(url, h3PromptsRef.current[idx] || '', platId, `${themeTitle || '线性分镜'} 分镜${idx + 1}`, settings.workflowId);
          } else if (st.status === 'FAILED') {
            polling.delete(k);
            setStates((prev) => {
              const s = prev[themeKey];
              if (!s?.items[idx]) return prev;
              return { ...prev, [themeKey]: { ...s, items: { ...s.items, [idx]: { ...s.items[idx], status: 'error', error: st.message || '视频任务失败' } } } };
            });
          }
        } catch {}
      }
    };
    void tick();
    const timer = setInterval(tick, 5000);
    return () => { cancelled = true; clearInterval(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  const [portraits, setPortraits] = useState<(string | undefined)[]>([]);
  const abortRef = useRef(false);
  const imagesKey = images.map(u => u || '').join('|');

  // 图片生成后，逐格裁一张清晰头像 → H3 的 <Picture 2> 人物锚定
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const out: (string | undefined)[] = [];
      const extractLimit = Math.min(2, images.length); // 只从开头 1-2 格提取清晰人脸
      for (let i = 0; i < images.length; i++) {
        const img = i < extractLimit ? images[i] : undefined;
        if (!img) { out.push(undefined); continue; }
        try {
          const resp = await fetch(`${getBackendUrl().replace(/\/$/, '')}/api/daotai/portrait`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({ image_url: img }),
          });
          const data = await resp.json().catch(() => ({}));
          out.push(data.portrait_url || data.url || undefined);
        } catch {
          out.push(undefined);
        }
      }
      // 后面的分镜基本是器官特写，共用开头提取到的人物形象照
      const shared = out.find(Boolean);
      const filled = out.map((u, i) => u || (i >= extractLimit ? shared : undefined));
      if (!cancelled) setPortraits(filled);
    };
    if (images.some(Boolean)) void run();
    return () => { cancelled = true; };
  }, [imagesKey, apiKey]);

  const start = useCallback(async (indices?: number[]) => {
    const isSingle = !!indices && indices.length === 1;
    if (busy && !isSingle) return;
    const targets = indices && indices.length ? indices : panels.map((_, i) => i);
    if (!apiKey) { setError('缺少 RunningHub API Key'); return; }
    if (!panels.length) { setError('没有分镜'); return; }
    setError('');
    setFinalUrl('');
    if (!isSingle) setBusy(true);
    abortRef.current = false;
    const init: Record<number, ItemState> = {};
    targets.forEach((i) => { init[i] = { status: 'idle' }; });
    setItems((prev) => ({ ...prev, ...init }));

    try {
      // 1) 并行提交：每格独立上传首帧 + 提交 det16，任何一格慢/失败不阻塞其他格
      const withTimeout = <T,>(p: Promise<T>, ms: number, label: string) => Promise.race([
        p,
        new Promise<T>((_, reject) => setTimeout(() => reject(new Error(label + '超时')), ms)),
      ]);
      await Promise.all(targets.map(async (i) => {
        const img = images[i];
        if (!img) {
          setItems(prev => ({ ...prev, [i]: { status: 'error', error: '该分镜还没有生成图片' } }));
          return;
        }
        setItems(prev => ({ ...prev, [i]: { status: 'running' } }));
        try {
          let firstFrameUrl = img;
          if (img.startsWith('data:') || img.startsWith('blob:')) {
            let file: File;
            if (img.startsWith('data:')) {
              file = dataUrlToFile(img, `panel_${i + 1}.png`);
            } else {
              const blob = await (await fetch(img)).blob();
              file = new File([blob], `panel_${i + 1}.png`, { type: blob.type || 'image/png' });
            }
            const up = await withTimeout(uploadImage(apiKey, file), 90000, '首帧上传');
            firstFrameUrl = up.downloadUrl || up.imagePath;
          }
          if (firstFrameUrl.startsWith('/')) {
            firstFrameUrl = getBackendUrl().replace(/\/$/, '') + firstFrameUrl;
          }
          let prompt = (h3Prompts[i] || '').trim();
          const panelText = `${panels[i]?.scene_description || ''} ${panels[i]?.image_prompt || ''}`;
          const panelIsSexual = /插入|抽插|内射|后入|女上|骑乘|传教士|口交|深喉|舔阴|penetrat|creampie|thrust|blowjob|deepthroat|cunnilingus/i.test(panelText);
          const promptIsSexual = /插入|抽插|内射|后入|女上|骑乘|传教士|口交|深喉|舔阴|penetrat|creampie|thrust|blowjob|deepthroat|cunnilingus/i.test(prompt);
          // A stored per-panel H3 prompt may predate the split storyboard or still
          // contain the whole-film arc. If it introduces an explicit act that the
          // panel itself does not contain, rebuild from this panel only.
          if (!prompt || (promptIsSexual && !panelIsSexual)) {
            prompt = buildPanelH3Prompt(panels[i], {
              r18: true,
              duration: Math.min(30, Math.max(5, Number((panels[i] as any).duration) || 15)),
              index: i,
              total: panels.length,
              themeTitle,
              storyOutline: '',
            });
          }
          // 最后一道保险：H3 提示词禁止 she/he/her/his，一律展开为完整人种描述
          {
            const fMatch = prompt.match(/\b(?:the\s+)?(?:East Asian|Korean|Japanese|Chinese)\s+woman\b/i);
            const mMatch = prompt.match(/\b(?:the\s+)?Black\s+man\b/i);
            const panelDesc = panels[i]?.scene_description || '';
            const isBlackMan = /黑人|非洲裔|\bBlack\s+man\b/i.test(prompt + ' ' + panelDesc);
            const fDesc = fMatch ? fMatch[0].replace(/^the\s+/i, 'the ') : 'the East Asian woman';
            const mDesc = mMatch ? mMatch[0].replace(/^the\s+/i, 'the ') : isBlackMan ? 'the Black man' : 'the East Asian man';
            prompt = prompt
              .replace(/\bshe\b/gi, fDesc)
              .replace(/\bher\b/gi, fDesc + "'s")
              .replace(/\bhe\b/gi, mDesc)
              .replace(/\bhim\b/gi, mDesc)
              .replace(/\bhis\b/gi, mDesc + "'s");
          }
          // det16 target_segs=2 至少需要 3 个 [Shot]，不足时补一个收尾镜头，避免“2 分镜 < 3”直接拒绝。
          const shotCount = (prompt.match(/\[Shot\s+\d+\]/gi) || []).length;
          if (shotCount === 2) {
            prompt = prompt.replace(/\s*$/, '') + '\n[Shot 3] At 00:10.000, the same characters hold the final pose, breathing and eye movement only.';
          }
          const res = await withTimeout(submitDaotaiVideo(apiKey, prompt, {
            firstFrameUrl,
            media: [{ type: 'first_frame', url: firstFrameUrl }],
            workflow_id: settings.workflowId,
            target_segs: settings.targetSegs,
            no_llm: true,
            use_bridge: false,
            duration: settings.duration,
            resolution: settings.resolution,
            aspect_ratio: settings.aspectRatio,
            shots_per_seg: settings.shotsPerSeg,
            loop_routes: settings.loopRoutes,
          }), 90000, '视频任务提交');
          setItems(prev => ({ ...prev, [i]: { status: 'running', taskId: res.taskId, prompt } }));
        } catch (e) {
          setItems(prev => ({ ...prev, [i]: { status: 'error', error: e instanceof Error ? e.message : '提交失败' } }));
        }
      }));

      // 2) 轮询所有任务
      const deadline = Date.now() + 20 * 60 * 1000;
      while (!abortRef.current && Date.now() < deadline) {
        const snapshot = items; // stale closure guard: read from setState callback instead
        void snapshot;
        let pending = 0;
        const current = await new Promise<Record<number, ItemState>>((resolve) => {
          setItems(prev => { resolve(prev); return prev; });
        });
        for (const i of targets) {
          const it = current[i];
          if (!it || it.status === 'done' || it.status === 'error') continue;
          if (!it.taskId) { pending++; continue; }
          try {
            const st = await pollDaotaiTask(apiKey, it.taskId);
            // 对齐 RunningHub 后台任务 ID：平台返回真实 ID 时替换内部 job.id。
            const platId = st.taskId && st.taskId !== it.taskId ? st.taskId : it.taskId;
            if (platId !== it.taskId) {
              setItems(prev => ({ ...prev, [i]: { ...prev[i], taskId: platId } }));
            }
            if (st.status === 'SUCCESS') {
              const url = st.video_url || st.final_url || st.url || st.output?.video_url || st.output?.final_url
                || st.videos?.[0] || (st.images || []).find((u) => /\.(mp4|webm)(\?|$)/i.test(u)) || '';
              if (!url) {
                // 后台成功但暂未返回视频地址（合并/落盘延迟）：保持 running，继续轮询找回。
                pending++;
                continue;
              }
              setItems(prev => ({ ...prev, [i]: { ...prev[i], status: 'done', url } }));
              saveLinearVideoHistory(url, h3Prompts[i] || '', platId, `${themeTitle || '线性分镜'} 分镜${i + 1}`, settings.workflowId);
            } else if (st.status === 'FAILED') {
              setItems(prev => ({ ...prev, [i]: { ...prev[i], status: 'error', error: st.message || '生成失败' } }));
            } else {
              pending++;
            }
          } catch {
            pending++;
          }
        }
        if (pending === 0) break;
        await new Promise(r => setTimeout(r, 8000));
      }

      // 3) 合成最终视频
      const finalState = await new Promise<Record<number, ItemState>>((resolve) => {
        setItems(prev => { resolve(prev); return prev; });
      });
      const urls = targets.map((i) => finalState[i]?.url).filter((u): u is string => !!u);
      if (urls.length >= 2) {
        let merged: { video_url: string } | null = null;
        let lastErr: unknown = null;
        // 六格刚完成时 8765 media 偶发还没落盘，400 时重试 3 次
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            merged = await concatDaotaiVideos(apiKey, urls);
            break;
          } catch (e) {
            lastErr = e;
            await new Promise((r) => setTimeout(r, 3000));
          }
        }
        if (merged) setFinalUrl(merged.video_url);
        else throw lastErr instanceof Error ? lastErr : new Error('最终视频合成失败');
      } else if (urls.length === 1) {
        setFinalUrl(urls[0]);
      } else {
        setError('没有成功生成的分镜视频');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '一键出片失败');
    } finally {
      if (!isSingle) setBusy(false);
    }
  }, [busy, apiKey, panels, images, h3Prompts, portraits, settings]);

  useEffect(() => {
    const handler = () => { void start(); };
    window.addEventListener('nsfwxo:oneclick', handler);
    return () => window.removeEventListener('nsfwxo:oneclick', handler);
  }, [start]);

  const cancel = () => {
    abortRef.current = true;
    setBusy(false);
    setItems({});
    setFinalUrl('');
    setError('已取消当前出片（已提交的后台任务可能仍会继续，可重新开始）');
  };

  const concatTriedRef = useRef<Record<string, boolean>>({});
  const [concatTick, setConcatTick] = useState(0);
  const [concatBusy, setConcatBusy] = useState(false);
  // 兼容：六个分镜已完成但最终合成当时 400（media 还没落盘）→ 自动补合成一次
  useEffect(() => {
    if (busy || finalUrl) return;
    if (!panels.length) return;
    const allDone = panels.every((_, i) => items[i]?.status === 'done' && !!items[i]?.url);
    if (!allDone) return;
    if (concatTriedRef.current[key]) return;
    const urls = panels.map((_, i) => items[i]?.url).filter((u): u is string => !!u);
    if (urls.length < 2) return;
    void (async () => {
      let last: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const merged = await concatDaotaiVideos(apiKey, urls);
          concatTriedRef.current[key] = true;
          setFinalUrl(merged.video_url);
          saveLinearVideoHistory(merged.video_url, '线性分镜最终合成', `final-${key}`, `${themeTitle || '线性分镜'} 最终合成`, settings.workflowId);
          setError('');
          return;
        } catch (e) {
          last = e;
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
      setError(last instanceof Error ? last.message : '最终视频合成失败');
      setTimeout(() => setConcatTick((t) => t + 1), 5000);
    })();
  }, [items, busy, finalUrl, panels, key, apiKey, concatTick, settings.workflowId]);

  const doneCount = Object.values(items).filter(i => i.status === 'done').length;

  return (
    <div className="mt-3 rounded-2xl border border-fuchsia-200 bg-gradient-to-b from-fuchsia-50/60 to-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <Clapperboard size={14} className="text-fuchsia-500" />
          <span className="text-xs font-semibold text-fuchsia-700">一键出片 · 图生视频（{daotaiWorkflowMeta(settings.workflowId).short}）</span>
          <span className="text-[10px] text-fuchsia-500/80">{themeTitle || ''} · {doneCount}/{panels.length} 完成</span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <VideoModelSettings value={settings} onChange={updateSettings} disabled={busy} compact />
          {busy && (
            <button type="button" onClick={cancel} className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-500 border border-red-200 hover:bg-red-100">
              取消
            </button>
          )}
          <button
            type="button"
            onClick={() => void start()}
            disabled={busy}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              busy ? 'bg-fuchsia-200 text-fuchsia-500 cursor-not-allowed' : 'bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white hover:opacity-90'
            }`}
          >
            {busy ? <><Loader2 size={12} className="animate-spin" /> 生成中…</> : <><Video size={12} /> 一键出片</>}
          </button>
        </div>
      </div>
      {error && (
        <div className="mb-2 flex items-start gap-1.5 text-[11px] text-red-500">
          <AlertCircle size={12} className="mt-0.5 flex-shrink-0" /> <span>{error}</span>
        </div>
      )}
      {false && portraits.some(Boolean) && (
        <div className="mb-2">
          <div className="text-[10px] text-fuchsia-600 mb-1">人物形象照（开头 1-3 格提取，后续分镜共用 · H3 &lt;Picture 2&gt;）</div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {portraits.slice(0, 3).map((u, i) => u ? (
              <img key={i} src={u} alt={`portrait-${i + 1}`} className="w-14 h-18 rounded-lg object-cover border border-fuchsia-200" />
            ) : null)}
          </div>
        </div>
      )}
      {!finalUrl && doneCount >= 2 && doneCount === panels.length && !busy && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              // 单格手动生成：只为还没有视频的分镜提交。
              const missing = panels.map((_, i) => i).filter((i) => items[i]?.status !== 'done' || !items[i]?.url);
              const targets = missing.length ? missing : panels.map((_, i) => i);
              void start(targets);
            }}
            className="flex-1 py-2 rounded-lg bg-white border border-fuchsia-300 text-fuchsia-700 text-xs font-medium hover:bg-fuchsia-50"
          >
            {panels.some((_, i) => items[i]?.status !== 'done' || !items[i]?.url) ? '继续生成缺失分镜' : '重新生成全部分镜'}
          </button>
          <button
            type="button"
            disabled={concatBusy}
            onClick={async () => {
            const urls = panels.map((_, i) => items[i]?.url).filter((u): u is string => !!u);
            if (urls.length < 2) { setError('分镜视频不足，无法合成'); return; }
            setError('');
            setConcatBusy(true);
            try {
              for (let attempt = 0; attempt < 5; attempt++) {
                try {
                  const merged = await concatDaotaiVideos(apiKey, urls);
                  setFinalUrl(merged.video_url);
                  return;
                } catch (e) {
                  if (attempt === 4) setError(e instanceof Error ? e.message : '最终视频合成失败');
                  await new Promise((r) => setTimeout(r, 3000));
                }
              }
            } finally {
              setConcatBusy(false);
            }
          }}
          className="flex-1 py-2 rounded-lg bg-fuchsia-600 text-white text-xs font-medium hover:bg-fuchsia-700 disabled:opacity-60"
        >
          {concatBusy ? '合成中…' : '合成最终视频'}
          </button>
        </div>
      )}
      {finalUrl && (
        <div className="mt-3">
          <div className="text-[11px] font-medium text-fuchsia-700 mb-1">最终合成视频</div>
          <div className="relative">
            <video src={finalUrl} controls playsInline className="w-full rounded-xl bg-black max-h-[420px]" />
            <button
              type="button"
              onClick={(e) => {
                const v = (e.currentTarget.parentElement?.querySelector('video') as HTMLVideoElement | null);
                if (v) { if (v.requestFullscreen) void v.requestFullscreen(); else (v as any).webkitEnterFullscreen?.(); }
              }}
              className="absolute top-2 right-2 p-1.5 rounded-md bg-black/55 text-white hover:bg-black/75"
              title="全屏预览"
            >
              <Maximize2 size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default OneClickProduce;
