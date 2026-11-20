#!/usr/bin/env bash
set -euo pipefail

echo "===== ACCOUNT nginx ====="
cat /etc/nginx/sites-enabled/account.xcrino.cloud

echo "===== POS nginx ====="
cat /etc/nginx/sites-enabled/pos.xcrino.cloud

echo "===== ACCOUNT tree ====="
ls -la /var/www/account | head -40

echo "===== POS tree ====="
ls -la /var/www/pos | head -40

echo "===== ACCOUNT .env safe ====="
if [ -f /var/www/account/.env ]; then
  grep -E 'APP_|URL|CORS|DOMAIN|SANCTUM|SESSION|ASSET|FRONTEND|xcrino' /var/www/account/.env | grep -viE 'KEY|SECRET|PASSWORD|TOKEN' || true
  echo '--- DB ---'
  grep -E '^DB_CONNECTION=|^DB_HOST=|^DB_DATABASE=|^DB_USERNAME=' /var/www/account/.env
fi

echo "===== POS .env safe ====="
if [ -f /var/www/pos/.env ]; then
  grep -E 'APP_|URL|CORS|DOMAIN|SANCTUM|SESSION|ASSET|FRONTEND|xcrino' /var/www/pos/.env | grep -viE 'KEY|SECRET|PASSWORD|TOKEN' || true
  echo '--- DB ---'
  grep -E '^DB_CONNECTION=|^DB_HOST=|^DB_DATABASE=|^DB_USERNAME=' /var/www/pos/.env
fi

echo "===== find cloud refs ====="
grep -RIn 'xcrino\.cloud' /var/www/account /var/www/pos \
  --include='*.php' --include='*.env' --include='*.js' --include='*.json' --include='*.blade.php' \
  --exclude-dir=node_modules --exclude-dir=vendor --exclude-dir=storage 2>/dev/null | head -40 || true

echo "===== local host checks ====="
curl -skI -H 'Host: account.xcrino.cloud' https://127.0.0.1/ | head -12 || true
curl -skI -H 'Host: pos.xcrino.cloud' https://127.0.0.1/ | head -12 || true

echo "===== php sock ====="
ls /run/php/*.sock 2>/dev/null || true
