#!/usr/bin/env bash
set -euo pipefail

APP_DIR=/var/www/garageone
PGPORT=5433
DB_NAME=garageone
DB_USER=garageone
DB_PASS='garageone_prod_ChangeMe1'
API_PORT=3050
# Change these once DNS/domain is ready
PUBLIC_HOST="${PUBLIC_HOST:-garageone.xcrino.cloud}"
API_PUBLIC_URL="https://${PUBLIC_HOST}/api"
FRONTEND_PUBLIC_URL="https://${PUBLIC_HOST}"

cd "$APP_DIR"

echo "==> Detecting Postgres port"
if sudo -u postgres psql -p 5433 -c 'SELECT 1' >/dev/null 2>&1; then
  PGPORT=5433
elif sudo -u postgres psql -p 5432 -c 'SELECT 1' >/dev/null 2>&1; then
  PGPORT=5432
else
  echo "Postgres not reachable on 5432/5433" >&2
  exit 1
fi
echo "Using Postgres port $PGPORT"

echo "==> Ensuring DB role + database"
sudo -u postgres psql -p "$PGPORT" -v ON_ERROR_STOP=1 <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE ROLE ${DB_USER} LOGIN PASSWORD '${DB_PASS}';
  ELSE
    ALTER ROLE ${DB_USER} WITH LOGIN PASSWORD '${DB_PASS}';
  END IF;
END
\$\$;
SELECT 'CREATE DATABASE ${DB_NAME} OWNER ${DB_USER}'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${DB_NAME}')\gexec
GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};
SQL

sudo -u postgres psql -p "$PGPORT" -d "$DB_NAME" -v ON_ERROR_STOP=1 <<SQL
GRANT ALL ON SCHEMA public TO ${DB_USER};
ALTER SCHEMA public OWNER TO ${DB_USER};
SQL

if [[ -f "$APP_DIR/garageone-db.dump" ]]; then
  echo "==> Restoring database dump"
  # Drop and recreate public schema for clean restore
  sudo -u postgres psql -p "$PGPORT" -d "$DB_NAME" -v ON_ERROR_STOP=1 <<SQL
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO ${DB_USER};
ALTER SCHEMA public OWNER TO ${DB_USER};
SQL
  sudo -u postgres pg_restore -p "$PGPORT" -d "$DB_NAME" --no-owner --role="$DB_USER" \
    "$APP_DIR/garageone-db.dump" || true
  sudo -u postgres psql -p "$PGPORT" -d "$DB_NAME" -c 'SELECT COUNT(*) AS user_count FROM "User";'
fi

echo "==> Writing production env files"
JWT_SECRET=$(openssl rand -hex 32)

cat > "$APP_DIR/api/.env" <<EOF
DATABASE_URL="postgresql://${DB_USER}:${DB_PASS}@127.0.0.1:${PGPORT}/${DB_NAME}?schema=public"
JWT_SECRET="${JWT_SECRET}"
JWT_EXPIRES_IN="7d"
PORT=${API_PORT}
FRONTEND_URL="${FRONTEND_PUBLIC_URL}"
TWO_FA_ISSUER="GarageOne"
EOF

cat > "$APP_DIR/.env" <<EOF
VITE_API_URL=${API_PUBLIC_URL}
EOF

echo "==> Installing dependencies + building"
cd "$APP_DIR/api"
npm ci || npm install
npx prisma generate
npm run build

cd "$APP_DIR"
# Frontend needs vite (devDependency) + VITE_API_URL at build time
npm ci || npm install
npm run build

echo "==> PM2 ecosystem"
mkdir -p "$APP_DIR/deploy"
cat > "$APP_DIR/deploy/ecosystem.config.cjs" <<EOF
module.exports = {
  apps: [
    {
      name: 'garageone-api',
      cwd: '${APP_DIR}/api',
      script: 'dist/src/main.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: '${API_PORT}',
      },
    },
  ],
};
EOF

pm2 delete garageone-api >/dev/null 2>&1 || true
pm2 start "$APP_DIR/deploy/ecosystem.config.cjs"
pm2 save

echo "==> Nginx site (HTTP; run certbot after DNS)"
cat > /etc/nginx/sites-available/garageone <<EOF
server {
    listen 80;
    server_name ${PUBLIC_HOST};

    client_max_body_size 30m;

    root ${APP_DIR}/dist;
    index index.html;

    location /api/ {
        rewrite ^/api/(.*)\$ /\$1 break;
        proxy_pass http://127.0.0.1:${API_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF

ln -sfn /etc/nginx/sites-available/garageone /etc/nginx/sites-enabled/garageone
nginx -t
systemctl reload nginx

echo "==> Done"
echo "App dir: $APP_DIR"
echo "API port: $API_PORT"
echo "Public host: $PUBLIC_HOST"
echo "Point DNS A record for ${PUBLIC_HOST} to this server, then:"
echo "  certbot --nginx -d ${PUBLIC_HOST}"
pm2 status garageone-api
curl -s -o /dev/null -w "API health HTTP %{http_code}\n" "http://127.0.0.1:${API_PORT}/" || true
