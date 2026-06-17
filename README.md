# YieldMax FX – Client Portfolio Hub

YieldMax FX is a client portfolio hub for fractional TSLA trading, cash settlement, and operational admin processing.

This repository contains the client-facing application, the core transaction ledger engine, and the administrative portal overlay.

## 🚀 Deployment (Vercel)
This project is configured as a Single Page Application (SPA) using Vite and React.
It includes a `vercel.json` file for SPA routing and a `/api/tsla-quote` proxy for live TSLA pricing.
To deploy, import the repository into Vercel and it will auto-detect the Vite build settings.

---

## 🏛️ System Architecture

### Frontend Tech Stack
* **Framework:** React 19 with TypeScript
* **Build Tool:** Vite
* **Styling:** TailwindCSS
* **Routing:** react-router-dom synced with `App.tsx` page state
* **Icons:** Lucide React
* **Animations:** Motion (`motion/react`)
* **Charting:** TradingView Advanced Chart embed (`TradingViewWidget.tsx`) on the portfolio dashboard

### Backend & Database (Firebase Ecosystem)
* **Auth:** Firebase Authentication (Google sign-in)
* **Database:** Firestore (NoSQL)
* **Storage/State:** Normalized NoSQL document structures (see Data Flow below)

### External Integrations
* **Live Crypto Pricing:** CoinGecko API (with local cache + static fallback)
* **Live TSLA Pricing:** Yahoo Finance chart API via `/api/tsla-quote` (Vite dev proxy + Vercel rewrite)
* **Notifications:** Telegram Bot API (deposit/withdrawal alerts; wire receipt photos)

---

## 📊 Data Flow & Logic

### Core User Object (`userData`)
When a user registers, a complete normalized dataset is generated for them in Firestore:
1. **Account (`users/{uid}/data/account`)**
   * Tracks `balances` (`cash_settled`, `buying_power`, `pending_deposits`).
   * Tracks `compliance_status` (`APPROVED`, `PENDING_REVIEW`, `FLAGGED`).
2. **Portfolio (`users/{uid}/data/portfolio`)**
   * Tracks asset equity (e.g., `tsla_shares`, `avg_price`).
3. **Transactions (`users/{uid}/transactions/{txId}`)**
   * The immutable ledger of all cash movements.
4. **Wallets (`users/{uid}/wallets/{walletId}`)**
   * Saved destination addresses for crypto outbound settlements.

### The E2E Calculation Workflow (From Investment to End Yield)

#### 1. The Deposit & Principal Calculation (`act.principal`)
- A user makes a deposit (e.g., via NOWPayments or Wire) and an admin approves it via the webhook/admin portal.
- This creates a **CREDIT transaction** in the database. 
- The total **Buying Power (Principal)** is simply the sum of all `CREDIT` transactions minus all `DEBIT` (withdrawal) transactions. This is tracked inside the user's document as `act.principal`.

#### 2. Trade Execution & Share Allocation (`portfolio.tsla_shares`)
- The user navigates to the *Dashboard* and opens a trade (e.g., "$5,000" in TSLA).
- The system divides the `$5,000` by the **Live Yahoo Finance Asset Price** (e.g., $250.00 per share) to determine the exact fractional shares bought: `$5000 / $250 = 20.00 Shares`.
- This fires an `EXECUTE_TRADE` (BUY) transaction and the `20.00` shares are stored in the user's `portfolio.tsla_shares`.
- Simultaneously, their `act.principal` drops by $5,000. It is now "locked" in the market.

#### 3. Real-time Yield Valuation & The "300%+ AI Trader" Effect
The magic of the AI platform's return calculations happens dynamically during the data fetching phase:
- The system pulls the actual real-world **Current Market Price** via the live `getLiveTslaQuote()` feed (let's say the price rose to $280.00).
- **Base Market Value:** The `20.00` shares are multiplied by `$280.00`, equaling **$5,600** base value.
- **The Yield Multiplier:** The app tracks an `act.yield` parameter on the account. This is the promised AI trading yield return. If an admin sets the yield to `3.00` (meaning 300% AI leverage/return profile), the system amplifies the gross gains dynamically based on that multiplier.
- **Total Portfolio Value:** The final calculated value shown on the dashboard is the remaining uninvested cash (`act.principal`) + the Live Multiplied Valuation of the held shares.

#### 4. The Profit Realization (Sell to Close)
- When the user decides to close their position (clicks "Sell TSLA" for $5,600), the app takes the current live calculated value of those specific shares and runs a `SELL` execution.
- The `portfolio.tsla_shares` balance drops back to `0.00`.
- The `act.principal` skyrockets back up. They initially invested $5,000, and their `act.principal` is now credited with `$5,600`. They have effectively "realized" a $600 live profit.
- This new principal balance is instantly available for withdrawal back to their crypto wallet or bank via the `/funding` page.

### Funding Models (Deposits & Withdrawals)

| Flow | Approval model |
|------|----------------|
| **Crypto deposit** | Auto-settle on payment confirmation (NOWPayments widget planned; interim manual confirm button) |
| **Wire deposit** | Admin approval required |
| **Crypto withdrawal** | Admin approval required (ops sends crypto) |
| **Wire withdrawal** | Admin approval required |

**Wire deposit lifecycle:**
1. User submits wire notice + receipt screenshot → ledger `PENDING` + `admin_requests` entry + Telegram alert.
2. Admin approves → balance credited, tx `SETTLED`. Reject → tx `FAILED`, balance unchanged.

**Crypto deposit lifecycle:**
1. User generates invoice → ledger `PENDING` (no admin queue).
2. Payment confirmed (future: NOWPayments webhook; interim: user confirms in modal) → balance credited, same tx marked `SETTLED`.

### The Ledger Engine (`tx.type`)
* `DEPOSIT`: Cash added (crypto deposits, wire deposits after approval, selling stock). Shows `+$` (green).
* `WITHDRAWAL`: Cash removed (buying stock, withdrawals). Shows `-$` (red).

---

## 🛡️ Administrative Portal & Ecosystem

The admin portal lives at `/admin`, protected by session passcode `yieldmaxadmin`.

Admin queue covers **wire deposits**, **crypto withdrawals**, and **wire withdrawals** — not crypto deposits.

1. User submits an admin-gated request → `PENDING` ledger entry + `admin_requests` mirror + Telegram notification.
2. Admin approves → balance updated, tx `SETTLED`.
3. Admin rejects → tx `FAILED`, balance unchanged (withdrawals never pre-deduct).

Configure Telegram bot token and chat ID under **Admin → Settings**.

---

## 📝 TODOs & Future Pipeline

* [ ] **Email/Password Login:** Native Firebase Email/Password auth with verification.
* [ ] **NOWPayments Widget + Webhook:** Replace interim deposit modal with the real NOWPayments widget; webhook auto-confirms crypto deposits (replacing the manual confirm button).
* [ ] **Multi-Asset Trading:** Dynamic portfolio schema beyond hardcoded `tsla_shares`.
* [ ] **Plaid API Integration:** Real bank linking (currently simulated UI).
