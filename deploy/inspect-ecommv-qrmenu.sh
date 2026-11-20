#!/usr/bin/env bash
set -euo pipefail

echo "===== DNS ====="
dig +short ecommv.xcrino.online A
dig +short qrmenu.xcrino.online A
dig +short ecommv.xcrino.cloud A
dig +short qrmenu.xcrino.cloud A
hostname -I

echo "===== nginx matches ====="
ls /etc/nginx/sites-enabled/ | grep -iE 'ecommv|qrmenu|ecom' || true
ls /etc/nginx/sites-available/ | grep -iE 'ecommv|qrmenu|ecom' || true
grep -RIl 'ecommv\.xcrino\|qrmenu\.xcrino' /etc/nginx/sites-enabled/ /etc/nginx/sites-available/ 2>/dev/null || true

echo "===== dirs ====="
ls -la /var/www/ | grep -iE 'ecommv|qrmenu|ecom'

echo "===== dump nginx if found ====="
for f in /etc/nginx/sites-enabled/*ecommv* /etc/nginx/sites-enabled/*qrmenu* /etc/nginx/sites-enabled/*ecom*; do
  [ -e "$f" ] || continue
  echo "----- $f -----"
  cat "$f"
done
