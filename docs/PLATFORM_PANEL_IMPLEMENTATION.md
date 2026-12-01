# GarageOne — Super Panel implementation

Companion to `CLIENT_SUPER_PANEL_VS_WORKSHOP_OWNER_PLAN.md`.

## What changed

### 1. Two distinct portals

| Product | Role | Login | Landing |
|---|---|---|---|
| Super Panel (seller) | `PLATFORM_ADMIN` | `superadmin@gmail.com` | `/platform` |
| Workshop Panel (customer) | `SUPER_ADMIN` (Workshop Owner) | `owner@garageone.com` | `/` |
| Workshop Panel | `GARAGE_OWNER` (in-charge), staff roles | `admin@garageone.com` | `/` |

- `PLATFORM_ADMIN` has **only** `platform:admin`. It cannot open any workshop operation.
- `SUPER_ADMIN` (Workshop Owner) now has the full workshop permission set (all 5 modules, users, roles, reports) and the multi-workshop switcher. It **no longer** has `platform:admin`.
- Workshop in-charge (`GARAGE_OWNER`) keeps the same permission set but is locked to its branch.

Frontend guards:
- `PlatformRoute` — only `PLATFORM_ADMIN` + `platform:admin` may open `/platform`.
- `WorkshopRoute` — platform staff are redirected out of the Workshop Panel.
- `PermissionRoute` still gates every workshop page.

### 2. Data model

`Tenant` is the **Workshop Owner account** and now stores:
- `companyName`, `ownerName`, `ownerEmail`, `ownerPhone`
- `status` (`active | suspended | deleted`)
- `suspendedReason`
- `subscriptionStartedAt`, `subscriptionEndsAt`
- `isPlatform` (true only for the seller's internal tenant)

New `SubscriptionEvent` table records manual renew / upgrade / downgrade / suspend / reactivate actions.

`UserRole` gained `PLATFORM_ADMIN`.

### 3. Super Panel features

Route `/platform`:

| Tab | Capability |
|---|---|
| Dashboard | Commercial KPIs: active/suspended/expired owners, workshops, renewals due, plan mix |
| Owners | Onboard owner (creates tenant + main workshop + owner login), edit contact/plan/status/subscription |
| Workshops | List all workshops by owner, create/update/activate/inactivate, enforce plan workshop cap |
| Plans | Plan catalogue, create/update plan limits and included modules |
| Subscriptions | Renew 12m / custom months, change plan, suspend / reactivate, last event |
| Platform Users | Create seller users, reset password, activate/deactivate |
| Branding | Seller brand + per-owner whitelabel: name, tagline, primary color, custom domain, sidebar/login/favicon/hero logos, support contacts, slogans |
| Audit | Platform-only audit trail from the global audit interceptor |

### 3.1 Whitelabel branding

- **Seller brand** (`/platform/branding`) — the name/logo shown on the Super Panel.
- **Owner brand** (`/platform/branding` → select owner) — the name, logo, login page, favicon, hero image, support contacts and custom domain shown to that owner's staff/customers.
- Branding is stored per tenant in `SystemConfig`; `Tenant.customDomain` stores the whitelabel domain.
- `GET /system/branding` is public and resolves in this order:
  1. explicit `?tenantId=`,
  2. `?domain=` / request domain against `Tenant.customDomain`,
  3. first non-platform tenant.
- Logo URLs are tenant-scoped (`/system/branding/logo/sidebar?tenantId=…`), so each owner can have different sidebar/login/favicon/hero assets.
- The Workshop Panel sidebar, login page, favicon and document title consume the resolved branding.
- Custom domains must be added to the API CORS allow-list (`CORS_ORIGINS`) and DNS/nginx as needed.

### 4. Access gate

Workshop Panel login and every authenticated API request check:
- owner tenant status is `active` (or `trial`),
- `subscriptionEndsAt` is in the future,
- the user's workshop is active.

Failure returns **403** with a clear message (e.g. `Subscription has expired…`).
Platform staff bypass this gate.

### 5. Plan enforcement

- `SubscriptionPlan.features` controls Workshop Panel module visibility:
  - `operations`, `parts`, `accounting`, `hr`, `crm`, `reports`, `all`
  - `overview` and `system` are always visible.
- `maxLocations` is enforced when the Super Panel creates a workshop.
- `maxUsers` is enforced when an owner creates staff.

## Decisions taken for v1 (Section 8 of the plan)

| Question | v1 decision |
|---|---|
| Who creates workshops? | Super Panel only. Owner self-service within plan limits can be enabled later. |
| Subscription expiry | Hard block login + API. |
| Plan packaging | Modules + workshop count + user seats. |
| Billing | Manual. Super Panel marks renewals/suspensions; no payment gateway. |
| Support impersonation | Backend audit hook exists (`/security/impersonate`); Super Panel UI can be added later. |

## Upgrade an existing database

```bash
# from repo root
npm run db:upgrade:platform
```

The script is idempotent:
- creates the `GarageOne Platform` tenant + `Platform HQ` branch,
- moves `superadmin@gmail.com` to `PLATFORM_ADMIN`,
- backfills owner/subscription fields on existing workshop tenants,
- refreshes system role permission matrices from code.

Production deploy:

```bash
cd api
npx prisma generate
npx prisma db push        # or prisma migrate deploy once migrations are added
npm run upgrade:platform
npm run build
pm2 restart garageone-api
cd ..
npm ci && npm run build
```

## Known follow-ups

- Real-time gateway room join/auth (unrelated to this change but still open).
- Migrate the old `/admin` config tabs (catalog, integrations, notifications, sync, ops) into Workshop Panel settings where owners need them.
- Optional Owner self-service workshop creation and billing page.
- Add the new schema as a proper Prisma migration before the next production release.
