#!/bin/bash
# 8765 导演台（H3 生成工作台）一键启动
# 用法：
#   ./start-8765.sh          启动（已有进程会先停掉）
#   ./start-8765.sh stop     停止
#   ./start-8765.sh restart  重启
#   ./start-8765.sh status   查看状态

set -u

ROOT="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$ROOT/backend/rh_h3_web"
APP="$APP_DIR/rh_h3_web.py"
LOG_DIR="$ROOT/.runlogs"
PID_FILE="$LOG_DIR/8765.pid"
LOG_FILE="$LOG_DIR/8765.log"
PORT=8765
PYTHON="${PYTHON:-/usr/bin/python3}"

mkdir -p "$LOG_DIR"

port_pids() {
  lsof -nP -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null || true
}

stop_service() {
  local pids
  pids="$(port_pids)"
  if [ -n "$pids" ]; then
    echo "🛑 停止端口 $PORT: $pids"
    echo "$pids" | xargs kill -9 2>/dev/null || true
  fi
  if [ -f "$PID_FILE" ]; then
    kill -9 "$(cat "$PID_FILE")" 2>/dev/null || true
    rm -f "$PID_FILE"
  fi
  sleep 1
}

status_service() {
  local pids
  pids="$(port_pids | tr '\n' ' ')"
  if [ -z "$pids" ]; then
    echo "8765: 未运行"
    return 1
  fi
  echo "8765: 运行中 (PID ${pids% })"
  curl -s -m 3 "http://127.0.0.1:$PORT/api/model_lock" || true
  echo
}

start_service() {
  [ -f "$APP" ] || { echo "❌ 找不到 $APP"; exit 1; }

  echo "🚀 启动 8765 导演台"
  stop_service

  cd "$APP_DIR" || exit 1
  nohup "$PYTHON" "$APP" "$PORT" > "$LOG_FILE" 2>&1 &
  echo $! > "$PID_FILE"

  # 等端口就绪（最多 10s）
  local i
  for i in $(seq 1 20); do
    if [ -n "$(port_pids)" ]; then break; fi
    sleep 0.5
  done

  if [ -z "$(port_pids)" ]; then
    echo "❌ 启动失败，最近日志："
    tail -20 "$LOG_FILE"
    exit 1
  fi

  echo "✅ 已启动: http://127.0.0.1:$PORT/  (PID $(cat "$PID_FILE"))"
  echo "📄 日志: $LOG_FILE"
  status_service || true
}

case "${1:-start}" in
  start)   start_service ;;
  stop)    stop_service; echo "✅ 已停止 8765" ;;
  restart) start_service ;;
  status)  status_service ;;
  *) echo "用法: $0 [start|stop|restart|status]"; exit 1 ;;
esac
