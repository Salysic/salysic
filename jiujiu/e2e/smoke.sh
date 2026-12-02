#!/usr/bin/env bash
# 救在身边 · 端到端冒烟脚本
# 用法：BASE=http://127.0.0.1:8000/api/v1 ./e2e/smoke.sh   （服务需已启动）
# 或：  AUTO=1 ./e2e/smoke.sh   （自动在 8001 端口起一个临时服务，跑完自动关）
set -euo pipefail

PORT="${PORT:-8001}"
BASE="${BASE:-http://127.0.0.1:${PORT}/api/v1}"
SERVER_PID=""
DATA_DIR=""

cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  if [ -n "$DATA_DIR" ] && [ -d "$DATA_DIR" ]; then
    rm -rf "$DATA_DIR"
  fi
}
trap cleanup EXIT

step() { printf '\n\033[1;36m▸ %s\033[0m\n' "$*"; }
ok()   { printf '  \033[1;32m✓\033[0m %s\n' "$*"; }
fail() { printf '  \033[1;31m✗\033[0m %s\n' "$*"; exit 1; }

# 可选：自动起服务
if [ "${AUTO:-0}" = "1" ]; then
  DATA_DIR="$(mktemp -d)"
  step "在端口 ${PORT} 启动临时服务（DATA_DIR=${DATA_DIR}）"
  cd "$(dirname "$0")/../server"
  TMPDIR="$DATA_DIR" PORT="$PORT" node src/index.js > /tmp/jiujiu-smoke-server.log 2>&1 &
  SERVER_PID=$!
  # 等待 healthz
  for i in $(seq 1 30); do
    if curl -sf "${BASE%/api/v1}/healthz" >/dev/null 2>&1; then break; fi
    sleep 0.5
  done
  curl -sf "${BASE%/api/v1}/healthz" >/dev/null || fail "服务未启动（见 /tmp/jiujiu-smoke-server.log）"
  ok "服务已启动"
fi

step "1. healthz"
curl -sf "${BASE%/api/v1}/healthz" >/dev/null && ok "healthz 200" || fail "healthz 失败"

step "2. 居民登录"
LOGIN=$(curl -sf -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"account":"13800000000","password":"Citizen12345"}')
TOKEN=$(printf '%s' "$LOGIN" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).data.token))')
[ -n "$TOKEN" ] && ok "拿到 token" || fail "登录失败：$LOGIN"
AUTH=(-H "Authorization: Bearer $TOKEN")

step "3. 协议与授权"
LEGAL=$(curl -sf "$BASE/legal/current" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s).data;console.log(j.version)})')
[ -n "$LEGAL" ] && ok "当前协议版本 $LEGAL" || fail "legal/current 失败"
curl -sf -X POST "$BASE/consent" "${AUTH[@]}" -H 'Content-Type: application/json' \
  -d "{\"version\":\"$LEGAL\",\"scope\":[\"location\",\"health\",\"contacts\"]}" >/dev/null && ok "已同意授权" || fail "consent 失败"

step "4. 一键呼救（带幂等键）"
IDEMP="smoke_$(date +%s)_$$"
CREATE=$(curl -sf -X POST "$BASE/incidents" "${AUTH[@]}" -H 'Content-Type: application/json' \
  -H "X-Idempotency-Key: $IDEMP" -d '{"source":"e2e_smoke"}')
INC_ID=$(printf '%s' "$CREATE" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).data.incident.id))')
[ -n "$INC_ID" ] && ok "事件已创建 $INC_ID" || fail "建单失败：$CREATE"

step "5. 事件详情 + 幂等重放"
curl -sf "$BASE/incidents/$INC_ID" "${AUTH[@]}" >/dev/null && ok "详情可查" || fail "详情查询失败"
curl -sf -X POST "$BASE/incidents" "${AUTH[@]}" -H 'Content-Type: application/json' \
  -H "X-Idempotency-Key: $IDEMP" -d '{"source":"e2e_smoke"}' >/dev/null && ok "幂等重放成功" || fail "幂等重放失败"

step "6. 管理员登录 + 总览"
ADMIN=$(curl -sf -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"account":"admin@jiujiu.cn","password":"Admin12345"}')
ATOKEN=$(printf '%s' "$ADMIN" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).data.token))')
AAUTH=(-H "Authorization: Bearer $ATOKEN")
curl -sf "$BASE/admin/overview" "${AAUTH[@]}" >/dev/null && ok "admin/overview 200" || fail "admin 总览失败"
curl -sf "${BASE%/api/v1}/admin/" >/dev/null && ok "管理后台静态页 200" || fail "admin 静态页失败"

step "7. 关闭事件"
curl -sf -X POST "$BASE/incidents/$INC_ID/close" "${AAUTH[@]}" >/dev/null && ok "事件已关闭" || fail "关闭失败"

printf '\n\033[1;32m✔ 冒烟全部通过（%s）\033[0m\n' "$BASE"
