#!/usr/bin/env bash
set -euo pipefail

echo "==> Kill hung migration shells"
pkill -9 -f unlock-mysql-finish.sh 2>/dev/null || true
pkill -9 -f finish-ecommv-qrmenu-domain.sh 2>/dev/null || true
pkill -9 -f switch-ecommv-qrmenu-domain.sh 2>/dev/null || true
pkill -9 -f 'mysql .*ecommerce_genius' 2>/dev/null || true
pkill -9 -f 'mysql .*qrmenu' 2>/dev/null || true

echo "==> Restart MySQL"
systemctl restart mysql || systemctl restart mariadb
sleep 5
systemctl is-active mysql || systemctl is-active mariadb

echo "==> MySQL ping"
mysqladmin ping -uroot 2>/dev/null || mysqladmin ping 2>/dev/null || true

ECOMMV_APP=/var/www/ecommv/project
QRMENU_ROOT=/var/www/qrmenu
E_PASS=$(grep '^DB_PASSWORD=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_USER=$(grep '^DB_USERNAME=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_HOST=$(grep '^DB_HOST=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
Q_PASS=$(grep '^DB_PASSWORD=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
Q_USER=$(grep '^DB_USERNAME=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
Q_HOST=$(grep '^DB_HOST=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

echo "==> APP_URL already set?"
grep '^APP_URL=' "$ECOMMV_APP/.env" "$QRMENU_ROOT/.env"

echo "==> Targeted settings updates"
timeout 20 mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" ecommerce_genius_with_app -e "SHOW TABLES LIKE '%setting%';" || true
timeout 20 mysql -h"$Q_HOST" -u"$Q_USER" -p"$Q_PASS" qrmenu -e "SHOW TABLES LIKE '%setting%';" || true

# ecommv - try settings / business_settings style tables
timeout 30 mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" ecommerce_genius_with_app -e "
UPDATE settings SET value = REPLACE(REPLACE(value,'http://ecommv.xcrino.cloud','https://ecommv.xcrino.online'),'ecommv.xcrino.cloud','ecommv.xcrino.online')
WHERE value LIKE '%ecommv.xcrino.cloud%'; SELECT ROW_COUNT();" 2>&1 || true

timeout 30 mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" ecommerce_genius_with_app -e "
UPDATE business_settings SET value = REPLACE(REPLACE(value,'http://ecommv.xcrino.cloud','https://ecommv.xcrino.online'),'ecommv.xcrino.cloud','ecommv.xcrino.online')
WHERE value LIKE '%ecommv.xcrino.cloud%'; SELECT ROW_COUNT();" 2>&1 || true

timeout 30 mysql -h"$Q_HOST" -u"$Q_USER" -p"$Q_PASS" qrmenu -e "
UPDATE settings SET value = REPLACE(REPLACE(value,'http://qrmenu.xcrino.cloud','https://qrmenu.xcrino.online'),'qrmenu.xcrino.cloud','qrmenu.xcrino.online')
WHERE value LIKE '%qrmenu.xcrino.cloud%'; SELECT ROW_COUNT();" 2>&1 || true

echo "==> Caches"
cd "$ECOMMV_APP"
php artisan optimize:clear || true
php artisan config:cache || true
cd "$QRMENU_ROOT"
php artisan optimize:clear || true
php artisan config:cache || true

echo "==> Nginx"
ln -sfn /etc/nginx/sites-available/ecommv.xcrino.online /etc/nginx/sites-enabled/ecommv.xcrino.online
ln -sfn /etc/nginx/sites-available/qrmenu.xcrino.online /etc/nginx/sites-enabled/qrmenu.xcrino.online
rm -f /etc/nginx/sites-enabled/ecommv.xcrino.cloud /etc/nginx/sites-enabled/qrmenu.xcrino.cloud
nginx -t
systemctl reload nginx

echo "==> Certbot"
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
