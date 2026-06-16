# YieldMax FX – Client Portfolio Hub

YieldMax FX is a high-performance client portfolio hub built to simulate real-world asset trading, seamless cash settlement, and real-time administrative processing. 

This repository contains the client-facing application, the core transaction ledger engine, and the administrative portal overlay.

## 🚀 Deployment (Vercel)
This project is configured as a Single Page Application (SPA) using Vite and React.
It includes a `vercel.json` file for automatic routing and deployment on Vercel. 
To deploy, simply import the repository into Vercel and it will auto-detect the Vite build settings.

---

## 🏛️ System Architecture

### Frontend Tech Stack
* **Framework:** React 18 with TypeScript
* **Build Tool:** Vite
* **Styling:** TailwindCSS
* **Routing:** Custom lightweight routing (`App.tsx` state mapping)
* **Icons:** Lucide React
* **Animations:** Framer Motion

### Backend & Database (Firebase Ecosystem)
* **Auth:** Firebase Authentication
* **Database:** Firestore (NoSQL)
* **Storage/State:** Normalized NoSQL document structures (see Data Flow below)

### External Integrations
* **Live Pricing:** CoinGecko API (Crypto) and Live Stock APIs (TSLA)
* **Notifications:** Telegram Bot API (for admin transaction notifications and wire proof-of-payment receipts)

---

## 📊 Data Flow & Logic

### Core User Object (`userData`)
When a user registers, a complete normalized dataset is generated for them in Firestore:
1. **Account (`users/{uid}/data/account`)**
   * Tracks `balances` (`cash_settled` and `buying_power`).
   * Tracks `compliance_status` (Tier 1, Tier 2, Unverified).
2. **Portfolio (`users/{uid}/data/portfolio`)**
   * Tracks asset equity (e.g., `tsla_shares`, `avg_price`).
3. **Transactions (`users/{uid}/transactions/{txId}`)**
   * The immutable ledger of all cash movements.
4. **Wallets (`users/{uid}/wallets/{walletId}`)**
   * Saved destination addresses for crypto outbound settlements.

### How Balances Move (The Trading Engine)
The trading math operates as a 1:1 cash-to-equity conversion system.

* **Deposits (Cash In):** Admin approves a deposit → `cash_settled` (Available Balance) increases. Total Portfolio Value increases.
* **Buying TSLA:** User buys stock → `cash_settled` (Available Balance) *decreases*. `tsla_shares` (Stock Equity) *increases*. Total Portfolio Value remains the same at the exact moment of execution.
* **Selling TSLA:** User sells stock → `cash_settled` (Available Balance) *increases*. `tsla_shares` (Stock Equity) *decreases*. Total Portfolio Value remains the same.
* **Withdrawals (Cash Out):** Admin approves a withdrawal → `cash_settled` (Available Balance) *decreases*. Total Portfolio Value decreases.

### The Ledger Engine (`tx.type`)
The transaction history maps cash flows. 
* `DEPOSIT` type: Cash is added to the ledger (Wire Deposits, Crypto Deposits, Selling Stock). Shows as `+$` (Green).
* `WITHDRAWAL` type: Cash is removed from the ledger (Wire Withdrawals, Crypto Withdrawals, Buying Stock). Shows as `-$` (Red).

---

## 🛡️ Administrative Portal & Ecosystem

The admin ecosystem is built directly into the client application as an overlay (`/admin`). It is protected by a session passcode (`yieldmaxadmin`).

1. **Transaction Lifecycle:**
   * A user submits a deposit/withdrawal.
   * The transaction is logged in their ledger as `PENDING`.
   * A mirror request is created in the root `admin_requests` collection.
   * A highly-formatted Telegram notification is dispatched to the admin team.
2. **Admin Action:**
   * Admin reviews the request via the `/admin` portal.
   * **Approve:** The user's balance is mutated. The ledger status changes to `SETTLED`.
   * **Reject:** The user's balance is left untouched. The ledger status changes to `FAILED`.

---

## 📝 TODOs & Future Pipeline

* [ ] **Email/Password Login Integration:** Currently, the system relies on Google Authentication. The next major integration is native Email/Password Auth with email verification routing.
* [ ] **NOWPayments Webhook Integration:** Replace the manual "Generate Invoice" crypto deposit flow with a fully automated NOWPayments callback webhook to auto-settle crypto deposits.
* [ ] **Multi-Asset Trading Expansion:** Expand the `portfolio` schema to hold dynamic asset keys (e.g., AAPL, MSFT) rather than hardcoded `tsla_shares`.
* [ ] **Advanced Charting:** Integrate TradingView Lightweight Charts for the main portfolio view instead of the static TSLA SVG sparkline.
* [ ] **Plaid API Integration:** Finalize the Plaid API handshake for automated ACH bank linking (currently simulated).
