# Gitabhyas — Deploy & CI/CD

**Repo:** `gitabhyas` (GitHub monorepo)  
**Read with:** [`TECH_STACK.md`](./TECH_STACK.md), [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md)  

**Policy:** **CI** = GitHub Actions (test on PR). **CD** = Render (deploy on `main`). **Production only** — no cloud staging. Validate locally + green PR checks before merge.

---

## Summary (recommended)

| Piece | Tool | Role | When |
|-------|------|------|------|
| **CI** | **GitHub Actions** (`ci.yml`) | **Test & verify** — lint, `npm run build`, `pytest`; optional `docker build` **without push** | Every **pull request** and **push to `main`** |
| **CD** | **Render** | **Build & deploy** — clones repo on push to `main`, builds web + API, runs containers | Push to **`main`** |

**CI does not deploy.** **Render does not run your PR checks** — merge only after Actions is green (branch protection recommended).

There is **no GHCR required** for this model: Render builds Docker images (or static `dist/`) on each deploy.

---

## Flow diagram

```mermaid
flowchart TB
  subgraph dev [Developers]
    PR[Open pull request]
    MERGE[Merge to main]
  end

  subgraph github [GitHub gitabhyas]
    REPO[(frontend/ backend/)]
  end

  subgraph gha [GitHub Actions CI only]
    CI[ci.yml]
    FE[Job: frontend - build test]
    BE[Job: backend - pytest]
    CI --> FE
    CI --> BE
  end

  subgraph render [Render CD]
    RD[Auto-deploy on main]
    WEB[Service: gitabhyas-web]
    API[Service: gitabhyas-api]
    RD --> WEB
    RD --> API
  end

  subgraph managed [External]
    DB[(Supabase Postgres)]
    REDIS[(Upstash Redis)]
  end

  PR --> REPO --> CI
  MERGE --> REPO --> RD
  API --> DB
  API --> REDIS
  WEB -->|VITE_API_URL| API
```

---

## Environments

| Environment | Where | When it updates |
|-------------|--------|-----------------|
| **Local** | `npm run dev`, `uvicorn`, `docker compose` | Developer machine |
| **CI** | GitHub Actions | Pull request — **no deploy** |
| **Production** | Render (two services) | **`main`** push |

**Pre-production checks:** green `ci.yml` on PR; S1–S4 paired locally; after first deploy, sandbox Cashfree/SMS against **production API URL** if needed.

---

## Render (CD) — production hosting

Connect the GitHub repo in [Render](https://render.com) (GitHub App). **Auto-Deploy:** `main`.

### Two services

| Render service | Repo path | Build type | Notes |
|----------------|-----------|------------|--------|
| **gitabhyas-web** | `frontend/` | **Static Site** (`npm run build` → `dist/`) **or** **Docker** (`frontend/Dockerfile` + nginx) | Set **`VITE_API_URL` at build time** to production API URL |
| **gitabhyas-api** | `backend/` | **Docker** (`backend/Dockerfile`) recommended | **Always-on** plan for Cashfree webhooks |

**Example URLs:**

- Web: `https://gitabhyas-web.onrender.com`
- API: `https://gitabhyas-api.onrender.com`

Postgres and Redis are **not** on Render — use env vars on the API service (`DATABASE_URL`, `REDIS_URL`, …).

### Who builds Docker images?

On this path, **Render builds** on deploy (from `Dockerfile` in the repo). GitHub Actions only **verifies** that build/tests would succeed on PRs.

### Render environment variables

| Service | Build-time | Runtime |
|---------|------------|---------|
| **Web** | `VITE_APP_ENV=production`, `VITE_API_URL=https://gitabhyas-api.onrender.com` (https, not ngrok), `VITE_MSG91_OTP_ENABLED=true`, `VITE_MSG91_WIDGET_ID`, `VITE_MSG91_TOKEN_AUTH` — see `frontend/.env.production.example` | Usually none |
| **API** | — | `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `CORS_ORIGINS` (web URL), Cashfree, OTel, SMS |

### Migrations

Run **`alembic upgrade head`** against production `DATABASE_URL`:

- Render **pre-deploy command** on API service, **or**
- Manual / one-off job when merging schema PRs (coordinate migration owner).

### CORS & cookies

- API `CORS_ORIGINS`: production web origin (e.g. `https://gitabhyas-web.onrender.com`).
- SPA: `credentials: true` if refresh uses **httpOnly** cookie.
- HTTPS on both Render URLs.

---

## GitHub Actions (CI) — what goes in the repo

```text
.github/workflows/
└── ci.yml          # required: pull_request → test + build, no deploy
```

Optional later (not needed for Render CD):

```text
└── deploy.yml      # advanced: push main → GHCR + trigger host (see below)
```

### `ci.yml` — pull requests and pushes to `main`

**Purpose:** Answer *“Is this change safe to merge?”* — **testing and build verification**, not deployment.

| Job | Path filter | Typical steps |
|-----|-------------|----------------|
| **frontend** | `frontend/**` | `npm ci` → optional lint → `VITE_API_URL=http://localhost:8000 npm run build` |
| **backend** | `backend/**` | install deps → optional `ruff` → **`pytest`** → optional `docker build` (**no push**) |

**Triggers:**

```yaml
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
```

**Pinned runtimes in CI** (match [`DEVELOPER_SETUP.md`](./DEVELOPER_SETUP.md)):

```yaml
python-version: "3.12"
node-version-file: frontend/.nvmrc   # e.g. 24 — major line for CI
```

**Secrets for basic CI:** none required (use dummy `VITE_API_URL` for frontend build).

**Branch protection (recommended):** require `ci` checks to pass before merging to `main`.

---

## Sequence: PR → merge → live

```mermaid
sequenceDiagram
  participant Dev as Developer
  participant GH as GitHub
  participant GHA as GitHub Actions
  participant R as Render
  participant U as User

  Dev->>GH: Open PR
  GH->>GHA: ci.yml
  GHA->>GHA: frontend build + backend pytest
  GHA-->>Dev: PR checks pass or fail

  Dev->>GH: Merge to main
  GH->>R: Webhook new commit
  R->>R: Build and deploy web + API
  U->>R: Production URLs
```

---

## Local Docker

| Command | Purpose |
|---------|---------|
| `docker compose up valkey jaeger` | Infra only; run web/api on host |
| `docker compose --profile full up` | Optional: local parity with Render Dockerfiles |

See [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md) for `Dockerfile`, `nginx.conf` (if using web Docker on Render).

---

## Rollback (Render)

- Render Dashboard → service → **Redeploy** previous successful deploy.
- DB: prefer forward-fix Alembic migrations; downgrade only when reversible.

---

## Advanced (optional): CD entirely in GitHub Actions

Use only if you want Actions to **push images** and control deploy timing:

| Step | Action |
|------|--------|
| `deploy.yml` on `main` | `docker build` → push **GHCR** (`ghcr.io/<org>/gitabhyas-web`, `gitabhyas-api`) |
| Render | **Deploy existing image from registry** + GHCR credentials, **or** POST **deploy hook** after push |
| Secrets | In GitHub `production` environment: registry, `RENDER_DEPLOY_HOOK_*`, etc. |

Fly / Railway follow the same GHCR pattern. **Default for Gitabhyas: Render builds from Git — skip GHCR until you need it.**

---

## Optional: cloud staging later

Separate Render services + **separate** Postgres project on branch `staging` — do not share production DB.

---

*End of DEPLOY_CI.md*