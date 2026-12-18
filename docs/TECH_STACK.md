# Gita Recite — Tech stack & architecture (locked)

**Read with:** [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md) (product, schema), [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md) (paths), [`TWO_PERSON_PHASE_PLAN.md`](./TWO_PERSON_PHASE_PLAN.md) (slices), [`er-diagram.md`](./er-diagram.md)  
**Updated:** Dec 2026 · PRD v1.3  

This document is the **engineering stack reference** for the monorepo (`frontend/`, `backend/`, `tools/`, `docs/`). Product rules (Ask/Show, plans, trial) stay in the handoff and PRD. Paths: [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md).

---

## Architecture (v1)

```text
Phone → React on Render (gitabhyas-web) + verse.json (static)
     → FastAPI on Render (layered monolith in backend/, gitabhyas-api)
          → PostgreSQL (plans, users, confusion_rows, …)
          → Redis protocol (OTP, rate limits)
          → SMS vendor
          → Payment gateway (hosted checkout + webhooks)
     → OpenTelemetry (OTLP) → Collector → Jaeger or SigNoz (traces)
```

---

## Frontend

| Piece | Choice |
|-------|--------|
| Framework | **React 19** + **Vite** + **TypeScript** (GitaHelper → `frontend/`) |
| Node | **20+**; CI reads `frontend/.nvmrc` (no local engine enforcement) |
| Host | **Render** — Static Site or Docker (nginx); **CD on push to `main`** |
| Data | `verse.json` in `frontend/public/data/` — baked into web image; not in Postgres |
| API client | `fetch` + **TanStack Query** → `VITE_API_URL` (build-arg at image build for prod) |
| Auth storage | **Access token:** in-memory (short-lived). **Refresh:** `httpOnly`, `Secure`, `SameSite` cookie from API (preferred over localStorage). **`device_id`:** stable UUID in `localStorage` + request header |
| CORS | `credentials: true` on client when using cookie refresh; API allows **production web origin** only |

---

## Backend

| Piece | Choice |
|-------|--------|
| Language | **Python 3.12.8** (pin: `backend/.python-version`) |
| Packages / env | **[uv](https://docs.astral.sh/uv/)** — `uv.lock`, `uv sync`, `uv run` (see [`DEVELOPER_SETUP.md`](./DEVELOPER_SETUP.md)) |
| Framework | **FastAPI** |
| Layout | **Layered monolith** in `backend/`: `api/routes` → `services` → `repositories` + `adapters` → `db/models`. Pydantic `schemas/` ≠ ORM. See [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md) |
| ORM | **SQLAlchemy 2** |
| Migrations | **Alembic** (one migration owner per week; rotate between devs) |
| Validation / settings | **Pydantic** / **pydantic-settings** |
| Server (dev) | **Uvicorn** |
| Server (prod) | **Gunicorn** + Uvicorn workers |
| Host | **Render** (primary); always-on for Cashfree webhooks |

---

## Database & cache

| Piece | Choice |
|-------|--------|
| Primary DB | **PostgreSQL** |
| Host (pick one for all envs) | **Supabase** (Postgres only — no Supabase Auth / PostgREST) · or **Neon** · or **Railway Postgres** |
| Connections | Use provider **pooler** URL in prod; keep `pool_size × workers` under DB max connections |
| Soft delete | `deleted` / `deleted_at` on every table; always filter `deleted = FALSE` |
| Profile | `users.metadata` JSONB → exposed as `profile` on `GET /api/me` |
| Hard śloka list | `confusion_rows` in Postgres only — never public JSON |
| OTP / rate limits | **Redis protocol** — **Valkey** or **Redis OSS** (OSS-friendly); managed **Upstash** OK for free tier |
| Python Redis client | **`redis`** (`redis.asyncio` for async routes); optional **`hiredis`** |
| Login/logout history | Optional `auth_events` table |

---

## Auth

| Piece | Choice |
|-------|--------|
| Login | **Phone + password** (daily); **OTP** for first verify / recovery |
| Tokens | Short **access JWT** + **refresh** token hash in `user_sessions` |
| Devices | **One active session** per user; revoke others on login |
| Password hash | **bcrypt** or **argon2** |
| SMS | **MSG91** / **2Factor** / **Twilio** — pick after delivery tests (India DLT/templates) |
| Dev | `SMS_DRY_RUN=true` logs OTP; Redis OTP with TTL (e.g. 5 min) + rate limits |

---

## Payments

| Piece | Choice |
|-------|--------|
| Gateway (v1) | **Cashfree** (handoff default): hosted checkout + webhooks → `subscriptions` + `payments` |
| Spike (before lock) | If needed, compare **Razorpay** vs Cashfree in sandbox only (INR, UPI, monthly plans). **Stripe** deferred unless non-INR is required |
| Pattern | Server creates checkout session; **never trust frontend success alone**; idempotent webhook handling |
| Plans | **FREE** / **CHAPTERS** (Rs 20/mo) / **PRO** (Rs 50/mo) / **CONFUSION** (Rs 80/mo) |
| Trial | Not a paid plan row — `users.trial_*` + entitlement union on `/api/me` |

---

## Product rules (encoded in API)

| Rule | Where |
|------|--------|
| Entitlements | `plans` + `plan_features` + active `subscriptions` ∪ trial on `users` |
| Trial | **3 days** — uvacha + numbering + **full** confusion within chapters **1–5**; single clock |
| Confusion Ask | First **2 words** of **previous** śloka pada 1 or 2; list only via `POST /confusion/next` |
| Show | Up to **7** ślokas by `verse_order`; free/trial **never** show chapter **6+** |
| Teaser (Chapters/Pro) | ~**15–20%** hard rounds — **server decides**, not client |

---

## Observability & security (v1)

| Piece | Choice |
|-------|--------|
| Logs | **Structured JSON** (`request_id`, `user_id`, `trace_id` when tracing enabled) |
| Tracing | **OpenTelemetry** on FastAPI — instrument FastAPI, SQLAlchemy, HTTPX (SMS/gateway), optional Redis |
| Export | **OTLP** → **OpenTelemetry Collector** → **Jaeger** or **SigNoz** (open source, large community) |
| Metrics | Prometheus-compatible via Collector (optional v1) |
| Errors | Optional **Sentry** (API + React) — does not replace OTel for latency/dependencies |
| Secrets | Env vars on host / platform — never in git |
| HTTPS | Everywhere |
| Webhooks | Signature verify; replay-safe idempotent writes |
| Rate limits | `send-otp`, login, `POST /confusion/next` (Redis-backed) |

**S3 done when (phase plan):** A `/api/me` request shows a trace span through FastAPI → DB (and optionally Redis).

---

## Tooling & ops

| Piece | Choice |
|-------|--------|
| Repo | **GitHub** monorepo **`gitabhyas`** |
| CI | **GitHub Actions** `ci.yml` on PR — test, lint, `npm run build`, `pytest` (**no deploy**) |
| CD | **Render** — auto-build & deploy **web + API** on **`main`** — see [`DEPLOY_CI.md`](./DEPLOY_CI.md) |
| Deploy policy | **Production only**; validate on PR CI + local before merge |
| Confusion import | `tools/confusion_import/` — offline PDF/CSV → `confusion_rows` |
| Branching | `feature/<name>`; see [`ORCHESTRATION.md`](./ORCHESTRATION.md) |

---

## Docs map

| File | Contents |
|------|----------|
| [`ORCHESTRATION.md`](./ORCHESTRATION.md) | Team hub — waves, Cursor prompts, status |
| [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md) | Product, schema summary, API sketch |
| [`TWO_PERSON_PHASE_PLAN.md`](./TWO_PERSON_PHASE_PLAN.md) | Vertical slices, S0–S4, phases 0–6 |
| [`TECH_STACK.md`](./TECH_STACK.md) | This file — stack, deploy, observability |
| [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md) | Path source of truth: `frontend/`, `backend/` layers |
| [`DEPLOY_CI.md`](./DEPLOY_CI.md) | CI (Actions) + CD (Render), diagrams, secrets |
| [`DEVELOPER_SETUP.md`](./DEVELOPER_SETUP.md) | Pinned Node/Python, uv, lockfiles |
| [`er-diagram.md`](./er-diagram.md) | ER Mermaid |
| [`API_CONTRACT.md`](./API_CONTRACT.md) | Live API JSON shapes (update per slice) |
| [`GitaRecite-PRD.pdf`](./GitaRecite-PRD.pdf) | Simple product PRD for stakeholders |

---

## Free tier & deploy notes

| Component | Notes |
|-----------|--------|
| **Web + API** | Two **Render** services; no cloud staging — PR **CI** + local before merge |
| **Postgres** (Supabase/Neon) | One production project; idle pause and connection limits — use pooler |
| **Redis** (Upstash or Valkey in compose) | Low volume for OTP |
| **API** | **Always-on** instance required for Cashfree webhooks |
| **OTel** | Jaeger/SigNoz via **local** `docker compose` or OTLP to hosted collector in prod |

---

## Vertical slices (full-stack ownership)

Both developers do frontend and backend. Each **slice owner** ships **API + UI + `API_CONTRACT` updates** for that feature; partner works on a **different** slice (no overlapping 🔒 paths). Schema/migrations: **one owner per week**.

| Slice | Owner delivers |
|-------|----------------|
| **Drill** | Pada 1/2/Both, Ask 2w, Show 7, ch 1–5 cap (`frontend/`) |
| **Schema** | Alembic, seeds, `/health`, DB notes |
| **Auth** | OTP, password, sessions, one device, auth screens |
| **Account** | `/api/me`, trial, profile, feature gates |
| **Billing** | Checkout, webhook, plans UI, sandbox E2E |
| **Confusion** | Import, `next`/`show`, UI, teaser rules |
| **Ship** | `ci.yml`, Render services, Dockerfiles (API; web optional), CORS, rate limits, OTel |

Shared learning **S0–S4** (Redis OTP, SMS, Cashfree, OTel) — **pair** locally (and sandbox keys on prod once deployed).

---

## Environment variables (sketch)

**Web (`frontend/.env.example`)**

```text
VITE_API_URL=http://localhost:8000
```

**Production web (Render build env):**

```text
VITE_API_URL=https://gitabhyas-api.onrender.com
```

**API (`backend/.env.example`)**

```text
DATABASE_URL=postgresql+asyncpg://...
REDIS_URL=redis://...
JWT_SECRET=...
SMS_DRY_RUN=true
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
OTEL_SERVICE_NAME=gitabhyas-api
CASHFREE_*=...   # see docs/BILLING.md (checkout + webhook implemented)
```

---

## Out of scope v1

Voice / auto scoring · Supabase Auth / client DB access · email-first login · microservices · public confusion export · shipping Gita text from API instead of static `verse.json`.

---

*End of TECH_STACK.md*