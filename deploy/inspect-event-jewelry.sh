#!/usr/bin/env bash
set -euo pipefail

echo "===== host IPs ====="
hostname -I

echo "===== local host header checks ====="
curl -skI -H 'Host: event.xcrino.cloud' https://127.0.0.1/ | head -15 || true
curl -skI -H 'Host: jewelry.xcrino.cloud' https://127.0.0.1/ | head -15 || true
curl -skI -H 'Host: jewelry.xcrino.cloud' https://127.0.0.1/admin | head -15 || true

echo "===== DB connection names ====="
grep -E '^DB_CONNECTION=|^DB_HOST=|^DB_PORT=|^DB_DATABASE=|^DB_USERNAME=' /var/www/event/.env
echo '---'
grep -E '^DB_CONNECTION=|^DB_HOST=|^DB_PORT=|^DB_DATABASE=|^DB_USERNAME=' /var/www/jewelry/application/.env

echo "===== event .env APP/URL lines ====="
grep -E 'APP_|URL|SANCTUM|SESSION_DOMAIN|ASSET' /var/www/event/.env | grep -viE 'KEY|SECRET|PASSWORD|TOKEN'

echo "===== jewelry .env APP/URL lines ====="
grep -E 'APP_|URL|SANCTUM|SESSION_DOMAIN|ASSET' /var/www/jewelry/application/.env | grep -viE 'KEY|SECRET|PASSWORD|TOKEN'

# Load credentials for URL settings lookup (printed only as counts / keys, not secrets)
EVENT_DB=$(grep '^DB_DATABASE=' /var/www/event/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
EVENT_USER=$(grep '^DB_USERNAME=' /var/www/event/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
EVENT_PASS=$(grep '^DB_PASSWORD=' /var/www/event/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
EVENT_HOST=$(grep '^DB_HOST=' /var/www/event/.env | cut -d= -f2- | tr -d '"' | tr -d "'")

JEWEL_DB=$(grep '^DB_DATABASE=' /var/www/jewelry/application/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
JEWEL_USER=$(grep '^DB_USERNAME=' /var/www/jewelry/application/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
JEWEL_PASS=$(grep '^DB_PASSWORD=' /var/www/jewelry/application/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
JEWEL_HOST=$(grep '^DB_HOST=' /var/www/jewelry/application/.env | cut -d= -f2- | tr -d '"' | tr -d "'")

echo "===== event DB URL-ish settings ====="
mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -e "
SHOW TABLES;" 2>/dev/null | grep -iE 'setting|option|config|site|general' || true

mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -N -e "
SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='$EVENT_DB'
AND (COLUMN_NAME LIKE '%url%' OR COLUMN_NAME LIKE '%domain%' OR COLUMN_NAME LIKE '%site%' OR COLUMN_NAME LIKE '%value%')
LIMIT 80;" 2>/dev/null || true

echo "===== jewelry DB tables matching settings ====="
mysql -h"$JEWEL_HOST" -u"$JEWEL_USER" -p"$JEWEL_PASS" "$JEWEL_DB" -e "SHOW TABLES;" 2>/dev/null | grep -iE 'setting|option|config|site|general' || true

echo "===== search cloud domain in DBs ====="
mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -N -e "
SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='$EVENT_DB';" 2>/dev/null | while read -r t; do
  cols=$(mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -N -e "SELECT GROUP_CONCAT(COLUMN_NAME) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='$EVENT_DB' AND TABLE_NAME='$t' AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null || true)
  [ -z "$cols" ] && continue
  IFS=',' read -ra ARR <<< "$cols"
  for c in "${ARR[@]}"; do
    hit=$(mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -N -e "SELECT COUNT(*) FROM \`$t\` WHERE \`$c\` LIKE '%xcrino.cloud%' OR \`$c\` LIKE '%xcrino.online%';" 2>/dev/null || echo 0)
    if [ "${hit:-0}" != "0" ]; then
      echo "EVENT hit $t.$c count=$hit"
      mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -N -e "SELECT \`$c\` FROM \`$t\` WHERE \`$c\` LIKE '%xcrino%' LIMIT 5;" 2>/dev/null || true
    fi
  done
done

mysql -h"$JEWEL_HOST" -u"$JEWEL_USER" -p"$JEWEL_PASS" "$JEWEL_DB" -N -e "
SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='$JEWEL_DB';" 2>/dev/null | while read -r t; do
  cols=$(mysql -h"$JEWEL_HOST" -u"$JEWEL_USER" -p"$JEWEL_PASS" "$JEWEL_DB" -N -e "SELECT GROUP_CONCAT(COLUMN_NAME) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='$JEWEL_DB' AND TABLE_NAME='$t' AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null || true)
  [ -z "$cols" ] && continue
  IFS=',' read -ra ARR <<< "$cols"
  for c in "${ARR[@]}"; do
    hit=$(mysql -h"$JEWEL_HOST" -u"$JEWEL_USER" -p"$JEWEL_PASS" "$JEWEL_DB" -N -e "SELECT COUNT(*) FROM \`$t\` WHERE \`$c\` LIKE '%xcrino.cloud%' OR \`$c\` LIKE '%xcrino.online%';" 2>/dev/null || echo 0)
    if [ "${hit:-0}" != "0" ]; then
      echo "JEWEL hit $t.$c count=$hit"
      mysql -h"$JEWEL_HOST" -u"$JEWEL_USER" -p"$JEWEL_PASS" "$JEWEL_DB" -N -e "SELECT \`$c\` FROM \`$t\` WHERE \`$c\` LIKE '%xcrino%' LIMIT 5;" 2>/dev/null || true
    fi
  done
done

echo "===== admin routes jewelry ====="
grep -RIn "admin" /var/www/jewelry/application/routes --include='*.php' 2>/dev/null | head -30 || true
ls /var/www/jewelry/application/routes 2>/dev/null || true
