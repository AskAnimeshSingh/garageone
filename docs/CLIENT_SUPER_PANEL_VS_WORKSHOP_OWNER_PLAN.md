# GarageOne — Platform Model Plan  
**Super Panel (Seller) × Workshop Owner (Customer)**

**Document type:** Client alignment & delivery plan  
**Purpose:** Confirm understanding of the two-level business model and describe how we will build it  
**Audience:** Client / stakeholders  

---

## 1. What We Understand

GarageOne is **not** one flat admin panel for everyone.

There are **two completely different products / portals**, serving two different businesses:

| Layer | Who | What they buy / sell | What they see in the system |
|-------|-----|----------------------|-----------------------------|
| **A. Super Panel** *(Platform Seller)* | You — the company that sells GarageOne | You sell the **Workshop Web Panel** as a subscription product to garage businesses | Subscriptions, owners, workshops, plans, billing — **not** day-to-day garage operations |
| **B. Workshop Panel** *(Customer product)* | Workshop Owner (your customer) | They subscribe and run their garage(s) | Full Operations, Parts, Accounting, HR, CRM + 11 job roles + staff |

### Core business story (plain language)

1. **You** sell the GarageOne Workshop Panel to many garage businesses.  
2. Each **Workshop Owner** is your customer.  
3. One Owner may operate **one workshop** or **many workshops**.  
4. Under each Owner there can be many **Workshop In-charge / managers** and many **staff** (the 11 roles), who log in daily and run the garage.  
5. **You (Super Panel)** do **not** run their bookings, repair orders, invoices, stock, etc. You only manage **who buys the product**, **which workshops are active**, and **subscription / plan / access**.

---

## 2. Visual Model

### 2.1 Who sits where

```text
┌─────────────────────────────────────────────────────────────────┐
│                     YOU  (Platform Seller)                       │
│                     SUPER PANEL                                  │
│  Sell GarageOne · Subscriptions · Owners · Workshops · Plans    │
│  NO Operations · NO Parts · NO Accounting · NO HR · NO CRM ops  │
└───────────────────────────────┬─────────────────────────────────┘
                                │  sells subscription to
                ┌───────────────┼───────────────┐
                ▼               ▼               ▼
        ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
        │ Owner A     │ │ Owner B     │ │ Owner C     │
        │ (Customer)  │ │ (Customer)  │ │ (Customer)  │
        └──────┬──────┘ └──────┬──────┘ └──────┬──────┘
               │               │               │
     ┌─────────┴──┐      ┌─────┴─────┐         │
     ▼            ▼      ▼           ▼         ▼
 Workshop 1   Workshop 2  W1        W2     Workshop 1
     │            │        │         │         │
  Staff roles  Staff…   Staff…    Staff…    Staff…
  (11 roles)            (11 roles)
```

### 2.2 Login destinations (separate experiences)

```text
                    ┌──────────────────────┐
                    │     Login screen     │
                    └──────────┬───────────┘
                               │
              ┌────────────────┴────────────────┐
              ▼                                 ▼
   ┌─────────────────────┐           ┌─────────────────────┐
   │   SUPER PANEL       │           │  WORKSHOP PANEL     │
   │   (Seller portal)   │           │  (Customer portal)  │
   │                     │           │                     │
   │ • Platform staff    │           │ • Workshop Owner    │
   │ • Subscription mgr  │           │ • Workshop In-charge│
   │ • Support / billing │           │ • 11 operational    │
   │                     │           │   roles + custom    │
   └─────────────────────┘           └─────────────────────┘
```

### 2.3 Ownership hierarchy

```text
Platform Seller (You)
 └── Tenant / Account  =  Workshop Owner (your paying customer)
      ├── Workshop / Branch 1
      │     ├── Workshop In-charge
      │     ├── Service Advisor, Receptionist, Controller, …
      │     ├── Parts roles, HR, Accountant, CRM executive
      │     └── Technician / QC portals (integrated)
      ├── Workshop / Branch 2
      │     └── …same pattern
      └── Workshop / Branch N
```

**Rules we understand:**

- **1 Owner → 1 or many workshops** (branches).  
- **Many Owners** under the Super Panel (your customer base).  
- **Many staff** under each Owner / workshop.  
- Super Panel manages **Owner + Workshop + Subscription** only.  
- Workshop Panel manages **garage operations** only.

---

## 3. Panel A — Super Panel (Seller / Platform)

### 3.1 Goal

Give **you** a control room to:

- Onboard workshop businesses as customers  
- Assign subscription plans  
- Activate / suspend / renew access  
- Create and manage **platform-level** users (your own sales / support / subscription managers)  
- See commercial health (active subscriptions, renewals, suspended accounts)

### 3.2 What Super Panel **will include**

| Area | Capability |
|------|------------|
| **Owners (Customers)** | Create / edit Owner accounts; link contact & company details; one Owner = one commercial customer |
| **Workshops** | Create workshops under an Owner; activate / deactivate a workshop; map Owner ↔ workshops |
| **Subscriptions & Plans** | Define plans (modules included, workshop limits, user limits, duration); assign plan to Owner; renew / upgrade / downgrade; suspend for non-payment |
| **Platform roles** | Roles for *your* team only (e.g. Platform Admin, Subscription Manager, Support) — **not** the 11 garage job roles |
| **Commercial dashboards** | Active owners, workshops, plan mix, renewals due, suspended accounts |
| **Access control** | When subscription expires or is suspended → Workshop Panel login blocked (or read-only as per plan rules) |

### 3.3 What Super Panel **will explicitly NOT include**

- Repair orders, bookings, estimations, inspections  
- Parts inventory / purchase orders  
- Workshop accounting / invoices / payroll  
- Workshop HR attendance / CRM campaigns for garage customers  
- Day-to-day staff work of any garage  

> Super Panel = **“Sell and control the product.”**  
> Workshop Panel = **“Run the garage.”**

### 3.4 Super Panel — proposed menus (high level)

```text
Super Panel
├── Dashboard (commercial KPIs)
├── Owners (Customers)
├── Workshops
├── Subscription Plans
├── Subscriptions / Billing status
├── Platform Users & Roles
├── Audit (platform actions)
└── Settings (branding defaults, plan templates)
```

---

## 4. Panel B — Workshop Panel (Owner / Customer product)

### 4.1 Goal

Give each **Workshop Owner** (your customer) a full garage management product as described in the Workshop Web Panel PRD:

- 5 business modules  
- 11 operational roles (+ custom roles)  
- Multi-workshop support for that Owner  
- Staff logins for daily work  

### 4.2 Five modules (Owner product)

1. Repair Order & Operations  
2. Purchase & Parts Inventory  
3. Accounting  
4. Human Resource Management  
5. CRM & Marketing  

### 4.3 Eleven operational roles (Owner creates & operates)

| # | Role |
|---|------|
| 1 | Owner *(Workshop Owner — your customer)* |
| 2 | Workshop in-charge |
| 3 | Service Advisor |
| 4 | Workshop Controller |
| 5 | Receptionist |
| 6 | CRM & Marketing executive |
| 7 | Parts & Purchasing In-Charge |
| 8 | Workshop Parts advisor |
| 9 | Parts Counter Sales Advisor |
| 10 | HR |
| 11 | Accountant / Cashier |

**Also (as per PRD notes):**

- Custom job roles (create / edit / duplicate / deactivate / delete) with permission matrix  
- One person may hold multiple roles  
- Branch / workshop-scoped permissions where needed  
- Technician & QC Tester dedicated portals, integrated with Workshop Panel data  

### 4.4 Workshop Panel — people model under one Owner

```text
Workshop Owner  (your paying customer)
 │
 ├── Can see / switch authorized workshops (1…N)
 │
 ├── Workshop In-charge(s) per workshop (or shared)
 │
 └── Staff (many)
      ├── Advisors, Reception, Controller
      ├── Parts roles
      ├── HR, Accountant, CRM
      └── Custom roles + Technician / QC portals
```

### 4.5 What Workshop Owner can do (commercial + ops boundary)

| Can do | Cannot do |
|--------|-----------|
| Run all 5 modules for their workshops | Create other Owners / sell the platform |
| Create workshops under **their** account *(within subscription limits)* | Change platform-wide plans |
| Create / manage the 11 roles + custom roles | Access Super Panel |
| Invite unlimited* staff (*within plan limits*) | See other Owners’ data |
| View operational dashboards & reports | Bypass subscription suspension |

\*Exact staff / workshop limits come from the **subscription plan** assigned in Super Panel.

---

## 5. How the Two Layers Connect

```text
┌─────────────────── SUPER PANEL ───────────────────┐
│  Create Owner "Al-Noor Motors"                    │
│  Attach Plan: "Pro — 3 workshops, 50 users"       │
│  Create Workshops: Riyadh, Jeddah                 │
│  Status: Active until 2027-03-01                  │
└─────────────────────────┬─────────────────────────┘
                          │ provisioned access
                          ▼
┌──────────────── WORKSHOP PANEL ───────────────────┐
│  Owner logs in → sees Riyadh + Jeddah             │
│  Creates Workshop In-charge + 11 role staff       │
│  Staff log in → only their menus / workshops      │
│  Full Operations / Parts / Accounting / HR / CRM  │
└───────────────────────────────────────────────────┘
```

### Access gate (subscription enforcement)

```text
Staff tries to login to Workshop Panel
        │
        ▼
 Is Owner subscription Active?
        │
   ┌────┴────┐
   No        Yes
   │          │
   ▼          ▼
 Block /     Allow login
 Soft lock   Apply plan limits
             (modules, workshops, users)
```

---

## 6. What We Will Build (Delivery Plan)

### Phase 1 — Clear separation of portals

| Work item | Outcome |
|-----------|---------|
| Separate **Super Panel** app/area from **Workshop Panel** | Seller never lands in Operations; Owner never lands in Super commercial tools |
| Distinct roles: Platform roles vs Workshop roles | No mixing of “subscription manager” with “service advisor” |
| Strict tenant isolation | Owner A never sees Owner B data |

### Phase 2 — Super Panel (Seller capabilities)

| Work item | Outcome |
|-----------|---------|
| Owner (customer) lifecycle | Create, edit, activate, suspend |
| Workshop registry under Owner | Attach workshops; enforce plan max workshops |
| Plans & subscriptions | Plan catalog; assign/renew/upgrade; expiry handling |
| Platform users | Your internal staff with limited Super Panel roles |
| Commercial dashboard | Counts & renewals — not garage KPIs |

### Phase 3 — Workshop Owner multi-workshop + 11 roles

| Work item | Outcome |
|-----------|---------|
| Owner multi-workshop switcher | One Owner operates 1…N workshops within plan |
| Seed / manage 11 PRD roles | Owner / In-charge create staff against these roles |
| Custom roles + multi-role assignment | Match PRD role flexibility |
| Permission-gated menus & dashboards | Staff only see what they are allowed |
| Technician / QC portals | Separate portals, shared workshop data |

### Phase 4 — Subscription enforcement & packaging

| Work item | Outcome |
|-----------|---------|
| Module entitlements per plan | e.g. Basic = Operations only; Pro = all 5 modules |
| User / workshop caps | Soft warnings + hard blocks as agreed |
| Suspended Owner behaviour | Login blocked or read-only (client choice) |
| Optional self-service Owner billing page | Later / optional |

---

## 7. Responsibility Matrix (RACI-style)

| Responsibility | Super Panel (You) | Workshop Owner | Workshop Staff |
|----------------|-------------------|----------------|----------------|
| Sell / renew GarageOne subscription | **Owns** | — | — |
| Create Owner accounts | **Owns** | — | — |
| Assign plan & limits | **Owns** | Views own plan | — |
| Create workshops under Owner | **Owns** *(or Owner within limits)* | Within plan | — |
| Create 11 roles / custom roles | — | **Owns** | — |
| Hire / deactivate staff users | — | **Owns** | — |
| Run bookings / ROs / parts / invoices | — | Oversees | **Does daily** |
| View other Owners’ workshops | **Yes** (commercial) | **No** | **No** |
| Change garage operational data of a customer | **No** | **Yes** (own) | As permitted |

---

## 8. Decisions We Need From Client (to finalize build)

Please confirm:

1. **Who creates workshops?**  
   - Only Super Panel, **or** Owner can create workshops up to plan limit?

2. **On subscription expiry:**  
   - Hard block login, **or** read-only for 7/14 days?

3. **Plan packaging:**  
   - Do plans differ by **modules** (e.g. Ops-only vs full suite), by **workshop count**, by **user seats**, or all three?

4. **Billing:**  
   - Manual (Super Panel marks paid), **or** online payment gateway in scope for v1?

5. **Support access:**  
   - May Super Panel “impersonate / support login” into a Workshop Panel for support, with full audit? (Recommended: yes, optional toggle.)

---

## 9. Success Criteria (How we know the model is correct)

- You can onboard a new garage business in Super Panel **without** opening Operations.  
- That Owner can log into Workshop Panel, manage **multiple workshops**, and create staff for all **11 roles**.  
- Staff logins work with correct menus only.  
- Expired / suspended subscription stops Workshop Panel use as agreed.  
- No Owner can see another Owner’s data.  
- Super Panel users cannot “run” a garage’s day-to-day jobs by mistake.

---

## 10. Summary (one paragraph)

**We will build GarageOne as a two-portal SaaS product:** a **Super Panel** for you to sell and manage subscriptions, Owners, and workshops commercially; and a **Workshop Panel** for each Owner to operate one or many garages with the five modules and eleven roles (plus custom roles and Technician/QC portals). Super Panel stays commercial-only; Workshop Panel stays operational-only; subscription status gates access between them.

---

*End of plan document — ready for client review and confirmation of Section 8 decisions.*
