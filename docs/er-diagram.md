# Gita Recite — Entity Relationship Diagram

Schema notes:

- Profile fields (`name`, `dob`, `city`, `language`, …) live in **`users.metadata`** (JSONB), exposed as `profile` on `/api/me`.
- Soft delete: every table has **`deleted`** / **`deleted_at`**.
- Auth: short-lived **access JWT** + **refresh token hash** in `user_sessions` (one active session per user).
- Entitlements = **`subscriptions` → `plans` → `plan_features`** (+ trial dates on `users`). No `user_features` table.
- OTP codes live in **Redis** (not shown).
- **`auth_events` is optional** (see below). Not required for login.

```mermaid
erDiagram
    locales ||--o{ users : "display_locale"

    users ||--o{ user_sessions : "has"
    users ||--o{ subscriptions : "has"
    users ||--o{ payments : "makes"
    users ||--o{ auth_events : "audits_optional"

    plans ||--o{ plan_features : "includes"
    features ||--o{ plan_features : "in"

    plans ||--o{ subscriptions : "on"
    plans ||--o{ payments : "snapshot"
    subscriptions ||--o{ payments : "billed_as"

    locales {
        varchar code PK
        text name
        boolean active
        boolean deleted
        timestamptz deleted_at
        timestamptz created_at
    }

    users {
        uuid id PK
        varchar phone UK
        timestamptz phone_verified_at
        text password_hash
        timestamptz password_set_at
        varchar display_locale FK
        jsonb metadata
        timestamptz trial_started_at
        timestamptz trial_ends_at
        varchar status
        boolean deleted
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }

    user_sessions {
        uuid id PK
        uuid user_id FK
        varchar device_id
        text device_label
        text refresh_token_hash
        varchar access_token_jti
        inet ip_address
        text user_agent
        timestamptz created_at
        timestamptz last_seen_at
        timestamptz expires_at
        timestamptz revoked_at
        boolean deleted
        timestamptz deleted_at
    }

    features {
        varchar id PK
        text name
        text description
        int sort_order
        boolean active
        boolean deleted
        timestamptz deleted_at
        timestamptz created_at
    }

    plans {
        varchar id PK
        text name
        int price_inr_month
        int max_chapter
        smallint confusion_teaser_pct
        text gateway_product_id
        text gateway_price_id
        boolean active
        int sort_order
        boolean deleted
        timestamptz deleted_at
        timestamptz created_at
    }

    plan_features {
        varchar plan_id PK_FK
        varchar feature_id PK_FK
        boolean deleted
        timestamptz deleted_at
        timestamptz created_at
    }

    subscriptions {
        uuid id PK
        uuid user_id FK
        varchar plan_id FK
        varchar status
        timestamptz current_period_start
        timestamptz current_period_end
        boolean cancel_at_period_end
        timestamptz canceled_at
        text gateway_customer_id
        text gateway_subscription_id
        boolean deleted
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }

    payments {
        uuid id PK
        uuid user_id FK
        uuid subscription_id FK
        int amount_inr
        char currency
        varchar status
        varchar plan_id FK
        varchar gateway
        text gateway_payment_id
        text gateway_order_id
        text gateway_invoice_id
        timestamptz paid_at
        text failure_code
        text failure_message
        jsonb metadata
        boolean deleted
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }

    confusion_rows {
        uuid id PK
        int chapter
        int verse
        int verse_order
        boolean active
        smallint forced_prev_pada
        text notes
        boolean deleted
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }

    auth_events {
        uuid id PK
        varchar phone
        uuid user_id FK
        varchar event_type
        boolean success
        inet ip_address
        jsonb metadata
        boolean deleted
        timestamptz deleted_at
        timestamptz created_at
    }
```

## What is `auth_events`?

**Optional audit log for login-related actions.** It does **not** store OTP codes or passwords.

| Example `event_type` | Meaning |
|----------------------|---------|
| `otp_sent` | SMS OTP was requested for a phone |
| `otp_verified` | OTP was correct / wrong |
| `login_password` | User logged in with phone + password |
| `login_refresh` | Access token refreshed |
| `logout` | Session revoked |
| `device_kicked` | Logged in on another device |

**Why people use it:** Debug “I didn’t get OTP”, spot abuse (many OTP sends), support tickets.

**You can skip it for v1.** Redis still holds OTP; `user_sessions` still holds refresh tokens. Add `auth_events` later if you need an audit trail.

## Relationship summary

| From | To | Meaning |
|------|-----|---------|
| users | locales | Preferred display locale |
| users | user_sessions | Devices; one active session |
| users | subscriptions | Plan membership |
| users | payments | Payment attempts |
| plans | plan_features | Features included in a plan |
| features | plan_features | Which plans include this feature |
| confusion_rows | — | Hard-shloka list (gated in app by plan/trial) |

## Entitlement (app logic)

```
effective features =
  plan_features for subscription.plan
  ∪ trial bundle if now < users.trial_ends_at
```

No `user_features` table.
