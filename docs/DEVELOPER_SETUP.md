# Gitabhyas — Developer setup (step by step)

Use this doc as the **single runbook**. Each step says **what to do** and **why**.

**Repo layout:** `frontend/` = React + Vite (npm) · `backend/` = FastAPI (uv) · `docs/` = product and architecture.

---

## 0. Understand what runs where (no commands yet)

| What | Port | URL | Why two ports |
|------|------|-----|----------------|
| **Web app** (Vite dev server) | **5173** | http://localhost:5173 | Serves HTML/JS during development |
| **API** (Uvicorn) | **8000** | http://localhost:8000/health | Serves JSON; same port in prod pattern |

The browser loads the UI from **5173** and calls the API on **8000**.  
`frontend/.env` → `VITE_API_URL=http://localhost:8000` tells the UI where the API lives (not which port Vite uses).

---

## 1. One-time setup on your laptop

Do these once (or again after cloning on a new machine).

### Step 1.1 — Install **uv** (Python tool for the backend)

**What:** Install the `uv` program.

**Why:** Backend deps and virtualenv are managed by **uv**, not `pip`. CI uses the same flow.

**Windows (PowerShell):**

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

**Check:** `uv --version` prints a version.

---

### Step 1.2 — Use **Node + npm** you already have (frontend)

**What:** Confirm Node works. This repo does **not** force an exact Node version locally.

**Why:** You develop with your system Node (e.g. v24). CI uses `frontend/.nvmrc` as a hint only.

**Check:**

```powershell
node -v
npm -v
```

---

### Step 1.3 — Backend dependencies (`uv sync`)

**What:**

```powershell
cd backend
uv sync
```

**Why:**

- Reads `uv.lock` → installs **exact** package versions (same as CI).
- Creates `backend/.venv` automatically.
- Installs the `app` package so `uv run pytest` / `uv run uvicorn` work.

**Optional:** `cp .env.example .env` — only needed when you add database/auth; `/health` works without a filled `.env`.

---

### Step 1.4 — Frontend dependencies (`npm install`)

**What:**

```powershell
cd frontend
copy .env.example .env
npm install
```

**Why:**

- `npm install` creates `frontend/node_modules/` with Vite, React, `@vitejs/plugin-react`, etc.
- Without this folder, `npm run dev` fails (e.g. “Cannot find package '@vitejs/plugin-react'”).
- `.env` is gitignored; it holds `VITE_API_URL` for your machine.

**Check:** Folder `frontend/node_modules` exists and is large.

---

### Step 1.5 — Verify both sides (optional but recommended)

**What:**

```powershell
cd backend
uv run pytest

cd ..\frontend
npm run build
```

**Why:** Same checks CI runs on a PR (backend tests + frontend production build).

---

## 2. Every day: run the app (two terminals)

You need **two terminals** open. Order: start API first, then web.

### Step 2.1 — Terminal A: start the API

**What:**

```powershell
cd backend
uv run uvicorn app.main:app --reload --port 8000
```

**Why:**

- **uv run** uses `backend/.venv` without activating it.
- **--reload** restarts when you edit Python files.
- **8000** matches `VITE_API_URL` in `frontend/.env`.

**Check:** Open http://localhost:8000/health → `{"ok":true}`.

Leave this terminal running.

---

### Step 2.2 — Terminal B: start the web app

**What:**

```powershell
cd frontend
npm run dev
```

**Why:**

- Runs the **Vite** dev server on **5173** with hot reload for React.

**Check:** Open http://localhost:5173 → Gitabhyas page; if API is up, it should show API status **ok**.

Leave this terminal running.

---

### Step 2.3 — Stop for the day

**What:** Focus each terminal and press **Ctrl+C**.

**Why:** Frees ports 8000 and 5173.

---

## 2.4 Supabase `DATABASE_URL` (fix `ENOTFOUND db.*.supabase.co`)

**Symptom:** `getaddrinfo ENOTFOUND db.<project-ref>.supabase.co` (Node, IDE, or psycopg2).

**Cause:** The **Direct connection** host is often **IPv6-only**. Some Windows networks or tools cannot resolve or reach it.

**Fix:**

1. [Supabase Dashboard](https://supabase.com/dashboard) → your project → **Project Settings** → **Database**.
2. If the project is **Paused**, click **Restore** (free tier).
3. Under **Connection string**, choose **URI** and **Session pooler** (or **Transaction pooler**), **not** “Direct connection”.
4. Copy the URI. It should look like:
   `postgresql://postgres.<project-ref>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres`
5. In `backend/.env`, set **SQLAlchemy** driver (Windows-friendly):

```env
DATABASE_URL=postgresql+psycopg2://postgres.<project-ref>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres
```

(Replace `postgresql://` with `postgresql+psycopg2://`; URL-encode special characters in the password.)

**Quick test:**

```powershell
cd backend
uv run alembic current
```

Auth routes need a working DB **and** `REDIS_URL` (local Redis or Upstash).

---

## 2.5 Redis via Docker (OTP / `send-otp`)

**Symptom:** `ConnectionRefusedError` or `Error 10061 connecting to localhost:6379` when calling `/auth/send-otp`.

**What:** Start **Valkey** (Redis-compatible) from the repo root.

**Prerequisites:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running on Windows.

**Commands** (repo root, not `backend/`):

```powershell
cd <path-to-repo-root>
docker compose up -d
docker compose ps
```

You should see `valkey` **healthy** and port `6379` published.

**Env** (already the default):

```env
REDIS_URL=redis://localhost:6379/0
```

Restart the API, then try **Send OTP** again. Check Uvicorn logs for `SMS_DRY_RUN otp`.

**Stop Redis when done:**

```powershell
docker compose down
```

**Alternative:** Upstash free tier — paste `rediss://…` into `REDIS_URL` (no Docker).

---

## 2.6 Cashfree billing (optional — paid plans)

**What:** Enable hosted checkout after you have **sandbox** keys from [Cashfree Merchant Dashboard](https://merchant.cashfree.com/) → Developers → API Keys.

**Env** (`backend/.env`, see `backend/.env.example`):

```env
CASHFREE_ENABLED=true
CASHFREE_CLIENT_ID=<sandbox client id>
CASHFREE_CLIENT_SECRET=<sandbox secret>
CASHFREE_ENV=sandbox
CASHFREE_RETURN_URL=http://localhost:5173/billing/return
CASHFREE_NOTIFY_URL=https://<your-public-host>/api/billing/webhook/cashfree
```

**Why:**

- `CASHFREE_RETURN_URL` — browser comes back to `/billing/return?order_id=…` (frontend polls order status; does **not** grant plan by itself).
- `CASHFREE_NOTIFY_URL` — Cashfree must reach your API over **HTTPS**. Locally use **ngrok** (`ngrok http 8000`) and register the same URL in the dashboard under Webhooks.

**Prerequisites:** `alembic upgrade head` (includes payment indexes), logged-in user, `VITE_API_URL` set in `frontend/.env`.

**Test flow:** Log in → http://localhost:5173/plans → Subscribe → sandbox pay → `GET /api/me` shows paid plan after webhook or refresh on return page.

Full runbook: [`docs/BILLING.md`](./BILLING.md). **Teammate checklist:** root [`README.md`](../README.md) § Teammate quick start + § Test billing with ngrok.

---

## 3. What files mean (so you do not commit the wrong thing)

| File / folder | Commit to git? | Why |
|---------------|----------------|-----|
| `frontend/package.json` | Yes | Lists npm packages and scripts |
| `frontend/package-lock.json` | Yes | Locks npm versions for CI (`npm ci`) |
| `frontend/.env` | **No** | Secrets / local URLs |
| `frontend/.env.example` | Yes | Template without secrets |
| `frontend/node_modules/` | **No** | Recreated with `npm install` |
| `backend/pyproject.toml` | Yes | Python project + dependency ranges |
| `backend/uv.lock` | Yes | Locked versions for CI (`uv sync --frozen`) |
| `backend/.env` | **No** | `DATABASE_URL`, `JWT_SECRET`, etc. |
| `backend/.venv/` | **No** | Recreated with `uv sync` |

---

## 4. When you change dependencies

### Frontend (npm)

**What:** `npm install <package>` or edit `package.json`, then commit `package-lock.json`.

**Why:** Teammates and CI get the same tree via `npm ci`.

### Backend (uv)

**What:**

```powershell
cd backend
uv add <package>          # runtime
# or: uv add --dev <package>
# or: edit pyproject.toml → uv lock → uv sync
```

**Why:** `uv.lock` must match `pyproject.toml`; CI fails if you forget the lockfile (`uv sync --frozen`).

---

## 5. What GitHub CI does on each PR

**Trigger:** Pull request targeting `main`, or **push** to `main`.

**Backend job — why each step:**

1. `uv sync --frozen` — install exactly what’s in `uv.lock`.
2. `uv run ruff check` — lint Python.
3. `uv run pytest` — run tests (e.g. `/health`).

**Frontend job — why each step:**

1. Install Node (from `frontend/.nvmrc`).
2. `npm ci && npm run build` — only if `package-lock.json` exists.

**Why CI matters:** Catches broken code before merge; mirrors what you should run locally in §1.5.

---

## 6. Python version note (still pinned)

**What:** Backend is **Python 3.12** (`requires-python` in `pyproject.toml`). Local pin: `backend/.python-version` (e.g. 3.12.8 via `uv`).

**Why:** Minor 3.12.x differences are OK. CI uses `python-version: "3.12"` on GitHub runners (new Ubuntu images may not offer every patch, e.g. 3.12.8 on 26.04).

**If needed:** `cd backend` → `uv python install 3.12.8` → `uv sync`.

---

## 7. uv command cheat sheet (backend only)

| Goal | Command | Why |
|------|---------|-----|
| Install / refresh env | `uv sync` | Dev deps + project install |
| CI-style install | `uv sync --frozen` | Fail if lockfile stale |
| Run a tool | `uv run pytest` | Uses project `.venv` |
| Run API | `uv run uvicorn app.main:app --reload --port 8000` | Same |
| Add library | `uv add httpx` | Updates `pyproject.toml` + `uv.lock` |

Full docs: https://docs.astral.sh/uv/

---

## 8. What to build next (product order)

| Order | Step | Why |
|-------|------|-----|
| 1 | Copy `data/verse.json` → `frontend/public/data/verse.json` | Drill UI loads verses as static JSON (v1 design) |
| 2 | Build drill UI from PRD (`docs/GitaRecite-PRD.pdf`) | Client-only practice before auth |
| 3 | Supabase + Alembic (`uv add sqlalchemy`, migrations) | Users, plans, persistence |
| 4 | Update `docs/API_CONTRACT.md` when you add routes | Frontend and backend stay aligned |
| 5 | Push PR → green CI → merge | Validates lockfiles and tests |

More detail: `docs/TWO_PERSON_PHASE_PLAN.md`, `docs/PROJECT_HANDOFF.md`.

---

## 9. Troubleshooting (symptom → fix)

| Symptom | Fix | Why |
|---------|-----|-----|
| `Cannot find package '@vitejs/plugin-react'` | `cd frontend` → `npm install` | Missing `node_modules` |
| Vite path mentions `C:\Users\Admin\node_modules` | `npm install` inside `frontend/` | Vite must use **project** deps |
| UI says API unreachable | Start Terminal A (uvicorn on 8000) | UI cannot reach a stopped API |
| Browser blocks `/health` from UI | Restart API after CORS in `backend/app/main.py` | CORS allows `http://localhost:5173` |
| `uv sync --frozen` fails on CI | Run `uv lock` locally, commit `uv.lock` | Lock out of date vs `pyproject.toml` |

---

*From here on, follow sections **1** (once) and **2** (daily). For architecture, see `TECH_STACK.md` and `FOLDER_STRUCTURE.md`.*