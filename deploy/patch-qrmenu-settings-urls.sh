#!/usr/bin/env bash
set -euo pipefail

Q=/var/www/qrmenu
PASS=$(grep '^DB_PASSWORD=' "$Q/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
USER=$(grep '^DB_USERNAME=' "$Q/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
HOST=$(grep '^DB_HOST=' "$Q/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

echo "==> qrmenu.settings schema"
mysql -h"$HOST" -u"$USER" -p"$PASS" qrmenu -e "DESCRIBE settings;" 2>/dev/null | head -40

echo "==> any cloud rows?"
mysql -h"$HOST" -u"$USER" -p"$PASS" qrmenu -N -e "
SELECT COLUMN_NAME FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='qrmenu' AND TABLE_NAME='settings'
AND DATA_TYPE IN ('varchar','text','mediumtext','longtext','char');" 2>/dev/null | while read -r c; do
  hit=$(mysql -h"$HOST" -u"$USER" -p"$PASS" qrmenu -N -e \
    "SELECT COUNT(*) FROM settings WHERE \`$c\` LIKE '%xcrino.cloud%';" 2>/dev/null || echo 0)
  if [ "${hit:-0}" != "0" ]; then
    echo "HIT settings.$c=$hit"
    mysql -h"$HOST" -u"$USER" -p"$PASS" qrmenu -e "
      UPDATE settings
      SET \`$c\` = REPLACE(REPLACE(\`$c\`,'http://qrmenu.xcrino.cloud','https://qrmenu.xcrino.online'),'qrmenu.xcrino.cloud','qrmenu.xcrino.online')
      WHERE \`$c\` LIKE '%qrmenu.xcrino.cloud%';" 2>/dev/null || true
  fi
done

# ecommv - find settings-like tables quickly
E=/var/www/ecommv/project
EPASS=$(grep '^DB_PASSWORD=' "$E/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
EUSER=$(grep '^DB_USERNAME=' "$E/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
EHOST=$(grep '^DB_HOST=' "$E/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
echo "==> ecommv setting tables"
timeout 15 mysql -h"$EHOST" -u"$EUSER" -p"$EPASS" ecommerce_genius_with_app -e "SHOW TABLES LIKE '%setting%';" 2>/dev/null || true
timeout 15 mysql -h"$EHOST" -u"$EUSER" -p"$EPASS" ecommerce_genius_with_app -e "SHOW TABLES LIKE '%general%';" 2>/dev/null || true

echo DONE
