#!/usr/bin/env bash
set -euo pipefail

Q=/var/www/qrmenu
ENVF="$Q/.env"

echo "==> current IGNORE_SUBDOMAINS"
grep '^IGNORE_SUBDOMAINS=' "$ENVF" || true

# Ensure qrmenu is listed (host first label of qrmenu.xcrino.online)
if grep -q '^IGNORE_SUBDOMAINS=' "$ENVF"; then
  cur=$(grep '^IGNORE_SUBDOMAINS=' "$ENVF" | cut -d= -f2- | tr -d '"' | tr -d "'")
  if echo ",$cur," | grep -q ',qrmenu,'; then
    echo "qrmenu already present"
  else
    # append qrmenu
    new="${cur},qrmenu"
    # also keep old cloud label if someone hits old host patterns
    sed -i "s|^IGNORE_SUBDOMAINS=.*|IGNORE_SUBDOMAINS=\"${new}\"|" "$ENVF"
    echo "updated to IGNORE_SUBDOMAINS=\"${new}\""
  fi
else
  echo 'IGNORE_SUBDOMAINS="www,127,qrmenu"' >> "$ENVF"
fi

# If admin settings write into .env via a configs table, patch there too
PASS=$(grep '^DB_PASSWORD=' "$ENVF" | cut -d= -f2- | tr -d '"' | tr -d "'")
USER=$(grep '^DB_USERNAME=' "$ENVF" | cut -d= -f2- | tr -d '"' | tr -d "'")
HOST=$(grep '^DB_HOST=' "$ENVF" | cut -d= -f2- | tr -d '"' | tr -d "'")
DB=$(grep '^DB_DATABASE=' "$ENVF" | cut -d= -f2- | tr -d '"' | tr -d "'")

# common tables used by mobidonia apps for env-like settings
for t in configs configuration envsettings; do
  exists=$(mysql -h"$HOST" -u"$USER" -p"$PASS" "$DB" -N -e "SHOW TABLES LIKE '$t';" 2>/dev/null || true)
  [ -z "$exists" ] && continue
  echo "found table $t"
  mysql -h"$HOST" -u"$USER" -p"$PASS" "$DB" -e "DESCRIBE \`$t\`; SELECT * FROM \`$t\` WHERE \`key\` LIKE '%SUBDOMAIN%' OR \`key\` LIKE '%IGNORE%' LIMIT 20\G" 2>/dev/null || true
done

# Also search any table/col for IGNORE_SUBDOMAINS string quickly in settings-like
mysql -h"$HOST" -u"$USER" -p"$PASS" "$DB" -N -e "
SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='$DB' AND COLUMN_NAME IN ('key','name','value','setting_key','env');" 2>/dev/null | head -40 || true

echo "==> clear config cache"
cd "$Q"
php artisan optimize:clear || true
php artisan config:cache || true

echo "==> verify IGNORE in runtime config"
php -r "require 'vendor/autoload.php'; \$app=require 'bootstrap/app.php'; \$kernel=\$app->make(Illuminate\\Contracts\\Console\\Kernel::class); \$kernel->bootstrap(); echo implode(',', config('app.ignore_subdomains')).PHP_EOL;"

echo "==> HTTP check"
code=$(curl -s -o /tmp/qrmenu-home.html -w '%{http_code}' https://qrmenu.xcrino.online/)
echo "status=$code"
# show if alert still present
if grep -q 'running the site under subdomain' /tmp/qrmenu-home.html; then
  echo 'STILL SHOWING SUBDOMAIN ALERT'
  head -c 500 /tmp/qrmenu-home.html; echo
else
  echo 'subdomain alert gone'
  # show a title snippet
  grep -oE '<title>[^<]+</title>' /tmp/qrmenu-home.html | head -3 || true
fi

echo "==> final env line"
grep '^IGNORE_SUBDOMAINS=' "$ENVF"
