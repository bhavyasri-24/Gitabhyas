# Gitabhyas (Gita Recite)

**GitHub repo:** `gitabhyas`

Phone-first Bhagavad Gita recitation practice: **Ask** (2-word hint) → recite → **Show** (Telugu book layout, up to 7 ślokas).

This repo is a monorepo: **`frontend/`** (React) + **`backend/`** (FastAPI). Today you may only have `docs/` and `data/` until Phase 0 scaffolds the apps.

## Docs

| File | What |
|------|------|
| [`docs/PROJECT_HANDOFF.md`](docs/PROJECT_HANDOFF.md) | Product, schema, API sketch |
| [`docs/TECH_STACK.md`](docs/TECH_STACK.md) | Locked stack (React, FastAPI, Postgres, Redis, Cashfree, OTel) |
| [`docs/FOLDER_STRUCTURE.md`](docs/FOLDER_STRUCTURE.md) | Path source of truth (`frontend/`, `backend/` layers) |
| [`docs/DEPLOY_CI.md`](docs/DEPLOY_CI.md) | **CI** = Actions (test on PR); **CD** = Render (`main`) |
| [`docs/TWO_PERSON_PHASE_PLAN.md`](docs/TWO_PERSON_PHASE_PLAN.md) | Person A / B vertical slices |
| [`docs/er-diagram.md`](docs/er-diagram.md) | Database ER |
| [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) | Live API JSON (update per slice) |
| [`docs/GitaRecite-PRD.pdf`](docs/GitaRecite-PRD.pdf) | Simple PRD for stakeholders |

Layout details (routes → services → repositories → db) live in **`docs/FOLDER_STRUCTURE.md`**.

## Repo layout

```text
frontend/     # React 19 + Vite — CD: Render Static Site or Docker | CI: Actions on PR
backend/      # Python FastAPI layered monolith — CD: Render Docker | CI: Actions on PR
tools/        # confusion_import (offline PDF/CSV → Postgres)
docs/
data/         # verse.json + source PDFs (not shipped; never public confusion.json)
```

## Run locally (after Phase 0)

**Frontend**

```bash
cd frontend
cp .env.example .env          # VITE_API_URL=http://localhost:8000
npm install
npm run dev
```

**Backend**

```bash
cd backend
cp .env.example .env          # DATABASE_URL, REDIS_URL, JWT_SECRET, SMS_DRY_RUN=true
# create venv, install deps (see backend/README.md)
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

API health: `GET http://localhost:8000/health` → `{ "ok": true }`.

Optional: `docker-compose.yml` at repo root for Valkey (Redis) + OpenTelemetry Collector + Jaeger.

## Rules

- Never commit `.env`.
- Never put the hard-śloka list in `frontend/public/` (no `confusion.json`).
- Gita text: `data/verse.json` → copy to `frontend/public/data/verse.json`.
- Confusion PDFs in `data/` are import sources only (`tools/confusion_import/`).
