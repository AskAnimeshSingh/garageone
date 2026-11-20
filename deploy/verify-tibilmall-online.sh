#!/usr/bin/env bash
set -euo pipefail

echo '=== listeners ==='
ss -lptn 'sport = :4174 or sport = :4175 or sport = :3001 or sport = :3000' || true

echo '=== pm2 vcom ==='
pm2 list | grep -E 'vcom-|Name' || pm2 list

echo '=== https status ==='
for u in \
  https://tibilmallweb.xcrino.online/ \
  https://tibilmall.xcrino.online/ \
  https://admintibilmallweb.xcrino.online/
do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$u")
  echo "$code  $u"
done

echo '=== cert names ==='
for h in tibilmallweb.xcrino.online tibilmall.xcrino.online admintibilmallweb.xcrino.online; do
  echo -n "$h: "
  echo | openssl s_client -servername "$h" -connect "$h:443" 2>/dev/null | openssl x509 -noout -subject -dates 2>/dev/null | tr '\n' ' '
  echo
done

echo '=== API CORS preflight from frontends ==='
for origin in \
  https://tibilmallweb.xcrino.online \
  https://tibilmall.xcrino.online \
  https://admintibilmallweb.xcrino.online
do
  echo "Origin: $origin"
  curl -sI -X OPTIONS \
    -H "Origin: $origin" \
    -H 'Access-Control-Request-Method: GET' \
    https://tibilmallweb.xcrino.online/api/health 2>/dev/null | grep -iE 'HTTP/|access-control-allow-origin|access-control-allow-credentials' || \
  curl -sI -X OPTIONS \
    -H "Origin: $origin" \
    -H 'Access-Control-Request-Method: GET' \
    http://127.0.0.1:3000/api/health 2>/dev/null | grep -iE 'HTTP/|access-control-allow-origin|access-control-allow-credentials' || true
done

echo '=== nginx server_name snippets ==='
grep -RIn 'server_name' /etc/nginx/sites-enabled/ 2>/dev/null | grep -i tibil || \
grep -RIn 'server_name' /etc/nginx/conf.d/ 2>/dev/null | grep -i tibil || \
grep -RIn 'server_name' /etc/nginx/sites-available/ 2>/dev/null | grep -iE 'tibil|vcom' | head -30
