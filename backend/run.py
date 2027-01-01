#!/usr/bin/env python3
"""Production/Development server entry point — Railway compatible.

关键修复（2026-10-19 Railway 部署健康检查 503）：
- **禁用 reload=True**：uvicorn[standard] 会拉入 watchgod，reload 启动需要 fork
  子进程 + 重新 import 整个 app。容器里 watchgod 在加载大常量文件（prompt.py
  693KB）时容易 hang，导致主进程永远不 bind 端口 → /health 一直 503。
  生产环境必须 reload=False；本地开发可用 RELOAD=1 显式开启。
- **绑定失败快速失败**：`log_level="info"` 避免默认 warning 把启动错误吞掉。
- **保留 PORT 环境变量**：Railway 自动注入，兜底 9000 本地。
"""

import os

import uvicorn


def _ensure_tool_path():
    """launchd 启动时 PATH 往往只有 /usr/bin:/bin:/usr/sbin:/sbin，
    会导致后端找不到 Homebrew 安装的 ffmpeg/ffprobe，所有媒体探测和合成静默失败。
    这里主动补齐常见可执行目录，并按实测可用性择优：Homebrew 升级可能让旧 ffmpeg
    动态库断链（如 libx265），失效目录里的 ffmpeg 绝不能排在 PATH 前面。
    （2027-01-02：ffmpeg 9.0.1_1 链接 libx265.217.dylib 失效，导致所有分段被误判
    「产物无效或MP4截断(0.0s)」，最终成片无法合成；改按 ffmpeg/ffprobe -version
    实测结果决定目录优先级，可用目录有 /opt/homebrew/opt/ffmpeg-full/bin 等）"""
    import subprocess

    candidates = [
        "/opt/homebrew/opt/ffmpeg-full/bin",
        "/opt/homebrew/opt/ffmpeg/bin",
        "/opt/homebrew/opt/ffmpeg@9/bin",
        "/opt/homebrew/bin",
        "/opt/homebrew/sbin",
        "/usr/local/bin",
        "/opt/local/bin",
    ]
    override = os.environ.get("FFMPEG_BIN_DIR", "").strip()
    if override:
        candidates.insert(0, override)
    parts = [p for p in os.environ.get("PATH", "").split(":") if p]

    def _tool_usable(directory):
        for name in ("ffmpeg", "ffprobe"):
            exe = os.path.join(directory, name)
            if not (os.path.isfile(exe) and os.access(exe, os.X_OK)):
                return False
            try:
                proc = subprocess.run([exe, "-version"], capture_output=True, text=True, timeout=15)
            except Exception:
                return False
            if proc.returncode != 0 or "version" not in (proc.stdout or "").lower():
                return False
        return True

    working = [d for d in candidates if os.path.isdir(d) and _tool_usable(d)]
    ordered = []
    for directory in working + candidates + parts + ["/usr/bin", "/bin", "/usr/sbin", "/sbin"]:
        if directory and os.path.isdir(directory) and directory not in ordered:
            ordered.append(directory)
    os.environ["PATH"] = ":".join(ordered)

_ensure_tool_path()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "9000"))
    # 仅当环境变量 RELOAD=1 显式开启 reload（本地开发用）
    reload_enabled = os.environ.get("RELOAD", "").lower() in ("1", "true", "yes")
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=port,
        reload=reload_enabled,
        log_level=os.environ.get("LOG_LEVEL", "info"),
        # 生产环境超时保护：避免健康检查在启动慢时无限期等待
        timeout_keep_alive=65,
    )
