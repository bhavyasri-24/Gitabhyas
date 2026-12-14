# Gitabhyas — API contract (live)

**Repo:** `gitabhyas` · **Base URL:** `http://localhost:8000` (local) · production: Render `gitabhyas-api`  
**Update this file** in the same PR as route changes. Frontend types should match Pydantic `schemas/`.

---

## Conventions

- JSON bodies unless noted.
- Authenticated routes: `Authorization: Bearer <access_token>` unless using cookie refresh (document cookie name when implemented).
- Optional header: `X-Device-Id` (stable client UUID).
- Errors: `{ "detail": "..." }` or validation error array (FastAPI default) — refine per slice.

---

## Health

### `GET /health`

**Auth:** none

**Response 200:**

```json
{ "ok": true }
```

---

## Auth

<!-- Filled in Phase 2 (V3/V4) -->

### `POST /auth/send-otp`

_TBD_

### `POST /auth/verify-otp`

_TBD_

### `POST /auth/set-password`

_TBD_

### `POST /auth/login`

_TBD_

### `POST /auth/refresh`

_TBD_

### `POST /auth/logout`

_TBD_

---

## Account

<!-- Filled in Phase 3 (V5/V6) -->

### `GET /api/me`

_TBD — see sketch in PROJECT_HANDOFF §4_

### `PATCH /api/me/profile`

_TBD_

### `POST /api/trial/start`

_TBD_

---

## Billing

<!-- Filled in Phase 4 (V7/V8) -->

### `POST /api/billing/checkout`

_TBD_

### `POST /api/billing/webhook/cashfree`

_TBD (server-to-server; not called from browser)_

---

## Confusion

<!-- Filled in Phase 5 (V9/V10) -->

### `POST /api/confusion/next`

_TBD_

### `POST /api/confusion/show`

_TBD_

---

*End of API_CONTRACT.md — replace TBD sections as slices merge.*