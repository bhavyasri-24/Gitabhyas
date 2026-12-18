# Gitabhyas — Auth (implementation guide)

**API details:** [`API_CONTRACT.md`](./API_CONTRACT.md) · **Stack:** Postgres + Redis + JWT

This doc explains **what we built**, **where data lives**, and **what to do if the user drops off mid-signup**.

---

## 1. Overview

| Layer | Role |
|-------|------|
| **Postgres** | Users, passwords, profiles (`metadata`), sessions, FREE subscription |
| **Redis** | OTP (5 min), setup tickets (10 min), rate limits |
| **SMS** | Sends OTP; dev uses `SMS_DRY_RUN=true` (OTP in API logs) |

**Rules:**

- OTP never stored in Postgres.
- Confirm password is validated only on the server, never stored.
- **One device:** each login creates one `user_sessions` row and **revokes** all other active sessions for that user. Older browsers still had tokens in memory until the app calls **`GET /auth/session`** (on load, focus, every ~45s) — then they are sent back to login.
- Password reset revokes **all** sessions.

---

## 2. Redis keys (prefix `gitabhyas:`)

| Key pattern | TTL | Purpose |
|-------------|-----|---------|
| `otp:{purpose}:{phoneDigits}` | 5 min (`OTP_TTL`) | HMAC-hashed OTP (`purpose` = `signup` \| `reset`) |
| `otp_attempts:{purpose}:{phoneDigits}` | 15 min | Wrong guess counter (max 5) |
| `cooldown:send_otp:{phoneDigits}` | 60 s | Min gap between SMS sends |
| `rl:send_otp:phone:{phoneDigits}` | 1 h | Max 5 sends / hour / phone |
| `rl:send_otp:ip:{ip}` | 1 h | Max 20 sends / hour / IP |
| `setup:{uuid}` | 10 min | JSON `{"user_id","purpose"}` after OTP verify |
| `rl:login:phone:{phoneDigits}` | 15 min | Failed login counter (max 10) |
| `rl:login:ip:{ip}` | 15 min | Failed login counter (max 30) |

Phone in keys uses digits only (e.g. `919876543210`); Postgres stores E.164 (`+919876543210`).

---

## 3. Postgres (auth-related)

### `users`

- `phone`, `phone_verified_at` — set on successful OTP verify  
- `password_hash`, `password_set_at` — set on onboarding or reset  
- `metadata` JSONB — `name`, `dob`, `state` (onboarding)

### `subscriptions`

- On first successful verify, if user has no active **FREE** row → create `plan_id = FREE`, `status = active`.

### `user_sessions`

- `device_id`, `refresh_token_hash`, `revoked_at`, `expires_at`  
- Login / complete-onboarding: revoke others, insert new session.

---

## 4. Flows

### 4.1 Check where user left off

`POST /auth/status` with `{ "phone": "+91..." }`

| Response | Meaning | Next UI |
|----------|---------|---------|
| `needs_signup` | No verified user | Send OTP (`purpose: signup`) |
| `needs_onboarding` | Verified, no password | Send OTP (`signup`) → verify → complete onboarding |
| `needs_login` | Has password | Login screen |

### 4.2 Sign up / resume onboarding

1. `POST /auth/send-otp` — `{ "phone", "purpose": "signup" }`  
2. `POST /auth/verify-otp` — `{ "phone", "purpose", "code" }` → `setup_token`  
3. `POST /auth/complete-onboarding` — `setup_token`, profile, password, `device_id` → **access + refresh tokens**

If `setup_token` expires (user closed app), repeat steps 1–2 (same `user_id` in Postgres).

### 4.3 Daily login

`POST /auth/login` — phone, password, `device_id` → tokens; other devices kicked.

### 4.4 Refresh / logout

- `POST /auth/refresh` — body `refresh_token` or httpOnly cookie `gitabhyas_refresh`  
- `POST /auth/logout` — revokes session, clears cookie

### 4.5 Forgot password

1. `POST /auth/send-otp` — `{ "purpose": "reset" }`  
2. `POST /auth/verify-otp` — `purpose: reset` → `setup_token`  
3. `POST /auth/reset-password` — new password + `setup_token` (all sessions revoked)  
4. `POST /auth/login`

---

## 5. Code layout

```text
backend/app/
  adapters/redis.py      # OTP, setup tokens, rate limits
  adapters/sms.py        # OTP generation + SMS / dry-run log
  core/security.py       # bcrypt, JWT, OTP HMAC
  core/phone.py          # E.164 normalize
  repositories/          # user, session, subscription
  services/auth_service.py
  services/session_service.py
  api/routes/auth_otp.py
  api/routes/auth_sessions.py
```

---

## 6. Local development

```powershell
cd backend
copy .env.example .env
# Set DATABASE_URL, REDIS_URL, JWT_SECRET, OTP_HMAC_PEPPER
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

- Start **Redis** locally or use Upstash `REDIS_URL`.  
- With `SMS_DRY_RUN=true`, watch the console for `SMS_DRY_RUN otp` log lines containing the code.

### MSG91 OTP widget (recommended for production OTP)

1. **MSG91 dashboard:** Widget ID, create a **token** under OTP › Tokens (`tokenAuth`), approve template/captcha as needed.
2. **Frontend** (`frontend/.env`): `VITE_MSG91_WIDGET_ID`, `VITE_MSG91_TOKEN_AUTH` (not secret; safe in the browser).
3. **Backend** (`backend/.env`): `MSG91_AUTHKEY` (account authkey — server only).
4. Flow: React loads `otp-provider.js` → `sendOtp` / `verifyOtp` (custom UI) → client gets access JWT → `POST /auth/verify-widget-otp` → server calls `verifyAccessToken` → `setup_token` as with legacy verify.

When widget env vars are set, the app skips `send-otp` / Redis OTP for the UI path. Legacy Redis OTP remains available if widget env is unset.

**Captcha:** MSG91 enables captcha on most widgets (anti-abuse). It is not a separate SMS fee—you pay normal OTP/SMS delivery. For local testing, turn **captcha off** in MSG91 → OTP → your widget settings (MSG91 docs: recommended for desktop/dev). The app shows “Waiting for security check” until captcha passes, then calls `sendOtp`. Watch the browser console for `[Gitabhyas MSG91]` logs when `VITE_MSG91_DEBUG` is not `false`.

### Production SMS API (`SMS_DRY_RUN=false`, legacy)

Gitabhyas still **generates and verifies** the OTP in Redis; the vendor only **delivers** the digits.

| Env | Purpose |
|-----|---------|
| `SMS_PROVIDER` | `msg91` (default) or `twilio` |
| `MSG91_AUTH_KEY` | MSG91 dashboard auth key |
| `MSG91_TEMPLATE_ID` | Approved DLT / OTP template ID |
| `MSG91_MODE` | `otp` — SendOTP API with our `otp=` param; `flow` — `/api/v5/flow` + `MSG91_FLOW_OTP_VAR` |
| `TWILIO_*` | Use when `SMS_PROVIDER=twilio` |

Failures return **503** with a generic message; details are logged server-side (never include the OTP in logs when dry-run is off).

---

## 7. Frontend (wired)

**Env** (`frontend/.env`):

```env
VITE_API_URL=http://localhost:8000
# VITE_SKIP_AUTH=true   # optional: open drill without login
```

**Code:**

| Path | Role |
|------|------|
| `src/api/auth.ts` | Auth API calls |
| `src/api/http.ts` | `fetch` + `credentials: 'include'` |
| `src/features/auth/AuthFlow.tsx` | Phone → OTP → profile/password or login |
| `src/features/auth/AuthContext.tsx` | Session + logout |
| `src/lib/deviceId.ts` | Stable `device_id` |

With `VITE_API_URL` set, the app shows **AuthFlow** until login/onboarding succeeds, then **Drill**. **Log out** is in the drill app bar.

**Dev OTP:** With `SMS_DRY_RUN=true`, read the **6-digit code** in the **uvicorn terminal** (not the browser):

```text
INFO gitabhyas.sms: SMS_DRY_RUN otp purpose=signup phone=+91… code=123456
```

Restart API after changing logging. The OTP is **not** returned in the HTTP response.

**Inspect Redis (debug only):** OTP is stored **hashed** — you cannot read the digits from Redis.

```powershell
docker compose exec valkey valkey-cli KEYS "gitabhyas:*"
docker compose exec valkey valkey-cli TTL "gitabhyas:otp:signup:919876543210"
docker compose exec valkey valkey-cli GET "gitabhyas:otp:signup:919876543210"
```

Replace `919876543210` with your phone without `+`. `GET` shows a long hex string (HMAC), not the code. `TTL` shows seconds left (about 300 after send).

- Tokens: `sessionStorage` (`gitabhyas_access_token`, `gitabhyas_refresh_token`) + refresh cookie from API.  
- On reload, tries refresh if only refresh token is present.

---

*End of AUTH.md*