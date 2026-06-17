# YieldMax FX – Client Portfolio Hub

YieldMax FX is a client portfolio hub for fractional TSLA trading, cash settlement, and operational admin processing.

## Deployment (Vercel)

React 19 + Vite SPA with `vercel.json` for client routing. Serverless API routes live under `/api/*`.

---

## Architecture

### Frontend
- **React 19** + TypeScript + Vite
- **Routing:** `react-router-dom` — pathname drives page state (`/dashboard`, `/dashboard/wallet`, `/dashboard/funding`, etc.)
- **Styling:** Tailwind CSS
- **Charts:** TradingView embed on the portfolio dashboard

### Backend
- **Auth:** Firebase Authentication (Google + email/password)
- **Database:** Firestore with field-level security rules
- **Server APIs:** Vercel functions with Firebase Admin SDK for balance, trade, and funding writes

### External integrations
- **CoinGecko** — live crypto rates (cached client-side)
- **Yahoo Finance** — live TSLA quote via `/api/tsla-quote`
- **NOWPayments** — crypto deposit invoices + webhook auto-settlement
- **Telegram** — server-side ops alerts (deposits, withdrawals, support)

---

## Data model

### Account (`users/{uid}/data/account`)
- `balances`: `cash_settled`, `buying_power`, `pending_deposits` (server-managed)
- `user_wire_bank`: user's withdrawal bank details (user-editable)
- Profile: `display_name`, `email`, `phone`, `address`

### Platform wire (`settings/platform_wire`)
Admin-managed deposit instructions shown on the funding/wallet pages.

### Portfolio (`users/{uid}/data/portfolio`)
- `tsla_shares`, `avg_price` — updated only via `/api/execute-trade`

### Transactions (`users/{uid}/transactions/{txId}`)
Immutable ledger. Clients may create `PENDING` entries only; settlement is server/admin.

---

## Funding flows

| Flow | Approval |
|------|----------|
| Crypto deposit | Auto-settle via NOWPayments webhook |
| Wire deposit | Admin approval |
| Crypto withdrawal | Admin approval |
| Wire withdrawal | Admin approval |

**Wire deposit:** user submits notice + receipt → `PENDING` tx + `admin_requests` + Telegram → admin approves → balance credited.

**Crypto deposit:** user opens NOWPayments invoice → webhook confirms payment → balance credited (no admin queue).

---

## Server API routes

| Route | Purpose |
|-------|---------|
| `POST /api/execute-trade` | Buy/sell TSLA (auth required) |
| `POST /api/submit-funding` | Wire deposit, crypto/wire withdrawal |
| `POST /api/create-invoice` | NOWPayments crypto deposit invoice |
| `POST /api/webhook` | NOWPayments payment confirmation |
| `POST /api/notify-telegram` | Authenticated Telegram proxy |
| `POST /api/contact-ticket` | Public contact form |
| `GET /api/tsla-quote` | Live TSLA price proxy |

---

## Firestore security

- Users can update profile fields and `user_wire_bank` only — not balances or portfolio.
- Transactions: create-only as `PENDING`, no screenshots on client writes.
- Portfolio writes: denied on client; trades go through API.
- Admin email has full access via security rules.

---

## Admin portal

**Who:** `dwightsyeve49@gmail.com` (hardcoded in `src/constants/admin.ts` and `firestore.rules`).

**How to log in:**

1. Open **`/admin/login`** (or `/admin` — redirects automatically).
2. After sign-in → **`/admin/queue`** (approval queue).
3. Other sections: **`/admin/users`**, **`/admin/settings`**.

**Create or reset admin password** (once, password via env — never commit it):

```bash
ADMIN_SETUP_EMAIL=dwightsyeve49@gmail.com ADMIN_SETUP_PASSWORD='your-password' npm run create-admin
```

Requires `FIREBASE_SERVICE_ACCOUNT` in `.env`.

---

## Local development

```bash
npm install
npm run dev
```

`npm run dev` runs Vite with a built-in API dev plugin so `/api/*` routes work locally (not just on Vercel). Only `/api/tsla-quote` was proxied before — funding, trades, and invoices returned **404** in local dev.

For full API behavior locally, set in `.env` or `.env.local`:

- `FIREBASE_SERVICE_ACCOUNT` — JSON service account for Admin SDK
- `NOWPAYMENTS_API_KEY` — crypto deposit invoices
- `NOWPAYMENTS_IPN_SECRET` — webhook verification

Typecheck: `npm run lint`

Deploy updated `firestore.rules` to Firebase when rules change.
