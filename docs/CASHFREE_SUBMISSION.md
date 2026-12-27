# What to submit to Cashfree (merchant activation)

Based on [Cashfree website requirements](https://www.cashfree.com/docs/help/onboarding-related/onboarding-faqs) and [account activation](https://www.cashfree.com/docs/help/account/account-activation). Confirm current rules in their dashboard before you submit.

## 1. Website URL (Collect Payments)

Submit your **production** domain, not `localhost`:

| Use this | URL |
|----------|-----|
| **Primary business site** | `https://YOUR-DOMAIN/` |
| **Pricing** | `https://YOUR-DOMAIN/plans` |

Optional but helpful in the notes field:

- `https://YOUR-DOMAIN/contact`
- `https://YOUR-DOMAIN/terms`
- `https://YOUR-DOMAIN/privacy`

**Do not** give `/login` or `/practice` as the only URL — reviewers must see product + price **without OTP**.

## 2. What Cashfree expects on the website

| Section | Where on Gitabhyas | Status |
|---------|-------------------|--------|
| **About us** | Home → About (`/#about`) | ✓ |
| **Product / service** | Home + Pricing | ✓ |
| **Pricing** | `/plans` (cards + compare table) | ✓ |
| **Contact us** | `/contact` — email (and **phone** — add in `siteBusiness.ts`) | ⚠ add phone |
| **Terms** | `/terms` | ✓ |
| **Privacy** | `/privacy` | ✓ |
| **Refund / cancellation** | `/terms#refunds` | ✓ |
| **Registered business name** | Match legal name on PAN/docs; brand **Gitabhyas** on site | You align |
| **Shipping** | N/A (digital SaaS) — say “digital delivery / instant access” in onboarding notes | — |

Before submit: open all URLs in **incognito** and confirm they load.

## 3. Text to paste in Cashfree “website / product” notes

> Gitabhyas is a subscription web application for Bhagavad Gita recitation practice (digital service, India).  
> **Pricing (INR/month):** Free ₹0 (ch. 1–5); Plus ₹20; Pro ₹50; Premium ₹80.  
> **URLs:** https://YOUR-DOMAIN/ and https://YOUR-DOMAIN/plans  
> **Contact:** gitabhyas@gmail.com [, your business phone]  
> OTP login is only for using the app and checkout; marketing and pricing pages are public.

Replace `YOUR-DOMAIN` and add phone when you set `PUBLIC_BUSINESS.phone` in `frontend/src/features/public/siteBusiness.ts`.

## 4. Documents (typical — varies by entity type)

Upload what matches your structure in the Cashfree dashboard:

| Item | Notes |
|------|--------|
| Business PAN | Mandatory |
| Owner PAN + Aadhaar / KYC | As prompted |
| Bank account (settlement) | Business account |
| Registration proof | Proprietorship / Pvt Ltd / LLP per your type |
| Brand vs legal name | Website brand should match or be explained vs registration |

**SaaS / software:** they may ask for extra LOB documents (e.g. PCI-DSS AOC if you store cards — you should **not**; Cashfree hosts checkout).

## 5. Business details in the form

- **Category:** Software / SaaS / education (pick closest to “recitation practice subscription”).
- **Solution:** Collect Payments.
- **Turnover band:** Your best estimate.
- **MCC / description:** Digital subscription to online practice app.

## 6. After you deploy this repo

1. Set `PUBLIC_BUSINESS.phone` to your **business mobile** (Cashfree wants email **and** phone on Contact).
2. Redeploy frontend.
3. Run checklist in `docs/PAYMENT_PROVIDER_WEBSITE.md`.
4. Submit URLs + notes above; attach documents in dashboard.
5. Expect ~**24 working hours** review after complete submission.

## 7. If rejected again

| Reason | Fix |
|--------|-----|
| Site not live | DNS, Render deploy, SSL |
| OTP wall | Use `/` and `/plans` only in submission |
| No pricing | `/plans` must show ₹ amounts |
| No phone | Add `phone` in `siteBusiness.ts`, show on `/contact` |
| Name mismatch | Align footer/PAN legal name |
| Refund policy | `/terms#refunds` |