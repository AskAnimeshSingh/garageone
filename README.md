# GarageOne

Workshop management admin UI and NestJS API monorepo.

## Structure

| Path | Description |
| --- | --- |
| `/` (repo root) | **Frontend** — Vite + React + TypeScript admin panel |
| `api/` | **Backend** — NestJS + Prisma + PostgreSQL REST API on port **3000** |
| `docker-compose.yml` | Optional PostgreSQL container |

## Prerequisites

- Node.js 20+
- PostgreSQL 15+ (local or Docker)

### PostgreSQL (local)

Create a database and user:

- User: `garageone`
- Password: `garageone`
- Database: `garageone`

Configure `api/.env` with `DATABASE_URL` (see `api/.env.example` if present).

### Docker PostgreSQL (optional)

```bash
docker compose up -d
```

## Setup

```bash
# Frontend dependencies (repo root)
npm install

# API dependencies
npm install --prefix api

# Migrations + seed demo data
npm run db:migrate
npm run db:seed

# Existing database upgrading to the two-portal model (idempotent)
npm run db:upgrade:platform
```

Copy environment for the frontend:

```bash
# .env at repo root
VITE_API_URL=http://localhost:3000
```

## Run

**Frontend + API together:**

```bash
npm run dev:all
```

| Service | URL |
| --- | --- |
| Workshop Panel | http://localhost:5173 |
| Super Panel | http://localhost:5173/platform |
| API | http://localhost:3000 |

Individual processes:

```bash
npm run dev          # Vite only
npm run dev:api      # Nest watch mode
```

## Two products, two portals

| Portal | Who | Route | What they see |
| --- | --- | --- | --- |
| **Super Panel** | GarageOne seller staff (`PLATFORM_ADMIN`) | `/platform` | Owners, workshops, plans, subscriptions, platform users, audit |
| **Workshop Panel** | Workshop Owner (`SUPER_ADMIN`) + 11 staff roles | `/` | Operations, parts, accounting, HR, CRM, reports |

The Super Panel is commercial only — it never shows a garage's repair orders, stock, invoices, attendance or CRM work.
The Workshop Panel never shows the seller's owners/plans/subscriptions.

## Auth

Login is real DB auth: `POST /auth/login` verifies email + bcrypt password hash in PostgreSQL (`User` table), then returns a JWT.

After `npm run db:seed`, these users exist in the database (password: **`password`**):

| Email | Role | Portal |
| --- | --- | --- |
| superadmin@gmail.com | Platform Admin (protected — cannot deactivate/delete) | Super Panel |
| owner@garageone.com | Workshop Owner (multi-workshop) | Workshop Panel |
| admin@garageone.com | Workshop in-charge (assigned branch) | Workshop Panel |
| advisor@garageone.com | Service Advisor | Workshop Panel |
| controller@garageone.com | Controller / Foreman | Workshop Panel |
| parts@garageone.com | Parts Manager | Workshop Panel |

> The seed does not create `accountant@` or `hr@` users; add them from **Users & roles** as the Workshop Owner.

### Access gate

Workshop Panel login is blocked when:
- the owner account is `suspended` / closed,
- the subscription end date has passed (hard block),
- the staff member's workshop is inactive.

Super Panel staff always sign in to `/platform`; workshop users always land on `/`.

## Frontend features

- JWT auth against PostgreSQL users (optional TOTP when 2FA enabled)
- Workshop Owner can switch between their workshops; in-charge/staff stay on their branch
- Workshop modules: customers, vehicles, bookings, repair orders, estimations, inspections
- Parts / suppliers / purchase orders, accounting, HR, CRM
- Plan-based module visibility (e.g. Starter hides accounting/HR/CRM)
- Whitelabel branding per owner: brand name, tagline, primary color, custom domain, sidebar/login/favicon/hero logos
- English + Arabic (RTL) via header language toggle
- Socket.IO client on `/realtime` for job status and inventory alerts
- Security settings at `/settings/security` for 2FA setup

## Build

```bash
npm run build
npm run build:api
```
