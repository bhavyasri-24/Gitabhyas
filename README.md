# Gitabhyas (Gita Recite)

**GitHub repo:** `gitabhyas`

Phone-first Bhagavad Gita recitation practice: **Ask** (2-word hint) → recite → **Show** (Telugu book layout, up to 7 ślokas).

Monorepo: **`frontend/`** (React) + **`backend/`** (FastAPI).

## What works today

| Area | Status |
|------|--------|
| Drill UI (filters, uvacha helpers, Show window) | Done |
| Postgres schema, Alembic, plan seeds | Done |
| Auth (OTP, onboarding, JWT sessions, one device) | Done — needs Redis + DB |
| `GET /api/me` (plan, features, trial union, profile) | Done |
| Drill entitlements from `/api/me` when `VITE_API_URL` set | Done |
| Cashfree checkout + webhook + `/plans` UI | Code done — needs sandbox keys + **ngrok or deployed API** for webhooks |
| Trial start, profile PATCH, confusion API | Not started |

Details: [`docs/ORCHESTRATION_STATUS.md`](docs/ORCHESTRATION_STATUS.md).

---

## Teammate quick start

Share **secrets in chat / password manager** — never commit `backend/.env` or `frontend/.env`.

### 1. Clone and env files

```bash
git clone <repo-url> gitabhyas
cd gitabhyas
```

```bash
# Frontend
cd frontend
cp .env.example .env
npm install

# Backend
cd ../backend
cp .env.example .env
uv sync
uv run alembic upgrade head
```

Fill **`backend/.env`** (minimum):

| Variable | Notes |
|----------|--------|
| `DATABASE_URL` | Supabase **pooler** URI with `postgresql+psycopg2://` — see [`docs/DEVELOPER_SETUP.md`](docs/DEVELOPER_SETUP.md) §2.4 |
| `REDIS_URL` | `redis://localhost:6379/0` after `docker compose up -d` at repo root |
| `JWT_SECRET`, `OTP_HMAC_PEPPER` | Strong random strings (match team or generate per dev) |
| `SMS_DRY_RUN=true` | Recommended until MSG91 is wired (`backend/app/adapters/sms.py` stub) |

Fill **`frontend/.env`**:

| Variable | Notes |
|----------|--------|
| `VITE_API_URL` | `http://localhost:8000` |

### 2. Redis (OTP)

From **repo root**:

```bash
docker compose up -d
```

### 3. Run (three terminals for billing test)

| Terminal | Command | Purpose |
|----------|---------|---------|
| A | `cd backend && uv run uvicorn app.main:app --reload --port 8000` | API |
| B | `cd frontend && npm run dev` | Web UI |
| C | `ngrok http 8000` | Public HTTPS → local API (**billing webhooks only**) |

### 4. URLs in the browser (you + teammate)

| Page | URL |
|------|-----|
| App / drill | http://localhost:5173 |
| Login + practice | Same (auth when `VITE_API_URL` is set) |
| Plans | http://localhost:5173/plans |
| After payment | http://localhost:5173/billing/return?order_id=… (Cashfree redirects here) |
| API health | http://localhost:8000/health |

**Do not** use the ngrok URL as the main app URL. The UI stays on **5173**; the browser still calls the API on **localhost:8000**.

### 5. Tests before PR

```bash
cd backend && uv run pytest -q
cd ../frontend && npm run build
```

---

## Test billing with Cashfree + ngrok

Cashfree must POST webhooks to your machine over **HTTPS**. Only this path must be public:

```text
POST https://<your-ngrok-host>/api/billing/webhook/cashfree
```

### Credentials (sandbox)

1. [Cashfree Merchant Dashboard](https://merchant.cashfree.com/) → **Test / sandbox** mode.
2. **Developers → API Keys** → Client ID + Secret.
3. **Developers → Webhooks** — deliveries use the `notify_url` from **Create Order** (our `CASHFREE_NOTIFY_URL`).

Each developer can use **their own ngrok tunnel** and keys, or share one sandbox app (share Client ID/Secret securely).

### `backend/.env` (billing block)

Copy from [`backend/.env.example`](backend/.env.example). Example when ngrok shows:

`Forwarding  https://your-subdomain.ngrok-free.dev -> http://localhost:8000`

```env
CASHFREE_ENABLED=true
CASHFREE_CLIENT_ID=<sandbox client id>
CASHFREE_CLIENT_SECRET=<sandbox secret>
CASHFREE_ENV=sandbox
CASHFREE_API_VERSION=2023-08-01
CASHFREE_RETURN_URL=http://localhost:5173/billing/return
CASHFREE_NOTIFY_URL=https://your-subdomain.ngrok-free.dev/api/billing/webhook/cashfree
```

Restart **Uvicorn** after editing `.env`. Start a **new** checkout after changing `CASHFREE_NOTIFY_URL` (each order embeds that URL).

Optional ngrok with a fixed domain (if your plan supports it):

```bash
ngrok http 8000 --url https://your-subdomain.ngrok-free.dev
```

### Verify webhook reachability

```powershell
curl -X POST "https://your-subdomain.ngrok-free.dev/api/billing/webhook/cashfree" -H "Content-Type: application/json" -d "{}"
```

Expect **401** (invalid signature) — not connection refused.

### Payment test flow

1. Terminals: API, frontend, ngrok running.
2. Log in at http://localhost:5173.
3. Open http://localhost:5173/plans → **Subscribe** (CHAPTERS / PRO / CONFUSION).
4. Complete **sandbox** payment on Cashfree.
5. Return page polls order status; plan updates when webhook or reconcile runs.
6. Confirm: logged-in `GET /api/me` shows new `plan.id` (or refresh on return page).

**Money rule:** Plan upgrades come from **webhook / `GET /api/billing/orders/{id}` reconcile**, not from the return page alone. If the UI stops polling, a late webhook still upgrades the account.

More detail: [`docs/BILLING.md`](docs/BILLING.md).

---

## Prerequisites (pinned versions)

| Runtime | Version | Where |
|---------|---------|--------|
| **Node.js** | **20+** (CI uses `.nvmrc`) | `frontend/.nvmrc` |
| **Python** | **3.12.8** | `backend/.python-version` |

Full setup: [`docs/DEVELOPER_SETUP.md`](docs/DEVELOPER_SETUP.md).

## Docs

| File | What |
|------|------|
| [`docs/DEVELOPER_SETUP.md`](docs/DEVELOPER_SETUP.md) | Step-by-step setup, DB, Redis, ngrok §2.6 |
| [`docs/BILLING.md`](docs/BILLING.md) | Cashfree webhooks, clocks, production |
| [`docs/AUTH.md`](docs/AUTH.md) | OTP, sessions, Redis keys |
| [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) | Live API JSON |
| [`docs/PROJECT_HANDOFF.md`](docs/PROJECT_HANDOFF.md) | Product, schema |
| [`docs/TECH_STACK.md`](docs/TECH_STACK.md) | Locked stack |
| [`docs/FOLDER_STRUCTURE.md`](docs/FOLDER_STRUCTURE.md) | Paths (`frontend/`, `backend/` layers) |
| [`docs/ORCHESTRATION_STATUS.md`](docs/ORCHESTRATION_STATUS.md) | Living checklist |
| [`backend/README.md`](backend/README.md) | API commands, routes |

## Repo layout

```text
frontend/     # React 19 + Vite
backend/      # FastAPI layered monolith
tools/        # confusion_import
docs/
data/         # verse.json + source PDFs (never public confusion.json)
```

## Rules

- Never commit `.env` (use `.env.example` as template).
- Never put the hard-śloka list in `frontend/public/` (no `confusion.json` / `confusion-groups.json`).
- Confusion groups: `backend/gita_data/confusion-groups.json` only — build via `python scripts/build_confusion_groups.py`.
- Gita text: `data/verse.json` → `frontend/public/data/verse.json` (verse corpus only).
- Payment upgrades: **webhook + reconcile only** — not browser return URL alone.