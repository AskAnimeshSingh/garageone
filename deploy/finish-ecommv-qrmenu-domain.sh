#!/usr/bin/env bash
set -euo pipefail

# Finish migration after hung full DB scan was killed.
# Nginx HTTP + APP_URL already updated.

ECOMMV_NEW=ecommv.xcrino.online
QRMENU_NEW=qrmenu.xcrino.online
ECOMMV_APP=/var/www/ecommv/project
QRMENU_ROOT=/var/www/qrmenu

echo "==> Targeted DB updates only"

E_DB=$(grep '^DB_DATABASE=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_USER=$(grep '^DB_USERNAME=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_PASS=$(grep '^DB_PASSWORD=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_HOST=$(grep '^DB_HOST=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

Q_DB=$(grep '^DB_DATABASE=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
Q_USER=$(grep '^DB_USERNAME=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
Q_PASS=$(grep '^DB_PASSWORD=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
Q_HOST=$(grep '^DB_HOST=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

echo "ecommv tables:"
mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" "$E_DB" -N -e "SHOW TABLES;" 2>/dev/null | grep -iE 'setting|config|business|general|site|option|company' || true

echo "qrmenu tables:"
mysql -h"$Q_HOST" -u"$Q_USER" -p"$Q_PASS" "$Q_DB" -N -e "SHOW TABLES;" 2>/dev/null | grep -iE 'setting|config|business|general|site|option|company|resto|domain' || true

# Helper: replace in one table's text cols
fix_table() {
  local host="$1" user="$2" pass="$3" db="$4" table="$5" old="$6" new="$7"
  local exists
  exists=$(mysql -h"$host" -u"$user" -p"$pass" "$db" -N -e "SHOW TABLES LIKE '$table';" 2>/dev/null || true)
  [ -z "$exists" ] && return 0
  local cols
  cols=$(mysql -h"$host" -u"$user" -p"$pass" "$db" -N -e "
    SELECT GROUP_CONCAT(COLUMN_NAME) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='$db' AND TABLE_NAME='$table'
    AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null || true)
  [ -z "$cols" ] && return 0
  IFS=',' read -ra ARR <<< "$cols"
  for c in "${ARR[@]}"; do
    mysql -h"$host" -u"$user" -p"$pass" "$db" -e "
      UPDATE \`$table\`
      SET \`$c\` = REPLACE(REPLACE(\`$c\`, 'http://${old}', 'https://${new}'), '${old}', '${new}')
      WHERE \`$c\` LIKE '%${old}%';" 2>/dev/null || true
  done
  echo "updated $db.$table"
}

# ecommv likely candidates
for t in settings general_settings businesses business site_settings configurations options company companies general_setting; do
  fix_table "$E_HOST" "$E_USER" "$E_PASS" "$E_DB" "$t" "ecommv.xcrino.cloud" "ecommv.xcrino.online"
done

# Also search value columns in key/value settings tables quickly via SQL on known schemas
mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" "$E_DB" -e "
  UPDATE settings SET value = REPLACE(REPLACE(value,'http://ecommv.xcrino.cloud','https://ecommv.xcrino.online'),'ecommv.xcrino.cloud','ecommv.xcrino.online')
  WHERE value LIKE '%ecommv.xcrino.cloud%';" 2>/dev/null && echo "ecommv.settings.value updated" || true

# qrmenu
for t in settings general_settings businesses business site_settings configurations options company companies restaurants domains; do
  fix_table "$Q_HOST" "$Q_USER" "$Q_PASS" "$Q_DB" "$t" "qrmenu.xcrino.cloud" "qrmenu.xcrino.online"
done

mysql -h"$Q_HOST" -u"$Q_USER" -p"$Q_PASS" "$Q_DB" -e "
  UPDATE settings SET value = REPLACE(REPLACE(value,'http://qrmenu.xcrino.cloud','https://qrmenu.xcrino.online'),'qrmenu.xcrino.cloud','qrmenu.xcrino.online')
  WHERE value LIKE '%qrmenu.xcrino.cloud%';" 2>/dev/null && echo "qrmenu.settings.value updated" || true

echo "==> Clear Laravel caches"
cd "$ECOMMV_APP"
php artisan optimize:clear 2>/dev/null || php artisan config:clear || true
php artisan config:cache 2>/dev/null || true

cd "$QRMENU_ROOT"
php artisan optimize:clear 2>/dev/null || php artisan config:clear || true
php artisan config:cache 2>/dev/null || true

echo "==> Ensure nginx sites enabled"
ln -sfn "/etc/nginx/sites-available/${ECOMMV_NEW}" "/etc/nginx/sites-enabled/${ECOMMV_NEW}"
ln -sfn "/etc/nginx/sites-available/${QRMENU_NEW}" "/etc/nginx/sites-enabled/${QRMENU_NEW}"
rm -f /etc/nginx/sites-enabled/ecommv.xcrino.cloud /etc/nginx/sites-enabled/qrmenu.xcrino.cloud
nginx -t
systemctl reload nginx

echo "==> Certbot"
if [ ! -d /etc/letsencrypt/live/ecommv.xcrino.online ] && [ ! -f /etc/letsencrypt/renewal/ecommv.xcrino.online.conf ]; then
  certbot --nginx -d "$ECOMMV_NEW" -d "$QRMENU_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email \
    || {
      certbot --nginx -d "$ECOMMV_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email
      certbot --nginx -d "$QRMENU_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email
    }
else
  # may already partially exist; still ensure both covered
  certbot --nginx -d "$ECOMMV_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email || true
  certbot --nginx -d "$QRMENU_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email || true
fi

nginx -t
systemctl reload nginx

echo "==> Verify"
for u in \
  "https://${ECOMMV_NEW}/" \
  "https://${ECOMMV_NEW}/admin" \
  "https://${ECOMMV_NEW}/admin/login" \
  "https://${QRMENU_NEW}/login" \
  "https://${QRMENU_NEW}/"
do
  code=$(curl -s -o /dev/null -w '%{http_code}' -L --max-redirs 5 "$u" || echo ERR)
  echo "$code  $u"
done

echo "===== admin redirect ====="
curl -skI "https://${ECOMMV_NEW}/admin" | grep -iE 'HTTP/|Location' || true

echo "===== host refs ====="
curl -skL "https://${ECOMMV_NEW}/admin/login" | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -20 || true
curl -skL "https://${QRMENU_NEW}/login" | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -20 || true

echo "DONE"
