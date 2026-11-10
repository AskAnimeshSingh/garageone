# Customer App Auth — API endpoints

Base path: **`/v1/customer/auth`**

All routes are **public to staff JWT** (`@CustomerRoute` / `@Public`).  
Protected routes require **`Authorization: Bearer <customer_access_token>`** via `CustomerJwtAuthGuard`.

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/v1/customer/auth/resolve-scope` | — | Resolve tenant/branch from code/id |
| POST | `/v1/customer/auth/otp/request` | — | Send OTP (`login` \| `register` \| `reset_password`) |
| POST | `/v1/customer/auth/otp/verify` | — | Verify OTP → session **or** `registrationToken` **or** `resetToken` |
| POST | `/v1/customer/auth/register` | — | Complete registration with `registrationToken` |
| POST | `/v1/customer/auth/login` | — | Password login (mobile or email) |
| POST | `/v1/customer/auth/forgot-password` | — | Alias: OTP request for reset |
| POST | `/v1/customer/auth/reset-password` | — | Set new password with `resetToken` |
| POST | `/v1/customer/auth/refresh` | — | Rotate access token with refresh token |
| POST | `/v1/customer/auth/logout` | Customer JWT | Revoke refresh token(s) |
| GET | `/v1/customer/auth/me` | Customer JWT | Current account + customer profile |
| PATCH | `/v1/customer/auth/me` | Customer JWT | Update name/email/language |
| POST | `/v1/customer/auth/change-password` | Customer JWT | Change password |

## Typical flows

### Register

1. `otp/request` purpose=`register`
2. `otp/verify` → `registrationToken`
3. `register` with name + optional password → `accessToken` + `refreshToken`

### Login (password)

1. `login` with identifier + password → tokens

### Login (OTP)

1. `otp/request` purpose=`login`
2. `otp/verify` → tokens

### Forgot password

1. `forgot-password` (or `otp/request` purpose=`reset_password`)
2. `otp/verify` → `resetToken`
3. `reset-password` with `newPassword`

## Session payload shape

```json
{
  "accessToken": "...",
  "refreshToken": "...",
  "tokenType": "Bearer",
  "expiresIn": "1h",
  "user": {
    "accountId": "...",
    "customerId": "...",
    "tenantId": "...",
    "branchId": "...",
    "mobile": "...",
    "email": "...",
    "preferredLanguage": "en",
    "status": "active",
    "customer": { "id": "...", "customerNumber": "CUS-1001", "firstName": "...", "...": "..." }
  }
}
```
