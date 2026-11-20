#!/usr/bin/env bash
set -euo pipefail

echo '=== vcom-website nginx ==='
cat /etc/nginx/sites-enabled/vcom-website

echo
echo '=== vcom-admin nginx ==='
cat /etc/nginx/sites-enabled/vcom-admin

echo
echo '=== /var/www/vcom ==='
ls -la /var/www/vcom

echo
echo '=== /var/www/vcom-new-website ==='
ls -la /var/www/vcom-new-website

echo
echo '=== find env/package ==='
find /var/www/vcom /var/www/vcom-new-website -maxdepth 3 -type f \( -name '.env' -o -name 'package.json' -o -name 'ecosystem*' -o -name 'next.config.*' \) 2>/dev/null

echo
echo '=== pm2 details ==='
for n in vcom-admin vcom-backend vcom-vendor vcom-web; do
  echo "--- $n ---"
  pm2 show "$n" | egrep 'status|name|script path|script args|exec cwd|node.js version|created at' || true
done
