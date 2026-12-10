#!/usr/bin/env bash
# 408 补给站 · WSL2 本地启动脚本
set -euo pipefail

APP_DIR="/opt/dsh408"
LOG="/var/log/dsh408.log"
PID="/var/run/dsh408.pid"

cd "$APP_DIR"
if [ -f "$APP_DIR/data/wsl.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$APP_DIR/data/wsl.env"
  set +a
fi
: "${DSH408_DB_PASS:?missing $APP_DIR/data/wsl.env (DSH408_DB_PASS)}"

mkdir -p "$APP_DIR/data/community/images"

# WSL 默认没有 systemd，MariaDB 需要在这里按需拉起
if ! mysqladmin ping --silent 2>/dev/null; then
  nohup mysqld_safe --skip-syslog >/var/log/mariadb-wsl.log 2>&1 &
  for _ in $(seq 1 30); do
    if mysqladmin ping --silent 2>/dev/null; then break; fi
    sleep 0.5
  done
fi

if [ -f "$PID" ] && kill -0 "$(cat "$PID")" 2>/dev/null; then
  echo "408 already running: $(cat "$PID")"
  exit 0
fi

nohup java -Dfile.encoding=UTF-8 -jar "$APP_DIR/408补给站.jar" --host=0.0.0.0 --port=4080 >"$LOG" 2>&1 &
echo $! > "$PID"
sleep 3
curl -fsS http://127.0.0.1:4080/api/health
echo
echo "PID: $(cat "$PID")"
