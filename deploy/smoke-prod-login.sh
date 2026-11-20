#!/bin/bash
set -euo pipefail
API="${API:-http://127.0.0.1:3050}"

check() {
  local email="$1"
  printf '%s\n' "{\"email\":\"${email}\",\"password\":\"password\"}" > /tmp/login.json
  curl -s -X POST "${API}/auth/login" \
    -H 'Content-Type: application/json' \
    --data-binary @/tmp/login.json > /tmp/login-out.json
  python3 - "$email" <<'PY'
import json, sys
email = sys.argv[1]
d = json.load(open('/tmp/login-out.json'))
u = d.get('user') or {}
print(email, {
  'token': bool(d.get('accessToken')),
  'role': u.get('role'),
  'canSwitch': u.get('canSwitchWorkshops'),
  'workshops': [w.get('name') for w in (u.get('workshops') or [])],
})
if not d.get('accessToken'):
  print('ERR', d)
  raise SystemExit(1)
PY
}

check 'admin@garageone.com'
check 'superadmin@gmail.com'
echo "site=$(curl -s -o /dev/null -w '%{http_code}' https://garageone.xcrino.online/)"
echo "api=$(curl -s -o /dev/null -w '%{http_code}' https://garageone.xcrino.online/api/)"
rm -f /tmp/login.json /tmp/login-out.json
