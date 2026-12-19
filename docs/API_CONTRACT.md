# Gitabhyas — API contract (live)

**Repo:** `gitabhyas` · **Base URL:** `http://localhost:8000` (local) · production: Render `gitabhyas-api`  
**Update this file** in the same PR as route changes. Frontend types should match Pydantic `schemas/`.

---

## Conventions

- JSON bodies unless noted.
- Authenticated routes: `Authorization: Bearer <access_token>` unless using cookie refresh (document cookie name when implemented).
- Optional header: `X-Device-Id` (stable client UUID; also send `device_id` in login/onboarding JSON).
- Refresh cookie: `gitabhyas_refresh` (httpOnly, path `/auth`) when using cookies with `credentials: true`.
- Errors: `{ "detail": "..." }` or validation error array (FastAPI default).

See also: [`AUTH.md`](./AUTH.md) for flows and Redis keys.

---

## Health

### `GET /health`

**Auth:** none

**Response 200:**

```json
{ "ok": true, "env": "local", "otp": "local" }
```

`env` is `local` or `production` (`APP_ENV`). Production boot also requires `DATABASE_URL`, `REDIS_URL`, long non-placeholder `JWT_SECRET` and `OTP_HMAC_PEPPER`, https-only `CORS_ORIGINS`, `AUTH_COOKIE_SECURE=true`, `CASHFREE_ENABLED=false`, `TRIAL_DURATION_MINUTES=0`, and `MSG91_OTP_ENABLED=true`.

`otp` is `local` (Redis `/auth/send-otp`) or `msg91` (widget + `POST /auth/verify-widget-otp`). The API process exits on startup if `MSG91_OTP_ENABLED=true` and `MSG91_AUTHKEY` is empty.

---

## Auth

### `POST /auth/status`

**Auth:** none — discover signup vs login.

**Body:**

```json
{ "phone": "+919876543210" }
```

**Response 200:**

```json
{ "status": "needs_signup" }
```

`status` is one of: `needs_signup` | `needs_onboarding` | `needs_login`.

---

### `POST /auth/send-otp`

**Body:**

```json
{ "phone": "+919876543210", "purpose": "signup" }
```

`purpose`: `signup` | `reset`.

**Response 200:**

```json
{ "ok": true, "expires_in": 300, "resend_after": 10 }
```

**Errors:** `429` rate limit · `409` account exists (signup when password already set) · `404` (reset, no verified user).

Used by **local OTP UI** when `VITE_MSG91_OTP_ENABLED=false`. See [`SMS_AND_OTP.md`](./SMS_AND_OTP.md). Dev: OTP logged when `SMS_DRY_RUN=true`. Real SMS: `SMS_DRY_RUN=false` + `SMS_PROVIDER`; send failure → **503**.

---

### `POST /auth/verify-widget-otp`

After MSG91 Login with OTP widget: client sends the widget **access token** (not the 6-digit OTP).

**Body:** `{ "phone": "+91…", "purpose": "signup" | "reset", "access_token": "<from widget verifyOtp>" }`

**Response 200:** Same as `verify-otp` (`setup_token`, `user_id`). Server calls MSG91 `verifyAccessToken` with `MSG91_AUTHKEY` first.

**Requires:** `MSG91_OTP_ENABLED=true` on server and `VITE_MSG91_OTP_ENABLED=true` on client. Details: [`SMS_AND_OTP.md`](./SMS_AND_OTP.md).

**Response 401:** Widget disabled, token invalid/expired, or MSG91 reject.

---

### `POST /auth/verify-otp`

**Body:**

```json
{ "phone": "+919876543210", "purpose": "signup", "code": "483920" }
```

**Response 200:**

```json
{
  "ok": true,
  "setup_token": "8f3c2e1e-9b4d-4e8a-b0c1-222233334444",
  "user_id": "7f3a2c1e-9b4d-4e8a-b0c1-222233334444"
}
```

Creates user + FREE subscription if new. Issues `setup_token` (Redis, ~10 min).

---

### `POST /auth/complete-onboarding`

**Auth:** none — requires `setup_token` from verify (`purpose` was signup).

**Body:**

```json
{
  "setup_token": "8f3c2e1e-9b4d-4e8a-b0c1-222233334444",
  "password": "securePass1",
  "confirm_password": "securePass1",
  "name": "Ravi",
  "dob": "1988-05-01",
  "state": "AP",
  "device_id": "client-uuid-stable-32chars-min"
}
```

**Response 200:**

```json
{
  "ok": true,
  "access_token": "<jwt>",
  "refresh_token": "<secret>",
  "token_type": "bearer"
}
```

Sets `users.password_hash`, merges `metadata` (`name`, `dob`, `state`). One active session (revokes others).

---

### `POST /auth/reset-password`

**Body:**

```json
{
  "setup_token": "<from verify-otp with purpose reset>",
  "password": "newSecure1",
  "confirm_password": "newSecure1"
}
```

**Response 200:** `{ "ok": true }` — revokes all sessions.

---

### `POST /auth/login`

**Body:**

```json
{
  "phone": "+919876543210",
  "password": "securePass1",
  "device_id": "client-uuid-stable-32chars-min"
}
```

**Response 200:** same shape as complete-onboarding tokens.

---

### `POST /auth/refresh`

**Body (optional if cookie set):**

```json
{ "refresh_token": "<secret>" }
```

**Response 200:** new `access_token`, same `refresh_token`.

---

### `GET /auth/session`

**Auth:** `Authorization: Bearer <access_token>`

**Response 200:** `{ "ok": true }` — session row exists and is not revoked.

**Response 401:** session revoked (logged in on another device) or token invalid.

---

### `POST /auth/logout`

**Body (optional):** `{ "refresh_token": "..." }` or cookie.

**Response 200:** `{ "ok": true }` — revokes session; clears refresh cookie.

---

## Account

### `GET /api/me`

**Auth:** `Authorization: Bearer <access_token>`

**Response 200** (example: verified FREE user, no trial):

```json
{
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "phone": "+919876543210",
  "display_locale": "te",
  "plan": { "id": "FREE", "name": "Free" },
  "max_chapter": 5,
  "features": [],
  "trial": { "active": false, "ends_at": null },
  "confusion_teaser_percent": 0,
  "profile": {
    "name": "Ada",
    "dob": "1990-01-15",
    "city": "Telangana",
    "language": "te"
  }
}
```

- **features:** plan feature ids (`ALL_CHAPTERS`, `UVACHA`, `NUMBERING`, `CONFUSION`) plus trial bundle when `trial.active` is true.
- **profile.city:** from `users.metadata.city`, or `metadata.state` from onboarding if city is unset.
- **profile.language:** `metadata.language` if set, else `display_locale`.

**Response 200** (example: **PRO** subscription, no trial):

```json
{
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "phone": "+919876543210",
  "display_locale": "te",
  "plan": { "id": "PRO", "name": "Pro" },
  "max_chapter": 18,
  "features": ["ALL_CHAPTERS", "UVACHA", "NUMBERING"],
  "trial": { "active": false, "ends_at": null },
  "confusion_teaser_percent": 15,
  "profile": {
    "name": "Ada",
    "dob": "1990-01-15",
    "city": "Telangana",
    "language": "te"
  }
}
```

**Response 200** (example: **FREE** plan with **active trial** — same clock for uvacha, numbering, confusion within chapters 1–5):

```json
{
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "phone": "+919876543210",
  "display_locale": "te",
  "plan": { "id": "FREE", "name": "Free" },
  "max_chapter": 5,
  "features": ["UVACHA", "NUMBERING", "CONFUSION"],
  "trial": { "active": true, "ends_at": "2026-03-24T12:00:00+00:00" },
  "confusion_teaser_percent": 0,
  "profile": {
    "name": null,
    "dob": null,
    "city": null,
    "language": "te"
  }
}
```

**Response 401:** missing/invalid token, revoked session, or user not found.

### `PATCH /api/me/profile`

**Auth:** `Authorization: Bearer <access_token>`

Partial update of the signed-in user’s profile. Only fields present in the JSON body are merged into `users.metadata`; omitted keys are left unchanged. Empty strings are stored as cleared/null-like values after trim.

**Body** (all fields optional):

```json
{
  "name": "Ada",
  "dob": "1990-01-15",
  "city": "Telangana",
  "language": "te"
}
```

| Field | Notes |
|-------|--------|
| `name` | max 120 chars |
| `dob` | ISO date string, max 32 chars |
| `city` | max 80 chars; also sets `metadata.state` to the same value (onboarding parity) |
| `language` | locale code (e.g. `te`); updates `metadata.language` and `users.display_locale` |

**Response 200:** same JSON shape as `GET /api/me` (entitlements unchanged except `profile` / `display_locale` reflect the update).

**Response 401:** missing/invalid token, revoked session, or user not found.

**Response 422:** validation error (field too long, invalid JSON body).

### `POST /api/trial/start`

**Auth:** Bearer token

**Body:** `{}`

**Response 200:** same shape as `GET /api/me` after trial is started (`trial.active: true`, `features` includes `UVACHA`, `NUMBERING`).

**Errors:** `409` `trial_already_used` (account already consumed its one trial); `409` `trial_already_active`.

**Clock:** `trial_ends_at = now + TRIAL_DAYS` (default 3). For local testing set `TRIAL_DURATION_MINUTES` on the API (e.g. `10`) — overrides days until unset or `0`.

---

## Billing

Requires `CASHFREE_ENABLED=true` and Cashfree credentials on the API. Plan upgrades are applied only after **webhook** or **GET Order** reconcile — not from the browser return URL alone.

### `POST /api/billing/checkout`

**Auth:** Bearer token

**Body:**

```json
{ "plan_id": "PRO" }
```

`plan_id` ∈ `CHAPTERS` | `PRO` | `CONFUSION`

**Response 200:**

```json
{
  "order_id": "gb_a1b2c3d4_0123456789ab",
  "checkout_url": "https://payments-test.cashfree.com/order/#ps_...",
  "expires_at": "2026-03-24T13:00:00+00:00",
  "plan_id": "PRO"
}
```

**Errors:** `409` same plan already active; `429` rate limit; `503` billing disabled.

### `GET /api/billing/orders/{order_id}`

**Auth:** Bearer token (owner only). Pull-reconciles with Cashfree when payment still `pending`.

**Response 200:**

```json
{
  "order_id": "gb_...",
  "status": "pending",
  "plan_id": "PRO",
  "amount_inr": 50,
  "paid_at": null
}
```

`status`: `pending` | `succeeded` | `failed` | `expired` | `needs_review`

### `POST /api/billing/webhook/cashfree`

**Auth:** none — HMAC via `x-webhook-signature` + `x-webhook-timestamp` on raw body.

**Response 200:** `{ "ok": true }` — Cashfree retries on non-2xx.

---

## Confusion

<!-- Filled in Phase 5 (V9/V10) -->

### `POST /api/confusion/next`

_TBD_

### `POST /api/confusion/show`

_TBD_

---

*End of API_CONTRACT.md — replace TBD sections as slices merge.*