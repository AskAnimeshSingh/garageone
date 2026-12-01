#!/usr/bin/env bash
set -euo pipefail

APP_DIR=/var/www/garageone
cd "$APP_DIR"

echo "==> Extract release (keep existing .env files)"
tar -xzf /tmp/garageone-deploy.tar.gz --exclude=api/.env --exclude=.env
rm -f /tmp/garageone-deploy.tar.gz

printf 'VITE_API_URL=https://garageone.xcrino.online/api\n' > "$APP_DIR/.env"
echo "==> env"
grep -E 'FRONTEND_URL|VITE_API' "$APP_DIR/api/.env" "$APP_DIR/.env" || true

echo "==> API install + build"
cd "$APP_DIR/api"
npm ci || npm install
npx prisma generate
npx prisma db push
npx tsx prisma/upgrade-platform.ts
npm run build
pm2 restart garageone-api --update-env

echo "==> Frontend install + build"
cd "$APP_DIR"
npm ci || npm install
npm run build

echo "==> verify"
curl -s -o /dev/null -w "site=%{http_code}\n" https://garageone.xcrino.online/
curl -s -o /dev/null -w "api=%{http_code}\n" https://garageone.xcrino.online/api/
pm2 status garageone-api | head -20
ls -la "$APP_DIR/dist" | head -10
echo "DONE https://garageone.xcrino.online/"
