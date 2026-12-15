# Gitabhyas — Work split & dependencies

**Hub:** [ORCHESTRATION.md](./ORCHESTRATION.md) · **Checklist:** [ORCHESTRATION_STATUS.md](./ORCHESTRATION_STATUS.md)

This doc answers: **what can two backend devs do in parallel**, **which branch**, and **which files not to touch**.

---

## Roles (backend-focused)

| Person A (default) | Person B (default) |
|--------------------|--------------------|
| OTP, Redis, SMS adapter wiring | JWT, passwords, sessions |
| `GET /api/me`, entitlements | Profile PATCH, trial start |
| Cashfree **webhook** | Cashfree **checkout** |
| Confusion API + import | OTel, rate limits, deploy hardening |

**Frontend:** Either person or a third owner — wire `frontend/src/api/` when `API_CONTRACT.md` lands. **Client-only drill** does not need API.

Rename A/B in [ORCHESTRATION.md](./ORCHESTRATION.md) §1; **do not swap 🔒 files** without agreement.

---

## Dependency graph

```mermaid
flowchart TB
  V1[V1 Schema + seeds]
  W1A[Wave1 A: OTP Redis]
  W1B[Wave1 B: Sessions JWT]
  W2A[Wave2 A: GET /api/me]
  W2B[Wave2 B: trial + profile]
  W2S[Wave2 B: SMS optional parallel]
  W3A[Wave3 A: webhook]
  W3B[Wave3 B: checkout]
  W4A[Wave4 A: confusion API]
  W4B[Wave4 B: OTel limits]

  V1 --> W1A
  V1 --> W1B
  W1A --> W2A
  W1B --> W2A
  W2A --> W2B
  W1A --> W2S
  W2A --> W3A
  W2A --> W3B
  W3A --> W3B
  W2A --> W4A
  W1B --> W4B
  W2A --> W4B
```

**Safe parallel pairs**

| Track 1 | Track 2 | Shared conflict risk |
|---------|---------|----------------------|
| `feature/auth-otp-redis` | `feature/auth-sessions` | Low (different route files) |
| `feature/api-me-entitlements` | `feature/auth-sms` | Low |
| `feature/billing-cashfree-webhook` | `feature/billing-cashfree-checkout` | Medium (`billing_service.py` — split functions by owner) |
| `feature/confusion-api` | `feature/telemetry-and-hardening` | Low |

**Sequential (not parallel)**

- Trial/profile **after** `entitlement_service` + `get_current_user`
- Frontend feature gates **after** `GET /api/me`
- E2E pay **after** webhook **and** checkout merged

---

## Wave 1 — Branch & file locks

### Person A — `feature/auth-otp-redis`

| Item | Path |
|------|------|
| 🔒 Redis | `backend/app/adapters/redis.py` |
| 🔒 SMS | `backend/app/adapters/sms.py` |
| 🔒 Routes | `backend/app/api/routes/auth_otp.py` |
| 🔒 Service | `backend/app/services/auth_service.py` |
| 🔒 Repos | `backend/app/repositories/user_repo.py` (create/lookup by phone), `subscription_repo.py` (create FREE) |
| 🔒 Schemas | `backend/app/schemas/auth.py` (OTP request/response) |
| 👀 | `auth_sessions.py`, `core/security.py` |

### Person B — `feature/auth-sessions`

| Item | Path |
|------|------|
| 🔒 Security | `backend/app/core/security.py` |
| 🔒 Routes | `backend/app/api/routes/auth_sessions.py` |
| 🔒 Service | `backend/app/services/session_service.py` |
| 🔒 Repos | `backend/app/repositories/session_repo.py`, `user_repo.py` (password hash only) |
| 🔒 Schemas | `backend/app/schemas/auth.py` (token shapes — coordinate or split `auth_session.py`) |
| 👀 | `auth_otp.py`, `adapters/redis.py` |

**Integration test (both):** `send-otp` → `verify-otp` → `set-password` → `login`.

---

## Wave 2 — Branch & file locks

### Person A — `feature/api-me-entitlements`

| Item | Path |
|------|------|
| 🔒 | `backend/app/services/entitlement_service.py` |
| 🔒 | `backend/app/services/me_service.py` (GET path) |
| 🔒 | `backend/app/api/routes/me.py` (`GET /api/me` only) |
| 🔒 | `backend/app/api/deps.py` (`get_current_user`, `get_db` usage) |
| 🔒 | `backend/app/schemas/me.py` |

### Person B — `feature/profile-trial-api` (after A merged)

| Item | Path |
|------|------|
| 🔒 | `backend/app/services/trial_service.py` |
| 🔒 | `backend/app/api/routes/trial.py` |
| 🔒 | `backend/app/api/routes/me.py` (`PATCH` only — one PR owner for `me.py` or split `me_profile.py` if conflicts) |
| 👀 | `entitlement_service.py` (read-only) |

### Person B — `feature/auth-sms` (parallel with A)

| Item | Path |
|------|------|
| 🔒 | Extend `adapters/sms.py` (real send) |
| 👀 | `auth_otp.py` (call site only — PR review) |

---

## Wave 3 — Billing

### Person A — `feature/billing-cashfree-webhook`

| 🔒 | `billing_webhook.py`, `adapters/cashfree.py` (verify), webhook handlers in `billing_service.py` |

### Person B — `feature/billing-cashfree-checkout`

| 🔒 | `billing_checkout.py`, checkout handlers in `billing_service.py` |

**Rule:** Do not edit partner’s route file. For `billing_service.py`, add **named functions** in separate sections or split `billing_webhook_service.py` / `billing_checkout_service.py` if conflicts repeat.

---

## Wave 4 — Confusion vs hardening

### Person A — `feature/confusion-api`

| 🔒 | `confusion.py` routes, `confusion_service.py`, `show_window.py`, `confusion_repo.py`, `tools/confusion_import/` |

### Person B — `feature/telemetry-and-hardening`

| 🔒 | `telemetry/otel.py`, middleware, rate limit deps, CORS in `main.py` |

---

## Frontend ownership (suggested)

| Feature branch | Path |
|----------------|------|
| `feature/ui-auth` | `frontend/src/features/auth/`, `frontend/src/api/auth.ts` |
| `feature/ui-account` | profile, trial, hooks `useMe` |
| `feature/ui-plans` | `frontend/src/features/plans/` |
| `feature/ui-confusion` | `frontend/src/features/confusion/` |

**Never:** `frontend/public/confusion.json`.

---

## Schema / migrations

| Rule |
|------|
| Only **one** open PR touching `backend/alembic/versions/` at a time |
| Default owner: Person A (or whoever did V1) |
| Other person: review only |

---

## API contract discipline

| When | Action |
|------|--------|
| New route | Add request/response JSON to `docs/API_CONTRACT.md` |
| Before frontend gates | Paste sample `GET /api/me` for FREE and trial |
| Auth | Document headers: `Authorization`, optional `X-Device-Id` |

---

## Suggested branch queue (next 8)

1. `feature/auth-otp-redis` (A) ∥ `feature/auth-sessions` (B)  
2. `feature/api-me-entitlements` (A) ∥ `feature/auth-sms` (B)  
3. `feature/profile-trial-api` (B)  
4. `feature/billing-cashfree-webhook` (A) ∥ `feature/billing-cashfree-checkout` (B)  
5. `feature/confusion-api` (A) ∥ `feature/telemetry-and-hardening` (B)  
6. `feature/ui-*` as APIs land (frontend)  

---

*End of ORCHESTRATION_WORK_SPLIT.md*