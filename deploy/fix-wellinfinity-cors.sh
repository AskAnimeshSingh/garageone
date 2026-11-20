#!/usr/bin/env bash
set -euo pipefail

MAIN=/var/www/well_infint/well-infinity-global-backend/src/main.ts
ENV=/var/www/well_infint/well-infinity-global-backend/.env
BACKUP_DIR=/root/backups/well-infinity-$(date +%Y%m%d%H%M%S)
mkdir -p "$BACKUP_DIR"
cp -a "$MAIN" "$BACKUP_DIR/main.ts.bak"
cp -a "$ENV" "$BACKUP_DIR/backend.env.bak"

# Ensure admin + user online origins are in FRONTEND allow list via env + code
if ! grep -q '^ADMIN_URL=' "$ENV"; then
  echo 'ADMIN_URL=https://wellinfintyadmin.xcrino.online' >> "$ENV"
else
  sed -i 's|^ADMIN_URL=.*|ADMIN_URL=https://wellinfintyadmin.xcrino.online|' "$ENV"
fi
sed -i 's|^FRONTEND_URL=.*|FRONTEND_URL=https://wellinfinty.xcrino.online|' "$ENV"

python3 - <<'PY'
from pathlib import Path
path = Path('/var/www/well_infint/well-infinity-global-backend/src/main.ts')
text = path.read_text()
old = """  app.enableCors({
    credentials: true,
    origin: [
      'http://localhost:5174',
      'http://localhost:5173',
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:3002',
      'https://wellinfintyadmin.xcrino.cloud',
      'https://wellinfinty.xcrino.cloud',
      ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
    ],
    methods: ['GET', 'POST', "PATCH", 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-user-id'],
  });"""
new = """  app.enableCors({
    credentials: true,
    origin: [
      'http://localhost:5174',
      'http://localhost:5173',
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:3002',
      'http://localhost:3003',
      'http://localhost:3020',
      'https://wellinfintyadmin.xcrino.cloud',
      'https://wellinfinty.xcrino.cloud',
      'https://wellinfintyadmin.xcrino.online',
      'https://wellinfinty.xcrino.online',
      ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
      ...(process.env.ADMIN_URL ? [process.env.ADMIN_URL] : []),
    ],
    methods: ['GET', 'POST', "PATCH", 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-user-id'],
  });"""
if old not in text:
    raise SystemExit('CORS block not found exactly — aborting to avoid bad edit')
path.write_text(text.replace(old, new, 1))
print('main.ts CORS updated')
PY

cd /var/www/well_infint/well-infinity-global-backend
npm run build
pm2 restart well-infinity-backend --update-env
sleep 3

echo '=== verify preflight ACAO ==='
curl -sI -X OPTIONS 'https://wellinfintybackend.xcrino.online/api/v1/auth/login' \
  -H 'Origin: https://wellinfintyadmin.xcrino.online' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type,authorization' | grep -iE 'HTTP/|access-control|vary'

echo
python3 - <<'PY'
import json, urllib.request, urllib.error
req = urllib.request.Request(
    'https://wellinfintybackend.xcrino.online/api/v1/auth/login',
    data=json.dumps({'email':'Admin@gmail.com','password':'12121212'}).encode(),
    headers={
        'Content-Type':'application/json',
        'Origin':'https://wellinfintyadmin.xcrino.online',
    },
    method='POST',
)
try:
    with urllib.request.urlopen(req) as r:
        print('status', r.status)
        print('ACA-Origin', r.headers.get('Access-Control-Allow-Origin'))
        print('body', r.read()[:300].decode())
except urllib.error.HTTPError as e:
    print('status', e.code)
    print('ACA-Origin', e.headers.get('Access-Control-Allow-Origin'))
    print('body', e.read()[:400].decode())
PY

echo "Backup: $BACKUP_DIR"
