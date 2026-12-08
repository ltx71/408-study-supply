#!/usr/bin/env bash
# 408 补给站 · CI smoke test（GitHub Actions / Linux）
# 版权声明：Copyright © 2026 罗天祥 · MIT License
#
# 做三件事：
#   1. 用 javac 编译 Java 源码（Java 8 字节码）
#   2. 用临时数据目录启动服务，检查健康接口和首页
#   3. 检查 CSS 合并 + gzip 是否生效
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
PORT="${PORT:-4088}"
PID=""

cleanup() {
  if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
    kill "$PID" 2>/dev/null || true
    wait "$PID" 2>/dev/null || true
  fi
  rm -rf "$WORK"
}
trap cleanup EXIT

mkdir -p "$WORK/data/bank" "$WORK/web"
cp "$ROOT"/data/bank/*.json "$WORK/data/bank/"
cp -R "$ROOT"/web/. "$WORK/web/"

rm -rf "$ROOT/build/classes"
mkdir -p "$ROOT/build/classes"
find "$ROOT/src/main/java" -name '*.java' -print0 \
  | xargs -0 javac --release 8 -Xlint:-options -encoding UTF-8 \
    -cp "$ROOT/lib/*" -d "$ROOT/build/classes"

java -Dfile.encoding=UTF-8 -Ddsh408.testMode=true \
  -Dapp.home="$WORK" -cp "$ROOT/build/classes:$ROOT/lib/*" \
  com.luotianxiang.kaoyan408.App --host=127.0.0.1 --port="$PORT" \
  >"$WORK/server.log" 2>&1 &
PID=$!

HEALTH="$WORK/health.json"
for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >"$HEALTH" 2>/dev/null; then
    break
  fi
  sleep 0.2
done

grep -q '"scenes":96' "$HEALTH"
grep -q '"questions":160' "$HEALTH"

curl -fsS "http://127.0.0.1:$PORT/" -o "$WORK/index.html"
grep -q 'name="dsh-authed"' "$WORK/index.html"
grep -q 'static-login' "$WORK/index.html"

# 静态登录卡的原生表单回退：应当 303 跳转并种下会话 Cookie。
curl -sS -X POST -d 'nickname=ci_test&code=TEST408' \
  -D "$WORK/form.headers" -o /dev/null "http://127.0.0.1:$PORT/api/auth/enter-form"
grep -qi '^HTTP/.* 303' "$WORK/form.headers"
grep -qi '^location: /#/signin' "$WORK/form.headers"
grep -qi '^set-cookie: DSH408USER=' "$WORK/form.headers"

curl -fsS -H 'Accept-Encoding: gzip' -D "$WORK/headers" \
  -o /dev/null "http://127.0.0.1:$PORT/css/all.css"
grep -qi '^content-encoding: gzip' "$WORK/headers"

echo "CI smoke test passed: health + static login form + gzip CSS"
