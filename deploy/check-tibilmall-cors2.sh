#!/usr/bin/env bash
set -euo pipefail

echo '=== FRONTEND / CORS env ==='
grep -E 'FRONTEND|CORS|ORIGIN|CLIENT_URL|ALLOWED' /var/www/vcom*/**/.env 2>/dev/null | head -40 || true
find /var/www/vcom /var/www/vcom* -maxdepth 3 -name '.env' 2>/dev/null | while read -r f; do
  echo "-- $f"
  grep -E 'FRONTEND|CORS|ORIGIN|CLIENT|ALLOWED|URL' "$f" | grep -viE 'SECRET|PASSWORD|KEY|TOKEN' || true
done

echo '=== try backend direct ==='
for path in /api/auth/login /auth/login /api/v1/auth/login /; do
  code=$(curl -s -o /dev/null -w '%{http_code}' -X OPTIONS \
    -H 'Origin: https://admintibilmallweb.xcrino.online' \
    -H 'Access-Control-Request-Method: POST' \
    "http://127.0.0.1:3000$path")
  echo "$code  OPTIONS http://127.0.0.1:3000$path"
done

echo '=== sample GET through nginx api ==='
curl -sI https://tibilmallweb.xcrino.online/api/ | head -15
curl -sI -H 'Origin: https://admintibilmallweb.xcrino.online' http://127.0.0.1:3000/ | head -20
