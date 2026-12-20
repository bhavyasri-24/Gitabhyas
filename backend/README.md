# Gitabhyas API (`backend/`)

Python **3.12.8** · dependencies managed with **[uv](https://docs.astral.sh/uv/)**.

See `backend/.python-version` and [`docs/DEVELOPER_SETUP.md`](../docs/DEVELOPER_SETUP.md).

## Install uv (once per machine)

**Windows (PowerShell):**

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

**macOS/Linux:**

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

## Local setup

`uv` creates `backend/.venv` automatically and installs from **`uv.lock`**.

```bash
cd backend
uv python install 3.12.8    # optional; uses .python-version
uv sync                      # install project + dev deps
cp .env.example .env
uv run uvicorn app.main:app --reload --port 8000
```

Common commands:

| Command | Purpose |
|---------|---------|
| `uv sync` | Install / update deps from lockfile |
| `uv add <pkg>` | Add runtime dependency + update lock |
| `uv add --dev <pkg>` | Add dev dependency |
| `uv run pytest` | Run tests in project env |
| `uv run ruff check app tests` | Lint |
| `uv lock` | Refresh `uv.lock` after `pyproject.toml` edits |

`GET http://localhost:8000/health` → `{ "ok": true }`.

## Database (Alembic)

Set `DATABASE_URL` in `.env` (Supabase **pooler** URL). **Must** use driver **`postgresql+psycopg2://`** (not `postgresql+psycopg://` — psycopg v3 needs extra binaries on Windows).

```bash
cd backend
uv sync
uv run alembic upgrade head
```

Reference data (locale `te`, features, plans FREE/CHAPTERS/PRO/CONFUSION) is applied by the initial migration.

Never commit `.env`.

## Auth

OTP + onboarding + sessions under `/auth/*`. Requires **Redis** (`REDIS_URL`) and migrated Postgres.

- Flow and Redis keys: [`docs/AUTH.md`](../docs/AUTH.md)
- JSON: [`docs/API_CONTRACT.md`](../docs/API_CONTRACT.md)

## Account (`/api/me`)

- `GET /api/me` — plan, `max_chapter`, features, trial, profile (JWT).
- Entitlements: [`app/services/entitlement_service.py`](app/services/entitlement_service.py) (plan ∪ trial; paid period expiry).

## Billing (Cashfree)

Implemented when `CASHFREE_ENABLED=true` in `.env`:

| Route | Purpose |
|-------|---------|
| `POST /api/billing/checkout` | Create order → `checkout_url` |
| `GET /api/billing/orders/{order_id}` | Status + pull-reconcile with Cashfree |
| `POST /api/billing/webhook/cashfree` | Signed webhooks (no JWT) |

Run migration `20251219_0002` (payment indexes) via `alembic upgrade head`.

**Credentials, ngrok, teammate steps:** root [`README.md`](../README.md) · [`docs/BILLING.md`](../docs/BILLING.md) · env: [`.env.example`](.env.example)

## Tests

```bash
uv run pytest
uv run ruff check app tests
```