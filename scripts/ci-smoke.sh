#!/usr/bin/env bash
# 408 补给站 · CI smoke test（GitHub Actions / Linux）
# 版权声明：Copyright © 2026 罗天祥 · MIT License
#
# 做三件事：
#   1. 用 javac 编译 Java 源码（Java 8 字节码）
#   2. 用临时数据目录启动服务，检查健康接口和首页
#   3. 检查 CSS 合并 + gzip 是否生效
set -euo pipefail
node "$(dirname "$0")/check-room.mjs"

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

# 使用临时证书和独立目录测试实际发行包。仅信任本次生成的公开证书。
kill "$PID"
wait "$PID" || true
PID=""
sleep 0.5
cd "$WORK"
cp -R "$ROOT/lib" .
cp "$ROOT/release/app.jar" ./app.jar
mkdir -p .tls
export ISLES_TLS_PASS="$(openssl rand -hex 20)"
keytool -genkeypair -alias localhost -keyalg RSA -keysize 2048 -validity 1 \
  -storetype PKCS12 -keystore .tls/localhost.p12 -storepass:env ISLES_TLS_PASS \
  -keypass:env ISLES_TLS_PASS -dname CN=localhost -ext SAN=dns:localhost,ip:127.0.0.1
keytool -exportcert -alias localhost -rfc -keystore .tls/localhost.p12 \
  -storepass:env ISLES_TLS_PASS -file .tls/server.pem
java -Dfile.encoding=UTF-8 -Ddsh408.testMode=true -Dapp.home="$WORK" \
  -jar ./app.jar --host=127.0.0.1 --port="$PORT" >tls.log 2>&1 &
PID=$!
base="https://127.0.0.1:$PORT"
# 冷启动 + TLS 握手可能比第一个 HTTP 进程慢；做有界重试，失败时打印 tls.log 方便诊断。
TLS_OK=0
for _ in $(seq 1 60); do
  if curl -fsS --connect-timeout 2 --max-time 4 --cacert .tls/server.pem \
    "$base/api/health" >tls-health.json 2>/dev/null; then
    TLS_OK=1
    break
  fi
  if ! kill -0 "$PID" 2>/dev/null; then
    echo "TLS release server exited early:"
    cat tls.log || true
    exit 1
  fi
  sleep 0.5
done
if [ "$TLS_OK" -ne 1 ]; then
  echo "TLS release server did not become ready:"
  cat tls.log || true
  exit 1
fi
grep -q '"version":"2.3.3"' tls-health.json
curl -fsS --cacert .tls/server.pem "$base/" -o tls-index.html
grep -q 'v1.8.3 · BUILD 2.3.3' tls-index.html
curl -fsS --cacert .tls/server.pem -d 'nickname=ci_test&code=TEST408' \
  -D tls.headers -o /dev/null "$base/api/auth/enter-form"
grep -qi '^set-cookie: DSH408USER=.*HttpOnly.*Secure' tls.headers
# 新实验室的静态资源必须随发行包发出，且 Three.js 为本地内置。
curl -fsS --cacert .tls/server.pem "$base/js/principles-data.js" -o principles-data.js
grep -q 'PRINCIPLES' principles-data.js
curl -fsS --cacert .tls/server.pem "$base/vendor/three.module.min.js" -o three.module.min.js
test -s three.module.min.js
for asset in js/avatar.js js/fitting.js js/wardrobe.js js/sound-stage.js js/extensions.js js/acoustics.js js/outfits.js css/closet-radio.css img/closet-ram.png js/room-plan.js js/room-art.js js/room-scene.js js/room-walk.js css/room.css js/pages/knowledge.js js/lab-screen.js js/derivations.js js/coursebook.js js/simulations.js js/investigations.js js/workbench.js js/practice-numbers.js css/glass-lab.css; do
  curl -fsS --cacert .tls/server.pem "$base/$asset" -o room-asset
  test -s room-asset
done
curl -fsS --cacert .tls/server.pem "$base/css/harbor.css" -o harbor.css
grep -q 'room-scene' harbor.css
curl -fsS --cacert .tls/server.pem "$base/js/voyage.js" -o voyage.js
grep -q 'function voyage' voyage.js
curl -fsS --cacert .tls/server.pem "$base/img/observatory.jpg" -o room.jpg
test "$(wc -c < room.jpg)" -gt 100000
echo "TLS smoke test passed: release JAR + certificate + login cookie + 3D lab assets"
