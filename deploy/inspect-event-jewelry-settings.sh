#!/usr/bin/env bash
set -euo pipefail

EVENT_DB=$(grep '^DB_DATABASE=' /var/www/event/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
EVENT_USER=$(grep '^DB_USERNAME=' /var/www/event/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
EVENT_PASS=$(grep '^DB_PASSWORD=' /var/www/event/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
EVENT_HOST=$(grep '^DB_HOST=' /var/www/event/.env | cut -d= -f2- | tr -d '"' | tr -d "'")

JEWEL_DB=$(grep '^DB_DATABASE=' /var/www/jewelry/application/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
JEWEL_USER=$(grep '^DB_USERNAME=' /var/www/jewelry/application/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
JEWEL_PASS=$(grep '^DB_PASSWORD=' /var/www/jewelry/application/.env | cut -d= -f2- | tr -d '"' | tr -d "'")
JEWEL_HOST=$(grep '^DB_HOST=' /var/www/jewelry/application/.env | cut -d= -f2- | tr -d '"' | tr -d "'")

echo "===== event general_settng structure/sample ====="
mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -e "DESCRIBE general_settng;" 2>/dev/null || true
mysql -h"$EVENT_HOST" -u"$EVENT_USER" -p"$EVENT_PASS" "$EVENT_DB" -e "SELECT * FROM general_settng LIMIT 1\G" 2>/dev/null | grep -viE 'password|secret|key|token|smtp' | head -80 || true

echo "===== jewelry general_settings ====="
mysql -h"$JEWEL_HOST" -u"$JEWEL_USER" -p"$JEWEL_PASS" "$JEWEL_DB" -e "DESCRIBE general_settings;" 2>/dev/null || true
mysql -h"$JEWEL_HOST" -u"$JEWEL_USER" -p"$JEWEL_PASS" "$JEWEL_DB" -e "SELECT * FROM general_settings LIMIT 1\G" 2>/dev/null | grep -viE 'password|secret|key|token|smtp' | head -80 || true

echo "===== jewelry TrustProxies / admin prefix ====="
grep -RIn "prefix\|admin\|TrustProxies\|URL::force\|ASSET_URL\|AppServiceProvider" \
  /var/www/jewelry/application/app/Providers \
  /var/www/jewelry/application/bootstrap \
  /var/www/jewelry/application/routes/admin.php 2>/dev/null | head -40

head -40 /var/www/jewelry/application/routes/admin.php
echo '---'
grep -n "admin\|RouteServiceProvider\|prefix" /var/www/jewelry/application/bootstrap/app.php /var/www/jewelry/application/app/Providers/*.php 2>/dev/null | head -40

echo "===== event TrustProxies / forceScheme ====="
grep -RIn "forceRootUrl\|forceScheme\|URL::\|TrustProxies\|APP_URL" /var/www/event/app/Providers /var/www/event/bootstrap 2>/dev/null | head -30

echo "===== SANCTUM / SESSION in jewelry env full keys ====="
grep -E '^[A-Z0-9_]+=' /var/www/jewelry/application/.env | cut -d= -f1
echo "===== event env keys ====="
grep -E '^[A-Z0-9_]+=' /var/www/event/.env | cut -d= -f1
