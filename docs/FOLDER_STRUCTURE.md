# Gita Recite — Monorepo folder structure

**Read with:** [`TECH_STACK.md`](./TECH_STACK.md), [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md)  
**Updated:** Dec 2026  

Target layout for Phase 0 onward. The repo may start as `docs/` + `data/` only; scaffold `frontend/` and `backend/` when bootstrapping.

This file is the **path source of truth** (`frontend/`, `backend/`).

---

## Root

```text
gita-recite/                          # or Gitabhyas (same layout)
├── .github/
│   └── workflows/
│       ├── api-ci.yml                # lint/test → Docker → deploy
│       └── (optional) api-migrate.yml
├── frontend/                         # React 19 + Vite + TS → Vercel
├── backend/                          # FastAPI layered monolith
├── tools/
│   └── confusion_import/             # offline PDF/CSV → confusion_rows
├── docs/                             # product + contract
├── data/                             # source assets (not shipped to users)
│   ├── verse.json                    # copy/sync → frontend/public/data/
│   └── *.pdf                         # confusion source PDFs (git or gitignore)
├── docker-compose.yml                # optional: local Valkey + OTel Collector + Jaeger
├── .gitignore
└── README.md
```

Run locally: `cd frontend && npm run dev`; `cd backend && uvicorn app.main:app`.

---

## Layers (backend)

Call direction is one-way:

```text
api/routes  →  services  →  repositories + adapters  →  db/models
```

| Layer | Role |
|-------|------|
| `api/routes` | HTTP only: status codes, deps, call a service, return a schema |
| `schemas` | Pydantic **request/response** — public contract (`API_CONTRACT.md`) |
| `services` | Business rules (entitlements, trial, Show window, teaser %, webhook apply) |
| `repositories` | SQLAlchemy queries; always `deleted = FALSE` |
| `db/models` | ORM tables — **not** API JSON |
| `adapters` | Redis, SMS, Cashfree HTTP — not Postgres |

Routes never import `db.models`. Repositories never import API schemas. Services map ORM → schema (or a small mapper). Redis OTP is an **adapter**, not a repository.

---

## `frontend/`

```text
frontend/
├── public/
│   └── data/
│       └── verse.json                # Gita text (CDN/static)
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── api/                          # fetch + TanStack Query (DTOs match backend schemas)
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
├── .env.example                      # VITE_API_URL
└── vercel.json                       # Vercel root directory: frontend
```

**Do not add** `public/confusion.json`. Hard-śloka list stays in Postgres; practice is one round at a time via API.

---

## `backend/`

```text
backend/
├── app/
│   ├── main.py                       # FastAPI app, CORS, include api.router
│   ├── config.py                     # pydantic-settings (DATABASE_URL, REDIS, JWT, OTEL, …)
│   ├── api/
│   │   ├── deps.py                   # get_current_user, rate limits (uses core + db session)
│   │   ├── router.py                 # include all route modules
│   │   └── routes/                   # HTTP handlers only
│   │       ├── health.py             # GET /health
│   │       ├── auth_otp.py           # POST /auth/send-otp, verify-otp
│   │       ├── auth_sessions.py      # set-password, login, refresh, logout
│   │       ├── me.py                 # GET /api/me, PATCH /api/me/profile
│   │       ├── trial.py              # POST /api/trial/start
│   │       ├── billing_checkout.py   # POST /api/billing/checkout
│   │       ├── billing_webhook.py    # POST /api/billing/webhook/cashfree
│   │       └── confusion.py          # POST /api/confusion/next, /show
│   ├── schemas/                      # Pydantic request/response (not ORM)
│   │   ├── auth.py
│   │   ├── me.py
│   │   ├── billing.py
│   │   └── confusion.py
│   ├── services/                     # business logic; no FastAPI Request
│   │   ├── auth_service.py           # OTP verify, create user + FREE subscription
│   │   ├── session_service.py        # password, JWT, one-device revoke
│   │   ├── entitlement_service.py    # plan features ∪ trial; maxChapter; teaser %
│   │   ├── me_service.py
│   │   ├── trial_service.py
│   │   ├── billing_service.py        # checkout session; apply webhook events
│   │   ├── confusion_service.py      # pick row, askText, entitlement 403
│   │   └── show_window.py            # 7 verses by verse_order; free never ch 6+
│   ├── repositories/                 # SQL only
│   │   ├── user_repo.py
│   │   ├── session_repo.py
│   │   ├── plan_repo.py
│   │   ├── subscription_repo.py
│   │   ├── payment_repo.py
│   │   └── confusion_repo.py
│   ├── db/
│   │   ├── session.py                # engine, Session, get_db
│   │   ├── base.py                   # DeclarativeBase + soft-delete mixin
│   │   └── models/                   # SQLAlchemy tables
│   │       ├── user.py
│   │       ├── session.py
│   │       ├── plan.py
│   │       ├── subscription.py
│   │       ├── payment.py
│   │       ├── confusion.py
│   │       └── locale.py
│   ├── adapters/                     # external I/O
│   │   ├── redis.py                  # OTP TTL, rate limits
│   │   ├── sms.py
│   │   └── cashfree.py               # signature verify, hosted checkout HTTP
│   ├── core/
│   │   ├── security.py               # JWT encode/decode, password hash
│   │   ├── exceptions.py             # NotEntitled, OtpInvalid, TrialAlreadyUsed
│   │   └── logging.py                # structured JSON + trace context
│   └── telemetry/
│       ├── otel.py
│       └── middleware.py             # request_id (if not only OTel)
├── alembic/                          # migrations (not inside db/models)
│   ├── env.py                        # imports app.db.models
│   ├── script.py.mako
│   └── versions/                     # one migration owner per week
├── tests/
│   ├── api/                          # HTTP / auth headers
│   ├── services/                     # entitlements, show window, teaser, webhook apply
│   └── repositories/
├── Dockerfile
├── pyproject.toml
├── .env.example
└── README.md                         # uvicorn, migrate, env vars
```

Split `auth_otp` vs `auth_sessions` and `billing_checkout` vs `billing_webhook` so two people can own files without sharing one route module.

### HTTP routes → files

| Route | File |
|-------|------|
| `GET /health` | `app/api/routes/health.py` |
| `POST /auth/send-otp`, `/auth/verify-otp` | `app/api/routes/auth_otp.py` |
| `/auth/set-password`, `/login`, `/refresh`, `/logout` | `app/api/routes/auth_sessions.py` |
| `GET /api/me`, `PATCH /api/me/profile` | `app/api/routes/me.py` |
| `POST /api/trial/start` | `app/api/routes/trial.py` |
| `POST /api/billing/checkout` | `app/api/routes/billing_checkout.py` |
| `POST /api/billing/webhook/cashfree` | `app/api/routes/billing_webhook.py` |
| `POST /api/confusion/next`, `/show` | `app/api/routes/confusion.py` |
| (no HTTP) | `entitlement_service`, `show_window`, `telemetry/` |

See [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md) §4 for the full API list.

---

## `tools/confusion_import/`

```text
tools/confusion_import/
├── README.md                         # CSV columns, run against staging/prod DB
├── import_confusion.py               # upsert via confusion_repo / db.models
├── requirements.txt                  # thin deps if not using backend venv
└── samples/
    └── confusion.template.csv        # chapter, verse, verse_order, forced_prev_pada, …
```

Uses `backend` models/repos, **not** HTTP. Source PDFs live in repo `data/`; export to CSV offline — never expose the full list via the web app.

---

## `docs/`

```text
docs/
├── PROJECT_HANDOFF.md
├── TECH_STACK.md
├── FOLDER_STRUCTURE.md               # this file
├── TWO_PERSON_PHASE_PLAN.md
├── er-diagram.md
├── API_CONTRACT.md                   # live JSON shapes (Phase 0)
├── GitaRecite-PRD.pdf
└── generate_prd_pdf.py
```

---

## Optional local stack (`docker-compose.yml`)

```text
# Infra only — run API via uvicorn on host (backend/)
services:
  valkey:        # Redis protocol (OTP, rate limits)
  otel-collector:
  jaeger:        # traces UI (or SigNoz)
```

---

## Current repo vs target

| Today | Target |
|-------|--------|
| `docs/*` | Keep |
| `data/verse.json` | Also `frontend/public/data/verse.json` after web move |
| `data/*.pdf` | Import sources only; not under `frontend/public` |
| No `frontend/`, `backend/` | Create in Phase 0 (`TWO_PERSON_PHASE_PLAN.md`) |

---

## Vertical slice → folders (ownership)

Feature folders are gone on the API. Own **files** under `backend/app/…` plus `frontend/` screens. Do not both edit the same route file.

| Slice | Primary paths |
|-------|----------------|
| Schema | `backend/alembic/`, `backend/app/db/` |
| Drill | `frontend/src/features/drill/`, `frontend/src/lib/verseOrder.ts` |
| Auth (OTP) | `backend/app/api/routes/auth_otp.py`, `services/auth_service.py`, `adapters/sms.py`, `adapters/redis.py` |
| Auth (sessions) | `backend/app/api/routes/auth_sessions.py`, `services/session_service.py`, `frontend/src/features/auth/` |
| Account | `routes/me.py`, `routes/trial.py`, `me_service`, `trial_service`, `entitlement_service`, profile/trial UI |
| Billing | `billing_checkout.py` + plans UI vs `billing_webhook.py` + `adapters/cashfree.py` |
| Confusion | `routes/confusion.py`, `confusion_service`, `confusion_repo`, `tools/confusion_import/`, `frontend/.../confusion/` |
| Ship | `backend/app/telemetry/`, `.github/`, `backend/Dockerfile`, Vercel `frontend` |

---

*End of FOLDER_STRUCTURE.md*
