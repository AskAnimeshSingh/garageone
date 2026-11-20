#!/usr/bin/env bash
set -euo pipefail

echo "===== ecommv tree ====="
ls -la /var/www/ecommv | head -40

echo "===== qrmenu tree ====="
ls -la /var/www/qrmenu | head -40

echo "===== find .env ====="
find /var/www/ecommv /var/www/qrmenu -maxdepth 3 -name '.env' 2>/dev/null

for envf in \
  /var/www/ecommv/.env \
  /var/www/ecommv/application/.env \
  /var/www/qrmenu/.env
do
  [ -f "$envf" ] || continue
  echo "===== $envf (safe) ====="
  grep -E 'APP_|URL|CORS|DOMAIN|SANCTUM|SESSION|ASSET|FRONTEND|xcrino' "$envf" | grep -viE 'KEY|SECRET|PASSWORD|TOKEN' || true
  echo '--- DB ---'
  grep -E '^DB_CONNECTION=|^DB_HOST=|^DB_DATABASE=|^DB_USERNAME=' "$envf" || true
done

echo "===== cloud refs in code/env ====="
grep -RIn 'xcrino\.cloud' /var/www/ecommv /var/www/qrmenu \
  --include='*.php' --include='*.env' --include='*.js' --include='*.json' --include='*.blade.php' \
  --exclude-dir=node_modules --exclude-dir=vendor --exclude-dir=storage 2>/dev/null | head -40 || true

echo "===== local host checks ====="
curl -skI -H 'Host: ecommv.xcrino.cloud' https://127.0.0.1/ | head -12 || true
curl -skI -H 'Host: ecommv.xcrino.cloud' https://127.0.0.1/admin | head -12 || true
curl -skI -H 'Host: qrmenu.xcrino.cloud' https://127.0.0.1/login | head -12 || true
