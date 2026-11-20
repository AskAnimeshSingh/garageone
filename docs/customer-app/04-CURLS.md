# Customer App Auth — cURL examples

Replace `BASE` with your API root (local `http://localhost:3000` or prod `https://garageone.xcrino.cloud/api`).

On production nginx, paths are under `/api/...` → Nest receives `/v1/customer/...` after rewrite.

```bash
export BASE=http://localhost:3000
# export BASE=https://garageone.xcrino.cloud/api
```

Optional: use a workshop code if you know it (seed uses `RYD-01`).

---

## 1. Resolve scope

```bash
curl -s -X POST "$BASE/v1/customer/auth/resolve-scope" \
  -H "Content-Type: application/json" \
  -d "{\"branchCode\":\"RYD-01\"}"
```

---

## 2. Register (OTP → token → profile)

### 2a. Request OTP

```bash
curl -s -X POST "$BASE/v1/customer/auth/otp/request" \
  -H "Content-Type: application/json" \
  -d "{\"branchCode\":\"RYD-01\",\"mobile\":\"+966501112233\",\"purpose\":\"register\"}"
```

Response includes `devCode` when `CUSTOMER_OTP_PROVIDER=console`.

### 2b. Verify OTP

```bash
curl -s -X POST "$BASE/v1/customer/auth/otp/verify" \
  -H "Content-Type: application/json" \
  -d "{\"branchCode\":\"RYD-01\",\"mobile\":\"+966501112233\",\"purpose\":\"register\",\"code\":\"123456\"}"
```

Save `registrationToken` from the response.

### 2c. Register

```bash
curl -s -X POST "$BASE/v1/customer/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"registrationToken\":\"REG_TOKEN_HERE\",\"firstName\":\"Fahad\",\"secondName\":\"Al-Mutairi\",\"email\":\"fahad.app@example.com\",\"password\":\"secret123\",\"preferredLanguage\":\"en\",\"platform\":\"android\",\"deviceName\":\"Pixel\"}"
```

Save `accessToken` and `refreshToken`.

---

## 3. Login (password)

```bash
curl -s -X POST "$BASE/v1/customer/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"branchCode\":\"RYD-01\",\"identifier\":\"+966501112233\",\"password\":\"secret123\",\"platform\":\"android\"}"
```

---

## 4. Login (OTP)

```bash
curl -s -X POST "$BASE/v1/customer/auth/otp/request" \
  -H "Content-Type: application/json" \
  -d "{\"branchCode\":\"RYD-01\",\"mobile\":\"+966501112233\",\"purpose\":\"login\"}"

curl -s -X POST "$BASE/v1/customer/auth/otp/verify" \
  -H "Content-Type: application/json" \
  -d "{\"branchCode\":\"RYD-01\",\"mobile\":\"+966501112233\",\"purpose\":\"login\",\"code\":\"123456\",\"platform\":\"ios\"}"
```

---

## 5. Forgot / reset password

```bash
curl -s -X POST "$BASE/v1/customer/auth/forgot-password" \
  -H "Content-Type: application/json" \
  -d "{\"branchCode\":\"RYD-01\",\"mobile\":\"+966501112233\"}"

curl -s -X POST "$BASE/v1/customer/auth/otp/verify" \
  -H "Content-Type: application/json" \
  -d "{\"branchCode\":\"RYD-01\",\"mobile\":\"+966501112233\",\"purpose\":\"reset_password\",\"code\":\"123456\"}"

curl -s -X POST "$BASE/v1/customer/auth/reset-password" \
  -H "Content-Type: application/json" \
  -d "{\"resetToken\":\"RESET_TOKEN_HERE\",\"newPassword\":\"newSecret123\"}"
```

---

## 6. Me / update profile

```bash
export TOKEN=ACCESS_TOKEN_HERE

curl -s "$BASE/v1/customer/auth/me" \
  -H "Authorization: Bearer $TOKEN"

curl -s -X PATCH "$BASE/v1/customer/auth/me" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"firstName\":\"Fahad\",\"preferredLanguage\":\"ar\"}"
```

---

## 7. Change password

```bash
curl -s -X POST "$BASE/v1/customer/auth/change-password" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"currentPassword\":\"secret123\",\"newPassword\":\"newerSecret123\"}"
```

---

## 8. Refresh

```bash
curl -s -X POST "$BASE/v1/customer/auth/refresh" \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"REFRESH_TOKEN_HERE\"}"
```

---

## 9. Logout

```bash
curl -s -X POST "$BASE/v1/customer/auth/logout" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"REFRESH_TOKEN_HERE\"}"
```
