#!/usr/bin/env bash
set -euo pipefail

echo '=== who listens 4175 ==='
ss -lptn 'sport = :4175' || netstat -lptn | grep 4175 || true

echo '=== 403 body ==='
curl -s -H 'Host: tibilmall.xcrino.online' http://127.0.0.1:4175/ | head -c 400; echo
curl -s -H 'Host: evil.example' http://127.0.0.1:4175/ | head -c 400; echo

echo '=== pm2 logs vendor ==='
pm2 logs vcom-vendor --lines 30 --nostream

echo '=== grep host checks in frontend ==='
grep -RIn --include='*.{ts,tsx,js,mjs,cjs}' -E 'xcrino\.(cloud|online)|allowedHosts|Blocked request|host check' \
  /var/www/vcom/TibilMall-Vendor/frontend/vite.config.ts \
  /var/www/vcom/TibilMall-Vendor/frontend/src 2>/dev/null | head -40 || true

echo '=== package preview script ==='
node -p "require('/var/www/vcom/TibilMall-Vendor/frontend/package.json').scripts.preview"

echo '=== force stop and start fresh ==='
pm2 delete vcom-vendor || true
fuser -k 4175/tcp 2>/dev/null || true
sleep 1
cd /var/www/vcom/TibilMall-Vendor/frontend
# show resolved config preview.allowedHosts
npx --yes vite --version
node <<'NODE'
import { loadConfigFromFile } from 'vite';
const r = await loadConfigFromFile({ command: 'build', mode: 'production' }, '/var/www/vcom/TibilMall-Vendor/frontend/vite.config.ts');
console.log('preview config:', JSON.stringify(r?.config?.preview, null, 2));
NODE

pm2 start npm --name vcom-vendor --cwd /var/www/vcom/TibilMall-Vendor/frontend -- run preview -- --host 0.0.0.0 --port 4175
pm2 save
sleep 5

echo '=== after fresh start ==='
curl -sI -H 'Host: tibilmall.xcrino.online' http://127.0.0.1:4175/ | head -8
curl -s -H 'Host: tibilmall.xcrino.online' http://127.0.0.1:4175/ | head -c 200; echo
curl -sI https://tibilmall.xcrino.online/ | head -8
