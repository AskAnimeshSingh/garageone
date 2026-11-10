# Customer App Auth — Files & folder structure

```
api/
  prisma/schema.prisma          # + CustomerAccount, OTP, Device, RefreshToken
  .env.example                  # CUSTOMER_* vars
  src/
    app.module.ts               # imports CustomerAppModule
    main.ts                     # CORS_ORIGINS support
    customer-app/
      customer-app.module.ts
      common/
        customer-auth.types.ts
        mobile.util.ts
      auth/
        customer-auth.controller.ts
        customer-auth.service.ts
        customer-auth.mapper.ts
        customer-otp.service.ts
        customer-jwt.strategy.ts
        customer-jwt-auth.guard.ts
        decorators/
          public-customer.decorator.ts   # @CustomerRoute() => Public + marker
          current-customer.decorator.ts
        dto/
          customer-auth.dto.ts

docs/customer-app/
  01-CONTEXT.md
  02-FILES.md
  03-ENDPOINTS.md
  04-CURLS.md
```

## Prisma models added

| Model | Role |
|-------|------|
| `CustomerAccount` | Login identity (mobile unique per tenant) |
| `CustomerOtpChallenge` | Hashed OTP challenges |
| `CustomerDevice` | Push/device registration on login |
| `CustomerRefreshToken` | Hashed refresh tokens (rotating) |

`Customer.account` optional 1:1 relation added.

## Env vars

| Key | Default | Meaning |
|-----|---------|---------|
| `CUSTOMER_JWT_SECRET` | `JWT_SECRET-customer` | Signs customer tokens |
| `CUSTOMER_JWT_EXPIRES_IN` | `1h` | Access TTL |
| `CUSTOMER_REFRESH_EXPIRES_IN` | `30d` | Refresh TTL |
| `CUSTOMER_OTP_TTL_SECONDS` | `300` | OTP lifetime |
| `CUSTOMER_OTP_MAX_ATTEMPTS` | `5` | Fail limit |
| `CUSTOMER_OTP_PROVIDER` | `console` | OTP delivery |
| `CORS_ORIGINS` | _(empty)_ | Extra CORS origins (comma-separated) |
