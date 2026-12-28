import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Check, RefreshCw, WifiOff } from 'lucide-react';
import { getBackendUrl } from '../services/storage';

export interface DaotaiTaskLog {
  ok: boolean;
  taskId?: string;
  queriedTaskId?: string;
  internalJobId?: string;
  platform_task_ids?: string[];
  status?: string;
  logs?: string[];
  runDir?: string;
  updatedAt?: number;
  error?: string;
  kind?: 'image' | 'video';
  progress?: { done: number; total: number } | null;
}

interface TaskLogPanelProps {
  /** 可用内部 job.id 或 RunningHub 平台任务 ID */
  taskId: string | null;
  /** 任务是否仍在进行；完成/失败后只在面板展开时继续轮询 */
  active?: boolean;
  defaultOpen?: boolean;
}

function statusMeta(status: string | undefined): { label: string; cls: string } {
  const s = String(status || '').toLowerCase();
  if (['finished', 'success', 'done', 'completed'].includes(s)) return { label: '已完成', cls: 'text-green-500' };
  if (['failed', 'fail', 'error'].includes(s)) return { label: '失败', cls: 'text-red-500' };
  if (['cancelled', 'canceled', 'stopped'].includes(s)) return { label: '已取消', cls: 'text-amber-500' };
  if (['unknown'].includes(s) || !s) return { label: '未知', cls: 'text-text-tertiary' };
  return { label: '运行中', cls: 'text-blue-500' };
}

async function fetchTaskLog(taskId: string, signal: AbortSignal): Promise<DaotaiTaskLog> {
  const resp = await fetch(`${getBackendUrl().replace(/\/$/, '')}/api/daotai/task-log`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskId }),
    signal,
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return resp.json();
}

/**
 * 每任务日志/状态轮询面板：
 * - 显示与 RunningHub 后台一致的任务 ID / 平台任务 ID 列表（可复制，落盘保存在任务记录中）
 * - 每 3s 轮询 /api/daotai/task-log；网络中断显示"重连中"并自动重试，不会停止任务
 * - 任务结束后默认停止轮询，展开日志时仍可手动刷新/继续轮询
 */
export function TaskLogPanel({ taskId, active = false, defaultOpen = false }: TaskLogPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [data, setData] = useState<DaotaiTaskLog | null>(null);
  const [offline, setOffline] = useState(false);
  const [copied, setCopied] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);
  const logBoxRef = useRef<HTMLDivElement | null>(null);
  const aliveRef = useRef(true);

  const load = useCallback(async (manual = false): Promise<boolean> => {
    if (!taskId) return false;
    if (manual) setRefreshing(true);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    try {
      const res = await fetchTaskLog(taskId, ctl.signal);
      if (!aliveRef.current) return false;
      setData(res);
      setOffline(false);
      return true;
    } catch (err) {
      if (!aliveRef.current) return false;
      if ((err as Error)?.name === 'AbortError') return false;
      setOffline(true);
      return false;
    } finally {
      clearTimeout(timer);
      if (manual) setRefreshing(false);
    }
  }, [taskId]);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  useEffect(() => {
    setData(null);
    setOffline(false);
    if (!taskId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      const ok = await load();
      if (stopped) return;
      // 进行中或日志面板展开时持续轮询；请求失败时 5s 后自动重连（不停止），
      // 正常时每 3s 刷新一次平台状态与日志。任务结束后仅在面板展开时继续轮询。
      if (active || open) {
        timer = setTimeout(tick, ok ? 3000 : 5000);
      }
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, active, open]);

  useEffect(() => {
    if (open && logBoxRef.current) {
      logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
    }
  }, [open, data?.logs?.length]);

  const copy = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(''), 1500);
    } catch {
      // ignore clipboard failures
    }
  };

  if (!taskId) return null;

  const logs = data?.logs || [];
  const meta = statusMeta(data?.status);
  const pids = data?.platform_task_ids && data.platform_task_ids.length
    ? data.platform_task_ids
    : [taskId];
  const displayId = pids[0];
  const allIds = pids.join('\n');

  return (
    <div className="mt-2 rounded-lg border border-border/60 bg-white/40 px-2 py-1.5 text-[10px]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-text-secondary">
        <span className={`font-medium ${meta.cls}`}>● {meta.label}</span>
        <button
          type="button"
          onClick={() => copy(allIds)}
          className="flex items-center gap-1 font-mono text-text-tertiary hover:text-text-primary transition-colors max-w-[240px]"
          title="点击复制 RunningHub 平台任务 ID"
        >
          <span className="truncate">任务 ID: {displayId}</span>
          {copied === allIds ? <Check size={10} className="text-green-500 flex-shrink-0" /> : <Copy size={10} className="flex-shrink-0" />}
        </button>
        {pids.length > 1 && (
          <span className="text-text-tertiary" title={allIds}>平台任务 ×{pids.length}</span>
        )}
        {data?.progress && data.progress.total > 0 && (
          <span className="text-text-tertiary">分段 {data.progress.done}/{data.progress.total}</span>
        )}
        {offline && (
          <span className="flex items-center gap-1 text-amber-500">
            <WifiOff size={10} /> 连接中断，自动重连中…
          </span>
        )}
        <span className="ml-auto inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpen(v => !v)}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-black/5 text-text-tertiary hover:text-text-primary transition-colors"
          >
            {open ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
            日志{logs.length ? ` (${logs.length})` : ''}
          </button>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => copy(logs.join('\n'))}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-black/5 text-text-tertiary hover:text-text-primary transition-colors"
              title="复制全部日志"
            >
              {copied === logs.join('\n') ? <Check size={10} className="text-green-500" /> : <Copy size={10} />}
              复制
            </button>
          )}
          <button
            type="button"
            onClick={() => void load(true)}
            className="p-0.5 rounded hover:bg-black/5 text-text-tertiary hover:text-text-primary transition-colors"
            title="刷新日志"
          >
            <RefreshCw size={10} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </span>
      </div>
      {open && pids.length > 1 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {pids.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => copy(id)}
              title="点击复制该平台任务 ID"
              className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-[9px] text-text-tertiary hover:text-text-primary transition-colors"
            >
              {copied === id ? '已复制 ' : ''}{id}
            </button>
          ))}
        </div>
      )}
      {open && (
        <div
          ref={logBoxRef}
          className="mt-1.5 max-h-40 overflow-y-auto rounded bg-black/80 p-2 font-mono text-[10px] leading-4 text-green-300/90 whitespace-pre-wrap break-all"
          style={{ scrollbarWidth: 'thin' }}
        >
          {data?.error && !logs.length && <div className="text-red-300">{data.error}</div>}
          {!data?.error && logs.length === 0 && (
            <div className="text-white/50">{offline ? '连接中断，正在自动重连…' : '暂无日志'}</div>
          )}
          {logs.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}
    </div>
  );
}
