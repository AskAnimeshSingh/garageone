#!/usr/bin/env bash
set -euo pipefail

ADMIN=/var/www/vcom/Tibilmall-admin
VENDOR_FE=/var/www/vcom/TibilMall-Vendor/frontend

echo '=== admin vite preview / config ==='
ls -la "$ADMIN"/vite.config.* 2>/dev/null || true
grep -n -iE 'preview|server|allowedHosts|host' "$ADMIN"/vite.config.* 2>/dev/null | head -40 || true
pm2 show vcom-admin | egrep 'script args|exec cwd|status' || true

echo
echo '=== vendor vite config ==='
ls -la "$VENDOR_FE"/vite.config.* 2>/dev/null || true
grep -n -iE 'preview|server|allowedHosts|host' "$VENDOR_FE"/vite.config.* 2>/dev/null | head -40 || true
pm2 show vcom-vendor | egrep 'script args|exec cwd|status' || true

echo
echo '=== curl localhost admin/vendor ==='
curl -sI -H 'Host: admintibilmallweb.xcrino.online' http://127.0.0.1:4174/ | head -10 || true
curl -sI -H 'Host: admintibilmallweb.xcrino.online' http://[::1]:4174/ | head -10 || true
curl -sI -H 'Host: tibilmall.xcrino.online' http://127.0.0.1:4175/ | head -10 || true
curl -s http://127.0.0.1:4175/ | head -c 200; echo
curl -s http://[::1]:4174/ | head -c 200; echo
