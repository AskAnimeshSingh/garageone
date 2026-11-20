#!/usr/bin/env bash
set -euo pipefail

bash /tmp/verify-tibilmall-online.sh || true

fuser -k 4176/tcp 2>/dev/null || true

python3 - <<'PY'
from pathlib import Path
import json

def set_preview(path: str, cmd: str):
    p = Path(path)
    data = json.loads(p.read_text())
    old = data['scripts'].get('preview')
    data['scripts']['preview'] = cmd
    p.write_text(json.dumps(data, indent=2) + '\n')
    print(path, ':', old, '->', cmd)

set_preview(
    '/var/www/vcom/TibilMall-Vendor/frontend/package.json',
    'vite preview --host 0.0.0.0 --port 4175',
)
set_preview(
    '/var/www/vcom/Tibilmall-admin/package.json',
    'vite preview --host 0.0.0.0 --port 4174',
)
PY

pm2 delete vcom-vendor >/dev/null 2>&1 || true
fuser -k 4175/tcp 2>/dev/null || true
sleep 1
pm2 start npm --name vcom-vendor --cwd /var/www/vcom/TibilMall-Vendor/frontend -- run preview

pm2 delete vcom-admin >/dev/null 2>&1 || true
fuser -k 4174/tcp 2>/dev/null || true
sleep 1
pm2 start npm --name vcom-admin --cwd /var/www/vcom/Tibilmall-admin -- run preview

pm2 save
sleep 5

echo '=== final HTTPS checks ==='
for u in \
  https://tibilmallweb.xcrino.online/ \
  https://tibilmall.xcrino.online/ \
  https://admintibilmallweb.xcrino.online/
do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$u")
  echo "$code  $u"
done

echo '=== local host checks ==='
curl -sI -H 'Host: tibilmall.xcrino.online' http://127.0.0.1:4175/ | head -3
curl -sI -H 'Host: admintibilmallweb.xcrino.online' http://127.0.0.1:4174/ | head -3
