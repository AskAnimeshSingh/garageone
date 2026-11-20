#!/usr/bin/env bash
set -euo pipefail

Q=/var/www/qrmenu
PASS=$(grep '^DB_PASSWORD=' "$Q/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
USER=$(grep '^DB_USERNAME=' "$Q/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
HOST=$(grep '^DB_HOST=' "$Q/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")
DB=$(grep '^DB_DATABASE=' "$Q/.env" | cut -d= -f2- | tr -d '"' | tr -d "'")

echo "===== APP_URL / IGNORE ====="
grep -E 'APP_URL|IGNORE_SUBDOMAINS|APP_PROJECT' "$Q/.env"

echo "===== code refs ====="
grep -RIn --exclude-dir=vendor --exclude-dir=storage --exclude-dir=node_modules \
  -E 'subdomain|Subdomain|IGNORE_SUBDOMAINS|site setting' \
  "$Q/app" "$Q/config" "$Q/resources" 2>/dev/null | head -60

echo "===== tables ====="
mysql -h"$HOST" -u"$USER" -p"$PASS" "$DB" -N -e "SHOW TABLES;" 2>/dev/null | grep -iE 'domain|sub|compan|resto|setting|tenant|company' || true

echo "===== describe candidate tables ====="
for t in domains subdomains companies restorants restaurants settings; do
  exists=$(mysql -h"$HOST" -u"$USER" -p"$PASS" "$DB" -N -e "SHOW TABLES LIKE '$t';" 2>/dev/null || true)
  [ -z "$exists" ] && continue
  echo "--- $t ---"
  mysql -h"$HOST" -u"$USER" -p"$PASS" "$DB" -e "DESCRIBE \`$t\`;" 2>/dev/null || true
  mysql -h"$HOST" -u"$USER" -p"$PASS" "$DB" -e "SELECT * FROM \`$t\` LIMIT 20\G" 2>/dev/null | head -120 || true
done
