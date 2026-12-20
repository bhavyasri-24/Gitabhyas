# Gitabhyas — Team orchestration (shared)

**Repo:** `gitabhyas` · **Product:** Gita Recite  
**Purpose:** Single place for **you + teammate + Cursor agents** to see **what’s done**, **what’s next**, **who owns which files**, and **how to branch**.

**Start here in Cursor**, then open the linked doc for your current task.

---

## 1. Fill in once (humans)

| Role | Name | Primary track |
|------|------|----------------|
| **Person A** | _@_____ | Backend: OTP, `/api/me`, webhook, confusion API |
| **Person B** | _@_____ | Backend: sessions/JWT, trial/profile, checkout, OTel/ship |
| **Frontend** | _@_____ | `frontend/` — wire UI when `API_CONTRACT.md` updates |

Swap A/B if you prefer — **keep file locks**, not names.

---

## 2. Document map

| Doc | Use when |
|-----|----------|
| **[ORCHESTRATION.md](./ORCHESTRATION.md)** | **This file** — status, waves, agent prompts |
| **[ORCHESTRATION_STATUS.md](./ORCHESTRATION_STATUS.md)** | Checkbox progress (update each PR) |
| **[ORCHESTRATION_WORK_SPLIT.md](./ORCHESTRATION_WORK_SPLIT.md)** | Waves, parallel work, 🔒 paths, branch names |
| [PROJECT_HANDOFF.md](./PROJECT_HANDOFF.md) | Product rules (Ask/Show, plans, trial) |
| [FOLDER_STRUCTURE.md](./FOLDER_STRUCTURE.md) | `frontend/`, `backend/` layers |
| [API_CONTRACT.md](./API_CONTRACT.md) | **Update in same PR as routes** |
| [TWO_PERSON_PHASE_PLAN.md](./TWO_PERSON_PHASE_PLAN.md) | Original V0–V12 task lists |
| [DEVELOPER_SETUP.md](./DEVELOPER_SETUP.md) | Local dev, `uv`, `DATABASE_URL` |
| [DEPLOY_CI.md](./DEPLOY_CI.md) | CI (Actions) vs CD (Render) |

---

## 3. Architecture (one glance)

```text
frontend/  (React, Vite)  →  VITE_API_URL  →  backend/  (FastAPI)
                                                    │
                    ┌───────────────────────────────┼───────────────────────────────┐
                    ▼                               ▼                               ▼
              PostgreSQL                        Redis                          Cashfree
           (Supabase, DB only)              (OTP, limits)                  (checkout + webhook)
```

**Backend layers** (strict):

```text
api/routes  →  services  →  repositories + adapters  →  db/models
```

Paths: [FOLDER_STRUCTURE.md](./FOLDER_STRUCTURE.md).

---

## 4. Git workflow

| Rule | Detail |
|------|--------|
| Branch prefix | **`feature/<short-name>`** (not `slice/`) |
| Base branch | `main` |
| PR | Small; green `ci.yml`; update `API_CONTRACT.md` if routes change |
| Secrets | Never commit `.env`; share via password manager |
| Migrations | **One owner at a time** on `backend/alembic/`; other person reviews |
| Conflicts | One owner per route **file** — see [WORK_SPLIT](./ORCHESTRATION_WORK_SPLIT.md) |

---

## 5. Current phase (update in [STATUS](./ORCHESTRATION_STATUS.md))

| Area | State |
|------|--------|
| Monorepo `frontend/` + `backend/` | Done |
| CI (`ci.yml`) | Done |
| DB schema + Alembic + seeds | Done (V1) |
| Auth + Redis OTP + JWT sessions | Done (real SMS still stub / `SMS_DRY_RUN`) |
| `GET /api/me` + entitlement engine + drill gates | Done |
| Trial start + `PATCH /api/me/profile` | Not started |
| Cashfree checkout + webhook + plans UI | **Code done** — sandbox E2E + your API keys pending |
| Confusion API | Not started |
| OTel traces on `/api/me` | Stub only |

---

## 6. Implementation waves (order)

Parallel **inside** a wave; **merge** before dependent wave.

| Wave | Parallel tracks | Merge before |
|------|-----------------|--------------|
| **0** | Supabase + `DATABASE_URL` + `alembic upgrade head` | Wave 1 |
| **1** | A: OTP+Redis · B: sessions+JWT | Wave 2 integration test (OTP→password→login) |
| **2** | A: `GET /api/me` + entitlements · B: SMS **or** then trial+profile | Frontend gates |
| **3** | A: webhook · B: checkout | Sandbox E2E pay |
| **4** | A: confusion API+import · B: OTel + rate limits | Confusion UI |
| **5** | E2E + Render env (both) | Release |

Detail: **[ORCHESTRATION_WORK_SPLIT.md](./ORCHESTRATION_WORK_SPLIT.md)**.

---

## 7. Hard product rules (do not break)

- **Ask:** first **2 words** of pada (never full pada/śloka).
- **Show:** up to **7** verses by `verse_order`; free/trial **never chapter 6+**.
- **Hard list:** Postgres only — **never** `frontend/public/confusion.json`.
- **Entitlements:** plan + trial only — **no** `user_features` table.
- **Pay:** webhook updates DB; **never** trust redirect alone.
- **DB URL:** `postgresql+psycopg2://` in `.env` (not `+psycopg` on Windows without binary).

---

## 8. Shared setup (both backend devs)

| Item | Where |
|------|--------|
| `DATABASE_URL` | `backend/.env` — Supabase pooler, `+psycopg2` |
| `REDIS_URL` | Upstash or local Valkey (Wave 1) |
| `JWT_SECRET` | Generate once; shared for dev |
| `SMS_DRY_RUN=true` | Until S2 |
| Cashfree sandbox | Pair before Wave 3 |

---

## 9. Cursor agent prompts

### 9.1 Default (any task)

```text
Read docs/ORCHESTRATION.md, docs/ORCHESTRATION_WORK_SPLIT.md, docs/ORCHESTRATION_STATUS.md,
docs/PROJECT_HANDOFF.md, docs/FOLDER_STRUCTURE.md, and docs/API_CONTRACT.md.

Repo: gitabhyas — frontend/ + backend/ (layered FastAPI).
I am Person [A|B] working on branch feature/[name].
Follow 🔒 file ownership in ORCHESTRATION_WORK_SPLIT.md.
Do not edit the other person's locked paths.
Follow product rules in ORCHESTRATION.md §7.
Update docs/API_CONTRACT.md when adding/changing API JSON.
```

### 9.2 Person A — OTP (Wave 1)

```text
[Use §9.1]
Feature: feature/auth-otp-redis
Implement S1 + V3: adapters/redis.py, auth_otp routes, auth_service, user_repo + subscription_repo.
POST /auth/send-otp, POST /auth/verify-otp — create user + FREE subscription.
SMS_DRY_RUN logs OTP. Do not edit auth_sessions.py or core/security.py.
```

### 9.3 Person B — Sessions (Wave 1)

```text
[Use §9.1]
Feature: feature/auth-sessions
Implement V4 backend: core/security.py, session_service, auth_sessions routes, session_repo.
set-password, login, refresh, logout; one active device.
Do not edit auth_otp.py, adapters/redis.py (OTP), or auth_service OTP paths.
```

### 9.4 Person A — `/api/me` (Wave 2)

```text
[Use §9.1]
Feature: feature/api-me-entitlements
entitlement_service (plan ∪ trial), me_service, GET /api/me, api/deps get_current_user (JWT).
```

### 9.5 Person B — Trial + profile (Wave 2)

```text
[Use §9.1]
Feature: feature/profile-trial-api
Requires merged entitlement_service + get_current_user.
PATCH /api/me/profile, POST /api/trial/start — trial_service only once +3 days.
```

---

## 10. After each PR

1. Tick items in [ORCHESTRATION_STATUS.md](./ORCHESTRATION_STATUS.md).
2. Update [API_CONTRACT.md](./API_CONTRACT.md) if API changed.
3. Note blockers for partner in PR description (👀 paths).

---

*End of ORCHESTRATION.md*