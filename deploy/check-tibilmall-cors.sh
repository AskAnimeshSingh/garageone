#!/usr/bin/env bash
set -euo pipefail
for origin in \
  https://tibilmallweb.xcrino.online \
  https://tibilmall.xcrino.online \
  https://admintibilmallweb.xcrino.online
do
  echo "Origin $origin"
  curl -sI -X OPTIONS \
    -H "Origin: $origin" \
    -H "Access-Control-Request-Method: POST" \
    -H "Access-Control-Request-Headers: content-type,authorization" \
    https://tibilmallweb.xcrino.online/api/auth/login \
    | grep -iE 'HTTP/|access-control-allow-origin|access-control-allow-credentials|access-control-allow-methods' || true
done
