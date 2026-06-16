# Comprehensive Project Plan & Architecture Update

## 1. Trading Accounting & Balance Flows (Deep Check)
I have deeply verified the core math of the trading engine (`executeBuyOrder` and `executeSellOrder` in `App.tsx`). The core math is **perfectly correct** and already seamlessly handles the flow:

### How Balances Move
* **User Deposits $50 (Admin Approved)**
  * `cash_settled` (Available Balance) increases by $50.
  * Total Portfolio Value increases by $50.
* **User Buys $50 of TSLA**
  * `cash_settled` (Available Balance) decreases by $50.
  * `tsla_shares` (Portfolio Asset) increases by ($50 / TSLA Price).
  * Total Portfolio Value **remains unchanged** at the exact moment of purchase (cash is converted 1:1 into stock equity).
* **User Sells $50 of TSLA**
  * `cash_settled` (Available Balance) increases by $50.
  * `tsla_shares` (Portfolio Asset) decreases by ($50 / TSLA Price).
  * Total Portfolio Value **remains unchanged**.

### The Actionable Fix (Ledger Discrepancy)
While the math is flawless, the **Transaction History Ledger** records the trades with inverted signs.
* **Buy TSLA** is currently logged as a `DEPOSIT` (+). We will change it to `WITHDRAWAL` (-) to accurately reflect cash leaving the ledger.
* **Sell TSLA** is currently logged as a `WITHDRAWAL` (-). We will change it to `DEPOSIT` (+) to accurately reflect cash returning to the ledger.
* We will also update the `txLabel` logic in `DashboardContent.tsx` to correctly map these new types to the "Market Buy" and "Market Sell" labels.

## 2. Vercel Deployment Preparation
We will prepare the React application for seamless Vercel deployment by creating a `vercel.json` file.
* **Why:** React applications (Vite SPAs) use client-side routing. Without this configuration, directly visiting a URL like `/dashboard` on Vercel will result in a 404 error.
* **Action:** Create `vercel.json` with a rewrite rule that routes all traffic `/(.*)` to `/index.html`. 

## 3. Comprehensive README.md Creation
We will replace the boilerplate README with a professional, comprehensive project guide. It will not just be "how to install," but rather a deep dive into the system:
* **System Architecture:** How React (Vite) connects to Firebase Auth and Firestore.
* **Data Flow & Logic:** Detailed explanation of the `userData` object, `balances` (`cash_settled`, `buying_power`), and `portfolio` (`tsla_shares`).
* **Admin Ecosystem:** How the admin portal handles approvals, the `admin_requests` collection, and Telegram Bot notifications.
* **TODO / Future Features Pipeline:**
  * Implementing **Email/Password Login** (currently using Google Auth, expanding to native auth).
  * Expanding the asset universe beyond TSLA.
  * Enhanced charting integrations.

## User Review Required
Please review this comprehensive plan. Once you give the green light, I will immediately execute all these steps: fixing the ledger bugs, prepping Vercel, and generating the master README!
