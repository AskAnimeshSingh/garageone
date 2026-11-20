#!/usr/bin/env bash
set -euo pipefail

echo "===== HTTPS status ====="
for u in \
  https://event.xcrino.online/ \
  https://jewelry.xcrino.online/ \
  https://jewelry.xcrino.online/admin \
  https://jewelry.xcrino.online/admin/
do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$u")
  echo "$code  $u"
done

echo "===== event HTML host refs ====="
curl -sk https://event.xcrino.online/ | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -30 || true

echo "===== jewelry HTML host refs ====="
curl -sk https://jewelry.xcrino.online/ | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -30 || true

echo "===== jewelry admin HTML host refs ====="
curl -sk https://jewelry.xcrino.online/admin | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -30 || true

echo "===== APP_URL ====="
grep '^APP_URL=' /var/www/event/.env /var/www/jewelry/application/.env

echo "===== jewelry avoid broken config cache ====="
# config:cache failed earlier due to \$timezone; ensure no partial cache
rm -f /var/www/jewelry/application/bootstrap/cache/config.php
cd /var/www/jewelry/application
php artisan config:clear || true

echo "===== final recheck ====="
curl -s -o /dev/null -w '%{http_code} jewelry\n' https://jewelry.xcrino.online/
curl -s -o /dev/null -w '%{http_code} jewelry/admin\n' https://jewelry.xcrino.online/admin
curl -s -o /dev/null -w '%{http_code} event\n' https://event.xcrino.online/
