# Gitabhyas — Orchestration status (living checklist)

**Update this file in the same PR** when you complete a wave item.  
**Hub:** [ORCHESTRATION.md](./ORCHESTRATION.md)

**Last reviewed:** 2025-12-16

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
- [ ] `docker-compose` local Redis + Jaeger (optional)
- [ ] Production Render services fully configured

---

## Wave 0 — Database (S0)

- [x] Supabase project created
- [x] `backend/.env` with `DATABASE_URL` (`postgresql+psycopg2://…`)
- [x] `uv run alembic upgrade head` succeeds
- [x] Tables visible in Supabase; seeds: `locales`, `features`, `plans`, `plan_features`
- [ ] Teammate can run migrations on same DB (shared credentials)

---

## Wave 1 — Auth foundation (parallel)

### Person A — `feature/auth-otp-redis` (S1 + V3)

- [ ] Upstash / local `REDIS_URL` in `.env`
- [ ] `app/adapters/redis.py`
- [ ] `app/adapters/sms.py` (stub + `SMS_DRY_RUN`)
- [ ] `app/repositories/user_repo.py`, `subscription_repo.py`
- [ ] `app/services/auth_service.py`
- [ ] `app/api/routes/auth_otp.py`
- [ ] `POST /auth/send-otp`, `POST /auth/verify-otp`
- [ ] New user → `subscriptions.plan_id = FREE`
- [ ] `API_CONTRACT.md` auth section (OTP)

### Person B — `feature/auth-sessions` (V4 backend)

- [ ] `app/core/security.py` (password hash, JWT)
- [ ] `app/repositories/session_repo.py`
- [ ] `app/services/session_service.py`
- [ ] `app/api/routes/auth_sessions.py`
- [ ] `POST /auth/set-password`, `/login`, `/refresh`, `/logout`
- [ ] One device: revoke other sessions on login
- [ ] `API_CONTRACT.md` auth section (tokens)

### Together after merge

- [ ] OTP → set password → login tested (two browsers = kick)

---

## Wave 2 — Account (S2 + V5 + V6)

### Person A — `feature/api-me-entitlements`

- [ ] `app/services/entitlement_service.py`
- [ ] `app/services/me_service.py` (read)
- [ ] `app/api/routes/me.py` — `GET /api/me`
- [ ] `app/api/deps.py` — `get_current_user`
- [ ] `API_CONTRACT.md` — sample FREE `/me` JSON

### Person B — `feature/auth-sms` (can parallel A)

- [ ] SMS vendor wired; both phones receive OTP
- [ ] `SMS_DRY_RUN=false` path tested

### Person B — `feature/profile-trial-api` (after A merged)

- [ ] `app/services/trial_service.py`
- [ ] `POST /api/trial/start` (once, +3 days)
- [ ] `PATCH /api/me/profile` → `users.metadata`
- [ ] `API_CONTRACT.md` trial + profile

### Frontend (who owns UI)

- [ ] Auth screens wired to OTP + session APIs
- [ ] Gates from `GET /api/me` (chapters, modes, trial)

---

## Wave 3 — Billing (S4 + V7 + V8)

### Person A — `feature/billing-cashfree-webhook`

- [ ] Cashfree sandbox keys (shared)
- [ ] `app/adapters/cashfree.py` (verify signature)
- [ ] `app/api/routes/billing_webhook.py`
- [ ] Idempotent `payments` + `subscriptions` update

### Person B — `feature/billing-cashfree-checkout`

- [ ] `app/api/routes/billing_checkout.py`
- [ ] `POST /api/billing/checkout` → payment URL

### Together

- [ ] Sandbox pay → webhook → `GET /api/me` shows paid plan
- [ ] Frontend plans UI + redirect

---

## Wave 4 — Confusion + ship (V9 + V10 + V11 + S3)

### Person A — `feature/confusion-api`

- [ ] `tools/confusion_import/`
- [ ] `confusion_repo`, `confusion_service`, `show_window`
- [ ] `POST /api/confusion/next`, `/show`
- [ ] 403 when not entitled; rate limit

### Person B — `feature/telemetry-and-hardening`

- [ ] OTel export (S3); trace `/api/me`
- [ ] Rate limits: OTP, login, confusion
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

- [ ] Free: ch 1–5, 2-word pada Ask, Show rules + ch5 cap
- [ ] Auth: OTP once, password daily, one device
- [ ] Trial 3 days then Free
- [ ] Cashfree sandbox → plans in DB
- [ ] Confusion private; teaser % on mid tiers
- [ ] OTel on API

---

*End of ORCHESTRATION_STATUS.md*