# Gita Recite — Two-person phase plan (task lists)

**Read with:** [`ORCHESTRATION.md`](./ORCHESTRATION.md) (team hub), `docs/PROJECT_HANDOFF.md`, `docs/TECH_STACK.md`, `docs/FOLDER_STRUCTURE.md`, `docs/DEPLOY_CI.md`, `docs/er-diagram.md`  
**Audience:** Person A, Person B, Cursor agents  
**Style:** Vertical slices — both do UI + backend; each phase lists **both** people’s tasks. API 🔒 paths are **files** under `backend/` (layered), not feature packages.  

**Legend**

| Symbol | Meaning |
|--------|---------|
| 🔒 | Only this person edits these paths |
| 👀 | Other person should read / be aware |
| ✅ | Phase exit criteria |

---

## Shared learning (both)

Do **together** (pair). Both must complete once **locally** (no cloud staging deploy — see `DEPLOY_CI.md`).

| ID | Topic | Done when |
|----|--------|-----------|
| **S0** | GitHub repo **`gitabhyas`** + Supabase (prod Postgres) | Both can run `alembic upgrade head` |
| **S1** | Redis + OTP (TTL, verify, rate limit) | Dev OTP works without SMS |
| **S2** | SMS to real mobile | Both phones get OTP |
| **S3** | OpenTelemetry on FastAPI | Trace for `/api/me` visible |
| **S4** | Cashfree sandbox + webhook | Test pay updates `/api/me` |

**Order:** S0 → S1 → S2 → (auth) → S3 / S4 as noted in phases below.

---

## Week calendar

| Week | Person A (focus) | Person B (focus) | Together |
|------|------------------|------------------|----------|
| **0** | V0 API scaffold, **V1** schema | V0 web move, **V2** drill rules | **S0** |
| **1** | **V3** OTP APIs | Auth UI mocks; start **V4** after S2 | **S1**, **S2** |
| **2** | **V5** `/api/me` | Finish **V4**, then **V6** gates/trial | Sync `API_CONTRACT.md` |
| **3** | **V7** Cashfree webhook | **V8** checkout + plans UI | **S4** |
| **4** | **V9** confusion API + import | **V10** confusion UI | **S3** |
| **5** | **V11** API on Render | **V12** web on Render + E2E | `ci.yml` + prod checklist |

Swap A/B labels if you want — keep **one owner per Vx**.

---

## Conflict rules

| Rule |
|------|
| One vertical ID = one primary owner until merged |
| Shared contracts in `docs/API_CONTRACT.md` before UI gates |
| Schema/migrations: **Person A only** unless PR reviewed |
| Auth: `backend/app/api/routes/auth_otp.py` (A) vs `auth_sessions.py` (B) |
| Billing: `billing_webhook.py` (A) vs `billing_checkout.py` + UI (B) |
| Never commit `.env`; never add public `confusion.json` |
| Frontend gates wait for `/api/me` from V5 |
| Cashfree secrets: A owns webhook; B owns return URLs |

---

## Phase 0 — Bootstrap · Week 0

**Goal:** Shared monorepo exists; both can run web and empty API.

### Together (same day)

- [ ] GitHub repo **`gitabhyas`**; invite both
- [ ] Copy `docs/` (PROJECT_HANDOFF, this file, ER, PRD)
- [ ] Agree Person A / Person B names
- [ ] Create Supabase project; share connection string via password manager (not chat)
- [ ] Create Upstash Redis (or leave stub until S1)
- [ ] Write root `README.md` (how to run `frontend/` + `backend/`)

### Person A tasks

| # | Task | Where |
|---|------|--------|
| A0.1 | Scaffold `backend/` FastAPI app (layers per FOLDER_STRUCTURE) | 🔒 `backend/` |
| A0.2 | `GET /health` returns `{ "ok": true }` | 🔒 |
| A0.3 | `.env.example` for API (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, …) | 🔒 |
| A0.4 | Document how to run uvicorn locally | 🔒 `backend/README.md` + root README |
| A0.5 | 👀 Tell B the local API URL (`http://localhost:8000`) | — |

### Person B tasks

| # | Task | Where |
|---|------|--------|
| B0.1 | Move current GitaHelper into `frontend/` | 🔒 `frontend/` |
| B0.2 | Ensure `npm run dev` / build works | 🔒 |
| B0.3 | `.env.example` for web (`VITE_API_URL`) | 🔒 |
| B0.4 | Keep `verse.json` in `frontend/public/data/` | 🔒 |
| B0.5 | 👀 Confirm to A that web runs without API | — |

### ✅ Phase 0 done when

- [ ] Both cloned repo; API `/health` works; Vite drill opens
- [ ] No secrets committed

---

## Phase 1 — Foundation · Week 0–1 · Parallel

**Goal:** DB schema live; client drill matches PRD (pada + Show 7 + ch 5 cap).

### Person A — V1 Schema + health + OTel stub

| # | Task | Notes for B |
|---|------|-------------|
| A1.1 | Alembic: create all tables (see PROJECT_HANDOFF §3) | B depends on seed plans later |
| A1.2 | Seed `locales`, `features`, `plans`, `plan_features` | FREE, CHAPTERS, PRO, CONFUSION |
| A1.3 | Soft-delete columns on every table | — |
| A1.4 | Connect SQLAlchemy to Supabase (pooler URL) | — |
| A1.5 | Stub OpenTelemetry init (full export in S3) | — |
| A1.6 | 👀 Publish migration notes in PR | B must not edit `alembic/` |

🔒 Paths: `backend/alembic/`, `backend/app/db/`

### Person B — V2 Drill v1.3 (client-only)

| # | Task | Notes for A |
|---|------|-------------|
| B2.1 | UI: **Pada 1 / Pada 2 / Both** | API not needed yet |
| B2.2 | Ask = first **2 words** of selected pada | Align with confusion Ask later |
| B2.3 | Show = **7** verses by `verse_order` | — |
| B2.4 | Free: chapters **1–5**; never Show into ch 6 | Shorten at end of ch 5 |
| B2.5 | Keep uvacha UI; prepare to gate later | A exposes features in `/api/me` |
| B2.6 | 👀 Demo A Show-7 / ch5-cap | — |

🔒 Paths: `frontend/src/**` only

### ✅ Phase 1 done when

- [ ] A: `alembic upgrade head` succeeds (local or prod DB); seeds visible
- [ ] B: offline drill matches pada + 7 + ch5 rules
- [ ] Neither touched the other’s folders

---

## Phase 2 — Auth · Week 1–2

**Goal:** Phone OTP + password login; one device; both understand Redis/SMS.

### Together — S1 Redis + OTP

| # | Both do |
|---|--------|
| S1.1 | Redis; OTP with TTL (e.g. 5 min); max attempts |
| S1.2 | Rate-limit `send-otp` per phone + IP |
| S1.3 | Dev: log OTP if `SMS_DRY_RUN=true` |
| S1.4 | Both run verify via Postman/curl |

### Together — S2 SMS to mobile

| # | Both do |
|---|--------|
| S2.1 | SMS vendor account; DLT/template if India |
| S2.2 | Wire send from FastAPI; env keys |
| S2.3 | Each person receives OTP on their phone |

### Person A — V3 OTP verify + user create

| # | Task | Notes for B |
|---|------|-------------|
| A3.1 | `POST /auth/send-otp` | B calls from UI |
| A3.2 | `POST /auth/verify-otp` | Creates `users` if new |
| A3.3 | On create: `subscriptions` plan **FREE** | B expects FREE in `/me` |
| A3.4 | Set `phone_verified_at` | — |
| A3.5 | Document JSON in `docs/API_CONTRACT.md` | **B blocks on this** |
| A3.6 | Postman collection or thin test page | B builds real UI in V4 |

🔒 Paths: `backend/app/api/routes/auth_otp.py`, `services/auth_service.py`, `adapters/redis.py`, `adapters/sms.py`

### Person B — V4 Password + sessions + auth UI

| # | Task | Notes for A |
|---|------|-------------|
| B4.1 | Screens: phone → OTP → set password → login | Uses A’s V3 APIs |
| B4.2 | Routes: `set-password`, `login`, `refresh`, `logout` | File: `backend/app/api/routes/auth_sessions.py` + `session_service.py` |
| B4.3 | Access JWT + refresh **hash** in `user_sessions` | — |
| B4.4 | **One device:** revoke others on login | — |
| B4.5 | Client: `device_id` + Authorization header | — |
| B4.6 | Prove: 2nd browser kicks 1st | Demo to A |
| B4.7 | 👀 Update `API_CONTRACT.md` token shapes | A needs for later routes |

**Clash rule:** After V3, A does not edit `auth_sessions.py` / `session_service.py`. B PRs if touching shared auth adapters.

### ✅ Phase 2 done when

- [ ] OTP SMS works for both phones
- [ ] New user → FREE subscription
- [ ] Password login + one-device works
- [ ] Auth section in `API_CONTRACT.md`

---

## Phase 3 — Me, profile, trial · Week 2

**Goal:** Entitlements drive UI; 3-day trial works end-to-end.

### Person A — V5 `/api/me` + entitlement engine

| # | Task | Notes for B |
|---|------|-------------|
| A5.1 | `GET /api/me` JWT-protected | **B’s gates depend on this** |
| A5.2 | Resolve plan from subscription | Soft-delete filter |
| A5.3 | `features[]`, `maxChapter`, `confusionTeaserPercent` | Exact names in contract |
| A5.4 | `trial.active` / `trial.endsAt` | — |
| A5.5 | `metadata` → `profile` | name, dob, city, language |
| A5.6 | Sample FREE `/me` JSON for B | Paste in contract |
| A5.7 | Optional debug JSON page | — |

🔒 Paths: `backend/app/api/routes/me.py`, `services/me_service.py`, `services/entitlement_service.py`

### Person B — V6 Profile + gates + trial

| # | Task | Notes for A |
|---|------|-------------|
| B6.1 | `PATCH /api/me/profile` → merge `metadata` | No new user columns |
| B6.2 | `POST /api/trial/start` once; +3 days | Same clock for all trial features |
| B6.3 | UI: profile form | — |
| B6.4 | UI: trial CTA + countdown; post-trial copy | From PRD |
| B6.5 | Gate uvacha / number / confusion via `/me` | — |
| B6.6 | Cap chapters by `maxChapter` | — |
| B6.7 | 👀 Confirm trial `/me` with A | |

🔒 Paths: `frontend/` profile/trial UI; `backend/app/api/routes/trial.py`, `services/trial_service.py`. A does not edit those after V5 without PR.

### ✅ Phase 3 done when

- [ ] FREE `/me` correct; trial unlocks then expires
- [ ] Free UI cannot use Pro modes after trial
- [ ] Profile saves into `metadata`

---

## Phase 4 — Cashfree · Week 3

**Goal:** Sandbox purchase changes plan; both understand Cashfree.

### Together — S4 Cashfree

| # | Both do |
|---|--------|
| S4.1 | Sandbox account; share test keys |
| S4.2 | Order vs subscription API decision |
| S4.3 | Map CHAPTERS/PRO/CONFUSION → Cashfree price ids in env |
| S4.4 | Walk one test payment together |

### Person A — V7 Webhook + subscription sync

| # | Task | Notes for B |
|---|------|-------------|
| A7.1 | `POST /api/billing/webhook/cashfree` | Signature verify |
| A7.2 | Idempotent `payments` upsert | — |
| A7.3 | Update `subscriptions` plan + period | `/me` must change |
| A7.4 | Failed/canceled events | — |
| A7.5 | Never trust frontend success alone | B only redirects |
| A7.6 | 👀 Production Render API URL + Cashfree webhook checklist for B | |

🔒 Paths: `backend/app/api/routes/billing_webhook.py`, `services/billing_service.py` (webhook apply), `adapters/cashfree.py` (verify)

### Person B — V8 Checkout UX + create order

| # | Task | Notes for A |
|---|------|-------------|
| B8.1 | `POST /api/billing/checkout` → Cashfree URL | Server secret |
| B8.2 | UI: Plans (Rs 20 / 50 / 80) | PRD copy |
| B8.3 | Redirect + success/fail routes | Match A CORS |
| B8.4 | Refetch `/api/me` until plan updates | Needs A webhook |
| B8.5 | Current plan + upgrade CTAs | — |
| B8.6 | 👀 Demo A full sandbox purchase | |

🔒 Paths: `frontend/` plans UI; `backend/app/api/routes/billing_checkout.py` (B) — do not edit webhook files

### ✅ Phase 4 done when

- [ ] Sandbox pay → webhook → `/me` shows paid plan
- [ ] Both can explain Cashfree flow

---

## Phase 5 — Confusion · Week 4

**Goal:** Private hard list; Ask/Show; teaser mix on mid tiers.

### Person A — V9 Confusion API + import

| # | Task | Notes for B |
|---|------|-------------|
| A9.1 | Import `confusion_rows` via `tools/confusion_import` | PDF→CSV offline |
| A9.2 | `POST /confusion/next` + entitlement | 403 if locked |
| A9.3 | AskText = 2 words of prev pada 1 or 2 | Match B filters |
| A9.4 | `POST /confusion/show` — 7 / ch5 window | Return verse_orders |
| A9.5 | Rate limit next | — |
| A9.6 | Teaser % for CHAPTERS/PRO; full for trial/CONFUSION | Document mix choice |
| A9.7 | 👀 Sample next/show JSON for B | |

🔒 Paths: `backend/app/api/routes/confusion.py`, `services/confusion_service.py`, `services/show_window.py`, `repositories/confusion_repo.py`, `tools/confusion_import/`

### Person B — V10 Confusion UI + teaser UX

| # | Task | Notes for A |
|---|------|-------------|
| B10.1 | Hard-śloka mode screen | Uses next/show |
| B10.2 | Multi-select prev pada 1 / 2 / both | Pass to API |
| B10.3 | Book panel from verse.json + orders | — |
| B10.4 | Chapters/Pro ~15–20% hard Asks | Prefer server decides |
| B10.5 | Lock after trial + upgrade CTA | — |
| B10.6 | 👀 No confusion list in Network tab | With A |

🔒 Paths: `frontend/` confusion UI — **never** `frontend/public/confusion.json`

### ✅ Phase 5 done when

- [ ] One round for entitled users; list not downloadable
- [ ] Free after trial → 403 on next
- [ ] Teaser % agreed and tested

---

## Phase 6 — Observability & ship · Week 4–5

**Goal:** Traces; production on Render; both know ops (`DEPLOY_CI.md`).

### Together — S3 OpenTelemetry

| # | Both do |
|---|--------|
| S3.1 | OTLP exporter (e.g. Grafana Cloud) |
| S3.2 | Instrument FastAPI + SQLAlchemy + HTTP |
| S3.3 | Both find a `/api/me` trace |
| S3.4 | Document telemetry env vars |

### Person A — V11 API deploy + harden

| # | Task | Notes for B |
|---|------|-------------|
| A11.1 | Render **gitabhyas-api** (Docker, `main` auto-deploy) | Give B prod `API_URL` |
| A11.2 | CORS: Render web origin only | — |
| A11.3 | Rate limits: OTP, login, confusion | — |
| A11.4 | Secrets on Render + `DEPLOY_CI.md` checklist | — |
| A11.5 | Add `.github/workflows/ci.yml` (PR tests) | — |

### Person B — V12 Web deploy

| # | Task | Notes for A |
|---|------|-------------|
| B12.1 | Render **gitabhyas-web** (Static or Docker, `frontend/`) | — |
| B12.2 | `VITE_API_URL` = prod API in Render **build** env | — |
| B12.3 | E2E on prod (after green PR CI + merge) | Report bugs to A |
| B12.4 | Document prod URLs in README / `DEPLOY_CI.md` | — |

### ✅ Phase 6 done when

- [ ] Prod deploy from `main` works; E2E passed
- [ ] OTel traces visible
- [ ] Prod URLs documented

---

## Cursor agent prompt

```text
Read docs/ORCHESTRATION.md, docs/ORCHESTRATION_WORK_SPLIT.md, docs/ORCHESTRATION_STATUS.md, docs/PROJECT_HANDOFF.md, docs/FOLDER_STRUCTURE.md, docs/DEPLOY_CI.md.
I am Person [A|B] on branch feature/[name].
Repo: gitabhyas. Paths: frontend/ + backend/ (api/routes → services → repositories → db).
Follow 🔒 file ownership in ORCHESTRATION_WORK_SPLIT.md. Update ORCHESTRATION_STATUS.md + API_CONTRACT.md in your PR.
Do not edit the other person's 🔒 paths. Follow product rules in ORCHESTRATION.md §7.
```

---

*End of TWO_PERSON_PHASE_PLAN.md*
