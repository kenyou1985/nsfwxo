#!/usr/bin/env bash
# 前后端一起启动（默认行为）：前端 vite 5173，后端 FastAPI 9000。
# 两个服务都跑在独立的 screen 会话里，不随调用它的 shell 退出而被回收。
# 用法：
#   ./scripts/dev-all.sh          # 启动（已在运行的会先重启）
#   ./scripts/dev-all.sh stop     # 全部停止
# 会话名：nsfwxo-vite / nsfwxo-backend（screen -r <name> 进入，Ctrl+A D 退出）
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FRONT_PORT=5173
BACK_PORT=9000
FRONT_LOG=/tmp/nsfwxo_frontend_${FRONT_PORT}.log
BACK_LOG=/tmp/nsfwxo_backend_${BACK_PORT}.log
FRONT_SESSION=nsfwxo-vite
BACK_SESSION=nsfwxo-backend

stop_all() {
  for s in "$FRONT_SESSION" "$BACK_SESSION"; do
    screen -S "$s" -X quit 2>/dev/null || true
  done
  # 兜底：清掉仍占着端口的进程
  for p in "$FRONT_PORT" "$BACK_PORT"; do
    lsof -ti:"$p" 2>/dev/null | xargs -r kill 2>/dev/null || true
  done
  sleep 1
}

start_front() {
  cd "$ROOT" || return 1
  screen -dmS "$FRONT_SESSION" bash -c "cd '$ROOT' && npm run dev -- --port $FRONT_PORT --strictPort > $FRONT_LOG 2>&1"
}

start_back() {
  cd "$ROOT/backend" || return 1
  screen -dmS "$BACK_SESSION" bash -c "cd '$ROOT/backend' && PORT=$BACK_PORT ./venv/bin/python run.py > $BACK_LOG 2>&1"
}

wait_http() {
  local url="$1" name="$2" i
  for i in $(seq 1 40); do
    if curl -s -o /dev/null --max-time 2 "$url"; then
      echo "[ok] $name -> $url"
      return 0
    fi
    sleep 1
  done
  echo "[fail] $name 未就绪：$url（日志见 /tmp）" >&2
  return 1
}

if [ "${1:-}" = "stop" ]; then
  stop_all
  echo "已停止前端($FRONT_PORT)与后端($BACK_PORT)"
  exit 0
fi

stop_all
start_front
start_back
wait_http "http://localhost:$FRONT_PORT/" "前端 $FRONT_PORT" || true
wait_http "http://127.0.0.1:$BACK_PORT/health" "后端 $BACK_PORT" || true
