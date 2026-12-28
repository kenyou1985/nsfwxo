import React, { useCallback, useEffect, useState } from 'react';
import { DAOTAI_WORKFLOWS, daotaiWorkflowMeta, getDefaultDaotaiWorkflow, type DaotaiWorkflowId } from '../utils/daotaiWorkflow';

export interface VideoModelSettingsValue {
  workflowId: DaotaiWorkflowId;
  duration: number;
  resolution: number;
  targetSegs: number;
  shotsPerSeg: number;
  loopRoutes: number;
  aspectRatio: '9:16' | '16:9';
}

const STORAGE_KEY = 'nsfwxo:ai_video_settings';
const RESOLUTIONS = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

export function defaultSettingsForWorkflow(workflowId: DaotaiWorkflowId): VideoModelSettingsValue {
  if (workflowId === '2117221178451431425') {
    return { workflowId, duration: 30, resolution: 0.5, targetSegs: 2, shotsPerSeg: 1, loopRoutes: 1, aspectRatio: '9:16' };
  }
  if (workflowId === '2137036636148441089') {
    // Pika 单次直出 15s；并发路数随目标段数自动匹配（1 段 → 1 路）。
    return { workflowId, duration: 15, resolution: 0.5, targetSegs: 1, shotsPerSeg: 1, loopRoutes: 1, aspectRatio: '9:16' };
  }
  if (workflowId === '2137047039325614081') {
    // pika30s：干净画布 + 提交期注入触发链；默认单段 30 秒、清晰度 0.2（默认）。
    return { workflowId, duration: 30, resolution: 0.2, targetSegs: 1, shotsPerSeg: 1, loopRoutes: 1, aspectRatio: '9:16' };
  }
  return { workflowId, duration: 15, resolution: 0.5, targetSegs: 2, shotsPerSeg: 1, loopRoutes: 1, aspectRatio: '9:16' };
}

// 同一页面可能有多个 useVideoModelSettings 实例（单格生视频 + 一键出片）。
// 用一个模块级订阅保证改任意一处，其它实例立即同步，避免“设置里选的模型”和
// “实际生视频用的模型”不一致。
const listeners = new Set<(v: VideoModelSettingsValue) => void>();

function normalizeSettings(parsed: Partial<VideoModelSettingsValue> | null): VideoModelSettingsValue {
  if (parsed && DAOTAI_WORKFLOWS.some(w => w.id === parsed.workflowId)) {
    const base = defaultSettingsForWorkflow(parsed.workflowId as DaotaiWorkflowId);
    const next: VideoModelSettingsValue = {
      ...base,
      duration: Number(parsed.duration) || base.duration,
      resolution: Number(parsed.resolution) || base.resolution,
      targetSegs: Math.max(1, Math.min(16, Number(parsed.targetSegs) || base.targetSegs)),
      shotsPerSeg: Math.max(1, Math.min(4, Number(parsed.shotsPerSeg) || base.shotsPerSeg)),
      loopRoutes: Math.max(1, Math.min(16, Number(parsed.loopRoutes) || base.loopRoutes)),
      aspectRatio: parsed.aspectRatio === '16:9' ? '16:9' : '9:16',
    };
    // Pika：并发路数自动跟目标段数一致，不采用历史手动值。
    if (next.workflowId === '2137036636148441089' || next.workflowId === '2137047039325614081') next.loopRoutes = next.targetSegs;
    return next;
  }
  return defaultSettingsForWorkflow(getDefaultDaotaiWorkflow());
}

function readSettings(): VideoModelSettingsValue {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeSettings(JSON.parse(raw));
  } catch {}
  return defaultSettingsForWorkflow(getDefaultDaotaiWorkflow());
}

export function useVideoModelSettings() {
  const [settings, setSettingsState] = useState<VideoModelSettingsValue>(readSettings);
  useEffect(() => {
    const fn = (v: VideoModelSettingsValue) => setSettingsState(v);
    listeners.add(fn);
    // 挂载时再读一次：其它实例可能已经改过设置。
    setSettingsState(readSettings());
    return () => { listeners.delete(fn); };
  }, []);
  const update = useCallback((patch: Partial<VideoModelSettingsValue>) => {
    setSettingsState(prev => {
      let next: VideoModelSettingsValue = { ...prev, ...patch };
      if (patch.workflowId && patch.workflowId !== prev.workflowId) {
        next = defaultSettingsForWorkflow(patch.workflowId);
      }
      next = {
        ...next,
        duration: next.duration,
        resolution: next.workflowId === '2137047039325614081'
          ? 0.2
          : Math.max(0.2, Math.min(1, Number(next.resolution) || 0.5)),
        targetSegs: Math.max(1, Math.min(16, Math.round(Number(next.targetSegs) || 1))),
        shotsPerSeg: Math.max(1, Math.min(4, Math.round(Number(next.shotsPerSeg) || 1))),
        loopRoutes: Math.max(1, Math.min(16, Math.round(Number(next.loopRoutes) || 1))),
        aspectRatio: next.aspectRatio === '16:9' ? '16:9' : '9:16',
      };
      // Pika 的并发路数 = 目标段数（自动匹配，无需手动选择）。
      if (next.workflowId === '2137036636148441089' || next.workflowId === '2137047039325614081') next.loopRoutes = next.targetSegs;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
      listeners.forEach(fn => fn(next));
      return next;
    });
  }, []);
  return { settings, update };
}

export function VideoModelSettings({
  value,
  onChange,
  disabled = false,
  compact = false,
}: {
  value: VideoModelSettingsValue;
  onChange: (patch: Partial<VideoModelSettingsValue>) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const meta = daotaiWorkflowMeta(value.workflowId);
  const showDuration = meta.segDurations.length > 1;
  const showTarget = meta.showTargetSegs;
  const showShots = meta.showShotsPerSeg;
  return (
    <div className={compact ? 'flex flex-wrap items-center gap-1.5' : 'rounded-xl bg-bg-surface border border-border p-3 space-y-2'}>
      <label className="flex items-center gap-1 text-[10px] text-text-tertiary">
        <span>生视频模型</span>
        <select
          value={value.workflowId}
          disabled={disabled}
          onChange={(e) => onChange({ workflowId: e.target.value as DaotaiWorkflowId })}
          className="bg-white border border-border rounded px-1.5 py-1 text-[10px] text-text-primary max-w-[190px]"
        >
          {DAOTAI_WORKFLOWS.map(w => <option key={w.id} value={w.id}>{w.label}</option>)}
        </select>
      </label>
      {showDuration && (
        <label className="flex items-center gap-1 text-[10px] text-text-tertiary">
          <span>每段时长</span>
          <select value={value.duration} disabled={disabled} onChange={(e) => onChange({ duration: Number(e.target.value) })} className="bg-white border border-border rounded px-1.5 py-1 text-[10px]">
            {meta.segDurations.map(d => <option key={d} value={d}>{d}s</option>)}
          </select>
        </label>
      )}
      <label className="flex items-center gap-1 text-[10px] text-text-tertiary">
        <span>画幅</span>
        <select value={value.aspectRatio} disabled={disabled} onChange={(e) => onChange({ aspectRatio: e.target.value as '9:16' | '16:9' })} className="bg-white border border-border rounded px-1.5 py-1 text-[10px]">
          <option value="9:16">9:16 竖屏</option>
          <option value="16:9">16:9 横屏</option>
        </select>
      </label>
      <label className="flex items-center gap-1 text-[10px] text-text-tertiary">
        <span>清晰度</span>
        <select value={value.resolution} disabled={disabled || value.workflowId === '2137047039325614081'} title={value.workflowId === '2137047039325614081' ? 'pika30s 固定清晰度 0.2' : undefined} onChange={(e) => onChange({ resolution: Number(e.target.value) })} className="bg-white border border-border rounded px-1.5 py-1 text-[10px]">
          {RESOLUTIONS.map(v => <option key={v} value={v}>{v.toFixed(1)}</option>)}
        </select>
      </label>
      {showTarget && (
        <label className="flex items-center gap-1 text-[10px] text-text-tertiary">
          <span>目标段数</span>
          <input type="number" min={1} max={16} value={value.targetSegs} disabled={disabled} onChange={(e) => onChange({ targetSegs: Number(e.target.value) })} className="w-14 bg-white border border-border rounded px-1.5 py-1 text-[10px]" />
        </label>
      )}
      {showShots && (
        <label className="flex items-center gap-1 text-[10px] text-text-tertiary">
          <span>每段分镜数</span>
          <input type="number" min={1} max={4} value={value.shotsPerSeg} disabled={disabled} onChange={(e) => onChange({ shotsPerSeg: Number(e.target.value) })} className="w-14 bg-white border border-border rounded px-1.5 py-1 text-[10px]" />
        </label>
      )}
      <label className="flex items-center gap-1 text-[10px] text-text-tertiary">
        <span>并发</span>
        <input
          type="number"
          min={1}
          max={16}
          value={(value.workflowId === '2137036636148441089' || value.workflowId === '2137047039325614081') ? value.targetSegs : value.loopRoutes}
          readOnly={(value.workflowId === '2137036636148441089' || value.workflowId === '2137047039325614081')}
          disabled={disabled || (value.workflowId === '2137036636148441089' || value.workflowId === '2137047039325614081')}
          title={(value.workflowId === '2137036636148441089' || value.workflowId === '2137047039325614081') ? 'Pika 并发路数自动匹配目标段数' : undefined}
          onChange={(e) => onChange({ loopRoutes: Number(e.target.value) })}
          className="w-14 bg-white border border-border rounded px-1.5 py-1 text-[10px] disabled:opacity-70"
        />
      </label>
    </div>
  );
}
