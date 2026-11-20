#!/usr/bin/env bash
set -euo pipefail

echo '=== backend env CORS/URL ==='
grep -iE 'CORS|ORIGIN|FRONTEND|BACKEND|URL|PORT' /var/www/well_infint/well-infinity-global-backend/.env || true

echo
echo '=== admin env ==='
cat /var/www/well_infint/well-infinity-global-admin/.env || true

echo
echo '=== cors in backend source ==='
grep -rn --include='*.js' --include='*.ts' -iE 'cors|FRONTEND_URL|allowedOrigins|origin' \
  /var/www/well_infint/well-infinity-global-backend/src \
  /var/www/well_infint/well-infinity-global-backend/*.js \
  2>/dev/null | head -50 || true

echo
echo '=== listening ports ==='
ss -tlnp | grep -E ':(5003|5004)\s' || true

echo
echo '=== OPTIONS preflight ==='
curl -sI -X OPTIONS 'https://wellinfintybackend.xcrino.online/api/v1/auth/login' \
  -H 'Origin: https://wellinfintyadmin.xcrino.online' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type,authorization' | head -30

echo
echo '=== POST login with Origin ==='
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

echo
echo '=== recent backend logs ==='
pm2 logs well-infinity-backend --lines 40 --nostream
