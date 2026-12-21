"""Async Prompt Task Storage - 异步任务存储，支持后台执行和轮询恢复

任务表会落盘到 data/prompt_tasks.json：后端重启后
- DONE / FAILED 的任务原样恢复（结果还能被前端重新取回）
- PENDING / RUNNING 的任务已随进程消失，恢复时直接标记 FAILED 并给出原因，
  前端拿到的是明确的错误而不是 404（404 会让界面永远卡在“生成中”）。
"""

import json
import os
import time
import uuid
import threading
from typing import Any, Optional
from dataclasses import dataclass, field, asdict
from enum import Enum

TASK_TTL_SECONDS = 3600  # 1小时后自动过期

# 任务表落盘位置：backend/data/prompt_tasks.json（运行时数据，不进版本库）
_TASK_STATE_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    'data', 'prompt_tasks.json',
)

# 进度字符串更新很频繁，落盘节流，避免每个分镜都写一次磁盘
_PROGRESS_FLUSH_INTERVAL = 5.0


class TaskStatus(str, Enum):
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    DONE = "DONE"
    FAILED = "FAILED"


@dataclass
class PromptTask:
    task_id: str
    task_type: str  # "themes" | "outline" | "script"
    status: str
    created_at: float
    started_at: Optional[float] = None
    completed_at: Optional[float] = None
    result: Optional[dict] = None
    error: Optional[str] = None
    params: dict = field(default_factory=dict)
    # Human-readable progress string for the UI. Updated by background
    # runners so the frontend can show "正在调用 LLM", "已生成 3/5 分镜"
    # etc. instead of a bare "生成中..." spinner.
    progress: Optional[str] = None

    def to_dict(self) -> dict:
        return asdict(self)


class TaskStore:
    """Thread-safe task store, persisted to disk with TTL cleanup."""

    def __init__(self, state_file: Optional[str] = None):
        self._tasks: dict[str, PromptTask] = {}
        self._lock = threading.RLock()
        self._cleanup_thread: Optional[threading.Thread] = None
        self._stop_cleanup = threading.Event()
        self._state_file = state_file or _TASK_STATE_FILE
        self._last_progress_flush = 0.0
        self._load_state()

    # ── 持久化 ────────────────────────────────────────────────────────
    def _load_state(self):
        """启动时恢复任务表。

        进程内正在跑的任务无法恢复（后台协程随进程消失），所以把它们标成
        FAILED 并写明原因；已完成的任务保留结果供前端重新取回。
        """
        if not self._state_file or not os.path.exists(self._state_file):
            return
        try:
            with open(self._state_file, 'r', encoding='utf-8') as f:
                raw = json.loads(f.read() or '{}')
        except Exception as e:
            print(f'[prompt-task-store] 读取 {self._state_file} 失败（忽略）: {e}')
            return

        now = time.time()
        restored = interrupted = 0
        for tid, d in (raw.get('tasks') or {}).items():
            if not isinstance(d, dict):
                continue
            try:
                _status = str(d.get('status') or TaskStatus.FAILED)
                # 兼容历史数据里可能写入的 "TaskStatus.FAILED" 形式
                _status = _status.rsplit('.', 1)[-1]
                task = PromptTask(
                    task_id=str(d.get('task_id') or tid),
                    task_type=str(d.get('task_type') or ''),
                    status=_status,
                    created_at=float(d.get('created_at') or now),
                    started_at=d.get('started_at'),
                    completed_at=d.get('completed_at'),
                    result=d.get('result'),
                    error=d.get('error'),
                    params=d.get('params') or {},
                    progress=d.get('progress'),
                )
            except Exception:
                continue
            # 已过期的终态任务直接丢弃
            if task.status in (TaskStatus.DONE, TaskStatus.FAILED) and task.completed_at is not None \
                    and (now - float(task.completed_at)) > TASK_TTL_SECONDS:
                continue
            # 未完成的任务：进程已重启，不可能再推进 → 明确标失败
            if task.status in (TaskStatus.PENDING, TaskStatus.RUNNING):
                task.status = TaskStatus.FAILED.value
                task.completed_at = now
                task.error = '后端重启，生成任务已中断，请重试'
                task.progress = None
                interrupted += 1
            else:
                restored += 1
            self._tasks[task.task_id] = task
        if restored or interrupted:
            print(f'[prompt-task-store] 状态恢复完成：已完成 {restored} 条，中断标记失败 {interrupted} 条（来源：{self._state_file}）')
        # 把中断标记写回磁盘，避免下次启动再重复处理
        if interrupted:
            self._persist_locked()

    def _persist_locked(self):
        """原子写入磁盘（调用方需持有锁）。"""
        if not self._state_file:
            return
        try:
            os.makedirs(os.path.dirname(self._state_file), exist_ok=True)
            data = {
                'tasks': {tid: t.to_dict() for tid, t in self._tasks.items()},
                'updated_at': time.time(),
            }
            tmp = self._state_file + '.tmp'
            with open(tmp, 'w', encoding='utf-8') as f:
                f.write(json.dumps(data, ensure_ascii=False))
            os.replace(tmp, self._state_file)
        except Exception as e:
            print(f'[prompt-task-store] 写 {self._state_file} 失败: {e}')

    def _persist(self, progress_only: bool = False):
        with self._lock:
            if progress_only:
                now = time.time()
                if now - self._last_progress_flush < _PROGRESS_FLUSH_INTERVAL:
                    return
                self._last_progress_flush = now
            self._persist_locked()

    # ── 清理 ────────────────────────────────────────────────────────
    def _ensure_cleanup(self):
        if self._cleanup_thread is None:
            self._cleanup_thread = threading.Thread(target=self._cleanup_loop, daemon=True)
            self._cleanup_thread.start()

    def _cleanup_loop(self):
        while not self._stop_cleanup.wait(60):
            self._cleanup()

    def _cleanup(self):
        now = time.time()
        removed = False
        with self._lock:
            expired = [
                tid for tid, task in self._tasks.items()
                if task.status in (TaskStatus.DONE, TaskStatus.FAILED)
                and (now - (task.completed_at or task.created_at)) > TASK_TTL_SECONDS
            ]
            for tid in expired:
                del self._tasks[tid]
                removed = True
            if removed:
                self._persist_locked()

    def create(self, task_type: str, params: dict) -> PromptTask:
        task_id = str(uuid.uuid4())
        task = PromptTask(
            task_id=task_id,
            task_type=task_type,
            status=TaskStatus.PENDING,
            created_at=time.time(),
            params=params,
        )
        with self._lock:
            self._tasks[task_id] = task
            self._persist_locked()
        self._ensure_cleanup()
        return task

    def get(self, task_id: str) -> Optional[PromptTask]:
        with self._lock:
            return self._tasks.get(task_id)

    def update(self, task_id: str, **kwargs) -> Optional[PromptTask]:
        with self._lock:
            task = self._tasks.get(task_id)
            if task is None:
                return None
            for k, v in kwargs.items():
                setattr(task, k, v)
            # 只有进度字符串变化时节流落盘；状态变化立即落盘
            self._persist(progress_only=(set(kwargs) == {'progress'}))
            return task

    def mark_running(self, task_id: str) -> Optional[PromptTask]:
        return self.update(task_id, status=TaskStatus.RUNNING, started_at=time.time())

    def set_progress(self, task_id: str, progress: str) -> Optional[PromptTask]:
        """Update the human-readable progress string for an in-flight task.

        Cheap (no status/state change), safe to call many times per
        second. The frontend polls the task every 2s and renders this
        string in the "生成中..." UI to give users real-time feedback.
        """
        return self.update(task_id, progress=progress)

    def mark_done(self, task_id: str, result: dict) -> Optional[PromptTask]:
        return self.update(
            task_id,
            status=TaskStatus.DONE,
            completed_at=time.time(),
            result=result,
        )

    def mark_failed(self, task_id: str, error: str) -> Optional[PromptTask]:
        return self.update(
            task_id,
            status=TaskStatus.FAILED,
            completed_at=time.time(),
            error=error,
        )


# Global singleton
_task_store: Optional[TaskStore] = None


def get_task_store() -> TaskStore:
    global _task_store
    if _task_store is None:
        _task_store = TaskStore()
    return _task_store
