# Cashfree billing — setup and test

**Related:** [README § Test billing with ngrok](../README.md#test-billing-with-cashfree--ngrok) · [`API_CONTRACT.md`](./API_CONTRACT.md) · [`backend/.env.example`](../backend/.env.example)

## What you must provide

| Item | Where |
|------|--------|
| **Sandbox app** | [Cashfree Merchant Dashboard](https://merchant.cashfree.com/) (test mode) |
| `CASHFREE_CLIENT_ID` | Developers → API Keys |
| `CASHFREE_CLIENT_SECRET` | Same |
| `CASHFREE_ENABLED=true` | `backend/.env` |
| `CASHFREE_RETURN_URL` | `http://localhost:5173/billing/return` (local UI) |
| `CASHFREE_NOTIFY_URL` | `https://<public-host>/api/billing/webhook/cashfree` |

### Local webhooks (ngrok)

1. API on port **8000**: `uv run uvicorn app.main:app --reload --port 8000`
2. Tunnel: `ngrok http 8000` (or `ngrok http 8000 --url https://<fixed>.ngrok-free.dev`)
3. Set `CASHFREE_NOTIFY_URL=https://<ngrok-host>/api/billing/webhook/cashfree`
4. Restart API; start a **new** checkout so Create Order includes `notify_url`
5. Cashfree Dashboard → Developers → Webhooks → **Logs** to confirm delivery

Frontend and `VITE_API_URL` stay on `http://localhost:8000` — only Cashfree uses ngrok.

## Run order

1. `uv run alembic upgrade head` (includes `20251219_0002` payment indexes).
2. API + Redis + frontend running; ngrok if testing pay.
3. Log in → http://localhost:5173/plans → sandbox pay.
4. Webhook or `GET /api/billing/orders/{order_id}` reconcile → `GET /api/me` shows paid plan.

## Clocks (important)

| Clock | Meaning |
|-------|--------|
| Order TTL (`CASHFREE_ORDER_TTL_MINUTES`) | Unpaid order can become `expired` |
| UI poll on `/billing/return` (~2 min) | UX only — not payment failure |
| Webhook / reconcile | **Source of truth** for plan upgrade (can arrive after UI poll ends) |

## Production

- `CASHFREE_ENV=production` + live keys
- Always-on API (e.g. Render) with HTTPS webhook URL
- `CASHFREE_RETURN_URL` = production web `/billing/return`