# Gitabhyas — Auth (implementation guide)

**API shapes:** [`API_CONTRACT.md`](./API_CONTRACT.md) · **SMS/OTP deep dive:** [`SMS_AND_OTP.md`](./SMS_AND_OTP.md) · **Stack:** Postgres + Redis + JWT

This doc explains **what we built**, **local vs production OTP**, **`.env` in plain language**, and **where data lives**.

---

## 1. Overview

| Layer | Role |
|-------|------|
| **Postgres** | Users, passwords, profiles (`metadata`), sessions, FREE subscription |
| **Redis** | Local OTP hashes (5 min), setup tickets after any OTP success (10 min), rate limits |
| **SMS / OTP** | See **§2** — local = your API + logs; production = MSG91 widget + one server check |

**Rules:**

- The **6-digit OTP** is never stored in Postgres.
- Confirm password is validated only on the server, never stored.
- **One device:** login revokes other sessions; the app polls **`GET /auth/session`** (~45s + focus) so old tabs log out.
- Password reset revokes **all** sessions.

---

## 2. What we implemented — local vs production

Same **OTP screen** in the app (6 boxes, Verify, Resend SMS). Two backends behind one switch.

| | **Local testing** | **Production (MSG91)** |
|---|-------------------|-------------------------|
| **Turn on with** | `VITE_MSG91_OTP_ENABLED=false` + `MSG91_OTP_ENABLED=false` | Both set to `true` |
| **React** | `LocalOtpStep` | `Msg91OtpStep` (+ MSG91 script in browser) |
| **Who creates the 6-digit OTP?** | **Gitabhyas API** (`generate_otp_code`) | **MSG91** (widget) |
| **How does the user get the SMS?** | Not really — `SMS_DRY_RUN=true` prints code in **API terminal** | **MSG91** sends real SMS |
| **Who checks the 6 digits?** | **Gitabhyas API** compares to **Redis** hash | **MSG91 widget** in the browser |
| **Gitabhyas API after digits OK** | `POST /auth/verify-otp` | `POST /auth/verify-widget-otp` (MSG91 **access token**, not the digits) |
| **Redis stores OTP hash?** | **Yes** | **No** |
| **Redis `setup_token` after success?** | **Yes** | **Yes** |

Keep **frontend and backend flags aligned**. If the frontend uses MSG91 but the backend has `MSG91_OTP_ENABLED=false`, verify will fail.

---

## 3. Environment variables (simple terms)

### 3.1 Frontend (`frontend/.env`)

| Variable | What it does |
|----------|----------------|
| `VITE_API_URL` | Base URL of your API (e.g. `http://localhost:8000`). |
| `VITE_MSG91_OTP_ENABLED` | **`false`** = local OTP (API + Redis). **`true`** = real MSG91 widget in production. |
| `VITE_MSG91_WIDGET_ID` | MSG91 widget ID from dashboard. **Only when** `VITE_MSG91_OTP_ENABLED=true`. |
| `VITE_MSG91_TOKEN_AUTH` | MSG91 “token auth” from OTP › Tokens. Public in the browser; **only when** MSG91 mode on. |
| `VITE_MSG91_DEBUG` | Extra `[Gitabhyas MSG91]` logs in browser console (`false` to quiet). |
| `VITE_SKIP_AUTH` | Optional: skip login and open drill (dev only). |

### 3.2 Backend (`backend/.env`) — always needed for auth

| Variable | What it does |
|----------|----------------|
| `DATABASE_URL` | Postgres (users, sessions, subscriptions). |
| `REDIS_URL` | Valkey/Redis (OTP local mode, setup tokens, rate limits). |
| `JWT_SECRET` | Signs access/refresh JWTs. |
| `OTP_HMAC_PEPPER` | Secret used to **hash** OTPs in Redis (not reversible to digits). |

### 3.3 Backend — OTP mode

| Variable | What it does |
|----------|----------------|
| `MSG91_OTP_ENABLED` | **`false`** = reject `verify-widget-otp` (local path). **`true`** = allow MSG91 token verification in production. |
| `SMS_DRY_RUN` | **`true`** = do not call SMS vendors; print OTP in API logs (**local**). **`false`** = real SMS when using `send-otp` + vendor keys. |
| `OTP_RESEND_COOLDOWN_SECONDS` | Seconds before the same number can call `send-otp` again (default **10**, matches UI resend). |
| `MSG91_AUTHKEY` | MSG91 account auth key (**server only**). Used to call MSG91 `verifyAccessToken` when `MSG91_OTP_ENABLED=true`. |

### 3.4 Backend — only if you send SMS via API (not widget)

Used when something calls `POST /auth/send-otp` with `SMS_DRY_RUN=false` (legacy path, not the normal production UI):

| Variable | What it does |
|----------|----------------|
| `SMS_PROVIDER` | `msg91` or `twilio`. |
| `MSG91_TEMPLATE_ID` | Approved DLT template for MSG91 SendOTP/flow. |
| `MSG91_MODE` | `otp` or `flow` (how MSG91 API receives the code). |
| `MSG91_FLOW_OTP_VAR` | Template variable name if `MSG91_MODE=flow`. |
| `TWILIO_*` | Twilio credentials if `SMS_PROVIDER=twilio`. |

**Production widget path does not need `MSG91_TEMPLATE_ID`** for the register/reset screen — MSG91 handles SMS from the widget.

---

## 4. Production OTP — who does what (MSG91)

### 4.1 In plain steps

1. User enters phone → `POST /auth/status`.
2. App shows OTP screen → browser loads **MSG91 widget**.
3. **MSG91** generates the OTP, sends **SMS**, and checks the 6 digits when the user taps Verify.
4. Widget returns an **access token** (JWT) to the browser — **not** sent to Gitabhyas as the 6-digit code.
5. Browser calls **`POST /auth/verify-widget-otp`** with that token.
6. **Gitabhyas API** calls MSG91 **`verifyAccessToken`** using `MSG91_AUTHKEY`. If MSG91 says OK, API creates **`setup_token` in Redis** and updates Postgres (verified phone, user, FREE sub if new).
7. User completes profile/password with **`setup_token`**, then login as usual.

**Gitabhyas never sees or stores the 6-digit OTP in production widget mode.**

### 4.2 Production APIs and bodies (OTP + after)

**1) Where is this number in signup?**

```http
POST /auth/status
Content-Type: application/json
```

```json
{ "phone": "+919876543210" }
```

```json
{ "status": "needs_signup" }
```

(`needs_onboarding` | `needs_login` are also possible.)

**2) OTP screen** — no Gitabhyas “send OTP” call. MSG91 `sendOtp` runs in the browser.

**3) After user enters 6 digits — MSG91 widget verifies, then:**

```http
POST /auth/verify-widget-otp
Content-Type: application/json
```

```json
{
  "phone": "+919876543210",
  "purpose": "signup",
  "access_token": "<from MSG91 widget after verifyOtp succeeds>"
}
```

`purpose` for forgot password: `"reset"`.

**Response 200:**

```json
{
  "ok": true,
  "setup_token": "8f3c2e1e-9b4d-4e8a-b0c1-222233334444",
  "user_id": "7f3a2c1e-9b4d-4e8a-b0c1-222233334444"
}
```

**4) Finish registration:**

```http
POST /auth/complete-onboarding
Content-Type: application/json
```

```json
{
  "setup_token": "8f3c2e1e-9b4d-4e8a-b0c1-222233334444",
  "password": "securePass1",
  "confirm_password": "securePass1",
  "name": "Ravi",
  "dob": "1988-05-01",
  "state": "AP",
  "device_id": "stable-client-uuid"
}
```

**Response 200:** `access_token`, `refresh_token`, `ok: true`.

**5) Forgot password:** same `verify-widget-otp` with `"purpose": "reset"`, then:

```http
POST /auth/reset-password
```

```json
{
  "setup_token": "<from verify-widget-otp>",
  "password": "newSecure1",
  "confirm_password": "newSecure1"
}
```

Then `POST /auth/login` with phone + password.

**6) Daily login (no OTP):**

```http
POST /auth/login
```

```json
{
  "phone": "+919876543210",
  "password": "securePass1",
  "device_id": "stable-client-uuid"
}
```

### 4.3 Production `.env` checklist

```env
# frontend
VITE_MSG91_OTP_ENABLED=true
VITE_MSG91_WIDGET_ID=...
VITE_MSG91_TOKEN_AUTH=...

# backend
MSG91_OTP_ENABLED=true
MSG91_AUTHKEY=...
```

MSG91 dashboard: **6-digit OTP**, **SMS only**, resend rules as you prefer (app UI expects ~10s resend, 2 resends).

---

## 5. Local testing OTP — who does what

### 5.1 In plain steps

1. `POST /auth/status` (same as production).
2. **`POST /auth/send-otp`** — API generates 6 digits, stores **hash in Redis**, logs code if `SMS_DRY_RUN=true`.
3. User types code from **uvicorn terminal** → **`POST /auth/verify-otp`** — API checks Redis → **`setup_token`**.
4. Same `complete-onboarding` / `reset-password` / `login` as production.

### 5.2 Local APIs and bodies

**Send (app does this automatically on OTP screen):**

```http
POST /auth/send-otp
```

```json
{ "phone": "+919876543210", "purpose": "signup" }
```

```json
{ "ok": true, "expires_in": 300, "resend_after": 10 }
```

**Verify:**

```http
POST /auth/verify-otp
```

```json
{
  "phone": "+919876543210",
  "purpose": "signup",
  "code": "123456"
}
```

**Response 200:** same `setup_token` + `user_id` as widget path.

**Read OTP in dev:**

```text
>>> DEV OTP (signup) for +919876543210: 123456 (expires in 300s) <<<
```

(or `INFO gitabhyas.sms: SMS_DRY_RUN otp ...` in logs). **Not** in the HTTP response.

### 5.3 Local `.env` checklist

```env
# frontend
VITE_MSG91_OTP_ENABLED=false

# backend
MSG91_OTP_ENABLED=false
SMS_DRY_RUN=true
REDIS_URL=redis://localhost:6379/0
OTP_RESEND_COOLDOWN_SECONDS=10
```

`MSG91_AUTHKEY` not required for local OTP UI.

---

## 6. Redis keys (prefix `gitabhyas:`)

| Key pattern | TTL | Local OTP | MSG91 OTP |
|-------------|-----|-----------|-----------|
| `otp:{purpose}:{phoneDigits}` | 5 min | Yes | No |
| `otp_attempts:{purpose}:{phoneDigits}` | 15 min | Yes (max 5 wrong) | No |
| `cooldown:send_otp:{phoneDigits}` | 10 s (local) | On `send-otp` | No |
| `rl:send_otp:phone:{phoneDigits}` | 1 h | Max 5/hour | Only if `send-otp` called |
| `rl:send_otp:ip:{ip}` | 1 h | Max 20/hour | Same |
| `setup:{uuid}` | 10 min | After verify | After verify |
| `rl:login:phone:*` / `rl:login:ip:*` | 15 min | Failed logins | Same |

Phone in keys = digits only (`919876543210`); DB uses E.164 (`+91…`).

**Debug:**

```powershell
docker compose exec valkey valkey-cli KEYS "gitabhyas:*"
```

OTP value in Redis is a **hash** — you cannot read digits from Redis.

---

## 7. Postgres (auth-related)

### `users`

- `phone`, `phone_verified_at` — set on successful OTP verify (local or MSG91)  
- `password_hash`, `password_set_at` — onboarding or reset  
- `metadata` JSONB — `name`, `dob`, `state`

### `subscriptions`

- First successful verify → FREE subscription if none active.

### `user_sessions`

- `device_id`, `refresh_token_hash`, `revoked_at`, `expires_at`  
- Login / onboarding: one active session per user.

---

## 8. Other auth flows (same in local and production)

| Step | API |
|------|-----|
| Session still valid? | `GET /auth/session` (Bearer access) |
| Refresh tokens | `POST /auth/refresh` |
| Log out | `POST /auth/logout` |
| Current user | `GET /api/me` (Bearer access) |

---

## 9. Code layout

```text
backend/app/
  adapters/redis.py         # OTP (local), setup tokens, rate limits
  adapters/sms.py           # OTP generation + dry-run / vendor SMS
  adapters/msg91_widget.py  # verifyAccessToken (production)
  api/routes/auth_otp.py    # status, send-otp, verify-otp, verify-widget-otp
  api/routes/auth_sessions.py
frontend/src/features/auth/
  AuthFlow.tsx              # Phone → OtpStep → onboarding / login / reset
  OtpStep.tsx               # Picks LocalOtpStep vs Msg91OtpStep
  LocalOtpStep.tsx          # send-otp + verify-otp
  Msg91OtpStep.tsx          # MSG91 widget + verify-widget-otp
  OtpStepPanel.tsx          # Shared 6-box UI
  msg91/                    # Widget loader + config
```

---

## 10. Local development (quick start)

```powershell
cd backend
copy .env.example .env
# DATABASE_URL, REDIS_URL, JWT_SECRET, OTP_HMAC_PEPPER
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

```powershell
docker compose up -d   # Valkey at localhost:6379
```

Frontend: `VITE_API_URL`, `VITE_MSG91_OTP_ENABLED=false`.

---

## 11. Frontend session storage

- `sessionStorage`: `gitabhyas_access_token`, `gitabhyas_refresh_token`  
- httpOnly cookie `gitabhyas_refresh` on `/auth` when using `credentials: include`  
- On reload, refresh if access token missing  

**Log out** clears session and revokes refresh on the server.

---

## 12. MSG91 troubleshooting (production)

- **OTP only on your number:** trial whitelist, DLT/template, MSG91 OTP logs.  
- **Captcha:** optional in MSG91 widget settings; app waits before `sendOtp`.  
- **Resend:** limited by MSG91 (app uses SMS channel `11` only).  

More detail: [`SMS_AND_OTP.md`](./SMS_AND_OTP.md).

---

*End of AUTH.md*