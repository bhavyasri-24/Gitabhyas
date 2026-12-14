# Gitabhyas — Deploy & CI/CD

**Repo:** `gitabhyas` (GitHub monorepo)  
**Read with:** [`TECH_STACK.md`](./TECH_STACK.md), [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md)  

**Policy:** **Production only** — no separate cloud staging. Validate on **PR CI**, **local** dev, and optional **Docker Compose** before merging to `main`.

---

## Environments

| Environment | Where | When it updates |
|-------------|--------|-----------------|
| **Local** | `npm run dev`, `uvicorn`, `docker compose` | Developer machine |
| **CI** | GitHub Actions | Every pull request — test/build only, **no deploy** |
| **Production** | Hosted web + API containers | Push to **`main`** only |

There is no `staging` branch deploy or second Fly/Railway stack unless you add it later.

**Pre-production checks:** green `ci.yml` on PR, pair completion of S1–S4 (Redis OTP, SMS, Cashfree sandbox, OTel) using **local** infra and/or **sandbox** gateway keys against **production URLs** once deploy exists.

---

## Production hosts (suggested)

| App | Image | Example Fly app name |
|-----|--------|----------------------|
| Web | `ghcr.io/<org>/gitabhyas-web` | `gitabhyas-web` |
| API | `ghcr.io/<org>/gitabhyas-api` | `gitabhyas-api` |

Same pattern works on **Railway** or **Render** (two services). API must stay **always-on** for Cashfree webhooks.

**URLs (example):**

- Web: `https://app.<your-domain>` or `https://gitabhyas-web.fly.dev`
- API: `https://api.<your-domain>` or `https://gitabhyas-api.fly.dev`

---

## GitHub Actions workflows

```text
.github/workflows/
├── ci.yml       # pull_request: lint, test, docker build (no push/deploy)
└── deploy.yml   # push main: build+push images, deploy web+api, migrate API
```

### `ci.yml` (pull requests)

| Job | Paths filter | Steps |
|-----|----------------|-------|
| **web** | `apps/web/**` | `npm ci`, lint, `npm run build` (use dummy `VITE_API_URL`) |
| **api** | `services/api/**` | install deps, ruff/pytest, `docker build` services/api |

### `deploy.yml` (`main` only)

1. Build **web** image with build-arg `VITE_API_URL=<production API URL>`.
2. Build **api** image.
3. Push both to **GHCR** (or host registry).
4. Deploy **gitabhyas-web** and **gitabhyas-api**.
5. Run **`alembic upgrade head`** against production `DATABASE_URL` (API job only).
6. Smoke: `GET <api>/health`.

Use GitHub **Environment** `production` for secrets and optional approval gate.

---

## Secrets (production)

Store in GitHub → Settings → Secrets and variables → Actions (`production` environment).

| Secret | Used by |
|--------|---------|
| `DATABASE_URL` | API runtime + migrate job |
| `REDIS_URL` | API |
| `JWT_SECRET` | API |
| SMS vendor keys | API |
| `CASHFREE_*` | API (sandbox until go-live, then live) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | API |
| `FLY_API_TOKEN` (or host equivalent) | deploy job |
| Registry login | deploy job |

Web image needs **no runtime secrets** (static nginx). API URL is baked at **build** time via `VITE_API_URL`.

---

## CORS & cookies

- API `CORS_ORIGINS`: production web origin only (e.g. `https://app.<your-domain>`).
- SPA calls API with `credentials: true` if refresh token uses **httpOnly** cookie.
- HTTPS on both hosts.

---

## Local Docker

| Command | Purpose |
|---------|---------|
| `docker compose up valkey jaeger` | Infra only; run web/api on host |
| `docker compose --profile full up` | Optional: build `apps/web` + `services/api` from repo Dockerfiles |

See [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md) for `Dockerfile`, `nginx.conf`, and compose layout.

---

## Rollback

- Redeploy previous image tag from GHCR via host CLI.
- DB: Alembic downgrade only when a migration is reversible; prefer forward-fix migrations.

---

## Optional: add staging later

Add `deploy-staging.yml` on branch `staging`, second Fly apps, and a **separate** Postgres project—do not share production DB.

---

*End of DEPLOY_CI.md*