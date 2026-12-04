#!/bin/bash
BASE=https://37n983lc1g4c79i4awn.traesite.cn/api/v1
TOKEN=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' -d '{"account":"13800009999","password":"test1234"}' | python3 -c 'import sys,json;d=json.load(sys.stdin);print((d.get("data") or {}).get("token",""))')
echo "TOKEN_LEN=${#TOKEN}"
for p in /auth/me /home/summary /aeds /vehicles /volunteers /incidents/nearby /places /announcements /notifications /courses /training/my /quiz/attempts/mine /devices /contacts /health /assistant/status /assistant/simulations /legal/current /consent /rescuer/application; do
  echo "=== GET $p"
  curl -s -m 20 "$BASE$p" -H "Authorization: Bearer $TOKEN" | head -c 2200
  echo
done
