import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, RefreshCw, RotateCcw, Server, XCircle } from 'lucide-react';

interface EnvStatus {
  ts: number;
  backend: { ok: boolean; latencyMs: number; health: any; error: string | null };
  frontend: { ok: boolean; port: number; pid: number };
}

interface RuntimeErrorInfo { message: string; source: string; at: number }

export function EnvMonitor() {
  const [status, setStatus] = useState<EnvStatus | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [runtimeErrors, setRuntimeErrors] = useState<RuntimeErrorInfo[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [restartMsg, setRestartMsg] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const fastPollRef = useRef<number>(0);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const poll = useCallback(async () => {
    try {
      const res = await fetch('/__env/status', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as EnvStatus;
      setStatus(data);
      setProbeError(null);
    } catch (e: any) {
      setProbeError(String(e?.message || e));
    }
  }, []);

  useEffect(() => {
    poll();
    timerRef.current = window.setInterval(poll, 6000);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
  }, [poll]);

  useEffect(() => {
    const onError = (ev: ErrorEvent) => {
      setRuntimeErrors((prev) => [{ message: String(ev.message || '脚本错误'), source: `${ev.filename || 'frontend'}:${ev.lineno || 0}`, at: Date.now() }, ...prev].slice(0, 5));
    };
    const onRejection = (ev: PromiseRejectionEvent) => {
      const reason: any = ev.reason;
      setRuntimeErrors((prev) => [{ message: String(reason?.message || reason || '未处理的 Promise 异常'), source: 'unhandledrejection', at: Date.now() }, ...prev].slice(0, 5));
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const restart = async (target: 'backend' | 'frontend' | 'all') => {
    if (busy) return;
    setBusy(target);
    setRestartMsg(target === 'backend' ? '正在重启后端…' : target === 'frontend' ? '正在重启前端…' : '正在重启前后端…');
    try {
      const res = await fetch('/__env/restart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (target !== 'backend') {
        // 前端会自我重启；先把页面状态切到重启中，稍后自动刷新恢复。
        setBusy('reload');
        fastPollRef.current = window.setTimeout(() => {
          window.location.reload();
        }, 3800);
        return;
      }
      // 后端重启：短时间快速轮询，等健康恢复后自动正常展示
      let attempts = 0;
      const tick = async () => {
        attempts += 1;
        await poll();
        if (attempts < 15) {
          fastPollRef.current = window.setTimeout(tick, 1200);
        } else {
          setBusy(null);
          setRestartMsg(null);
        }
      };
      fastPollRef.current = window.setTimeout(tick, 1200);
    } catch (e: any) {
      setRestartMsg(`重启失败：${String(e?.message || e)}`);
      setBusy(null);
    }
  };

  useEffect(() => () => { if (fastPollRef.current) window.clearTimeout(fastPollRef.current); }, []);

  const backendOk = status?.backend.ok ?? false;
  const envOk = !!status && backendOk && !probeError;
  const hasRuntimeErr = runtimeErrors.length > 0;
  const tone = busy
    ? 'bg-amber-50 border-amber-200 text-amber-700'
    : probeError
      ? 'bg-red-50 border-red-200 text-red-700'
      : !status
        ? 'bg-slate-50 border-slate-200 text-slate-500'
        : !backendOk
          ? 'bg-red-50 border-red-200 text-red-700'
          : hasRuntimeErr
            ? 'bg-amber-50 border-amber-200 text-amber-700'
            : 'bg-green-50 border-green-200 text-green-700';
  const label = busy
    ? '重启中…'
    : probeError
      ? '环境监测离线'
      : !status
        ? '检测中…'
        : !backendOk
          ? '后端异常'
          : hasRuntimeErr
            ? `前端报错 ${runtimeErrors.length}`
            : '环境正常';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-medium transition-colors ${tone}`}
        title="环境监测 / 一键重启"
        aria-label="环境监测与一键重启"
      >
        {busy ? <RefreshCw size={13} className="animate-spin" />
          : probeError || (status && !backendOk) ? <XCircle size={13} />
            : hasRuntimeErr ? <AlertTriangle size={13} />
              : envOk ? <CheckCircle2 size={13} /> : <Activity size={13} />}
        <span>{label}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-80 rounded-xl border border-border bg-white shadow-xl p-3 z-50 text-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-text-primary">运行环境监测</span>
            <button type="button" onClick={() => { setRuntimeErrors([]); poll(); }} className="text-text-tertiary hover:text-primary" title="刷新并清空前端报错">
              <Activity size={14} />
            </button>
          </div>
          <div className="space-y-2 text-[11px]">
            <div className="flex items-start gap-2 rounded-lg bg-bg-elevated px-2.5 py-2">
              <Server size={14} className="mt-0.5 text-text-tertiary shrink-0" />
              <div className="flex-1">
                <div className="font-medium text-text-primary">后端 API · :9000</div>
                <div className={backendOk ? 'text-green-600' : 'text-red-600'}>
                  {probeError ? `前端探针离线：${probeError}` : status ? (backendOk ? `正常 · ${status.backend.latencyMs}ms · daotai=${String(status.backend.health?.daotai ?? '?')}` : `异常：${status.backend.error || '健康检查失败'}`) : '检测中…'}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-bg-elevated px-2.5 py-2">
              <Activity size={14} className="mt-0.5 text-text-tertiary shrink-0" />
              <div className="flex-1">
                <div className="font-medium text-text-primary">前端 Vite · :5173</div>
                <div className={probeError ? 'text-red-600' : 'text-green-600'}>
                  {probeError ? '无法响应探针' : status?.frontend.ok ? `正常 · pid ${status.frontend.pid}` : '异常'}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-bg-elevated px-2.5 py-2">
              <AlertTriangle size={14} className={`mt-0.5 shrink-0 ${hasRuntimeErr ? 'text-amber-600' : 'text-text-tertiary'}`} />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-text-primary">前端运行时错误 · {runtimeErrors.length}</div>
                {hasRuntimeErr ? (
                  <div className="mt-1 space-y-1 max-h-24 overflow-y-auto">
                    {runtimeErrors.map((err, i) => (
                      <div key={`${err.at}-${i}`} className="text-red-600 break-words">{err.message}<span className="text-text-tertiary"> （{err.source}）</span></div>
                    ))}
                  </div>
                ) : <div className="text-text-tertiary">未捕获到页面报错</div>}
              </div>
            </div>
          </div>
          {restartMsg && <div className="mt-2 text-[11px] text-amber-700">{restartMsg}</div>}
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <button type="button" disabled={!!busy} onClick={() => restart('backend')} className="flex items-center justify-center gap-1 rounded-lg border border-border px-2 py-1.5 text-[11px] font-medium text-text-secondary hover:border-primary hover:text-primary disabled:opacity-50">
              <RotateCcw size={12} /> 重启后端
            </button>
            <button type="button" disabled={!!busy} onClick={() => restart('frontend')} className="flex items-center justify-center gap-1 rounded-lg border border-border px-2 py-1.5 text-[11px] font-medium text-text-secondary hover:border-primary hover:text-primary disabled:opacity-50">
              <RotateCcw size={12} /> 重启前端
            </button>
            <button type="button" disabled={!!busy} onClick={() => restart('all')} className="flex items-center justify-center gap-1 rounded-lg bg-primary px-2 py-1.5 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50">
              <RefreshCw size={12} /> 全部重启
            </button>
          </div>
          <div className="mt-2 text-[10px] leading-relaxed text-text-tertiary">
            后端异常时头部会变红；前端脚本报错会变黄。重启通过 launchd 服务执行，进程恢复后自动更新状态。
          </div>
        </div>
      )}
    </div>
  );
}
