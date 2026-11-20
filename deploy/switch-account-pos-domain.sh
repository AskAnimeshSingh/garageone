#!/usr/bin/env bash
set -euo pipefail

# Migrate account + pos from xcrino.cloud → xcrino.online
# Does not touch GarageOne / Well Infinity / Tibil / event / jewelry.

BACKUP_DIR=/root/backups/account-pos-$(date +%Y%m%d%H%M%S)
mkdir -p "$BACKUP_DIR"

ACCOUNT_OLD=account.xcrino.cloud
ACCOUNT_NEW=account.xcrino.online
POS_OLD=pos.xcrino.cloud
POS_NEW=pos.xcrino.online

ACCOUNT_ROOT=/var/www/account
POS_ROOT=/var/www/pos

echo "==> Backup nginx + env to $BACKUP_DIR"
cp -a "/etc/nginx/sites-available/${ACCOUNT_OLD}" "$BACKUP_DIR/" 2>/dev/null || true
cp -a "/etc/nginx/sites-available/${POS_OLD}" "$BACKUP_DIR/" 2>/dev/null || true
cp -a "$ACCOUNT_ROOT/.env" "$BACKUP_DIR/account.env.bak"
cp -a "$POS_ROOT/.env" "$BACKUP_DIR/pos.env.bak"

echo "==> Write HTTP nginx for ${ACCOUNT_NEW}"
cat > "/etc/nginx/sites-available/${ACCOUNT_NEW}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${ACCOUNT_NEW};

    root ${ACCOUNT_ROOT}/public;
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

echo "==> Write HTTP nginx for ${POS_NEW}"
cat > "/etc/nginx/sites-available/${POS_NEW}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${POS_NEW};

    root ${POS_ROOT}/public;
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

ln -sfn "/etc/nginx/sites-available/${ACCOUNT_NEW}" "/etc/nginx/sites-enabled/${ACCOUNT_NEW}"
ln -sfn "/etc/nginx/sites-available/${POS_NEW}" "/etc/nginx/sites-enabled/${POS_NEW}"

rm -f "/etc/nginx/sites-enabled/${ACCOUNT_OLD}"
rm -f "/etc/nginx/sites-enabled/${POS_OLD}"
echo "disabled old .cloud site links"

nginx -t
systemctl reload nginx
echo "nginx reloaded (HTTP)"

echo "==> Update APP_URL / domain env"
# Account: was http://account.xcrino.cloud/
sed -i "s|^APP_URL=.*|APP_URL=https://${ACCOUNT_NEW}|g" "$ACCOUNT_ROOT/.env"
sed -i "s|${ACCOUNT_OLD}|${ACCOUNT_NEW}|g" "$ACCOUNT_ROOT/.env"
sed -i 's|xcrino\.cloud|xcrino.online|g' "$ACCOUNT_ROOT/.env"

# POS
sed -i "s|^APP_URL=.*|APP_URL=https://${POS_NEW}|g" "$POS_ROOT/.env"
sed -i "s|${POS_OLD}|${POS_NEW}|g" "$POS_ROOT/.env"
sed -i 's|xcrino\.cloud|xcrino.online|g' "$POS_ROOT/.env"

# Sanctum stateful domains if present
for envf in "$ACCOUNT_ROOT/.env" "$POS_ROOT/.env"; do
  if grep -q '^SANCTUM_STATEFUL_DOMAINS=' "$envf"; then
    sed -i "s|xcrino\.cloud|xcrino.online|g" "$envf"
  fi
  if grep -q '^SESSION_DOMAIN=' "$envf"; then
    # leave blank or set parent if previously set
    sed -i 's|xcrino\.cloud|xcrino.online|g' "$envf"
  fi
done

echo "--- account env (safe) ---"
grep -E 'APP_URL|APP_ENV|APP_DEBUG|SESSION_DOMAIN|SANCTUM|ASSET|FRONTEND|CORS|xcrino' "$ACCOUNT_ROOT/.env" | grep -viE 'KEY|SECRET|PASSWORD|TOKEN' || true
echo "--- pos env (safe) ---"
grep -E 'APP_URL|APP_ENV|APP_DEBUG|SESSION_DOMAIN|SANCTUM|ASSET|FRONTEND|CORS|xcrino' "$POS_ROOT/.env" | grep -viE 'KEY|SECRET|PASSWORD|TOKEN' || true

echo "==> Best-effort DB URL replacements"
replace_in_db() {
  local host="$1" user="$2" pass="$3" db="$4" old="$5" new="$6"
  local tables
  tables=$(mysql -h"$host" -u"$user" -p"$pass" "$db" -N -e "SHOW TABLES;" 2>/dev/null || true)
  [ -z "$tables" ] && return 0
  while read -r table; do
    [ -z "$table" ] && continue
    local cols
    cols=$(mysql -h"$host" -u"$user" -p"$pass" "$db" -N -e "
      SELECT GROUP_CONCAT(COLUMN_NAME) FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA='$db' AND TABLE_NAME='$table'
      AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null || true)
    [ -z "$cols" ] && continue
    IFS=',' read -ra ARR <<< "$cols"
    for c in "${ARR[@]}"; do
      mysql -h"$host" -u"$user" -p"$pass" "$db" -e "
        UPDATE \`$table\`
        SET \`$c\` = REPLACE(\`$c\`, '$old', '$new')
        WHERE \`$c\` LIKE '%$old%';" 2>/dev/null || true
    done
  done <<< "$tables"
}

ACC_DB=$(grep '^DB_DATABASE=' "$ACCOUNT_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
ACC_USER=$(grep '^DB_USERNAME=' "$ACCOUNT_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
ACC_PASS=$(grep '^DB_PASSWORD=' "$ACCOUNT_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
ACC_HOST=$(grep '^DB_HOST=' "$ACCOUNT_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

POS_DB=$(grep '^DB_DATABASE=' "$POS_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
POS_USER=$(grep '^DB_USERNAME=' "$POS_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
POS_PASS=$(grep '^DB_PASSWORD=' "$POS_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
POS_HOST=$(grep '^DB_HOST=' "$POS_ROOT/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

# Only scan settings-like tables for speed (full scan is slow on large DBs)
for pair in \
  "general_settings:${ACC_HOST}:${ACC_USER}:${ACC_PASS}:${ACC_DB}:${ACCOUNT_OLD}:${ACCOUNT_NEW}" \
  "settings:${ACC_HOST}:${ACC_USER}:${ACC_PASS}:${ACC_DB}:${ACCOUNT_OLD}:${ACCOUNT_NEW}" \
  "business:${ACC_HOST}:${ACC_USER}:${ACC_PASS}:${ACC_DB}:${ACCOUNT_OLD}:${ACCOUNT_NEW}" \
  "system_settings:${POS_HOST}:${POS_USER}:${POS_PASS}:${POS_DB}:${POS_OLD}:${POS_NEW}" \
  "business:${POS_HOST}:${POS_USER}:${POS_PASS}:${POS_DB}:${POS_OLD}:${POS_NEW}" \
  "site_settings:${POS_HOST}:${POS_USER}:${POS_PASS}:${POS_DB}:${POS_OLD}:${POS_NEW}" \
  "general_settings:${POS_HOST}:${POS_USER}:${POS_PASS}:${POS_DB}:${POS_OLD}:${POS_NEW}"
do
  IFS=':' read -r table host user pass db old new <<< "$pair"
  exists=$(mysql -h"$host" -u"$user" -p"$pass" "$db" -N -e "SHOW TABLES LIKE '$table';" 2>/dev/null || true)
  [ -z "$exists" ] && continue
  cols=$(mysql -h"$host" -u"$user" -p"$pass" "$db" -N -e "
    SELECT GROUP_CONCAT(COLUMN_NAME) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='$db' AND TABLE_NAME='$table'
    AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null || true)
  [ -z "$cols" ] && continue
  IFS=',' read -ra ARR <<< "$cols"
  for c in "${ARR[@]}"; do
    mysql -h"$host" -u"$user" -p"$pass" "$db" -e "
      UPDATE \`$table\`
      SET \`$c\` = REPLACE(\`$c\`, '$old', '$new')
      WHERE \`$c\` LIKE '%$old%';" 2>/dev/null || true
  done
  echo "updated table $db.$table if needed"
done

# Also replace any leftover cloud domain broadly via REPLACE on known URL columns if business_locations etc.
mysql -h"$POS_HOST" -u"$POS_USER" -p"$POS_PASS" "$POS_DB" -e "
  UPDATE business SET website = REPLACE(website, 'pos.xcrino.cloud', 'pos.xcrino.online')
  WHERE website LIKE '%pos.xcrino.cloud%';" 2>/dev/null || true

echo "==> Clear Laravel caches"
cd "$ACCOUNT_ROOT"
php artisan optimize:clear 2>/dev/null || php artisan config:clear || true
php artisan config:cache 2>/dev/null || true

cd "$POS_ROOT"
php artisan optimize:clear 2>/dev/null || php artisan config:clear || true
php artisan config:cache 2>/dev/null || true

echo "==> Certbot SSL"
certbot --nginx -d "$ACCOUNT_NEW" -d "$POS_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email \
  || {
    echo "combined certbot failed; trying one-by-one"
    certbot --nginx -d "$ACCOUNT_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email
    certbot --nginx -d "$POS_NEW" --non-interactive --agree-tos --redirect --register-unsafely-without-email
  }

nginx -t
systemctl reload nginx

echo "==> Verify"
for u in \
  "https://${ACCOUNT_NEW}/" \
  "https://${POS_NEW}/"
do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$u" || echo ERR)
  echo "$code  $u"
done

echo "===== HTML host refs ====="
echo "-- account --"
curl -sk "https://${ACCOUNT_NEW}/" | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -20 || true
echo "-- pos --"
curl -sk "https://${POS_NEW}/" | grep -oE 'https?://[^"'\'' ]+' | sort -u | grep -iE 'xcrino|localhost' | head -20 || true

echo "===== certs ====="
for h in "$ACCOUNT_NEW" "$POS_NEW"; do
  echo -n "$h: "
  echo | openssl s_client -servername "$h" -connect "$h:443" 2>/dev/null \
    | openssl x509 -noout -subject -dates 2>/dev/null | tr '\n' ' '
  echo
done

echo "DONE. Backup at $BACKUP_DIR"
