#!/usr/bin/env bash
set -euo pipefail

# Well Infinity only — do not touch GarageOne or other sites.
SITE_AVAILABLE=/etc/nginx/sites-available/well-infinity
SITE_ENABLED=/etc/nginx/sites-enabled/well-infinity
ROOT=/var/www/well_infint
BACKUP_DIR=/root/backups/well-infinity-$(date +%Y%m%d%H%M%S)

USER_DIR="$ROOT/well-infinity-global-user"
ADMIN_DIR="$ROOT/well-infinity-global-admin"
BACKEND_DIR="$ROOT/well-infinity-global-backend"

echo "==> Backup to $BACKUP_DIR"
mkdir -p "$BACKUP_DIR"
cp -a "$SITE_AVAILABLE" "$BACKUP_DIR/well-infinity.nginx.bak"
cp -a "$USER_DIR/.env" "$BACKUP_DIR/user.env.bak"
cp -a "$ADMIN_DIR/.env" "$BACKUP_DIR/admin.env.bak"
cp -a "$BACKEND_DIR/.env" "$BACKUP_DIR/backend.env.bak"

echo "==> Write nginx conf (HTTP first; certbot will add SSL)"
cat > "$SITE_AVAILABLE" <<'EOF'
# ==========================================
# WELL INFINITY - USER FRONTEND
# Domain: wellinfinty.xcrino.online
# Port: 3011
# ==========================================
server {
    listen 80;
    listen [::]:80;
    server_name wellinfinty.xcrino.online;

    location / {
        proxy_pass http://127.0.0.1:3011;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}

# ==========================================
# WELL INFINITY - ADMIN FRONTEND
# Domain: wellinfintyadmin.xcrino.online
# Port: 3020
# ==========================================
server {
    listen 80;
    listen [::]:80;
    server_name wellinfintyadmin.xcrino.online;

    location / {
        proxy_pass http://127.0.0.1:3020;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}

# ==========================================
# WELL INFINITY - BACKEND API
# Domain: wellinfintybackend.xcrino.online
# Port: 5003
# ==========================================
server {
    listen 80;
    listen [::]:80;
    server_name wellinfintybackend.xcrino.online;
    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:5003;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

ln -sfn "$SITE_AVAILABLE" "$SITE_ENABLED"
nginx -t
systemctl reload nginx
echo "nginx reloaded (HTTP)"

echo "==> Update .env domain values"
# User
sed -i 's|https://wellinfintybackend\.xcrino\.cloud|https://wellinfintybackend.xcrino.online|g' "$USER_DIR/.env"
# Admin
sed -i 's|https://wellinfintybackend\.xcrino\.cloud|https://wellinfintybackend.xcrino.online|g' "$ADMIN_DIR/.env"
# Backend: replace .cloud → .online on existing values; also normalize known underscore hosts to DNS names
sed -i 's|xcrino\.cloud|xcrino.online|g' "$BACKEND_DIR/.env"
sed -i 's|https://well_infinty\.xcrino\.online|https://wellinfinty.xcrino.online|g' "$BACKEND_DIR/.env"
sed -i 's|https://well_infintybackend\.xcrino\.online|https://wellinfintybackend.xcrino.online|g' "$BACKEND_DIR/.env"

echo "--- user ---"
grep -E 'NEXT_PUBLIC_|URL|xcrino' "$USER_DIR/.env" || true
echo "--- admin ---"
grep -E 'NEXT_PUBLIC_|URL|xcrino' "$ADMIN_DIR/.env" || true
echo "--- backend (safe keys) ---"
grep -E 'FRONTEND_URL|BACKEND_URL|PORT|xcrino' "$BACKEND_DIR/.env" || true

echo "==> Rebuild user (Next.js)"
cd "$USER_DIR"
npm run build

echo "==> Rebuild admin (Next.js)"
cd "$ADMIN_DIR"
npm run build

echo "==> Restart PM2 (well-infinity only)"
pm2 restart well-infinity-user well-infinity-admin well-infinity-backend --update-env
pm2 save

echo "==> Certbot for 3 hosts"
certbot --nginx \
  -d wellinfinty.xcrino.online \
  -d wellinfintyadmin.xcrino.online \
  -d wellinfintybackend.xcrino.online \
  --non-interactive --agree-tos --redirect \
  -m admin@xcrino.online

echo "==> Verify"
curl -sI https://wellinfinty.xcrino.online/ | head -8
curl -sI https://wellinfintyadmin.xcrino.online/ | head -8
curl -sI https://wellinfintybackend.xcrino.online/ | head -8
pm2 status | grep well-infinity || true
echo "Done. Backup: $BACKUP_DIR"
