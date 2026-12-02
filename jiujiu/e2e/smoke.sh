#!/bin/sh
set -eu

BASE="${1:-https://37n983lc1g4c79i4awn.traesite.cn}"
API="$BASE/api/v1"

echo "== health =="
curl -fsS "$BASE/healthz"
echo

echo "== login citizen =="
TOKEN=$(curl -fsS -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d '{"account":"13800000000","password":"Citizen12345"}' \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).data.token))")
echo "token acquired"

echo "== consent =="
curl -fsS -X POST "$API/consent" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"version":"1.1","scope":["location","health","contacts"]}'
echo

echo "== create incident =="
KEY="smoke-$(date +%s)"
RES=$(curl -fsS -X POST "$API/incidents" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -H "X-Idempotency-Key: $KEY" \
  -d '{"placeId":"p-ty","lat":38.146,"lng":114.571,"symptoms":["倒地"],"contactName":"陈小满"}')
echo "$RES" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const i=JSON.parse(s).data.incident;console.log(i.publicNo,i.status,i.dispatch&&i.dispatch.vehicle&&i.dispatch.vehicle.name)})"
ID=$(echo "$RES" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).data.incident.id))")

echo "== detail =="
curl -fsS "$API/incidents/$ID" -H "Authorization: Bearer $TOKEN" \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const i=JSON.parse(s).data;console.log(i.publicNo,i.status,i.timeline.length)})"

echo "== admin login =="
curl -fsS -X POST "$API/auth/login" -H 'Content-Type: application/json' \
  -d '{"account":"admin@jiujiu.cn","password":"Admin12345"}' \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const d=JSON.parse(s);console.log(d.ok,d.data.user.name)})"

echo "OK"
