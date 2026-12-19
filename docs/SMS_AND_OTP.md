# SMS & OTP — local testing vs MSG91 production

**Related:** [`API_CONTRACT.md`](./API_CONTRACT.md) (request/response shapes) · [`AUTH.md`](./AUTH.md) (auth flows, Postgres)

This document is the full picture for **how OTP and SMS work** in Gitabhyas: which HTTP APIs run in each mode, what Redis stores, and what MSG91 does on the wire.

---

## 1. Two OTP modes (one UI)

The React OTP screen is always the same layout (shield, masked phone, 6 boxes, Verify, Resend SMS). Only the **implementation behind it** changes.

| | **Local / test** | **MSG91 production** |
|---|------------------|----------------------|
| **Frontend flag** | `VITE_MSG91_OTP_ENABLED=false` | `VITE_MSG91_OTP_ENABLED=true` |
| **Backend flag** | `MSG91_OTP_ENABLED=false` | `MSG91_OTP_ENABLED=true` |
| **React component** | `LocalOtpStep` | `Msg91OtpStep` |
| **Who sends the SMS** | Your API (`send_otp_sms` → dry-run or legacy vendor) | **MSG91 widget** in the browser |
| **Who checks the 6-digit code** | Your API + **Redis** | **MSG91 widget** → then your API trusts MSG91 token |
| **Primary verify API** | `POST /auth/verify-otp` | `POST /auth/verify-widget-otp` |

**Rule:** Set **both** flags the same way in dev vs prod. Mismatch (e.g. frontend MSG91 on, backend off) breaks verification.

---

## 2. Environment variables

### 2.1 Local testing (recommended default)

**Frontend (`frontend/.env`):**

```env
VITE_API_URL=http://localhost:8000
VITE_MSG91_OTP_ENABLED=false
```

Widget ID and `tokenAuth` are **not required**.

**Backend (`backend/.env`):**

```env
DATABASE_URL=...
REDIS_URL=redis://localhost:6379/0
JWT_SECRET=...
OTP_HMAC_PEPPER=...
MSG91_OTP_ENABLED=false
SMS_DRY_RUN=true
OTP_RESEND_COOLDOWN_SECONDS=10
```

| Variable | Role in local mode |
|----------|-------------------|
| `REDIS_URL` | **Required** — OTP hashes, setup tokens, rate limits |
| `SMS_DRY_RUN=true` | **No real SMS** — OTP printed in API process logs/stderr |
| `MSG91_OTP_ENABLED=false` | Blocks `verify-widget-otp` |
| `MSG91_AUTHKEY` | **Not required** for local OTP UI |
| `OTP_RESEND_COOLDOWN_SECONDS` | Redis cooldown after each `send-otp` (default **10**, matches MSG91-style UI) |

### 2.2 MSG91 production (widget)

**Frontend:**

```env
VITE_MSG91_OTP_ENABLED=true
VITE_MSG91_WIDGET_ID=<from MSG91 dashboard>
VITE_MSG91_TOKEN_AUTH=<from MSG91 OTP › Tokens>
# optional: VITE_MSG91_DEBUG=false
```

**Backend:**

```env
MSG91_OTP_ENABLED=true
MSG91_AUTHKEY=<account authkey, server only>
DATABASE_URL=...
REDIS_URL=...
JWT_SECRET=...
OTP_HMAC_PEPPER=...
```

| Variable | Role in production widget mode |
|----------|--------------------------------|
| `MSG91_AUTHKEY` | **Required** — `POST https://control.msg91.com/api/v5/widget/verifyAccessToken`. The API **refuses to start** if this is empty while `MSG91_OTP_ENABLED=true`. |
| `SMS_DRY_RUN` | Irrelevant for widget send path (MSG91 sends SMS, not your `send_otp_sms`) |

`GET /health` reports `"otp": "msg91"` when the widget path is on, `"otp": "local"` otherwise. Keep the frontend flag aligned: `VITE_MSG91_OTP_ENABLED=true` plus `VITE_MSG91_WIDGET_ID` and `VITE_MSG91_TOKEN_AUTH`. Local `.env` can stay on `false` / `SMS_DRY_RUN=true`; set the production values on the host (Render), not by committing secrets.
| `MSG91_TEMPLATE_ID` | **Not used** for widget path (only for legacy API below) |

### 2.3 Optional: legacy “API sends SMS” (not the widget)

If you call **`POST /auth/send-otp`** with real SMS (uncommon when using the widget in prod):

```env
MSG91_OTP_ENABLED=false   # or true; send-otp still works if called
SMS_DRY_RUN=false
SMS_PROVIDER=msg91
MSG91_AUTHKEY=...
MSG91_TEMPLATE_ID=...     # DLT-approved template
MSG91_MODE=otp            # or flow
MSG91_FLOW_OTP_VAR=otp    # if MSG91_MODE=flow
```

Twilio: `SMS_PROVIDER=twilio` + `TWILIO_*` (see `backend/.env.example`).

---

## 3. HTTP APIs — complete list

Base URL: `VITE_API_URL` (e.g. `http://localhost:8000`). All paths below are under `/auth` unless noted.

### 3.1 APIs used in **every** mode (local + MSG91)

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/health` | None | Liveness |
| `POST` | `/auth/status` | None | `needs_signup` \| `needs_onboarding` \| `needs_login` |
| `POST` | `/auth/complete-onboarding` | None (`setup_token`) | Profile + password → JWT |
| `POST` | `/auth/reset-password` | None (`setup_token`) | New password; revokes all sessions |
| `POST` | `/auth/login` | None | Phone + password → JWT |
| `POST` | `/auth/refresh` | Cookie or body refresh token | New access token |
| `GET` | `/auth/session` | Bearer access | Session still valid (multi-device kick) |
| `POST` | `/auth/logout` | Refresh | Revoke session |
| `GET` | `/api/me` | Bearer access | User + entitlements (if implemented) |

**Redis in these flows:**

- **Login:** `rl:login:phone:*`, `rl:login:ip:*` on failures; cleared on success.
- **Onboarding / reset:** consumes `setup:{uuid}` from Redis (issued after OTP verify).
- **Sessions:** Postgres `user_sessions`, not Redis.

### 3.2 APIs used only in **local** mode (`VITE_MSG91_OTP_ENABLED=false`)

| Method | Path | Called by | Purpose |
|--------|------|-----------|---------|
| `POST` | `/auth/send-otp` | `LocalOtpStep` (auto + Resend SMS) | Generate 6-digit code, store hash in Redis, trigger SMS/dry-run |
| `POST` | `/auth/verify-otp` | `LocalOtpStep` Verify | Check code in Redis → `setup_token` |

**Not used by the local UI:**

| Method | Path | Why |
|--------|------|-----|
| `POST` | `/auth/verify-widget-otp` | Returns **401** when `MSG91_OTP_ENABLED=false` |

### 3.3 APIs used only in **MSG91** mode (`VITE_MSG91_OTP_ENABLED=true`)

| Method | Path | Called by | Purpose |
|--------|------|-----------|---------|
| `POST` | `/auth/verify-widget-otp` | `Msg91OtpStep` after widget `verifyOtp` | MSG91 `verifyAccessToken` → `setup_token` |

**Not used by the MSG91 UI (normal user flow):**

| Method | Path | Why |
|--------|------|-----|
| `POST` | `/auth/send-otp` | Widget calls MSG91 `sendOtp` / `retryOtp` in the browser |
| `POST` | `/auth/verify-otp` | Widget validates digits; server never sees the 6-digit code |

You can still call `send-otp` / `verify-otp` manually (curl, Postman) in production for debugging; they are not part of the shipped OTP screen when the flag is on.

---

## 4. Request / response details (OTP-related)

### `POST /auth/send-otp` (local UI)

**Body:**

```json
{ "phone": "+919876543210", "purpose": "signup" }
```

`purpose`: `signup` | `reset`.

**Success 200:**

```json
{ "ok": true, "expires_in": 300, "resend_after": 10 }
```

- `expires_in`: OTP validity in Redis (`otp_ttl_seconds`, default **300** = 5 min).
- `resend_after`: Redis send cooldown seconds (`OTP_RESEND_COOLDOWN_SECONDS` when `MSG91_OTP_ENABLED=false`, else **60**).

**Errors:** `429` rate limit · `409` signup when account already has password · `404` reset with no verified user · `503` SMS vendor failure when `SMS_DRY_RUN=false` and send fails.

**Business rules before send:**

- `signup`: fail if user exists and `password_set_at` is set.
- `reset`: fail if no user or phone not verified.

### `POST /auth/verify-otp` (local UI)

**Body:**

```json
{ "phone": "+919876543210", "purpose": "signup", "code": "123456" }
```

**Success 200:**

```json
{
  "ok": true,
  "setup_token": "<uuid>",
  "user_id": "<uuid>"
}
```

Side effects: create user if needed, mark phone verified, ensure FREE subscription, **delete OTP from Redis**, create `setup:{token}` in Redis (~10 min).

**Errors:** `400` invalid/expired OTP (after 5 wrong guesses OTP key is deleted).

### `POST /auth/verify-widget-otp` (MSG91 UI)

**Requires:** `MSG91_OTP_ENABLED=true` and `MSG91_AUTHKEY`.

**Body:**

```json
{
  "phone": "+919876543210",
  "purpose": "signup",
  "access_token": "<JWT from MSG91 widget verifyOtp callback>"
}
```

**Success 200:** Same shape as `verify-otp`.

**Server steps:**

1. `POST https://control.msg91.com/api/v5/widget/verifyAccessToken` with `authkey` + `access-token`.
2. On MSG91 `type: success` → same `_finalize_phone_verification` as legacy verify (Postgres + `setup_token` in Redis).
3. **No** Redis OTP key is read or written for the 6-digit code.

**Errors:**

- `401` — widget disabled on server, bad/missing token, MSG91 reject, missing `MSG91_AUTHKEY`
- `400` / `404` / `409` — same phone/purpose rules as other auth routes where applicable

---

## 5. Redis — keys, TTL, which mode touches them

Prefix: `gitabhyas:` (Valkey/Redis at `REDIS_URL`).

| Key pattern | TTL | Local OTP | MSG91 widget OTP |
|-------------|-----|-----------|------------------|
| `otp:{purpose}:{phoneDigits}` | `otp_ttl_seconds` (300) | **Write** on send, **read/delete** on verify | **Not used** |
| `otp_attempts:{purpose}:{phoneDigits}` | 900 s | Wrong verify attempts (max 5) | **Not used** |
| `cooldown:send_otp:{phoneDigits}` | `resend_after` (10 local / 60 if legacy send while MSG91 flag on) | **Set** on each send | **Not used** by UI |
| `rl:send_otp:phone:{phoneDigits}` | 1 h | Max **5** sends/hour/phone | Only if something calls `send-otp` |
| `rl:send_otp:ip:{ip}` | 1 h | Max **20** sends/hour/IP | Same |
| `setup:{uuid}` | `setup_token_ttl_seconds` (600) | After `verify-otp` | After `verify-widget-otp` |
| `rl:login:phone:{phoneDigits}` | 15 min | Failed logins (max 10) | Same |
| `rl:login:ip:{ip}` | 15 min | Failed logins (max 30) | Same |

`phoneDigits` = digits only (e.g. `919876543210`). OTP value stored as **HMAC hash** (`OTP_HMAC_PEPPER`), never plaintext in Redis.

**Inspect locally:**

```bash
docker compose exec valkey valkey-cli
KEYS gitabhyas:*
TTL gitabhyas:otp:signup:919876543210
```

---

## 6. SMS delivery — three code paths

### Path A — Local UI + dry run (default dev)

```
LocalOtpStep → POST /auth/send-otp
  → generate_otp_code() (6 digits)
  → redis.store_otp(hash)
  → send_otp_sms() with SMS_DRY_RUN=true
       → logger.info + stderr banner with plaintext OTP
  → NO HTTP call to MSG91/Twilio
```

**Where to read the OTP:** backend terminal / Docker logs:

```text
>>> DEV OTP (signup) for +919876543210: 123456 (expires in 300s) <<<
```

### Path B — Local UI + real SMS (legacy vendor)

Same as Path A, but `SMS_DRY_RUN=false` and vendor env set.

**MSG91 HTTP (server-side):**

| `MSG91_MODE` | URL | Notes |
|--------------|-----|--------|
| `otp` | `POST https://control.msg91.com/api/v5/otp` | Query/body includes `template_id`, mobile, `otp=` your code |
| `flow` | `POST https://control.msg91.com/api/v5/flow` | Template variable `MSG91_FLOW_OTP_VAR` |

Failure → `SmsDeliveryError` → API **503**, OTP remains in Redis until TTL.

### Path C — MSG91 widget (production UI)

```
Msg91OtpStep loads otp-provider.js (verify.msg91.com / verify.phone91.com)
  → sendOtp(identifier)     — MSG91 sends SMS (billing/DLT on MSG91 account)
  → verifyOtp(6 digits)    — MSG91 validates; returns access token in callback
  → POST /auth/verify-widget-otp
       → MSG91 verifyAccessToken (server)
       → setup_token in Redis + Postgres updates
```

**Your backend `send_otp_sms` is not called** during normal register/reset OTP on this path.

**MSG91 HTTP (production widget):**

| Step | Who | Endpoint / action |
|------|-----|-------------------|
| Send / resend | Browser widget | MSG91 `sendOtp`, `retryOtp` (channel `11` = SMS in our app) |
| Verify digit | Browser widget | MSG91 `verifyOtp` |
| Trust token | Gitabhyas API | `POST .../widget/verifyAccessToken` |

**Resend timing / limits:**

| Layer | Behavior |
|-------|----------|
| MSG91 dashboard | OTP length 6, SMS only, resend delay (~10s), max resends (~2), expiry (~15 min) |
| `Msg91OtpStep` | Resend button cooldown from `getWidgetData()` or **10s** fallback; SMS channel **11** only |
| Redis | No OTP storage; no send cooldown for widget flow |

---

## 7. End-to-end sequences

### 7.1 Register — local

```mermaid
sequenceDiagram
  participant UI as LocalOtpStep
  participant API as Gitabhyas API
  participant R as Redis
  participant Log as API logs

  UI->>API: POST /auth/status
  API-->>UI: needs_signup
  UI->>API: POST /auth/send-otp signup
  API->>R: otp hash + cooldown
  API->>Log: SMS_DRY_RUN code
  UI->>API: POST /auth/verify-otp code
  API->>R: verify + setup token
  UI->>API: POST /auth/complete-onboarding
```

### 7.2 Register — MSG91

```mermaid
sequenceDiagram
  participant UI as Msg91OtpStep
  participant W as MSG91 widget
  participant API as Gitabhyas API
  participant M as MSG91 verifyAccessToken
  participant R as Redis

  UI->>W: sendOtp(phone)
  W-->>UI: SMS sent
  UI->>W: verifyOtp(6 digits)
  W-->>UI: access_token
  UI->>API: POST /auth/verify-widget-otp
  API->>M: verify token
  M-->>API: success
  API->>R: setup token only
  UI->>API: POST /auth/complete-onboarding
```

---

## 8. Frontend mapping

| File | Role |
|------|------|
| `features/auth/OtpStep.tsx` | Switches on `VITE_MSG91_OTP_ENABLED` |
| `features/auth/LocalOtpStep.tsx` | `/auth/send-otp`, `/auth/verify-otp` |
| `features/auth/Msg91OtpStep.tsx` | Widget + `/auth/verify-widget-otp` |
| `features/auth/OtpStepPanel.tsx` | Shared UI |
| `features/auth/AuthFlow.tsx` | Phone → `OtpStep` → onboarding / login / reset |
| `features/auth/msg91/*` | Script load, init, captcha helpers |

---

## 9. Testing checklists

### Local OTP

1. `docker compose up -d` (Valkey), backend + frontend running.
2. `VITE_MSG91_OTP_ENABLED=false`, `MSG91_OTP_ENABLED=false`, `SMS_DRY_RUN=true`.
3. Register flow → read OTP from backend log → enter 6 digits.
4. `valkey-cli` → confirm `gitabhyas:otp:...` exists until verify, then `gitabhyas:setup:...`.
5. Resend SMS → wait 10s; max 3 sends in UI (1 + 2 resends).
6. `verify-widget-otp` with curl → expect disabled error.

### MSG91 OTP

1. MSG91 widget: 6-digit, SMS only, captcha per your choice.
2. `VITE_MSG91_OTP_ENABLED=true` + widget ID + tokenAuth.
3. `MSG91_OTP_ENABLED=true` + `MSG91_AUTHKEY`.
4. Complete flow on a number allowed by your MSG91 plan (trial whitelist).
5. Confirm **no** `gitabhyas:otp:*` keys during widget flow; **yes** `gitabhyas:setup:*` after verify.
6. Browser console: `[Gitabhyas MSG91]` when debug on.

---

## 10. Security notes

- Never commit `.env` with real `MSG91_AUTHKEY` or `JWT_SECRET`.
- Widget `tokenAuth` is public in the browser; security is **server** `verifyAccessToken` + your `MSG91_AUTHKEY`.
- Production: keep `MSG91_OTP_ENABLED` and `VITE_MSG91_OTP_ENABLED` aligned.
- OTP plaintext only appears in logs when `SMS_DRY_RUN=true` (disable in shared/staging if sending real SMS with dry-run off).

---

## 11. Quick reference table

| Concern | Local | MSG91 production |
|---------|-------|------------------|
| Send OTP API | `POST /auth/send-otp` | MSG91 widget (not your API) |
| Verify API | `POST /auth/verify-otp` | `POST /auth/verify-widget-otp` |
| Redis OTP key | Yes | No |
| Redis setup token | Yes | Yes |
| SMS cost | None (dry run) | MSG91 account |
| Backend MSG91 HTTP | None (default) | `verifyAccessToken` only |
| Captcha | No | If enabled in MSG91 widget |