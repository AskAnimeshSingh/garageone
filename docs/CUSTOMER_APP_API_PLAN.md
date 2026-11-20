x# GarageOne Customer Mobile App — API Plan

> Source of truth: **Workshop Management System proposal** + existing GarageOne NestJS/Prisma stack (`/var/www/garageone`, Admin at `https://garageone.xcrino.cloud`).  
> Scope of this document: **plan only** — customer (React Native) APIs, auth, DB, connections, and behaviour. No implementation yet.

---

## 1. Goal

Deliver a **Customer App** (Android + iOS, React Native) so end customers can:

| Capability (from proposal) | Customer app behaviour |
|----------------------------|------------------------|
| Self booking via barcode / app | Scan branch QR → pick date/time → create booking |
| Track job / RO status | Live status: not started → ongoing → waiting parts/approval → ready → delivered |
| Vehicle & service history | Past ROs, parts used, invoices, next service due |
| Approve / deny estimations | Digital approve/deny + optional e-signature |
| View / sign inspection reports | Photos, videos, 3-level items, signature |
| Receipts & payments | View invoices, partial/online pay, download receipt |
| Service reminders | See upcoming reminders; push when due |
| NPS / Google review | Post-service 4 questions + score + optional review link |
| Preferences | e.g. “do not wash”, “call before road test” |
| Multi-language | EN / AR |
| Push + real-time | Job status, estimate shared, ready for delivery |

**Out of scope for Customer App** (staff / technician apps or Admin only):

- Creating repair orders, parts purchasing, HR, accounting books, technician clock-in, WIP dashboards, inventory.

---

## 2. High-level architecture

```
┌─────────────────────┐     HTTPS / WSS      ┌──────────────────────────────┐
│  Customer App       │◄────────────────────►│  GarageOne API (NestJS)      │
│  React Native       │   /v1/customer/*     │  + Socket.IO namespace        │
│  (iOS / Android)    │                      │  customer                    │
└─────────┬───────────┘                      └──────────────┬───────────────┘
          │                                                 │
          │ FCM / APNs                                      │ Prisma
          ▼                                                 ▼
┌─────────────────────┐                      ┌──────────────────────────────┐
│  Push providers     │                      │  PostgreSQL (existing)       │
└─────────────────────┘                      │  + new CustomerAccount tables│
                                             └──────────────┬───────────────┘
                                                            │
                                             ┌──────────────▼───────────────┐
                                             │ Same DB as Admin / Tech apps │
                                             │ Tenant → Workshop isolation  │
                                             └──────────────────────────────┘
```

### Principles

1. **Same database** as Admin — Customer App is another client of GarageOne, not a separate product DB.
2. **Separate auth identity** from staff `User` — customers are not workshop roles.
3. **API versioning** — `/v1/customer/...` (proposal: modular API versioning, backward compatible).
4. **Tenant isolation** — every customer session is bound to one `tenantId` (+ optional default `branchId`).
5. **Least privilege** — customer JWT can only read/write **their** `customerId` rows.
6. **Reuse** existing domain tables: `Customer`, `Vehicle`, `Booking`, `RepairOrder`, `Estimation`, `InspectionReport`, `Invoice`, `Payment`, `MediaAttachment`, `ServiceReminder`, `NpsSurvey`, `CustomerConsent`.

---

## 3. Actors & identity model

### 3.1 Actors

| Actor | Auth | Access |
|-------|------|--------|
| **Guest** | None / QR token | Public booking slots, branch branding, start OTP |
| **Customer account** | JWT (customer) | Own profile, vehicles, bookings, ROs, estimates, invoices |
| **Staff (Admin)** | Existing staff JWT | Unchanged; links/creates customer records |
| **Technician app** | Staff / tech JWT | Separate plan — not this document |

### 3.2 Why not reuse `User`?

Staff `User` uses RBAC roles (`SUPER_ADMIN`, `GARAGE_OWNER`, …). Customers need:

- OTP / mobile-first login (proposal: verification to identify correct customer)
- Link to one or more `Customer` CRM rows (fleet / family later)
- No workshop permissions

→ Introduce **`CustomerAccount`** (login) linked to **`Customer`** (CRM profile).

---

## 4. Database plan (additions)

All new tables sit in the **same PostgreSQL** database. Existing tables are extended carefully (nullable FKs / additive columns only).

### 4.1 New models

#### `CustomerAccount`

| Field | Type | Notes |
|-------|------|--------|
| `id` | cuid | PK |
| `tenantId` | string | FK → Tenant |
| `customerId` | string | FK → Customer (1:1 for v1; 1:N later for multi-profile) |
| `mobile` | string | E.164, unique per tenant |
| `email` | string? | optional |
| `passwordHash` | string? | optional if OTP-only |
| `status` | enum | `ACTIVE` \| `BLOCKED` \| `PENDING` |
| `preferredLanguage` | `en` \| `ar` | |
| `lastLoginAt` | datetime? | |
| `createdAt` / `updatedAt` | | |

Indexes: `@@unique([tenantId, mobile])`, `@@index([customerId])`.

#### `CustomerOtpChallenge`

| Field | Type | Notes |
|-------|------|--------|
| `id` | cuid | |
| `tenantId` | string | |
| `mobile` | string | |
| `codeHash` | string | never store plain OTP |
| `purpose` | enum | `LOGIN` \| `LINK_VEHICLE` \| `SIGN_ESTIMATE` \| `SIGN_INSPECTION` |
| `expiresAt` | datetime | e.g. 5–10 min |
| `attempts` | int | lock after N fails |
| `consumedAt` | datetime? | |

#### `CustomerDevice`

| Field | Type | Notes |
|-------|------|--------|
| `id` | cuid | |
| `accountId` | string | FK → CustomerAccount |
| `platform` | `ios` \| `android` | |
| `pushToken` | string | FCM / APNs |
| `appVersion` | string | |
| `lastSeenAt` | datetime | |
| `revoked` | boolean | |

#### `CustomerSignature`

| Field | Type | Notes |
|-------|------|--------|
| `id` | cuid | |
| `tenantId` / `branchId` | | |
| `customerId` | string | |
| `entityType` | enum | `ESTIMATION` \| `INSPECTION` \| `HANDOVER` \| `GATE_PASS_ACK` |
| `entityId` | string | |
| `signedAt` | datetime | |
| `signatureMediaId` | string? | FK media (drawn signature PNG) |
| `ip` / `userAgent` | string | audit |
| `method` | enum | `APP` \| `LINK` \| `ON_SITE` |

#### `CustomerMagicLink` (optional but recommended)

For WhatsApp/SMS “Approve estimate” deep links without full login:

| Field | Notes |
|-------|--------|
| `tokenHash`, `purpose`, `entityType`, `entityId`, `expiresAt`, `usedAt` | Single-use, short TTL |

#### `BookingSlotConfig` (branch)

| Field | Notes |
|-------|--------|
| `branchId`, `weekday`, `openTime`, `closeTime`, `slotMinutes`, `maxConcurrent`, `advisorIds[]` | Powers self-booking availability |

### 4.2 Additive columns on existing models

| Model | Additive fields | Why |
|-------|-----------------|-----|
| `Customer` | `accountId?` | Link CRM ↔ login |
| `Booking` | `createdBySource` (`admin` \| `customer_app` \| `qr`), `cancelledBy?`, `cancelReason?` | Proposal self-booking |
| `Estimation` | `customerDecisionAt?`, `customerDecisionNote?`, `signatureId?` | App approve/deny |
| `InspectionReport` | `customerSignedAt?`, `signatureId?` | Remote sign |
| `Invoice` | `onlinePaymentRef?` | Gateway correlation |
| `RepairOrder` | (no change required for read tracking) | Status already exists |
| `Vehicle` | already has `preferences[]`, `nextServiceDue*` | App can update preferences |

### 4.3 What we do **not** duplicate

Do **not** create parallel booking/RO/invoice tables for the app. Customer APIs always query the same workshop tables with `WHERE customerId = session.customerId`.

---

## 5. Auth & security plan

### 5.1 Flows

#### A. OTP login (primary — proposal “verification method”)

```
1. POST /v1/customer/auth/otp/request { tenantSlug|branchCode, mobile }
2. SMS/WhatsApp OTP (6 digits)
3. POST /v1/customer/auth/otp/verify { mobile, code, device }
4. If Customer exists for mobile+tenant → issue JWT
   Else → return needsRegistration token → complete profile
```

#### B. Register / claim profile

```
POST /v1/customer/auth/register
  { registrationToken, firstName, secondName, email?, vehicles?[] }
→ creates Customer (+ optional Vehicle) + CustomerAccount → JWT
```

#### C. QR / barcode entry (proposal §2.2)

```
1. App scans branch QR → payload: { tenantId, branchId, qrNonce }
2. GET /v1/customer/public/branches/:branchId/booking-context?qr=...
3. Guest selects slot → may login/register mid-flow
4. POST /v1/customer/bookings (authenticated)
```

#### D. Magic link (approve estimate without app login)

```
GET /v1/customer/public/actions/:token  → shows estimate summary
POST /v1/customer/public/actions/:token/decide { decision: approve|deny, signature? }
```

### 5.2 JWT (Customer)

Claims (separate secret or `typ: "customer"` claim so staff tokens cannot call customer routes):

```json
{
  "sub": "<CustomerAccount.id>",
  "typ": "customer",
  "tenantId": "...",
  "customerId": "...",
  "branchId": "<default branch>",
  "lang": "en"
}
```

- Access token TTL: **15–60 min**
- Refresh token: **30–90 days**, rotated, stored hashed on `CustomerDevice` or `CustomerRefreshToken`
- Staff JWT **must be rejected** by `CustomerJwtGuard`

### 5.3 Authorization rules

| Rule | Enforcement |
|------|-------------|
| Row ownership | All queries filter `customerId = jwt.customerId` |
| Tenant isolation | Also filter `tenantId` via branch → tenant |
| No staff endpoints | Customer guard ≠ PermissionsGuard RBAC |
| Rate limits | OTP: 3/min/mobile; login: 10/min/IP; public magic link: strict |
| Media | Signed URLs or auth’d stream only for own entities |
| Audit | Log approve/deny, cancel booking, payment initiate |

### 5.4 Transport & privacy (proposal)

- TLS everywhere (already on prod)
- Encrypt PII at rest where required by policy (national ID etc. if collected)
- Consent flags via `CustomerConsent` (sms / whatsapp / email / push)
- GDPR-style: `GET/DELETE` my data endpoints (soft-delete + anonymize plan)

---

## 6. Connection map (how pieces talk)

```
Customer App
  ├─ REST  → Nest CustomerModule (/v1/customer)
  ├─ WSS   → Socket.IO namespace /customer  (room: customer:{customerId})
  ├─ Push  ← FCM/APNs via Notifications service when RO status / estimate / reminder
  └─ Deep links → https://garageone.xcrino.cloud/c/{token}  (universal links)

Admin App (existing)
  ├─ Creates/updates Customer, Booking, RO, Estimation, Invoice (unchanged)
  └─ On share estimate → creates MagicLink + WhatsApp/SMS + optional push to CustomerDevice

Shared services reused
  ├─ PrismaService / PostgreSQL
  ├─ MediaService (photos, signature images, inspection media)
  ├─ System branding (public logo for login screen)
  ├─ Accounting invoices/payments (read + initiate online pay)
  └─ Realtime gateway (extend with customer rooms)
```

### Event → notification matrix

| Domain event (Admin/API) | Customer channel |
|--------------------------|------------------|
| Booking confirmed / cancelled by staff | Push + in-app |
| RO status changed | Push + WebSocket |
| Estimation shared | Push + SMS/WhatsApp magic link |
| Inspection shared | Push + magic link |
| Invoice issued / payment received | Push |
| Ready for delivery / gate pass | Push |
| Service reminder due | Push + WhatsApp |
| NPS survey requested | Push + deep link |

---

## 7. API catalogue (detailed)

Base URL: `https://{api-host}/v1/customer`  
Auth header: `Authorization: Bearer <customer_access_token>` unless marked **Public**.

Response envelope (recommended):

```json
{ "data": { }, "meta": { "requestId": "...", "ts": "..." } }
```

Errors: standard Nest HTTP exceptions; include `code` for app i18n (`OTP_EXPIRED`, `SLOT_FULL`, …).

---

### 7.1 Auth

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/auth/otp/request` | Public | Send OTP to mobile for tenant/branch |
| POST | `/auth/otp/verify` | Public | Verify OTP → tokens or `registrationToken` |
| POST | `/auth/register` | Public (reg token) | Create account + customer profile |
| POST | `/auth/refresh` | Refresh token | Rotate access token |
| POST | `/auth/logout` | Customer | Revoke device refresh + optional push token |
| GET | `/auth/me` | Customer | Account + linked Customer summary |

**Working notes**

- Resolve tenant via `tenantSlug`, `branchCode`, or QR payload (never trust client `tenantId` alone without QR signature / allowlist).
- Match existing `Customer` by `tenant + mobile` (normalize digits). If multiple branches share mobile, still one CRM customer per branch today — **v1 rule**: account binds to the `Customer` row for the selected branch; multi-branch linking is phase 2.

---

### 7.2 Public / onboarding

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/public/tenants/:slug/branding` | Public | App name, colors, logos (reuse System branding) |
| GET | `/public/branches/:branchId` | Public | Workshop name, address, phone, map coords |
| GET | `/public/branches/:branchId/booking-context` | Public (+ QR) | Validate QR, return bookable services |
| GET | `/public/actions/:token` | Public | Magic-link payload (estimate/inspection summary) |
| POST | `/public/actions/:token/decide` | Public | Approve/deny/sign via link |

---

### 7.3 Profile & preferences

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/profile` | Customer | Customer fields (name, mobile, email, language) |
| PATCH | `/profile` | Customer | Update contact, language, preferred contact |
| GET | `/profile/consents` | Customer | Channel opt-in list |
| PUT | `/profile/consents` | Customer | Update SMS/WhatsApp/email/push consents |
| DELETE | `/profile` | Customer | Request account deletion / anonymization |

---

### 7.4 Vehicles

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/vehicles` | Customer | List my vehicles |
| GET | `/vehicles/:id` | Customer | Detail + next service due |
| POST | `/vehicles` | Customer | Add vehicle (chassis 17, plate, make/model/year) |
| PATCH | `/vehicles/:id` | Customer | Update mileage, preferences, colour, etc. |
| GET | `/vehicles/:id/history` | Customer | Aggregated RO + invoice + estimate history |
| GET | `/vehicles/catalog/manufacturers` | Customer | Dropdown data (proposal) |
| GET | `/vehicles/catalog/models?manufacturer=` | Customer | Models for manufacturer |

**Working notes**

- Uniqueness remains per branch (`plate`, `chassis`) — same as Admin.
- Preferences map to `Vehicle.preferences[]` (proposal: saved handling preferences).
- History = proposal §14.2 (parts fixed, invoices, next routine service).

---

### 7.5 Bookings (self-service)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/bookings/availability` | Customer | Query free slots for date range + serviceType |
| GET | `/bookings` | Customer | My bookings (filter status/date) |
| GET | `/bookings/:id` | Customer | Booking detail |
| POST | `/bookings` | Customer | Create booking (generates `bookingNumber`) |
| PATCH | `/bookings/:id` | Customer | Reschedule (if policy allows) |
| POST | `/bookings/:id/cancel` | Customer | Cancel (status → CANCELLED) |

**Create body (sketch)**

```json
{
  "branchId": "...",
  "vehicleId": "...",
  "date": "2026-11-10",
  "time": "09:30",
  "serviceType": "periodic",
  "notes": "AC noise",
  "odometerKm": 45200,
  "source": "customer_app"
}
```

**Working notes**

- Availability uses `BookingSlotConfig` + existing bookings count vs `maxConcurrent`.
- Advisor assignment: round-robin or branch default (Admin can reassign later).
- Cannot cancel if `CONVERTED` (same rule as Admin).
- QR flow sets `source: "qr"`.

---

### 7.6 Repair orders / live tracking

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/repair-orders` | Customer | Active + recent ROs |
| GET | `/repair-orders/:id` | Customer | Status, %, waiting flag, promised delivery |
| GET | `/repair-orders/:id/timeline` | Customer | Status change history (needs `RepairOrderEvent` or audit-derived) |
| GET | `/repair-orders/:id/parts` | Customer | Parts used (sanitized — no cost markup secrets if business requires) |
| GET | `/repair-orders/:id/labor` | Customer | Labor lines summary |

**Status mapping (proposal §15)**

| DB `JobCardStatus` | App label |
|--------------------|-----------|
| `NOT_STARTED` | Not started |
| `ONGOING` | Ongoing |
| `WAITING_FOR_PARTS` | Waiting for parts |
| `WAITING_FOR_APPROVAL` | Waiting for approval |
| `READY_FOR_DELIVERY` | Ready for delivery |
| `DELIVERED` | Delivered |

**Realtime**

- Subscribe socket room `customer:{customerId}`.
- Event: `repair_order.updated` `{ id, status, percentComplete }`.

---

### 7.7 Estimations (approve / deny + signature)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/estimations` | Customer | List shared/pending/decided |
| GET | `/estimations/:id` | Customer | Labor + parts + totals + validity |
| POST | `/estimations/:id/approve` | Customer | Approve (+ optional signature media) |
| POST | `/estimations/:id/deny` | Customer | Deny + reason |
| POST | `/estimations/:id/signature` | Customer | Upload signature image only |

**Working notes**

- Only estimations with status `SENT` (or equivalent “shared”) are actionable.
- On approve: set status `APPROVED`, store `CustomerSignature`, notify Admin/advisor; optional auto-create/assign RO (proposal: “assigned the RO remotely”) — **feature flag** `customer.autoCreateRoOnApprove`.
- On deny: status `DENIED`; RO waits / advisor follow-up.
- Magic-link paths mirror these without JWT.

---

### 7.8 Inspections

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/inspections` | Customer | List for my vehicles/ROs |
| GET | `/inspections/:id` | Customer | Items (3 levels), media, complaints |
| POST | `/inspections/:id/sign` | Customer | Electronic signature |

Levels: `REQUIRED_REPLACE` | `REPLACE_NEXT_TIME` | `GOOD` (existing enum).

---

### 7.9 Invoices, payments, receipts

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/invoices` | Customer | List invoices + balances |
| GET | `/invoices/:id` | Customer | Lines summary, paid/due |
| GET | `/invoices/:id/pdf` | Customer | Download / stream receipt PDF |
| POST | `/invoices/:id/payments/intent` | Customer | Start online payment (gateway) |
| POST | `/invoices/:id/payments/confirm` | Customer | Confirm after gateway redirect/webhook |
| GET | `/payments` | Customer | Payment history |

**Working notes**

- Partial payments already exist in Admin (`Payment` model) — customer online pay creates the same rows via Accounting service.
- Gateway (proposal: payment gateways) abstracted behind `PaymentGatewayPort` (Stripe / Moyasar / Tap — decide per tenant).
- Webhooks hit **staff** API path `/v1/webhooks/payments/...` (not customer JWT).

---

### 7.10 Service reminders & loyalty (read-focused)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/reminders` | Customer | Upcoming / past service reminders |
| GET | `/loyalty` | Customer | Points balance (if program active) |

Reminders are primarily **created by Admin/RO closure**; app displays + receives push.

---

### 7.11 NPS / feedback (proposal §23)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/feedback/pending` | Customer | Open NPS requests after delivery |
| POST | `/feedback/nps` | Customer | `{ repairOrderId, score 0-10, answers[4], comment }` |
| GET | `/feedback/google-review-link` | Customer | Workshop Google review URL if score ≥ threshold |

Store in existing `NpsSurvey` (+ optional `NpsAnswer` table for 4 questions).

---

### 7.12 Media

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/media/:id` | Customer | Stream if linked to own inspection/RO/signature |
| POST | `/media/signature` | Customer | Upload signature PNG/JPEG (size capped) |

Customer **cannot** upload arbitrary RO photos (staff does). Read-only for inspection media.

---

### 7.13 Devices & notifications inbox

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/devices/register` | Customer | Register FCM/APNs token |
| DELETE | `/devices/:id` | Customer | Unregister |
| GET | `/notifications` | Customer | In-app notification list |
| POST | `/notifications/read-all` | Customer | Mark read |

**DB note:** Today `InAppNotification` is tied to staff `userId`. Plan either:

- Add nullable `customerAccountId`, **or**
- New `CustomerNotification` table (cleaner isolation).

Recommendation: **`CustomerNotification`** mirror of staff inbox.

---

### 7.14 Support / branch contact

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/branches` | Customer | Workshops I have history with |
| GET | `/support/contact` | Customer | Phone, WhatsApp, email from SystemConfig |

---

## 8. Realtime (WebSocket) plan

Namespace: `/customer`

| Client event | Server action |
|--------------|---------------|
| `authenticate` | Validate customer JWT, join `customer:{id}` |
| `subscribe.repair_order` | Optional finer room `ro:{id}` if owned |

| Server event | Payload |
|--------------|---------|
| `repair_order.updated` | id, status, percentComplete, updatedAt |
| `estimation.shared` | id, estimationNumber |
| `estimation.decided` | id, status (echo) |
| `invoice.updated` | id, status, paidAmount |
| `booking.updated` | id, status |
| `notification.created` | inbox item |

Admin services emit into this namespace when statuses change (shared RealtimeModule).

---

## 9. Offline behaviour (Customer App)

Proposal stresses offline mainly for **technicians**. For customers, lighter offline:

| Cached locally | Sync rule |
|----------------|-----------|
| Profile, vehicles list | Refresh on launch / pull |
| Active RO status snapshot | Stale-while-revalidate; socket updates when online |
| Pending approve/deny | Queue mutation; flush when online (idempotent keys) |

No full offline booking creation without conflict strategy — **online required** for slot reservation (avoid double-booking).

---

## 10. Admin ↔ Customer touchpoints

| Admin action | Effect on Customer APIs |
|--------------|-------------------------|
| Create/update Customer mobile | Enables OTP match |
| Share estimation (WhatsApp/SMS) | Magic link + push |
| Change RO status | Socket + push |
| Issue invoice / record payment | Invoice list updates |
| Close RO + set reminder months | `ServiceReminder` row → later push |
| Send NPS | Pending feedback appears |
| Branding / logo in System settings | Public branding endpoint |

No Customer App APIs for parts purchasing, HR, or multi-branch owner console.

---

## 11. NestJS module structure (planned)

```
api/src/customer-app/
  customer-app.module.ts
  auth/
    customer-auth.controller.ts
    customer-auth.service.ts
    customer-jwt.strategy.ts
    customer-jwt.guard.ts
  profile/
  vehicles/
  bookings/
  repair-orders/
  estimations/
  inspections/
  invoices/
  feedback/
  devices/
  public/
  dto/
```

Guards:

- `CustomerJwtGuard` on private routes
- `CustomerOwnershipPipe` / service-level asserts on `:id`

Reuse:

- `PrismaService`, `MediaService`, `AccountingService` (payment posting), existing enum mappers.

Do **not** open existing `/bookings` staff controllers to customer tokens.

---

## 12. Environment & config

| Variable | Purpose |
|----------|---------|
| `CUSTOMER_JWT_SECRET` | Separate from staff JWT |
| `CUSTOMER_JWT_EXPIRES_IN` | Access TTL |
| `CUSTOMER_REFRESH_EXPIRES_IN` | Refresh TTL |
| `OTP_PROVIDER` | `console` \| `twilio` \| `whatsapp` |
| `OTP_TTL_SECONDS` | Default 300 |
| `PAYMENT_GATEWAY` | Tenant-overridable |
| `CUSTOMER_DEEP_LINK_BASE` | e.g. `https://garageone.xcrino.cloud/c` |
| `FCM_SERVER_KEY` / APNs keys | Push |

Nginx: either same host `/v1/customer` proxy or `api.` subdomain — versioned path preferred.

---

## 13. Data flow examples

### 13.1 Self-booking via QR

```
Scan QR → public booking-context
  → OTP login / register
  → GET availability
  → POST /bookings
  → Admin Bookings list shows source=customer_app|qr
  → On arrival, staff converts booking → RO (existing Admin API)
  → Customer tracks via GET /repair-orders + socket
```

### 13.2 Estimate approval

```
Advisor shares estimate (Admin)
  → MagicLink created + WhatsApp
  → Push to CustomerDevice
Customer opens app or link
  → GET estimation
  → POST approve + signature
  → Estimation APPROVED
  → (optional) RO created/updated
  → Advisor notified (staff inbox)
```

### 13.3 Ready for delivery

```
Staff sets RO READY_FOR_DELIVERY
  → Realtime emit + push “Vehicle ready”
Customer opens RO detail
  → Sees gate-pass issued flag when staff issues gate pass
```

---

## 14. Non-functional requirements (from proposal)

| Area | Plan |
|------|------|
| Performance | Paginate lists; cache branding & slot config (Redis optional later) |
| Rate limiting | Per-IP + per-account on auth and public actions |
| Versioning | `/v1/customer`; deprecate with headers |
| i18n | `Accept-Language` / profile language; error codes stable |
| Audit | Customer signature, payment intents, cancel booking |
| Multi-tenant | All queries tenant-scoped |
| Multi-currency | Display currency from branch/tenant settings |
| Testing | Contract tests for ownership leaks; E2E OTP (test doubles) |
| CI/CD | Customer API suite in same pipeline; RN builds separate |

---

## 15. Phased delivery

### Phase 1 — MVP

- OTP auth + register  
- Profile + vehicles (CRUD light)  
- Bookings: availability, create, list, cancel  
- RO list/detail + status push  
- Estimation list + approve/deny  
- Public branding  

### Phase 2 — Engagement

- Inspection view + sign  
- Invoices + PDF  
- Magic links  
- Service reminders inbox  
- NPS  

### Phase 3 — Payments & polish

- Online payment gateway  
- Loyalty read  
- Multi-branch account linking  
- Offline mutation queue  
- Google review deep link automation  

### Phase 4 — Advanced (proposal stretch)

- Plate/barcode scan to open **customer** history (not staff RO edit)  
- Smart preferences UX  
- Family/fleet sub-profiles under one account  

---

## 16. Explicit non-goals (Customer API)

- Staff user management / roles  
- Parts stock, PO, suppliers  
- HR / payroll  
- Creating inspections or estimations from the customer app  
- Technician clock-in  
- Cross-tenant data access  

---

## 17. Open decisions (to confirm before build)

1. **OTP channel**: SMS vs WhatsApp Business API first?  
2. **Payment gateway** for KSA/region (Moyasar, Tap, Stripe)?  
3. On estimate **approve**, auto-create RO or only notify advisor?  
4. Can a customer account own **multiple** `Customer` rows (multi-branch)?  
5. Show **parts cost** to customer or only descriptions?  
6. App package IDs / deep link domains for store builds  

---

## 18. Traceability (proposal → API area)

| Proposal item | API section |
|---------------|-------------|
| Customer self booking + barcode/QR | §7.2, §7.5 |
| Track job status on mobile | §7.6, §8 |
| Vehicle history for customer | §7.4 |
| Estimation approve/deny + e-sign | §7.7, `CustomerSignature` |
| Inspection share + sign | §7.8 |
| Receipts / partial / online pay | §7.9 |
| Service reminder | §7.10 |
| NPS + Google review | §7.11 |
| Preferences / special requests | §7.4 PATCH vehicle |
| Push + realtime | §7.13, §8 |
| Multi-language EN/AR | Auth profile + `Accept-Language` |
| RBAC / secure auth | §5 (customer JWT ≠ staff) |
| API versioning | `/v1/customer` |
| Multi-tenant isolation | All queries |

---

## 19. Suggested next step (after plan approval)

1. Freeze open decisions (§17).  
2. Prisma migration for `CustomerAccount` + OTP + devices + signatures.  
3. Implement Phase 1 Nest module + Postman/OpenAPI collection.  
4. Scaffold React Native app against `/v1/customer` mock/staging.

---

*Document version: 1.0 · Plan only · GarageOne Customer App APIs*
