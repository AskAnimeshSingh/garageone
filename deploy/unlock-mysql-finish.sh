#!/usr/bin/env bash
set -euo pipefail

ECOMMV_APP=/var/www/ecommv/project
QRMENU_ROOT=/var/www/qrmenu

E_PASS=$(grep '^DB_PASSWORD=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_USER=$(grep '^DB_USERNAME=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_HOST=$(grep '^DB_HOST=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

echo "==> Kill stuck bash/mysql from old migration"
pkill -f 'switch-ecommv-qrmenu-domain' 2>/dev/null || true
pkill -f 'finish-ecommv-qrmenu-domain' 2>/dev/null || true
# kill long mysql clients
ps aux | grep -E '[m]ysql .*(ecommerce|qrmenu)' | awk '{print $2}' | xargs -r kill -9 2>/dev/null || true
ps aux | grep -E '[b]ash /tmp/(switch|finish)-ecommv' | awk '{print $2}' | xargs -r kill -9 2>/dev/null || true

echo "==> Processlist"
mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" -e "SHOW FULL PROCESSLIST;" 2>/dev/null | head -50 || true

echo "==> Kill long-running queries"
mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" -N -e "
SELECT ID FROM information_schema.PROCESSLIST
WHERE COMMAND != 'Sleep'
AND USER='$E_USER'
AND TIME > 30
AND ID != CONNECTION_ID();" 2>/dev/null | while read -r id; do
  echo "KILL $id"
  mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" -e "KILL $id;" 2>/dev/null || true
done

# also kill any query containing ecommv.xcrino
mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" -N -e "
SELECT ID FROM information_schema.PROCESSLIST
WHERE INFO LIKE '%ecommv.xcrino%' OR INFO LIKE '%qrmenu.xcrino%' OR INFO LIKE '%SHOW TABLES%';" 2>/dev/null | while read -r id; do
  echo "KILL query $id"
  mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" -e "KILL $id;" 2>/dev/null || true
done

sleep 2
echo "==> Processlist after kill"
mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" -e "SHOW FULL PROCESSLIST;" 2>/dev/null | head -40 || true

echo "==> Quick settings lookup (timeout 20s)"
timeout 20 mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" ecommerce_genius_with_app -e "SHOW TABLES LIKE '%setting%';" 2>/dev/null || echo "ecommv settings tables timed out/fail"
timeout 20 mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" qrmenu -e "SHOW TABLES LIKE '%setting%';" 2>/dev/null || echo "qrmenu settings tables timed out/fail"

# Try common updates with short lock wait
mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" -e "SET SESSION lock_wait_timeout=5; SET SESSION innodb_lock_wait_timeout=5;" 2>/dev/null || true

timeout 30 mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" ecommerce_genius_with_app -e "
SET SESSION lock_wait_timeout=5;
UPDATE settings SET value = REPLACE(REPLACE(value,'http://ecommv.xcrino.cloud','https://ecommv.xcrino.online'),'ecommv.xcrino.cloud','ecommv.xcrino.online')
WHERE value LIKE '%ecommv.xcrino.cloud%';" 2>&1 || echo "ecommv settings update skipped"

timeout 30 mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" qrmenu -e "
SET SESSION lock_wait_timeout=5;
UPDATE settings SET value = REPLACE(REPLACE(value,'http://qrmenu.xcrino.cloud','https://qrmenu.xcrino.online'),'qrmenu.xcrino.cloud','qrmenu.xcrino.online')
WHERE value LIKE '%qrmenu.xcrino.cloud%';" 2>&1 || echo "qrmenu settings update skipped"

echo "==> Caches"
cd /var/www/ecommv/project
php artisan optimize:clear 2>/dev/null || true
php artisan config:cache 2>/dev/null || true
cd /var/www/qrmenu
php artisan optimize:clear 2>/dev/null || true
php artisan config:cache 2>/dev/null || true

echo "==> Nginx + certbot"
ln -sfn /etc/nginx/sites-available/ecommv.xcrino.online /etc/nginx/sites-enabled/ecommv.xcrino.online
ln -sfn /etc/nginx/sites-available/qrmenu.xcrino.online /etc/nginx/sites-enabled/qrmenu.xcrino.online
rm -f /etc/nginx/sites-enabled/ecommv.xcrino.cloud /etc/nginx/sites-enabled/qrmenu.xcrino.cloud
nginx -t
systemctl reload nginx

certbot --nginx -d ecommv.xcrino.online --non-interactive --agree-tos --redirect --register-unsafely-without-email
certbot --nginx -d qrmenu.xcrino.online --non-interactive --agree-tos --redirect --register-unsafely-without-email

nginx -t
systemctl reload nginx

echo "==> Verify"
for u in \
  https://ecommv.xcrino.online/ \
  https://ecommv.xcrino.online/admin \
  https://ecommv.xcrino.online/admin/login \
  https://qrmenu.xcrino.online/login \
  https://qrmenu.xcrino.online/
do
  code=$(curl -s -o /dev/null -w '%{http_code}' -L --max-redirs 5 "$u" || echo ERR)
  echo "$code  $u"
done

echo "===== redirect ====="
curl -skI https://ecommv.xcrino.online/admin | grep -iE 'HTTP/|Location' || true

echo "===== host refs ====="
curl -skL https://ecommv.xcrino.online/admin/login | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -20 || true
curl -skL https://qrmenu.xcrino.online/login | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -20 || true

echo DONE
