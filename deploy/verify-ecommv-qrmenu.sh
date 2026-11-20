#!/usr/bin/env bash
set -euo pipefail
for u in \
  https://ecommv.xcrino.online/ \
  https://ecommv.xcrino.online/admin \
  https://ecommv.xcrino.online/admin/login \
  https://qrmenu.xcrino.online/ \
  https://qrmenu.xcrino.online/login
do
  code=$(curl -s -o /dev/null -w '%{http_code}' -L --max-redirs 5 "$u")
  echo "$code  $u"
done
curl -skI https://ecommv.xcrino.online/admin | grep -iE 'HTTP/|Location' || true
