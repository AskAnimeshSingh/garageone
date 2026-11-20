#!/usr/bin/env bash
set -euo pipefail

# Migrate ecommv + qrmenu from xcrino.cloud → xcrino.online

BACKUP_DIR=/root/backups/ecommv-qrmenu-$(date +%Y%m%d%H%M%S)
mkdir -p "$BACKUP_DIR"

ECOMMV_OLD=ecommv.xcrino.cloud
ECOMMV_NEW=ecommv.xcrino.online
QRMENU_OLD=qrmenu.xcrino.cloud
QRMENU_NEW=qrmenu.xcrino.online

ECOMMV_ROOT=/var/www/ecommv
ECOMMV_APP=/var/www/ecommv/project
QRMENU_ROOT=/var/www/qrmenu

echo "==> Backup to $BACKUP_DIR"
cp -a "/etc/nginx/sites-available/${ECOMMV_OLD}" "$BACKUP_DIR/" 2>/dev/null || true
cp -a "/etc/nginx/sites-available/${QRMENU_OLD}" "$BACKUP_DIR/" 2>/dev/null || true
cp -a "$ECOMMV_APP/.env" "$BACKUP_DIR/ecommv.env.bak"
cp -a "$QRMENU_ROOT/.env" "$BACKUP_DIR/qrmenu.env.bak"

echo "==> Write HTTP nginx for ${ECOMMV_NEW}"
cat > "/etc/nginx/sites-available/${ECOMMV_NEW}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${ECOMMV_NEW};

    root ${ECOMMV_ROOT};
    index index.php index.html index.htm;
    client_max_body_size 64M;

    location / {
        try_files \$uri \$uri/ /index.php?\$query_string;
    }

    location ~ \.php\$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.4-fpm.sock;
        fastcgi_param SCRIPT_FILENAME \$document_root\$fastcgi_script_name;
        include fastcgi_params;
        fastcgi_read_timeout 300;
    }

    location ~ /\. {
        deny all;
    }
}
EOF

echo "==> Write HTTP nginx for ${QRMENU_NEW}"
cat > "/etc/nginx/sites-available/${QRMENU_NEW}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${QRMENU_NEW};

    root ${QRMENU_ROOT}/public;
    index index.php index.html index.htm;
    client_max_body_size 64M;

    location / {
        try_files \$uri \$uri/ /index.php?\$query_string;
    }

    location ~ \.php\$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.4-fpm.sock;
        fastcgi_param SCRIPT_FILENAME \$document_root\$fastcgi_script_name;
        include fastcgi_params;
        fastcgi_read_timeout 300;
    }

    location ~ /\. {
        deny all;
    }
}
EOF

ln -sfn "/etc/nginx/sites-available/${ECOMMV_NEW}" "/etc/nginx/sites-enabled/${ECOMMV_NEW}"
ln -sfn "/etc/nginx/sites-available/${QRMENU_NEW}" "/etc/nginx/sites-enabled/${QRMENU_NEW}"
rm -f "/etc/nginx/sites-enabled/${ECOMMV_OLD}"
rm -f "/etc/nginx/sites-enabled/${QRMENU_OLD}"
echo "disabled old .cloud site links"

nginx -t
systemctl reload nginx
echo "nginx reloaded (HTTP)"

echo "==> Update APP_URL / domain env"
sed -i "s|^APP_URL=.*|APP_URL=https://${ECOMMV_NEW}|g" "$ECOMMV_APP/.env"
sed -i "s|${ECOMMV_OLD}|${ECOMMV_NEW}|g" "$ECOMMV_APP/.env"
sed -i 's|xcrino\.cloud|xcrino.online|g' "$ECOMMV_APP/.env"

sed -i "s|^APP_URL=.*|APP_URL=https://${QRMENU_NEW}|g" "$QRMENU_ROOT/.env"
sed -i "s|${QRMENU_OLD}|${QRMENU_NEW}|g" "$QRMENU_ROOT/.env"
sed -i 's|xcrino\.cloud|xcrino.online|g' "$QRMENU_ROOT/.env"

echo "--- ecommv env (safe) ---"
grep -E 'APP_URL|APP_ENV|APP_DEBUG|SESSION_DOMAIN|SANCTUM|ASSET|FRONTEND|CORS|xcrino' "$ECOMMV_APP/.env" | grep -viE 'KEY|SECRET|PASSWORD|TOKEN' || true
echo "--- qrmenu env (safe) ---"
grep -E 'APP_URL|APP_ENV|APP_DEBUG|SESSION_DOMAIN|SANCTUM|ASSET|FRONTEND|CORS|IGNORE_SUBDOMAINS|xcrino' "$QRMENU_ROOT/.env" | grep -viE 'KEY|SECRET|PASSWORD|TOKEN' || true

echo "==> DB URL replacements (settings-like tables)"
update_table_urls() {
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
  echo "checked $db.$table"
}

E_DB=$(grep '^DB_DATABASE=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_USER=$(grep '^DB_USERNAME=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_PASS=$(grep '^DB_PASSWORD=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
E_HOST=$(grep '^DB_HOST=' "$ECOMMV_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

Q_DB=$(grep '^DB_DATABASE=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
Q_USER=$(grep '^DB_USERNAME=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
Q_PASS=$(grep '^DB_PASSWORD=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
Q_HOST=$(grep '^DB_HOST=' "$QRMENU_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

echo "ecommv tables with cloud refs:"
mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" "$E_DB" -N -e "SHOW TABLES;" 2>/dev/null | while read -r t; do
  cols=$(mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" "$E_DB" -N -e "
    SELECT GROUP_CONCAT(COLUMN_NAME) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='$E_DB' AND TABLE_NAME='$t'
    AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null || true)
  [ -z "$cols" ] && continue
  IFS=',' read -ra ARR <<< "$cols"
  for c in "${ARR[@]}"; do
    hit=$(mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" "$E_DB" -N -e \
      "SELECT COUNT(*) FROM \`$t\` WHERE \`$c\` LIKE '%ecommv.xcrino.cloud%';" 2>/dev/null || echo 0)
    if [ "${hit:-0}" != "0" ]; then
      echo "  HIT $t.$c count=$hit"
      mysql -h"$E_HOST" -u"$E_USER" -p"$E_PASS" "$E_DB" -e "
        UPDATE \`$t\`
        SET \`$c\` = REPLACE(REPLACE(\`$c\`, 'http://ecommv.xcrino.cloud', 'https://ecommv.xcrino.online'),
                             'ecommv.xcrino.cloud', 'ecommv.xcrino.online')
        WHERE \`$c\` LIKE '%ecommv.xcrino.cloud%';" 2>/dev/null || true
    fi
  done
done

echo "qrmenu tables with cloud refs:"
mysql -h"$Q_HOST" -u"$Q_USER" -p"$Q_PASS" "$Q_DB" -N -e "SHOW TABLES;" 2>/dev/null | while read -r t; do
  cols=$(mysql -h"$Q_HOST" -u"$Q_USER" -p"$Q_PASS" "$Q_DB" -N -e "
    SELECT GROUP_CONCAT(COLUMN_NAME) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='$Q_DB' AND TABLE_NAME='$t'
    AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null || true)
  [ -z "$cols" ] && continue
  IFS=',' read -ra ARR <<< "$cols"
  for c in "${ARR[@]}"; do
    hit=$(mysql -h"$Q_HOST" -u"$Q_USER" -p"$Q_PASS" "$Q_DB" -N -e \
      "SELECT COUNT(*) FROM \`$t\` WHERE \`$c\` LIKE '%qrmenu.xcrino.cloud%';" 2>/dev/null || echo 0)
    if [ "${hit:-0}" != "0" ]; then
      echo "  HIT $t.$c count=$hit"
      mysql -h"$Q_HOST" -u"$Q_USER" -p"$Q_PASS" "$Q_DB" -e "
        UPDATE \`$t\`
        SET \`$c\` = REPLACE(REPLACE(\`$c\`, 'http://qrmenu.xcrino.cloud', 'https://qrmenu.xcrino.online'),
                             'qrmenu.xcrino.cloud', 'qrmenu.xcrino.online')
        WHERE \`$c\` LIKE '%qrmenu.xcrino.cloud%';" 2>/dev/null || true
    fi
  done
done

# Also update common settings tables even if scan missed
for table in settings general_settings businesses business site_settings configurations; do
  update_table_urls "$E_HOST" "$E_USER" "$E_PASS" "$E_DB" "$table" "$ECOMMV_OLD" "$ECOMMV_NEW"
  update_table_urls "$Q_HOST" "$Q_USER" "$Q_PASS" "$Q_DB" "$table" "$QRMENU_OLD" "$QRMENU_NEW"
done

echo "==> Clear Laravel caches"
cd "$ECOMMV_APP"
php artisan optimize:clear 2>/dev/null || php artisan config:clear || true
php artisan config:cache 2>/dev/null || true

cd "$QRMENU_ROOT"
php artisan optimize:clear 2>/dev/null || php artisan config:clear || true
php artisan config:cache 2>/dev/null || true

echo "==> Certbot SSL"
certbot --nginx -d "$ECOMMV_NEW" -d "$QRMENU_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email \
  || {
    echo "combined certbot failed; trying one-by-one"
    certbot --nginx -d "$ECOMMV_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email
    certbot --nginx -d "$QRMENU_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email
  }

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
  code=$(curl -s -o /dev/null -w '%{http_code}' "$u" || echo ERR)
  echo "$code  $u"
done

echo "===== redirect Location headers ====="
curl -skI "https://${ECOMMV_NEW}/admin" | grep -iE 'HTTP/|Location' || true
curl -skI "https://${QRMENU_NEW}/login" | grep -iE 'HTTP/|Location' || true

echo "===== HTML host refs ====="
echo "-- ecommv --"
curl -skL "https://${ECOMMV_NEW}/" | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -25 || true
echo "-- ecommv admin login --"
curl -skL "https://${ECOMMV_NEW}/admin/login" | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -25 || true
echo "-- qrmenu login --"
curl -skL "https://${QRMENU_NEW}/login" | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -25 || true

echo "===== certs ====="
for h in "$ECOMMV_NEW" "$QRMENU_NEW"; do
  echo -n "$h: "
  echo | openssl s_client -servername "$h" -connect "$h:443" 2>/dev/null \
    | openssl x509 -noout -subject -dates 2>/dev/null | tr '\n' ' '
  echo
done

echo "DONE. Backup at $BACKUP_DIR"
