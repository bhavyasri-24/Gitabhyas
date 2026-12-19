# Gitabhyas — Orchestration status (living checklist)

**Update this file in the same PR** when you complete a wave item.  
**Hub:** [ORCHESTRATION.md](./ORCHESTRATION.md)

**Last reviewed:** 2025-12-19

---

## Legend

- [x] Done  
- [ ] Not started / in progress  

---

## Infrastructure & docs

- [x] Monorepo `frontend/` + `backend/`
- [x] GitHub Actions CI (`ci.yml`)
- [x] `docs/` handoff, stack, folder structure
- [x] `docs/ORCHESTRATION*.md` (this orchestration set)
- [x] `docs/BILLING.md`, `docs/AUTH.md`, `API_CONTRACT` auth + me + billing sections
- [ ] `docker-compose` local Redis + Jaeger (optional — Valkey compose exists at repo root)
- [ ] Production Render services fully configured

---

## Wave 0 — Database (S0)

- [x] Supabase project created
- [x] `backend/.env` with `DATABASE_URL` (`postgresql+psycopg2://…`)
- [x] `uv run alembic upgrade head` succeeds
- [x] Tables visible in Supabase; seeds: `locales`, `features`, `plans`, `plan_features`
- [x] Payment billing indexes migration (`20251219_0002`)
- [ ] Teammate can run migrations on same DB (shared credentials)

---

## Wave 1 — Auth foundation (parallel)

### Person A — `feature/auth-otp-redis` (S1 + V3)

- [x] Upstash / local `REDIS_URL` in `.env`
- [x] `app/adapters/redis.py`
- [x] `app/adapters/sms.py` (stub + `SMS_DRY_RUN`)
- [x] `app/repositories/user_repo.py`, `subscription_repo.py`
- [x] `app/services/auth_service.py`
- [x] `app/api/routes/auth_otp.py`
- [x] `POST /auth/send-otp`, `POST /auth/verify-otp` (+ status, onboarding paths)
- [x] New user → `subscriptions.plan_id = FREE`
- [x] `API_CONTRACT.md` auth section (OTP)

### Person B — `feature/auth-sessions` (V4 backend)

- [x] `app/core/security.py` (password hash, JWT)
- [x] `app/repositories/session_repo.py`
- [x] `app/services/session_service.py`
- [x] `app/api/routes/auth_sessions.py`
- [x] Onboarding password, `/login`, `/refresh`, `/logout`, `/session`
- [x] One device: revoke other sessions on login
- [x] `API_CONTRACT.md` auth section (tokens)
- [x] Frontend auth flow when `VITE_API_URL` set

### Together after merge

- [ ] OTP → set password → login tested (two browsers = kick) — manual QA checklist

---

## Wave 2 — Account (S2 + V5 + V6)

### Person A — `feature/api-me-entitlements`

- [x] `app/services/entitlement_service.py`
- [x] `app/services/me_service.py` (read)
- [x] `app/api/routes/me.py` — `GET /api/me`
- [x] `app/api/deps.py` — `get_current_user_id`
- [x] `app/schemas/me.py`
- [x] `API_CONTRACT.md` — sample FREE / PRO / trial `/me` JSON

### Person B — `feature/auth-sms` (can parallel A)

- [ ] SMS vendor wired; both phones receive OTP
- [ ] `SMS_DRY_RUN=false` path tested

### Person B — `feature/profile-trial-api` (after A merged)

- [ ] `app/services/trial_service.py`
- [ ] `POST /api/trial/start` (once, +3 days)
- [ ] `PATCH /api/me/profile` → `users.metadata`
- [ ] `API_CONTRACT.md` trial + profile

### Frontend (who owns UI)

- [x] Auth screens wired to OTP + session APIs
- [x] Gates from `GET /api/me` (chapters, modes, trial union)
- [ ] Trial CTA / countdown UI
- [ ] Profile edit UI

---

## Wave 3 — Billing (S4 + V7 + V8)

Single branch `feature/billing` (solo-friendly): webhook + checkout + UI.

- [x] `app/adapters/cashfree.py` (create order, GET order, verify webhook HMAC)
- [x] `app/services/billing_service.py`
- [x] `app/repositories/payment_repo.py`
- [x] `app/api/routes/billing_webhook.py`
- [x] `app/api/routes/billing_checkout.py` (+ `GET /api/billing/orders/{order_id}`)
- [x] Idempotent `payments` + subscription upgrade on SUCCESS only
- [x] Frontend `/plans`, `/billing/return` + `useMe` refetch
- [x] `API_CONTRACT.md` billing section
- [ ] **Cashfree sandbox keys** in `.env` (`CASHFREE_ENABLED=true`)
- [ ] **Public webhook URL** (ngrok or Render) registered in Cashfree dashboard
- [ ] Sandbox pay → webhook or reconcile → `GET /api/me` shows paid plan (E2E)

---

## Wave 4 — Confusion + ship (V9 + V10 + V11 + S3)

### Person A — `feature/confusion-api`

- [ ] `tools/confusion_import/`
- [ ] `confusion_repo`, `confusion_service`, `show_window`
- [ ] `POST /api/confusion/next`, `/show`
- [ ] 403 when not entitled; rate limit

### Person B — `feature/telemetry-and-hardening`

- [ ] OTel export (S3); trace `/api/me`
- [ ] Rate limits: confusion (OTP/login/checkout partial)
- [ ] CORS production frontend origin

### Frontend

- [ ] Confusion UI; no bulk list in Network tab

---

## Wave 5 — E2E

- [ ] Staging/prod URLs documented
- [ ] E2E: OTP → login → trial → pay → confusion
- [ ] Prod secrets on Render (API + web)

---

## Product definition of done (handoff §8)

- [x] Free: ch 1–5, 2-word pada Ask, Show rules + ch5 cap (drill)
- [x] Auth: OTP once, password daily, one device (backend + UI)
- [ ] Trial 3 days then Free (API + UI)
- [ ] Cashfree sandbox → plans in DB (**E2E with your keys**)
- [ ] Confusion private; teaser % on mid tiers
- [ ] OTel on API

---

*End of ORCHESTRATION_STATUS.md*