# Gita Recite — Full project handoff

**For:** Both developers + Cursor agents (any folder / new monorepo)  
**Style:** Vertical slices (both can do UI + backend)  
**Updated:** Dec 2026 · PRD v1.3  

---

## 0. How to use this doc

1. Use GitHub repo **`gitabhyas`** (product name: Gita Recite).
2. Put this file at `docs/PROJECT_HANDOFF.md`. Folders: **`frontend/`** + **`backend/`** — see [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md).
3. Assign **Person A** and **Person B** to vertical checkpoints (no overlapping 🔒 files within a week).
4. Shared learning (**S0–S4**) — pair **locally**; production deploy on Render after **`main`** merge — see [`DEPLOY_CI.md`](./DEPLOY_CI.md).

**Live implementation status (code vs handoff):** [`ORCHESTRATION_STATUS.md`](./ORCHESTRATION_STATUS.md). **API JSON in use:** [`API_CONTRACT.md`](./API_CONTRACT.md) (auth, `GET /api/me`, billing). Billing setup: [`BILLING.md`](./BILLING.md).

---

## 1. Product (entire description)

### 1.1 One sentence

Students practice **Bhagavad Gita** recitation like a real test: get a **short hint (Ask)**, recite from memory, then **Show** the answer in **Telugu book layout**. Free practice covers chapters **1–5**. An opt-in **3-day trial** unlocks exam-style features. Paid plans unlock all chapters, uvacha, numbering, and a **private hard-śloka (confusion) list**.

### 1.2 Who

- Recitation students preparing for tests  
- Often **35+**, some from villages → **phone OTP + password** (not email-first)  
- Phone Chrome is enough  

### 1.3 Core loop: Ask → Show

| Step | What user sees |
|------|----------------|
| **Ask** | Only **askText** — almost always the **first 2 words** of a pada. **Never** the full śloka. **Never** the full pada. |
| **Show** | Full text of **up to 7** ślokas in a cream/white “book” panel: verse number, pada1 + `।`, pada2 + `॥`, uvacha headings when speaker changes. |

### 1.4 Show rules

| Context | Rule |
|---------|------|
| Default | Show **7** consecutive verses by global `verse_order`. |
| Free / trial (max chapter **5**) | **Never** show chapter 6+. If fewer than 7 fit before ch 6: show `min(7, remaining)` (example: ask at last-but-2 of ch 5 → Show **3** ślokas only). |
| Paid (chapters 1–18) | Window may **cross** chapter boundaries; only shorten at **end of Gita**. |

### 1.5 Normal practice (pada)

- User chooses **Pada 1**, **Pada 2**, or **Both**.  
- Ask = first **2 words** of that pada of a randomly picked śloka (within allowed chapters).  
- **Both** = each round randomly uses pada 1 or 2.  

### 1.6 Uvacha practice (Pro / trial)

- Filter by speaker (Dhritarashtra, Sanjaya, Arjuna, Bhagavan).  
- Ask: speaker + 1 word; optional **Second** → 2 words; then Show.  

### 1.7 Ask by number (Pro / trial)

- Ask shows only a reference like `2.47` (no verse text until Show).  

### 1.8 Hard / confusion practice

| Rule | Detail |
|------|--------|
| Data | Curated list in **Postgres only** — competitive asset. Never ship as public JSON. |
| Ask | First **2 words** of **pada 1 or pada 2** of the **previous** śloka (before the hard anchor). |
| Filters | Prev pada 1 / 2 / both (Confusion plan: multi-select). |
| Show | Same **7**-verse rules as above. |
| API | One round at a time (`/confusion/next`); rate-limited. No bulk export. |

### 1.9 Plans (monthly)

| Plan | Price | Chapters | Pada 2w | Uvacha | By number | Hard ślokas |
|------|-------|----------|---------|--------|-----------|-------------|
| **Free** | Rs 0 | 1–5 | Yes | No | No | No |
| **Trial** | Rs 0 (opt-in) | 1–5 | Yes | **3 days** | **3 days** | **3 days — full list within 1–5** |
| **Chapters** | Rs 20/mo | 1–18 | Yes | No | No | ~**15–20%** of Asks (random) |
| **Pro** | Rs 50/mo | 1–18 | Yes | Yes | Yes | ~15–20% random |
| **Confusion** | Rs 80/mo | 1–18 | Yes | Yes | Yes | **Full** + prev-pada filters |

- Trial: **one 3-day clock** for uvacha + numbering + confusion; then back to Free + “choose a plan for better practice.”  
- One trial per verified phone.  
- Chapters/Pro: hard rounds are **random probability**, not a forced stop.  
- Market **Rs 80 = full practice**.

### 1.10 Current UI codebase (already built)

Local / GitHub **GitaHelper / GitaRecite**:

- React + Vite; `public/data/verse.json` (~700 verses)  
- Ask / Show / Ask uvacha; multi-select chapters + uvacha chips  
- Devanagari → Telugu mapping; book-style Show (currently 3-verse chain — **product now requires 7**)  
- No voice/mic in v1  

Move into monorepo as `frontend/`.

---

## 2. Tech stack (locked)

| Layer | Choice |
|-------|--------|
| Frontend | React + Vite + TypeScript → **Render** (Static Site or Docker) |
| Backend | **Python** + **FastAPI** + Uvicorn → **Render** (Docker) |
| CI | **GitHub Actions** `ci.yml` — test/build on PR only |
| CD | **Render** — deploy on push to **`main`** — see `docs/DEPLOY_CI.md` |
| ORM | SQLAlchemy 2 + **Alembic** |
| Database | **PostgreSQL on Supabase (DB only)** — no Supabase Auth / no browser PostgREST |
| Cache | **Redis** (e.g. Upstash) — OTP + rate limits |
| SMS | MSG91 / 2Factor / Twilio (pick after delivery test) |
| Payments | **Cashfree** (checkout + webhooks) |
| Observability | Structured JSON logs + **OpenTelemetry** on FastAPI |
| Gita text | `verse.json` on CDN with React |
| Repo | **`gitabhyas`**: `frontend/`, `backend/`, `tools/`, `docs/` — see [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md) |

```text
Phone → React on Render (gitabhyas-web) + verse.json
     → FastAPI on Render (gitabhyas-api)
          → Supabase Postgres
          → Redis (OTP)
          → SMS vendor
          → Cashfree
```

---

## 3. Database schema

### 3.1 Conventions

- Soft delete on **every** table: `deleted BOOLEAN DEFAULT FALSE`, `deleted_at TIMESTAMPTZ`.  
- Always filter `WHERE deleted = FALSE`.  
- Profile fields (`name`, `dob`, `city`, `language`) live in **`users.metadata` JSONB**, returned as **`profile`** on `/api/me`.  
- **No `user_features` table** — entitlements from plan + trial only.  
- OTP codes in **Redis**, not Postgres.  
- `auth_events` is **optional** (login/logout audit).

### 3.2 Tables

**locales** — `code` PK (`te`, …), `name`, `active`, soft delete  

**users**

| Column | Notes |
|--------|--------|
| id | UUID PK |
| phone | E.164, unique among non-deleted |
| phone_verified_at, password_hash, password_set_at | Auth |
| display_locale | FK locales, default `te` |
| metadata | JSONB `{}` — name, dob, city, language |
| trial_started_at, trial_ends_at | 3-day trial |
| status | active / suspended |
| deleted, deleted_at, created_at, updated_at | |

**user_sessions** — access JWT + refresh hash; **one active** session per user (`device_id`, `revoked_at`)  

**features** — `ALL_CHAPTERS`, `UVACHA`, `NUMBERING`, `CONFUSION`  

**plans** — FREE / CHAPTERS / PRO / CONFUSION; `price_inr_month`, `max_chapter`, `confusion_teaser_pct`  

**plan_features** — plan_id + feature_id  

**subscriptions** — user ↔ plan; status; period; Cashfree / gateway ids  

**payments** — amount_inr, status, gateway ids, optional subscription_id  

**confusion_rows** — chapter, verse, verse_order, active, optional forced_prev_pada  

**auth_events** (optional) — otp_sent, login_password, logout, …

### 3.3 Seed plans

| plan_id | max_chapter | teaser % | features |
|---------|-------------|----------|----------|
| FREE | 5 | 0 | (pada practice only in app) |
| CHAPTERS | 18 | 15 | ALL_CHAPTERS |
| PRO | 18 | 15 | ALL_CHAPTERS, UVACHA, NUMBERING |
| CONFUSION | 18 | 0 | + CONFUSION |

### 3.4 Entitlement (app)

```text
features = plan_features(active subscription)
         ∪ trial bundle if now < trial_ends_at
maxChapter = plan.max_chapter
```

### 3.5 ER overview

See `docs/er-diagram.md` for Mermaid.

```text
locales 1──* users
users 1──* user_sessions | subscriptions | payments
plans 1──* plan_features *──1 features
plans 1──* subscriptions
subscriptions 1──* payments
confusion_rows (standalone, gated by API)
```

---

## 4. API contract (target)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/health` | Liveness |
| POST | `/auth/send-otp` | Phone → Redis OTP + SMS |
| POST | `/auth/verify-otp` | Create/verify user |
| POST | `/auth/set-password` | After verify |
| POST | `/auth/login` | Phone + password → tokens; revoke other sessions |
| POST | `/auth/refresh` | New access token |
| POST | `/auth/logout` | Revoke session |
| GET | `/api/me` | Plan, features, trial, maxChapter, profile |
| PATCH | `/api/me/profile` | Merge into metadata |
| POST | `/api/trial/start` | Set trial_ends_at = now+3d (once) |
| POST | `/api/billing/checkout` | Cashfree session/order URL |
| POST | `/api/billing/webhook/cashfree` | Signature verify → DB |
| POST | `/api/confusion/next` | One askText + roundId |
| POST | `/api/confusion/show` | Verse orders for Show (7) |

### `/api/me` sketch

```json
{
  "userId": "uuid",
  "phone": "+91...",
  "displayLocale": "te",
  "plan": { "id": "FREE", "name": "Free" },
  "maxChapter": 5,
  "features": [],
  "trial": { "active": false, "endsAt": null },
  "confusionTeaserPercent": 0,
  "profile": { "name": null, "dob": null, "city": null, "language": "te" }
}
```

Keep live contract in `docs/API_CONTRACT.md` as you implement.

---

## 5. Monorepo layout

**Canonical tree:** [`FOLDER_STRUCTURE.md`](./FOLDER_STRUCTURE.md) (`frontend/` + layered `backend/`).

```text
gitabhyas/
├── frontend/                 # React (from GitaHelper)
│   └── public/data/verse.json
├── backend/                  # FastAPI layered monolith
│   ├── app/
│   │   ├── api/routes/       # HTTP
│   │   ├── schemas/          # Pydantic request/response
│   │   ├── services/         # business rules
│   │   ├── repositories/     # SQL
│   │   ├── db/models/        # ORM (not API JSON)
│   │   ├── adapters/         # Redis, SMS, Cashfree
│   │   ├── core/
│   │   └── telemetry/
│   └── alembic/
├── tools/confusion_import/
├── data/                     # verse.json + confusion PDFs (not shipped)
├── docs/
│   ├── PROJECT_HANDOFF.md
│   ├── TECH_STACK.md
│   ├── FOLDER_STRUCTURE.md
│   ├── TWO_PERSON_PHASE_PLAN.md
│   ├── DEPLOY_CI.md
│   ├── er-diagram.md
│   ├── GitaRecite-PRD.pdf
│   └── API_CONTRACT.md
└── README.md
```

**Git:** branches `feature/<name>`; small PRs; avoid both editing same files in one PR. Team orchestration: [`ORCHESTRATION.md`](./ORCHESTRATION.md).

---

## 6. Shared learning (both people)

Do these **together** (pair or drive/navigate). Both must complete once **locally** (sandbox gateways on production URLs after first Render deploy).

| ID | Topic | Done when |
|----|--------|-----------|
| **S0** | Repo **`gitabhyas`** + Supabase (production Postgres) | Both can run `alembic upgrade head` |
| **S1** | **Redis + OTP** (store, TTL, verify, rate limit) | Dev OTP works without SMS |
| **S2** | **SMS to real mobile** | Both phones receive OTP |
| **S3** | **OpenTelemetry** on FastAPI | Trace for `/api/me` in exporter |
| **S4** | **Cashfree** sandbox + webhook | Test pay updates plan in `/api/me` |

Order: **S0 → S1 → S2 → … auth slices … → S3 → S4**.

---

## 7. Two-person phase plan (task lists)

**Full Person A / Person B task lists per phase live in a separate file:**

→ **[`docs/TWO_PERSON_PHASE_PLAN.md`](./TWO_PERSON_PHASE_PLAN.md)**

That file includes:

- Shared learning **S0–S4** (Redis OTP, SMS, OTel, Cashfree)
- Phases **0–6** with **every task for A and B** (and notes about each other’s work)
- Week calendar + conflict rules
- Cursor agent prompt for vertical slices

Use that doc day-to-day for “what am I doing / what is my partner doing?” 🔒 paths match `FOLDER_STRUCTURE.md`.

---

## 8. Definition of done (product v1)

- [ ] Free: ch 1–5, pada 2-word Ask, Show ≤7 with ch 5 cap  
- [ ] Auth: OTP once, password daily, one device  
- [ ] Trial 3 days: uvacha + number + full confusion (1–5); then Free  
- [ ] Cashfree sandbox → plans in DB  
- [ ] Confusion: 2 words of previous pada; list not public  
- [ ] Chapters/Pro: ~15–20% random hard rounds  
- [ ] Confusion plan: full + filters  
- [ ] OTel traces on API  
- [ ] Supabase = DB only; FastAPI owns logic  

---

## 9. Out of scope v1

- Voice / auto scoring  
- Supabase Auth / Realtime / client DB access  
- Email-first login  
- Microservices (v1 = layered monolith on Render)  
- Public confusion JSON  

---

## 10. Future (don’t block v1)

- UI language via `metadata.language` + locale files  
- `verse_translations` if multi-script content  
- Practice analytics / voice storage  
- `auth_events` audit table  

---

## 11. Name

Working product name: **Gita Recite**. Alternatives: Gita Abhyas, Patha / Gita Patha.

---

## 12. Cursor agent prompt (paste for new chat)

```text
Read docs/ORCHESTRATION.md, docs/ORCHESTRATION_WORK_SPLIT.md, docs/PROJECT_HANDOFF.md, docs/FOLDER_STRUCTURE.md, docs/DEPLOY_CI.md, docs/er-diagram.md.
We are building Gita Recite (repo gitabhyas): React (frontend/) + Python FastAPI (backend/) +
Supabase Postgres (DB only) + Redis OTP + Cashfree + OpenTelemetry.
CI: GitHub Actions on PR. CD: Render on main.
Backend layers: api/routes → services → repositories + adapters → db/models.
I am Person [A|B] on checkpoint [Vx / Sx].
See the other person's tasks in the same phase in TWO_PERSON_PHASE_PLAN.md.
Do not edit their 🔒 paths. Follow PRD Ask/Show/plans/trial rules.
```

---

## 13. Doc map

| File | Contents |
|------|----------|
| `PROJECT_HANDOFF.md` | Product, stack, schema, API sketch |
| `TECH_STACK.md` | Locked engineering stack, deploy, OTel, vertical slices |
| `FOLDER_STRUCTURE.md` | Path source of truth (`frontend/`, `backend/` layers) |
| `DEPLOY_CI.md` | CI = GitHub Actions (PR tests); CD = Render (`main`) |
| `DEVELOPER_SETUP.md` | Node 20+, Python 3.12.8, local setup |
| `ORCHESTRATION.md` | Team hub — waves, status, Cursor prompts |
| `ORCHESTRATION_WORK_SPLIT.md` | Parallel work + file locks |
| `ORCHESTRATION_STATUS.md` | Living checklist |
| `TWO_PERSON_PHASE_PLAN.md` | Per-phase Person A + B task lists |
| `er-diagram.md` | ER Mermaid |
| `API_CONTRACT.md` | Live API JSON shapes |
| `GitaRecite-PRD.pdf` | Simple product PRD |

---

*End of PROJECT_HANDOFF.md*
