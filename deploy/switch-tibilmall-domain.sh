#!/usr/bin/env bash
set -euo pipefail

# Tibil Mall / VCOM only — do not touch GarageOne or Well Infinity.
BACKUP_DIR=/root/backups/tibilmall-$(date +%Y%m%d%H%M%S)
mkdir -p "$BACKUP_DIR"

WEB=/var/www/vcom-new-website
ADMIN=/var/www/vcom/Tibilmall-admin
BACKEND=/var/www/vcom/TibilMall-Vendor
VENDOR_FE=/var/www/vcom/TibilMall-Vendor/frontend

echo "==> Backup"
cp -a /etc/nginx/sites-available/vcom-website "$BACKUP_DIR/" 2>/dev/null || true
cp -a /etc/nginx/sites-enabled/vcom-website "$BACKUP_DIR/vcom-website.enabled.bak" 2>/dev/null || true
cp -a /etc/nginx/sites-available/vcom-admin "$BACKUP_DIR/" 2>/dev/null || true
cp -a /etc/nginx/sites-enabled/vcom-admin "$BACKUP_DIR/vcom-admin.enabled.bak" 2>/dev/null || true
cp -a /etc/nginx/sites-available/your-site "$BACKUP_DIR/" 2>/dev/null || true
cp -a /etc/nginx/sites-enabled/your-site "$BACKUP_DIR/your-site.enabled.bak" 2>/dev/null || true
# sites may only exist under sites-enabled
cp -a /etc/nginx/sites-enabled/vcom-website "$BACKUP_DIR/nginx-vcom-website.bak"
cp -a /etc/nginx/sites-enabled/vcom-admin "$BACKUP_DIR/nginx-vcom-admin.bak"
cp -a /etc/nginx/sites-enabled/your-site "$BACKUP_DIR/nginx-your-site.bak"
cp -a "$WEB/.env" "$BACKUP_DIR/web.env.bak"
cp -a "$ADMIN/.env" "$BACKUP_DIR/admin.env.bak"
cp -a "$BACKEND/.env" "$BACKUP_DIR/backend.env.bak"
cp -a "$VENDOR_FE/.env" "$BACKUP_DIR/vendor-fe.env.bak"

echo "==> Nginx: customer web (tibilmallweb)"
cat > /etc/nginx/sites-available/vcom-website <<'EOF'
server {
    listen 80;
    listen [::]:80;
    server_name tibilmallweb.xcrino.online;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF
ln -sfn /etc/nginx/sites-available/vcom-website /etc/nginx/sites-enabled/vcom-website

echo "==> Nginx: admin"
cat > /etc/nginx/sites-available/vcom-admin <<'EOF'
server {
    listen 80;
    listen [::]:80;
    server_name admintibilmallweb.xcrino.online;

    location / {
        # preview listens on ::1; localhost resolves correctly
        proxy_pass http://localhost:4174;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF
ln -sfn /etc/nginx/sites-available/vcom-admin /etc/nginx/sites-enabled/vcom-admin

echo "==> Nginx: vendor UI + API (tibilmall)"
cat > /etc/nginx/sites-available/your-site <<'EOF'
server {
    listen 80;
    listen [::]:80;
    server_name tibilmall.xcrino.online;

    # Vendor frontend (Vite preview)
    location / {
        proxy_pass http://127.0.0.1:4175;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:3000/uploads/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF
ln -sfn /etc/nginx/sites-available/your-site /etc/nginx/sites-enabled/your-site

nginx -t
systemctl reload nginx
echo "nginx HTTP ready"

echo "==> Update .env domains (.cloud -> .online)"
sed -i 's|https://tibilmall\.xcrino\.cloud|https://tibilmall.xcrino.online|g' "$WEB/.env" "$ADMIN/.env" "$BACKEND/.env" "$VENDOR_FE/.env"
sed -i 's|https://tibilmallweb\.xcrino\.cloud|https://tibilmallweb.xcrino.online|g' "$WEB/.env" "$ADMIN/.env" "$BACKEND/.env" "$VENDOR_FE/.env"
sed -i 's|https://admintibilmallweb\.xcrino\.cloud|https://admintibilmallweb.xcrino.online|g' "$WEB/.env" "$ADMIN/.env" "$BACKEND/.env" "$VENDOR_FE/.env"

echo '--- web ---'
grep -E 'NEXT_PUBLIC_|xcrino' "$WEB/.env" || true
echo '--- admin ---'
grep -E 'VITE_|xcrino' "$ADMIN/.env" || true
echo '--- vendor fe ---'
grep -E 'VITE_|xcrino' "$VENDOR_FE/.env" || true
echo '--- backend urls ---'
grep -E 'FRONTEND_URL|ADMIN_FRONTEND|VENDOR_FRONTEND|STOREFRONT|VITE_STOREFRONT|xcrino' "$BACKEND/.env" || true

echo "==> Rebuild customer web (Next)"
cd "$WEB"
npm run build

echo "==> Rebuild admin (Vite)"
cd "$ADMIN"
npm run build

echo "==> Rebuild vendor frontend (Vite)"
cd "$VENDOR_FE"
npm run build

echo "==> Restart PM2 (vcom only)"
pm2 restart vcom-web vcom-admin vcom-vendor vcom-backend --update-env
pm2 save

echo "==> Certbot"
certbot --nginx \
  -d tibilmallweb.xcrino.online \
  -d tibilmall.xcrino.online \
  -d admintibilmallweb.xcrino.online \
  --non-interactive --agree-tos --redirect \
  -m admin@xcrino.online

echo "==> Verify"
curl -sI https://tibilmallweb.xcrino.online/ | head -8
curl -sI https://admintibilmallweb.xcrino.online/ | head -8
curl -sI https://tibilmall.xcrino.online/ | head -8
curl -sI -X OPTIONS 'https://tibilmall.xcrino.online/api/' \
  -H 'Origin: https://admintibilmallweb.xcrino.online' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type,authorization' | grep -iE 'HTTP/|access-control|vary' || true

pm2 status | grep -E 'vcom-|garageone|well-infinity' || true
echo "Done. Backup: $BACKUP_DIR"
