#!/usr/bin/env bash
set -euo pipefail

# Migrate event + jewelry from xcrino.cloud → xcrino.online
# Does not touch GarageOne / Well Infinity / Tibil Mall.

BACKUP_DIR=/root/backups/event-jewelry-$(date +%Y%m%d%H%M%S)
mkdir -p "$BACKUP_DIR"

EVENT_OLD=event.xcrino.cloud
EVENT_NEW=event.xcrino.online
JEWEL_OLD=jewelry.xcrino.cloud
JEWEL_NEW=jewelry.xcrino.online

EVENT_ROOT=/var/www/event
JEWEL_APP=/var/www/jewelry/application

echo "==> Backup nginx + env to $BACKUP_DIR"
cp -a "/etc/nginx/sites-available/${EVENT_OLD}" "$BACKUP_DIR/" 2>/dev/null || true
cp -a "/etc/nginx/sites-available/${JEWEL_OLD}" "$BACKUP_DIR/" 2>/dev/null || true
cp -a "/etc/nginx/sites-enabled/${EVENT_OLD}" "$BACKUP_DIR/enabled-${EVENT_OLD}" 2>/dev/null || true
cp -a "/etc/nginx/sites-enabled/${JEWEL_OLD}" "$BACKUP_DIR/enabled-${JEWEL_OLD}" 2>/dev/null || true
cp -a "$EVENT_ROOT/.env" "$BACKUP_DIR/event.env.bak"
cp -a "$JEWEL_APP/.env" "$BACKUP_DIR/jewelry.env.bak"

echo "==> Write HTTP nginx for ${EVENT_NEW}"
cat > "/etc/nginx/sites-available/${EVENT_NEW}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${EVENT_NEW};

    root ${EVENT_ROOT}/public;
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

echo "==> Write HTTP nginx for ${JEWEL_NEW}"
cat > "/etc/nginx/sites-available/${JEWEL_NEW}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${JEWEL_NEW};

    root /var/www/jewelry;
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

ln -sfn "/etc/nginx/sites-available/${EVENT_NEW}" "/etc/nginx/sites-enabled/${EVENT_NEW}"
ln -sfn "/etc/nginx/sites-available/${JEWEL_NEW}" "/etc/nginx/sites-enabled/${JEWEL_NEW}"

# Keep old .cloud server blocks temporarily (DNS no longer points here),
# but prefer disabling them to avoid cert confusion on this host.
if [ -e "/etc/nginx/sites-enabled/${EVENT_OLD}" ]; then
  rm -f "/etc/nginx/sites-enabled/${EVENT_OLD}"
  echo "disabled sites-enabled/${EVENT_OLD}"
fi
if [ -e "/etc/nginx/sites-enabled/${JEWEL_OLD}" ]; then
  rm -f "/etc/nginx/sites-enabled/${JEWEL_OLD}"
  echo "disabled sites-enabled/${JEWEL_OLD}"
fi

nginx -t
systemctl reload nginx
echo "nginx reloaded (HTTP)"

echo "==> Update APP_URL / domain-related env"
# Event
sed -i "s|^APP_URL=.*|APP_URL=https://${EVENT_NEW}|" "$EVENT_ROOT/.env"
# If any cloud refs exist, flip them
sed -i "s|${EVENT_OLD}|${EVENT_NEW}|g" "$EVENT_ROOT/.env"
sed -i 's|xcrino\.cloud|xcrino.online|g' "$EVENT_ROOT/.env"

# Jewelry
sed -i "s|^APP_URL=.*|APP_URL=https://${JEWEL_NEW}|" "$JEWEL_APP/.env"
sed -i "s|${JEWEL_OLD}|${JEWEL_NEW}|g" "$JEWEL_APP/.env"
sed -i 's|xcrino\.cloud|xcrino.online|g' "$JEWEL_APP/.env"

# Ensure SESSION_SECURE_COOKIE / SANCTUM if present
if grep -q '^SESSION_DOMAIN=' "$JEWEL_APP/.env"; then
  sed -i "s|^SESSION_DOMAIN=.*|SESSION_DOMAIN=.${JEWEL_NEW#*.}|" "$JEWEL_APP/.env" || true
fi
if grep -q '^SESSION_DOMAIN=' "$EVENT_ROOT/.env"; then
  sed -i "s|^SESSION_DOMAIN=.*|SESSION_DOMAIN=.${EVENT_NEW#*.}|" "$EVENT_ROOT/.env" || true
fi

echo "--- event env (safe) ---"
grep -E 'APP_URL|APP_ENV|APP_DEBUG|SESSION_DOMAIN|SANCTUM|ASSET|FRONTEND|CORS|xcrino' "$EVENT_ROOT/.env" | grep -viE 'KEY|SECRET|PASSWORD|TOKEN' || true
echo "--- jewelry env (safe) ---"
grep -E 'APP_URL|APP_ENV|APP_DEBUG|SESSION_DOMAIN|SANCTUM|ASSET|FRONTEND|CORS|xcrino' "$JEWEL_APP/.env" | grep -viE 'KEY|SECRET|PASSWORD|TOKEN' || true

echo "==> Update jewelry general_settings site URL columns if present"
JEWEL_DB=$(grep '^DB_DATABASE=' "$JEWEL_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
JEWEL_USER=$(grep '^DB_USERNAME=' "$JEWEL_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
JEWEL_PASS=$(grep '^DB_PASSWORD=' "$JEWEL_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
JEWEL_HOST=$(grep '^DB_HOST=' "$JEWEL_APP/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

mysql -h"$JEWEL_HOST" -u"$JEWEL_USER" -p"$JEWEL_PASS" "$JEWEL_DB" -N -e "
SELECT COLUMN_NAME FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='$JEWEL_DB' AND TABLE_NAME='general_settings'
AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null | while read -r col; do
  mysql -h"$JEWEL_HOST" -u"$JEWEL_USER" -p"$JEWEL_PASS" "$JEWEL_DB" -e "
    UPDATE general_settings
    SET \`$col\` = REPLACE(\`$col\`, 'jewelry.xcrino.cloud', 'jewelry.xcrino.online')
    WHERE \`$col\` LIKE '%jewelry.xcrino.cloud%';" 2>/dev/null || true
done

EVENT_DB=$(grep '^DB_DATABASE=' "$EVENT_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
EVENT_USER=$(grep '^DB_USERNAME=' "$EVENT_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
EVENT_PASS=$(grep '^DB_PASSWORD=' "$EVENT_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
EVENT_HOST=$(grep '^DB_HOST=' "$EVENT_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

# Best-effort replace any leftover cloud URLs in event text columns of key tables
for table in general_settng events brands payment_setting; do
  cols=$(mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -N -e "
    SELECT GROUP_CONCAT(COLUMN_NAME) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='$EVENT_DB' AND TABLE_NAME='$table'
    AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null || true)
  [ -z "$cols" ] && continue
  IFS=',' read -ra ARR <<< "$cols"
  for c in "${ARR[@]}"; do
    mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -e "
      UPDATE \`$table\`
      SET \`$c\` = REPLACE(\`$c\`, 'event.xcrino.cloud', 'event.xcrino.online')
      WHERE \`$c\` LIKE '%event.xcrino.cloud%';" 2>/dev/null || true
  done
done

echo "==> Clear Laravel caches"
cd "$EVENT_ROOT"
php artisan optimize:clear 2>/dev/null || php artisan config:clear || true
php artisan config:cache 2>/dev/null || true

cd "$JEWEL_APP"
php artisan optimize:clear 2>/dev/null || php artisan config:clear || true
php artisan config:cache 2>/dev/null || true

echo "==> Certbot SSL"
certbot --nginx -d "$EVENT_NEW" -d "$JEWEL_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email \
  || {
    echo "combined certbot failed; trying one-by-one"
    certbot --nginx -d "$EVENT_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email
    certbot --nginx -d "$JEWEL_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email
  }

nginx -t
systemctl reload nginx

echo "==> Verify"
for u in \
  "https://${EVENT_NEW}/" \
  "https://${JEWEL_NEW}/" \
  "https://${JEWEL_NEW}/admin"
do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$u" || echo ERR)
  echo "$code  $u"
done

echo "==> Cert subjects"
for h in "$EVENT_NEW" "$JEWEL_NEW"; do
  echo -n "$h: "
  echo | openssl s_client -servername "$h" -connect "$h:443" 2>/dev/null \
    | openssl x509 -noout -subject -dates 2>/dev/null | tr '\n' ' '
  echo
done

echo "DONE. Backup at $BACKUP_DIR"
