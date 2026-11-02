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
| Admin UI | http://localhost:5173 |
| API | http://localhost:3000 |

Individual processes:

```bash
npm run dev          # Vite only
npm run dev:api      # Nest watch mode
```

## Auth

Login is real DB auth: `POST /auth/login` verifies email + bcrypt password hash in PostgreSQL (`User` table), then returns a JWT.

After `npm run db:seed`, these users exist in the database (password: **`password`**):

| Email | Role |
| --- | --- |
| superadmin@gmail.com | Super Admin (protected — cannot deactivate/delete) |
| owner@garageone.com | Garage Owner |
| advisor@garageone.com | Service Advisor |
| controller@garageone.com | Controller / Foreman |
| parts@garageone.com | Parts Manager |
| accountant@garageone.com | Accountant |
| hr@garageone.com | HR Admin |

## Frontend features

- JWT auth against PostgreSQL users (optional TOTP when 2FA enabled)
- Workshop modules: customers, vehicles, bookings, repair orders, estimations, inspections
- Parts / suppliers / purchase orders, accounting, HR, CRM
- English + Arabic (RTL) via header language toggle
- Socket.IO client on `/realtime` for job status and inventory alerts
- Security settings at `/settings/security` for 2FA setup

## Build

```bash
npm run build
npm run build:api
```
