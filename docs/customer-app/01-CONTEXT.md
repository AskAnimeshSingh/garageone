# Customer App Auth — Context

## What we built

Phase-1 **Customer App authentication API** for the React Native customer app, separate from staff Admin login.

Aligned with `docs/CUSTOMER_APP_API_PLAN.md` §5 / Phase 1 (auth slice only).

## Why separate from staff auth

| Staff (`/auth`) | Customer (`/v1/customer/auth`) |
|-----------------|--------------------------------|
| `User` + RBAC roles | `CustomerAccount` linked to CRM `Customer` |
| Email + password (+ 2FA) | Mobile OTP + optional password |
| `JWT_SECRET` | `CUSTOMER_JWT_SECRET` |
| PermissionsGuard | Ownership via `customerId` in token |

Staff tokens **cannot** call customer-protected routes (different Passport strategy: `customer-jwt`).

## Capabilities in this slice

1. Resolve workshop scope (`branchCode` / `branchId` / `tenantId`)
2. Request / verify OTP (`login` | `register` | `reset_password`)
3. Register (creates/links CRM `Customer` + `CustomerAccount`)
4. Password login
5. Forgot password → OTP → reset password
6. Access + refresh tokens
7. Logout (revoke refresh)
8. Me / update profile / change password

## OTP delivery

`CUSTOMER_OTP_PROVIDER=console` logs the code in API logs and returns `devCode` in the JSON response (for local/dev).  
Production: swap provider to SMS/WhatsApp without changing controllers.

## Tenant resolution

Requests may include:

- `branchCode` (preferred, e.g. `RYD-01`)
- or `branchId`
- or `tenantId` (uses first active branch)
- or omit all → first active branch (dev convenience)

## Related plan

See also: [../CUSTOMER_APP_API_PLAN.md](../CUSTOMER_APP_API_PLAN.md)
