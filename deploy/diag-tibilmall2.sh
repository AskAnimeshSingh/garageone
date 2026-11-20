#!/usr/bin/env bash
set -euo pipefail

echo '=== nginx grep tibilmall ==='
grep -RIn 'tibilmall\|4175\|5000\|3000\|3001\|4174' /etc/nginx/sites-enabled/ 2>/dev/null | head -80

echo
echo '=== ports ==='
ss -tlnp | grep -E ':(3001|4174|4175|5000|5001|5002|3000)\s' || true

echo
echo '=== env domain refs (redacted secrets) ==='
for f in \
  /var/www/vcom-new-website/.env \
  /var/www/vcom/Tibilmall-admin/.env \
  /var/www/vcom/TibilMall-Vendor/.env \
  /var/www/vcom/TibilMall-Vendor/frontend/.env
do
  echo "--- $f ---"
  if [[ -f "$f" ]]; then
    grep -iE 'URL|HOST|DOMAIN|ORIGIN|CORS|NEXT_PUBLIC|VITE_|FRONTEND|BACKEND|PORT|xcrino|tibil' "$f" \
      | sed -E 's/(PASSWORD|SECRET|KEY|TOKEN|MONGO|DATABASE|URI|JWT)=.*/\1=***REDACTED***/I' || true
  else
    echo missing
  fi
done

echo
echo '=== cors in backend main ==='
grep -n -iE 'cors|origin|FRONTEND|ADMIN' /var/www/vcom/TibilMall-Vendor/src/main.ts 2>/dev/null | head -40 || true
sed -n '1,80p' /var/www/vcom/TibilMall-Vendor/src/main.ts 2>/dev/null || true
