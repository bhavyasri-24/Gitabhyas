# Gita Recite — Monorepo folder structure

**Read with:** [`TECH_STACK.md`](./TECH_STACK.md), [`PROJECT_HANDOFF.md`](./PROJECT_HANDOFF.md)  
**Updated:** Dec 2026  

Target layout for Phase 0 onward. The repo may start as `docs/` + `data/` only; scaffold `apps/` and `services/` when bootstrapping.

---

## Root

```text
gita-recite/                          # or Gitabhyas (same layout)
├── .github/
│   └── workflows/
│       ├── api-ci.yml                # lint/test → Docker → deploy
│       └── (optional) api-migrate.yml
├── apps/
│   └── web/                          # React 19 + Vite + TS → Vercel
├── services/
│   └── api/                          # FastAPI modular monolith
├── tools/
│   └── confusion_import/             # offline PDF/CSV → confusion_rows
├── docs/                             # product + contract
├── data/                             # optional: source assets (not shipped to users)
│   ├── verse.json                    # copy/sync → apps/web/public/data/
│   └── *.pdf                         # confusion source PDFs (git or gitignore)
├── docker-compose.yml                # optional: local Valkey + OTel Collector + Jaeger
├── .gitignore
└── README.md
```

---

## `apps/web/` (frontend)

```text
apps/web/
├── public/
│   └── data/
│       └── verse.json                # Gita text (CDN/static)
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
├── .env.example                      # VITE_API_URL
└── vercel.json                       # optional: root directory apps/web
```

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

## `tools/confusion_import/`

```text
tools/confusion_import/
├── README.md                         # CSV columns, run against staging/prod DB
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
├── TWO_PERSON_PHASE_PLAN.md
├── er-diagram.md
├── API_CONTRACT.md                   # live JSON shapes (Phase 0)
├── GitaRecite-PRD.pdf
└── generate_prd_pdf.py
```

---

## Optional local stack (`docker-compose.yml`)

```text
# Infra only — run API via uvicorn on host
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
| `data/verse.json` | Also `apps/web/public/data/verse.json` after web move |
| `data/*.pdf` | Import sources only; not under `apps/web/public` |
| No `apps/`, `services/` | Create in Phase 0 (`TWO_PERSON_PHASE_PLAN.md`) |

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
| Ship | `app/telemetry/`, `.github/`, Docker, Vercel config |

---

*End of FOLDER_STRUCTURE.md*