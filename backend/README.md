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

Never commit `.env`.