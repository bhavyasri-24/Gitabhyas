# Gitabhyas — Monorepo folder structure

**Repo name:** `gitabhyas` · **Product:** Gita Recite  
**Read with:** [`TECH_STACK.md`](./TECH_STACK.md), [`DEPLOY_CI.md`](./DEPLOY_CI.md), [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md)  
**Updated:** Dec 2026  

Target layout for Phase 0 onward. The workspace may start as `docs/` + `data/` only; scaffold `apps/` and `services/` when bootstrapping.

---

## Root

```text
gitabhyas/
├── .github/
│   └── workflows/
│       ├── ci.yml                    # PR: lint/test + docker build (no deploy)
│       └── deploy.yml                # push main → production web + api (+ migrate)
├── apps/
│   └── web/                          # React 19 + Vite + TS → Docker (nginx) → prod
├── services/
│   └── api/                          # FastAPI modular monolith → Docker → prod
├── tools/
│   └── confusion_import/             # offline PDF/CSV → confusion_rows
├── docs/
│   ├── DEPLOY_CI.md                  # CI/CD, prod-only policy, secrets
│   └── …
├── data/                             # optional: source assets (not shipped to users)
│   ├── verse.json                    # copy/sync → apps/web/public/data/
│   └── *.pdf                         # confusion source PDFs (git or gitignore)
├── docker-compose.yml                # local: valkey, otel, jaeger (+ optional full profile)
├── .gitignore
└── README.md
```

---

## `apps/web/` (frontend)

```text
apps/web/
├── public/
│   └── data/
│       └── verse.json                # Gita text (served by nginx in prod)
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── api/                          # fetch + TanStack Query clients
│   │   ├── client.ts                 # VITE_API_URL, credentials
│   │   ├── auth.ts
│   │   ├── me.ts
│   │   ├── billing.ts
│   │   └── confusion.ts
│   ├── hooks/                        # useMe, useAuth, …
│   ├── lib/                          # device_id, token memory, verse helpers
│   │   ├── deviceId.ts
│   │   ├── verseOrder.ts             # Show 7, ch5 cap, 2-word Ask
│   │   └── types.ts
│   ├── features/
│   │   ├── drill/                    # pada 1/2/both, Ask/Show (client-only v1)
│   │   ├── auth/                     # phone → OTP → password → login
│   │   ├── profile/                  # profile form
│   │   ├── trial/                    # start trial, countdown
│   │   ├── plans/                    # Rs 20/50/80, checkout redirect
│   │   └── confusion/                # hard mode UI (next/show)
│   ├── components/                   # shared UI (book panel, layout)
│   └── routes/                       # or pages/ if you prefer file-based routes
├── index.html
├── vite.config.ts
├── tsconfig.json
├── package.json
├── Dockerfile                        # multi-stage: Vite build → nginx serves dist/
├── nginx.conf                        # SPA try_files, static asset caching
├── .dockerignore
├── .env.example                      # VITE_API_URL for local dev
└── README.md
```

**Production build:** GitHub Actions passes `VITE_API_URL` as a **Docker build-arg** (production API URL). See [`DEPLOY_CI.md`](./DEPLOY_CI.md).

**Do not add** `public/confusion.json`. Hard-śloka list stays in Postgres; practice is one round at a time via API.

---

## `services/api/` (backend)

```text
services/api/
├── app/
│   ├── main.py                       # FastAPI app, mount routers, CORS
│   ├── config.py                     # pydantic-settings (DATABASE_URL, REDIS, JWT, OTEL, …)
│   ├── core/
│   │   ├── database.py               # SQLAlchemy engine/session
│   │   ├── redis.py                  # redis.asyncio client
│   │   ├── security.py               # JWT encode/decode, password helpers
│   │   ├── deps.py                   # get_db, get_current_user, rate limit deps
│   │   └── logging.py                # structured JSON + trace context
│   ├── models/                       # SQLAlchemy ORM (all tables)
│   │   ├── __init__.py
│   │   ├── user.py
│   │   ├── session.py
│   │   ├── plan.py
│   │   ├── subscription.py
│   │   ├── payment.py
│   │   ├── confusion.py
│   │   └── locale.py
│   ├── schemas/                      # shared Pydantic DTOs (optional split per module)
│   ├── auth/
│   │   ├── router.py                 # /auth/*
│   │   ├── otp.py                    # send-otp, verify-otp
│   │   ├── sessions.py               # set-password, login, refresh, logout
│   │   └── service.py                # user create + FREE subscription
│   ├── entitlements/
│   │   ├── service.py                # resolve features, maxChapter, teaser %
│   │   └── constants.py              # feature ids, trial bundle
│   ├── me/
│   │   ├── router.py                 # /api/me, /api/me/profile, /api/trial/start
│   │   └── service.py
│   ├── billing/
│   │   ├── router.py
│   │   ├── checkout.py               # POST /api/billing/checkout
│   │   ├── webhook_cashfree.py       # POST /api/billing/webhook/cashfree
│   │   └── service.py
│   ├── confusion/
│   │   ├── router.py                 # /api/confusion/next, /show
│   │   ├── service.py                # pick row, askText, verse_orders window
│   │   └── teaser.py                 # 15–20% mix for CHAPTERS/PRO
│   └── telemetry/
│       ├── otel.py                   # OTel init + instrumentors
│       └── middleware.py             # request_id (if not only OTel)
├── alembic/
│   ├── env.py
│   ├── script.py.mako
│   └── versions/                     # one migration owner per week
├── tests/                            # optional v1: auth, entitlements, webhook
│   ├── test_health.py
│   └── …
├── Dockerfile
├── .dockerignore
├── pyproject.toml                    # or requirements.txt + requirements-dev.txt
├── .env.example
└── README.md                         # uvicorn locally, migrate, env vars
```

### HTTP routes → modules

| Route | Module |
|-------|--------|
| `GET /health` | `main.py` or `core/health.py` |
| `/auth/*` | `auth/` |
| `/api/me`, `/api/me/profile`, `/api/trial/start` | `me/` |
| `/api/billing/*` | `billing/` |
| `/api/confusion/*` | `confusion/` |
| (library only) | `entitlements/`, `telemetry/` |

See [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md) §4 for the full API list.

---

## CI/CD (Docker + GitHub Actions)

Both apps ship as containers; **only `main` deploys to production**. Details: [`DEPLOY_CI.md`](./DEPLOY_CI.md).

| Workflow | Trigger | Action |
|----------|---------|--------|
| `ci.yml` | `pull_request` | Test/lint web + api; optional `docker build`; **no deploy** |
| `deploy.yml` | `push` to `main` | Build+push GHCR; deploy `gitabhyas-web` + `gitabhyas-api`; `alembic upgrade head` |

| Image | Dockerfile | Config |
|-------|------------|--------|
| **web** | `apps/web/Dockerfile` | Build-arg `VITE_API_URL` → prod API |
| **api** | `services/api/Dockerfile` | Runtime env: DB, Redis, JWT, CORS, Cashfree, OTel |

---

## `tools/confusion_import/`

```text
tools/confusion_import/
├── README.md                         # CSV columns; import to production DB with care
├── import_confusion.py               # upsert confusion_rows
├── requirements.txt                  # thin deps if not using services/api venv
└── samples/
    └── confusion.template.csv        # chapter, verse, verse_order, forced_prev_pada, …
```

Source PDFs can live in repo root `data/`; export to CSV offline, then import—never expose the full list via the web app.

---

## `docs/`

```text
docs/
├── PROJECT_HANDOFF.md
├── TECH_STACK.md
├── FOLDER_STRUCTURE.md               # this file
├── DEPLOY_CI.md
├── TWO_PERSON_PHASE_PLAN.md
├── er-diagram.md
├── API_CONTRACT.md                   # live JSON shapes (Phase 0)
├── GitaRecite-PRD.pdf
└── generate_prd_pdf.py
```

---

## Local stack (`docker-compose.yml`)

```text
# Default profile: infra only — run web/api on host (fast dev)
services:
  valkey:            # Redis protocol (OTP, rate limits)
  otel-collector:
  jaeger:            # trace UI (or SigNoz)

# Optional profile `full`:
  web:               # build context apps/web
  api:               # build context services/api; depends_on valkey
```

---

## Current repo vs target

| Today | Target |
|-------|--------|
| `docs/*` | Keep; add/update CI docs |
| `data/verse.json` | Also `apps/web/public/data/verse.json` after web move |
| `data/*.pdf` | Import sources only; not under `apps/web/public` |
| No `apps/`, `services/`, `.github/` | Phase 0 + Phase 6 (ship) |

---

## Vertical slice → folders (ownership)

| Slice | Primary paths |
|-------|----------------|
| Schema | `services/api/alembic/`, `app/models/` |
| Drill | `apps/web/src/features/drill/`, `lib/verseOrder.ts` |
| Auth | `app/auth/`, `apps/web/src/features/auth/` |
| Account | `app/me/`, `app/entitlements/`, profile/trial UI |
| Billing | `app/billing/`, `apps/web/src/features/plans/` |
| Confusion | `app/confusion/`, `tools/confusion_import/`, `features/confusion/` |
| Ship | `.github/workflows/`, both `Dockerfile`s, `docker-compose.yml`, `docs/DEPLOY_CI.md`, `app/telemetry/` |

---

*End of FOLDER_STRUCTURE.md*