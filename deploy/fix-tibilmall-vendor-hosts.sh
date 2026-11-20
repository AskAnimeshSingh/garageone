#!/usr/bin/env bash
set -euo pipefail

CFG=/var/www/vcom/TibilMall-Vendor/frontend/vite.config.ts

python3 - <<'PY'
from pathlib import Path
p = Path('/var/www/vcom/TibilMall-Vendor/frontend/vite.config.ts')
text = p.read_text()
for line in text.splitlines():
    if 'allowedHosts' in line:
        print('BEFORE', repr(line))

# Prefer allow-all for preview behind nginx (host is already filtered by nginx server_name)
import re
new_text, n = re.subn(
    r"allowedHosts:\s*\[[^\]]*\]",
    "allowedHosts: true",
    text,
    count=1,
)
if n != 1:
    raise SystemExit(f'expected 1 allowedHosts replace, got {n}')
p.write_text(new_text)
print('patched to allowedHosts: true')
for line in p.read_text().splitlines():
    if 'allowedHosts' in line:
        print('AFTER', repr(line))
PY

cd /var/www/vcom/TibilMall-Vendor/frontend
node -p "require('vite/package.json').version"

pm2 restart vcom-vendor --update-env
sleep 4

echo '=== local host checks ==='
curl -sI -H 'Host: tibilmall.xcrino.online' http://127.0.0.1:4175/ | head -6
curl -sI -H 'Host: tibilmall.xcrino.cloud' http://127.0.0.1:4175/ | head -6
echo '=== public https ==='
curl -sI https://tibilmall.xcrino.online/ | head -8
curl -sI https://admintibilmallweb.xcrino.online/ | head -8
curl -sI https://tibilmallweb.xcrino.online/ | head -8
