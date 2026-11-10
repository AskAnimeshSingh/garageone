#!/usr/bin/env bash
set -euo pipefail

NEW_HOST=garageone.xcrino.online
APP_DIR=/var/www/garageone

cp /tmp/nginx-garageone.conf /etc/nginx/sites-available/garageone
ln -sfn /etc/nginx/sites-available/garageone /etc/nginx/sites-enabled/garageone
nginx -t
systemctl reload nginx

# API CORS / frontend origin
if grep -q '^FRONTEND_URL=' "$APP_DIR/api/.env"; then
  sed -i "s|^FRONTEND_URL=.*|FRONTEND_URL=\"https://${NEW_HOST}\"|" "$APP_DIR/api/.env"
else
  echo "FRONTEND_URL=\"https://${NEW_HOST}\"" >> "$APP_DIR/api/.env"
fi

printf 'VITE_API_URL=https://%s/api\n' "$NEW_HOST" > "$APP_DIR/.env"

echo "==> env"
grep -E 'FRONTEND_URL|VITE_API' "$APP_DIR/api/.env" "$APP_DIR/.env" || true

echo "==> rebuild frontend"
cd "$APP_DIR"
npm run build

echo "==> restart API"
pm2 restart garageone-api --update-env

echo "==> SSL"
certbot --nginx -d "$NEW_HOST" --non-interactive --agree-tos --redirect -m admin@xcrino.online

echo "==> verify"
curl -sI "https://${NEW_HOST}/" | head -15
curl -s "https://${NEW_HOST}/api/" | head -c 300
echo
pm2 status garageone-api
echo "Done: https://${NEW_HOST}/"
