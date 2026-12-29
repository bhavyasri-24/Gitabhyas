# Deploy Gitabhyas on Render

Step-by-step for **API + static web**, aligned with `DEPLOY_CI.md`. Use this before first production deploy.

---

## 1. Is the repo ready?

| Check | Status / action |
|--------|------------------|
| **CI** | `.github/workflows/ci.yml` — backend pytest + frontend `npm run build` |
| **Merge** | Deploy from `main` / `pre-main` after conflicts resolved and tests green |
| **Migrations** | Run `alembic upgrade head` on production Postgres once API env has `DATABASE_URL` |
| **Docker (API)** | `backend/Dockerfile` — optional; Render can also use native Python (below) |
| **Web** | No Docker required — **Static Site** + `npm run build` → `dist/` |
| **Secrets** | Never commit `.env`; use Render dashboard only |
| **Billing** | Optional: `CASHFREE_ENABLED=true` only with **live** keys + https return/webhook URLs (see §4) |
| **Confusion** | Not shipped (`HARD_SLOKAS_UPCOMING`) — OK for first deploy |

**Local verify before push:**

```bash
cd backend && uv run pytest && uv run ruff check app tests
cd frontend && npm ci && npm run build
```

Set `VITE_APP_ENV=production` and real `VITE_*` only on Render’s web **build** env (see §4).

---

## 2. Security before deploy

Already in code (keep these in production env):

| Topic | What we do |
|--------|------------|
| **Tokens** | Refresh in **httpOnly** cookie; access token **memory only** (no `sessionStorage` JWT/profile) |
| **Production boot** | `APP_ENV=production` validates DB, Redis, secrets, HTTPS CORS, `AUTH_COOKIE_SECURE`, `TRIAL_DURATION_MINUTES=0`, `MSG91` + authkey when `LIVE_OTP=true` |
| **Entitlements** | Practice uses **free gates** until `GET /api/me` succeeds (no cached paid UI) |
| **Cookies** | `SameSite=None; Secure` when `AUTH_COOKIE_SECURE=true` (cross-origin web ↔ API) |
| **CORS** | `allow_credentials=True` — set `CORS_ORIGINS` to **exact** web URL |
| **HTTP security headers** | **API:** `SecurityHeadersMiddleware` on every route (`nosniff`, `DENY` frame, API CSP, `no-store`, HSTS when `APP_ENV=production`). **Web:** `frontend/public/_headers` copied into `dist/` — configure the same headers on Render **Static Site** if your host does not read `_headers` (Render dashboard → HTTP response headers). |

**You must still:**

- Generate strong `JWT_SECRET` and `OTP_HMAC_PEPPER` (`openssl rand -hex 32`).
- Restrict Supabase/Redis credentials to production only.
- Enable Cashfree only after live KYC; production boot validates keys and URLs when `CASHFREE_ENABLED=true`.
- **XSS** is the main token risk — don’t inject untrusted HTML; use HTTPS only.

**Not server-enforced (known v1 limit):** chapter/mode practice uses local `verse.json` + client entitlements. Paid features are enforced on **API** (checkout, trial, profile), not per-śloka fetch.

---

## 3. Real SMS — one flag (plus MSG91 keys once)

| Environment | Backend | Frontend (build) |
|-------------|---------|-------------------|
| **Local log OTP** | `LIVE_OTP=false` | `VITE_LIVE_OTP=false` |
| **Real MSG91 SMS** | `LIVE_OTP=true` + `MSG91_AUTHKEY` | `VITE_LIVE_OTP=true` + widget vars |

**Aliases (same behavior):** `MSG91_OTP_ENABLED` / `VITE_MSG91_OTP_ENABLED`.

When `LIVE_OTP=true`:

- SMS is sent by the **MSG91 widget** in the browser.
- `SMS_DRY_RUN` does not apply to that path.
- Backend must have **`MSG91_AUTHKEY`** (widget token verification).
- Frontend build must have **`VITE_MSG91_WIDGET_ID`** and **`VITE_MSG91_TOKEN_AUTH`** (set once in Render; not a toggle).

Toggle for **local → real**: set **`LIVE_OTP=true`** on API and **`VITE_LIVE_OTP=true`** on web build, restart/redeploy both, same MSG91 account.

Check: `GET https://<api>/health` → `"otp": "msg91"`.

---

## 4. Environment variables

### Backend (`gitabhyas-api` on Render)

Copy names from `backend/.env.production.example`.

| Variable | Required | Notes |
|----------|----------|--------|
| `APP_ENV` | yes | `production` |
| `DATABASE_URL` | yes | `postgresql+psycopg2://…` (Supabase pooler) |
| `REDIS_URL` | yes | `rediss://…` for managed TLS |
| `JWT_SECRET` | yes | ≥32 chars, not placeholder |
| `OTP_HMAC_PEPPER` | yes | ≥32 chars, not placeholder |
| `CORS_ORIGINS` | yes | `https://<your-web>.onrender.com` |
| `AUTH_COOKIE_SECURE` | yes | `true` |
| `CASHFREE_ENABLED` | yes | `false` until live billing; `true` when ready |
| `CASHFREE_CLIENT_ID` | if billing on | Live app id (not `TEST…`) |
| `CASHFREE_CLIENT_SECRET` | if billing on | Live secret (not `cfsk_ma_test…`) |
| `CASHFREE_ENV` | if billing on | `production` |
| `CASHFREE_RETURN_URL` | if billing on | `https://<web>/billing/return` |
| `CASHFREE_NOTIFY_URL` | if billing on | `https://<api>/api/billing/webhook/cashfree` |
| `TRIAL_DAYS` | yes | `3` |
| `TRIAL_DURATION_MINUTES` | yes | `0` in production |
| `LIVE_OTP` | yes | `true` for real SMS |
| `MSG91_AUTHKEY` | if `LIVE_OTP` | Server authkey |
| `SMS_DRY_RUN` | optional | Ignored for widget OTP |

### Frontend (`gitabhyas-web` — **build** env on Render)

Copy from `frontend/.env.production.example`.

| Variable | Required | Notes |
|----------|----------|--------|
| `VITE_APP_ENV` | yes | `production` (enables build checks) |
| `VITE_API_URL` | yes | `https://<api>.onrender.com` |
| `VITE_LIVE_OTP` | yes | `true` for real SMS |
| `VITE_MSG91_WIDGET_ID` | if `VITE_LIVE_OTP` | MSG91 dashboard |
| `VITE_MSG91_TOKEN_AUTH` | if `VITE_LIVE_OTP` | MSG91 OTP token |
| `VITE_MSG91_DEBUG` | optional | `false` in prod |

Do **not** set `VITE_SKIP_AUTH=true` in production.

---

## 5. Deploy order

1. **Supabase** — Postgres up; note connection string.
2. **Redis** (Upstash, etc.) — note `REDIS_URL`.
3. **MSG91** — widget ID, token auth, server authkey (if using real OTP).
4. **API service** — deploy first; run migrations; verify `GET /health`.
5. **Web static site** — build with `VITE_API_URL` pointing at live API.
6. **Smoke test** — register/login, practice, profile, trial (if enabled).

Web **must** come after API so `VITE_API_URL` and CORS match.

---

## 6. Step-by-step on Render

### A. API (`gitabhyas-api`)

1. [Render Dashboard](https://dashboard.render.com) → **New** → **Web Service** → connect GitHub repo.
2. **Name:** `gitabhyas-api` (or your choice).
3. **Root directory:** `backend`
4. **Runtime:** choose one:
   - **Docker** — Dockerfile path `Dockerfile` (recommended in repo).
   - **Native Python** — Build: `pip install uv && uv sync --frozen --no-dev`  
     Start: `uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. **Instance:** at least **Starter** (always on).
6. **Environment** — add all backend vars from §4 (paste secrets in dashboard).
7. **Pre-deploy command (optional):**  
   `uv run alembic upgrade head`  
   (Or run migrations manually once from your machine with production `DATABASE_URL`.)
8. **Create** → wait for deploy → open `https://<api>.onrender.com/health`.

### B. Web (`gitabhyas-web`)

1. **New** → **Static Site** → same repo.
2. **Root directory:** `frontend`
3. **Build command:** `npm ci && npm run build`
4. **Publish directory:** `dist`
5. **Environment** — add **build** variables from §4 (`VITE_*`).
6. Set `VITE_API_URL` to the **live** API URL from step A.
7. Deploy → open `https://<web>.onrender.com`.
8. **SPA routing (required):** Gitabhyas uses client-side paths (`/practice`, `/profile`, `/plans`, …). A full page reload asks the host for a real file at that path; without a rewrite you get a plain **Not Found**.  
   On the static site → **Redirects / Rewrites** → add:
   - **Source:** `/*`
   - **Destination:** `/index.html`
   - **Action:** **Rewrite** (not Redirect)  
   `frontend/public/_redirects` is for Netlify-style hosts; **Render does not use it.**

### C. Wire CORS and cookies

1. On API, set `CORS_ORIGINS=https://<web>.onrender.com` (exact origin, no trailing slash).
2. Redeploy API if you changed CORS after first deploy.
3. Ensure `AUTH_COOKIE_SECURE=true` on API.

### D. Smoke test

1. Open web URL → loading → auth screen.
2. Register with real phone (if `LIVE_OTP=true`).
3. Practice → profile → logout.
4. Second browser login → first session kicked (one device).
5. Optional: `curl https://<api>/health`

### E. Auto-deploy

Enable **Auto-Deploy** on `main` for both services after first successful manual deploy.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Reload on `/practice` (or any in-app URL) shows **Not Found** | Add Render **Rewrite** `/*` → `/index.html` on the **static site** (see §6 B step 8). In-app navigation works without this because the browser never requests `/practice` from the server until you refresh. |
| API won’t start | Read Render logs — `ProdEnvError` / `SmsConfigError` lists missing vars |
| Web build fails | `VITE_APP_ENV=production` checks — fix `VITE_API_URL`, `VITE_LIVE_OTP`, MSG91 widget vars |
| Login works locally, not prod | CORS origin; `AUTH_COOKIE_SECURE`; cookie `SameSite` + cross-origin |
| OTP log only | `LIVE_OTP` / `VITE_LIVE_OTP` mismatch; check `/health` `otp` field |
| 401 after refresh | Redis/session; clock skew; revoked session |

See also: `docs/SMS_AND_OTP.md`, `docs/DEPLOY_CI.md`, `docs/AUTH.md`.