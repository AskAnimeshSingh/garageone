#!/usr/bin/env bash
set -euo pipefail

ADMIN_CFG=/var/www/vcom/Tibilmall-admin/vite.config.ts
VENDOR_CFG=/var/www/vcom/TibilMall-Vendor/frontend/vite.config.ts
BACKUP_DIR=/root/backups/tibilmall-$(date +%Y%m%d%H%M%S)
mkdir -p "$BACKUP_DIR"
cp -a "$ADMIN_CFG" "$BACKUP_DIR/admin.vite.config.ts.bak"
cp -a "$VENDOR_CFG" "$BACKUP_DIR/vendor.vite.config.ts.bak"

python3 - <<'PY'
from pathlib import Path

def patch(path: str, old_host: str, new_hosts: list[str]):
    p = Path(path)
    text = p.read_text()
    old = f"allowedHosts: ['{old_host}']"
    if old not in text:
        # try already patched
        if any(h in text for h in new_hosts):
            print(path, 'already has online hosts')
            return
        raise SystemExit(f'pattern not found in {path}: {old}')
    new = 'allowedHosts: [' + ', '.join(repr(h) for h in new_hosts) + ']'
    text = text.replace(old, new)
    p.write_text(text)
    print('patched', path)

patch(
    '/var/www/vcom/Tibilmall-admin/vite.config.ts',
    'admintibilmallweb.xcrino.cloud',
    [
        'admintibilmallweb.xcrino.cloud',
        'admintibilmallweb.xcrino.online',
        'localhost',
    ],
)
# vendor may have only one occurrence in preview
text = Path('/var/www/vcom/TibilMall-Vendor/frontend/vite.config.ts').read_text()
old = "allowedHosts: ['tibilmall.xcrino.cloud']"
new = "allowedHosts: ['tibilmall.xcrino.cloud', 'tibilmall.xcrino.online', 'localhost']"
if old not in text:
    if 'tibilmall.xcrino.online' in text:
        print('vendor already patched')
    else:
        raise SystemExit('vendor pattern not found')
else:
    Path('/var/www/vcom/TibilMall-Vendor/frontend/vite.config.ts').write_text(text.replace(old, new))
    print('patched vendor')
PY

# Admin also has server.allowedHosts — replace all cloud-only occurrences if any remain
sed -i "s/admintibilmallweb\.xcrino\.cloud/admintibilmallweb.xcrino.online/g" /tmp/noop 2>/dev/null || true

# Show resulting allowedHosts lines
grep -n allowedHosts "$ADMIN_CFG" "$VENDOR_CFG"

# Ensure admin preview binds all interfaces (currently ::1 only can be flaky)
pm2 delete vcom-admin >/dev/null 2>&1 || true
cd /var/www/vcom/Tibilmall-admin
pm2 start npm --name vcom-admin -- run preview -- --host 0.0.0.0 --port 4174

pm2 restart vcom-vendor --update-env
pm2 save
sleep 3

echo '=== verify ==='
curl -sI -H 'Host: admintibilmallweb.xcrino.online' http://127.0.0.1:4174/ | head -8
curl -sI -H 'Host: tibilmall.xcrino.online' http://127.0.0.1:4175/ | head -8
curl -sI https://admintibilmallweb.xcrino.online/ | head -8
curl -sI https://tibilmall.xcrino.online/ | head -8
curl -sI https://tibilmallweb.xcrino.online/ | head -8
