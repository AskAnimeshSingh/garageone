# GarageOne — Hostinger VPS deployment

Server: `72.61.170.44`  
App path: `/var/www/garageone`  
SSH (working): host alias `hostinger-vps-new-Xcrino` (user `root`, key `~/.ssh/id_ed255199_vps`)

> Note: alias `hostinger-vps` (`ubuntu` + `id_ed25519`) currently fails with `Permission denied (publickey)`. Use the root alias above until that key is installed on the server.

---

## What is already deployed

| Item | Value |
|------|--------|
| Code | `/var/www/garageone` |
| Frontend build | `/var/www/garageone/dist` (served by nginx) |
| API | PM2 process `garageone-api` on port **3050** |
| Database | PostgreSQL DB `garageone` (port **5433**), restored from local dump (5 users) |
| Nginx | `/etc/nginx/sites-available/garageone` → `garageone.xcrino.cloud` |
| Env | `api/.env` and root `.env` (not in git) |
| Super Panel | `https://garageone.xcrino.cloud/platform` (Platform Admin only) |
| Workshop Panel | `https://garageone.xcrino.cloud/` (Owners + staff) |

Logins restored from the local dump (try `password`; reset if needed):

- `superadmin@gmail.com` — Platform Admin (`PLATFORM_ADMIN`, Super Panel at `/platform`)
- `owner@garageone.com` — Workshop Owner (`SUPER_ADMIN`, multi-workshop Workshop Panel)
- `admin@garageone.com` — Workshop in-charge (`GARAGE_OWNER`, assigned branch only)
- `advisor@garageone.com`, `parts@garageone.com`, `controller@garageone.com`

**Change these passwords after go-live.**

---

## 1. DNS

Create an A record:

```
garageone.xcrino.cloud  →  72.61.170.44
```

(Or change `server_name` / `PUBLIC_HOST` if you use another domain.)

---

## 2. TLS (after DNS propagates)

```bash
ssh hostinger-vps-new-Xcrino
certbot --nginx -d garageone.xcrino.cloud
```

Frontend is built with `VITE_API_URL=https://garageone.xcrino.cloud/api`.  
Nginx strips `/api` and proxies to `127.0.0.1:3050`.

If you change the public URL, rebuild the frontend (step 5).

---

## 3. SSH in

```bash
ssh hostinger-vps-new-Xcrino
cd /var/www/garageone
```

Useful checks:

```bash
pm2 status garageone-api
pm2 logs garageone-api --lines 100
curl -s http://127.0.0.1:3050/
nginx -t && systemctl reload nginx
sudo -u postgres psql -p 5433 -d garageone -c 'SELECT email, role FROM "User";'
```

---

## 4. Upload a new code release (from your Windows PC)

From the project root (`D:\GarageOne`):

```powershell
# Exclude secrets / deps / build artifacts
tar -czf garageone-deploy.tar.gz `
  --exclude=node_modules --exclude=api/node_modules `
  --exclude=dist --exclude=api/dist --exclude=.git `
  --exclude=garageone-deploy.tar.gz --exclude=garageone-db.dump `
  --exclude=api/uploads --exclude="*.log" .

scp garageone-deploy.tar.gz hostinger-vps-new-Xcrino:/tmp/
```

On the server:

```bash
cd /var/www/garageone
# Keep existing api/.env — do not overwrite with local .env
tar -xzf /tmp/garageone-deploy.tar.gz --exclude=api/.env --exclude=.env
rm /tmp/garageone-deploy.tar.gz

cd /var/www/garageone/api
npm ci || npm install
npx prisma generate
npx prisma db push   # or: npx prisma migrate deploy
npm run upgrade:platform   # two-portal owner/subscription backfill (idempotent)
npm run build
pm2 restart garageone-api

cd /var/www/garageone
npm ci || npm install
# Ensure .env has the correct VITE_API_URL before build
npm run build
```

---

## 5. Refresh / replace the database from local

On Windows (local Postgres must be running):

```powershell
$env:PGPASSWORD='garageone'
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" `
  -h localhost -p 5432 -U garageone -d garageone -F c `
  -f garageone-db.dump

scp garageone-db.dump hostinger-vps-new-Xcrino:/var/www/garageone/
```

On the server:

```bash
# WARNING: destroys current server DB data
sudo -u postgres psql -p 5433 -d garageone -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO garageone; ALTER SCHEMA public OWNER TO garageone;'
sudo -u postgres pg_restore -p 5433 -d garageone --no-owner --role=garageone /var/www/garageone/garageone-db.dump
pm2 restart garageone-api
```

Or re-run the automated script (also rewrites env + rebuilds):

```bash
# Convert CRLF if edited on Windows:
sed -i 's/\r$//' /var/www/garageone/deploy/remote-setup.sh
PUBLIC_HOST=garageone.xcrino.cloud bash /var/www/garageone/deploy/remote-setup.sh
```

---

## 6. Environment files (server)

### `/var/www/garageone/api/.env`

```env
DATABASE_URL="postgresql://garageone:****@127.0.0.1:5433/garageone?schema=public"
JWT_SECRET="...."
JWT_EXPIRES_IN="7d"
PORT=3050
FRONTEND_URL="https://garageone.xcrino.cloud"
TWO_FA_ISSUER="GarageOne"
```

### `/var/www/garageone/.env` (frontend build-time)

```env
VITE_API_URL=https://garageone.xcrino.cloud/api
```

After changing `VITE_API_URL`, always `npm run build` in the project root.

---

## 7. Nginx layout

- Config: `/etc/nginx/sites-available/garageone`
- Enabled: `/etc/nginx/sites-enabled/garageone`
- Static UI: `/var/www/garageone/dist`
- API proxy: `/api/*` → `http://127.0.0.1:3050/*`
- Whitelabel logos are stored under `api/uploads/_system/<tenantId>/` — keep this directory on the server and include it in backups

Reload:

```bash
nginx -t && systemctl reload nginx
```

---

## 8. PM2

```bash
pm2 start /var/www/garageone/deploy/ecosystem.config.cjs
pm2 restart garageone-api
pm2 save
pm2 startup   # once per machine, if not already configured
```

---

## 9. First-time checklist

1. [x] Create `/var/www/garageone` and upload code  
2. [x] Create Postgres role/DB and restore dump  
3. [x] Build API + frontend  
4. [x] Start `garageone-api` with PM2  
5. [x] Add nginx site (HTTP)  
6. [x] Point DNS `garageone.xcrino.cloud` → `72.61.170.44`  
7. [x] `certbot --nginx -d garageone.xcrino.cloud` (expires 2027-02-01, auto-renew)  
8. [ ] Change DB password + app user passwords (left as-is for now)  
9. [ ] Rotate `JWT_SECRET` if the temporary one was shared  

---

## Troubleshooting

| Symptom | Check |
|---------|--------|
| 502 Bad Gateway | `pm2 status garageone-api`; `curl http://127.0.0.1:3050/` |
| Login fails / CORS | `FRONTEND_URL` in `api/.env` must match the browser origin |
| API 404 under `/api/...` | Confirm nginx `rewrite` for `/api/` and rebuild frontend with correct `VITE_API_URL` |
| DB connection errors | Postgres listens on **5433** on this VPS (not 5432) |
| Blank UI after deploy | Confirm `/var/www/garageone/dist` exists and nginx `root` points there |
