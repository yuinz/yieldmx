import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb } from '../_utils/firebaseAdmin.js';
import { verifyAuth, AuthError } from '../_utils/verifyAuth.js';
import {
  buildAutoTradePlan,
  getUncreditedElapsedDays,
  todayIsoDate,
  type AutoTradePlan,
} from '../_utils/autotrade.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const uid = await verifyAuth(req);
    const { enabled, amount, tslaPrice, planId } = req.body as {
      enabled?: boolean;
      amount?: number;
      tslaPrice?: number;
      planId?: string;
    };

    const accountRef = adminDb.doc(`users/${uid}/data/account`);
    const portfolioRef = adminDb.doc(`users/${uid}/data/portfolio`);
    const now = new Date().toISOString();
    const today = todayIsoDate();

    // ── Disable a specific plan ──────────────────────────────────────────────
    if (!enabled && planId) {
      const planRef = adminDb.doc(`users/${uid}/autotrades/${planId}`);

      const result = await adminDb.runTransaction(async (tx) => {
        const [accountSnap, planSnap] = await Promise.all([
          tx.get(accountRef),
          tx.get(planRef),
        ]);

        if (!planSnap.exists) return { message: 'Plan not found.' };
        const plan = planSnap.data() as AutoTradePlan;

        // Credit any uncredited elapsed days before disabling.
        const uncredited = getUncreditedElapsedDays(plan, today);
        if (uncredited.length > 0 && accountSnap.exists) {
          const acc = accountSnap.data()!;
          const bal = acc.balances || { cash_settled: 0, buying_power: 0 };
          const creditTotal = Math.round(uncredited.reduce((s, d) => s + d.projectedProfit, 0) * 100) / 100;
          tx.update(accountRef, {
            'balances.cash_settled': (bal.cash_settled || 0) + creditTotal,
            'balances.buying_power': (bal.buying_power || 0) + creditTotal,
          });
          const updatedDays = plan.days.map((d) =>
            uncredited.some((u) => u.day === d.day)
              ? { ...d, credited: true, status: 'COMPLETED' as const }
              : d
          );
          for (const day of uncredited) {
            const txRef = adminDb.collection(`users/${uid}/transactions`).doc();
            tx.set(txRef, {
              account_id: uid,
              type: 'DEPOSIT',
              amount: day.projectedProfit,
              status: 'SETTLED',
              timestamp: now,
              bankToken: `autotrade-yield-d${day.day}`,
            });
          }
          tx.set(planRef, { days: updatedDays, enabled: false, updatedAt: now }, { merge: true });
          return { message: `AutoTrade cycle ended. $${creditTotal.toFixed(2)} of pending yield credited.` };
        }

        tx.set(planRef, { enabled: false, updatedAt: now }, { merge: true });
        return { message: 'AutoTrade cycle turned off.' };
      });

      return res.status(200).json(result);
    }

    // ── Start a new plan ─────────────────────────────────────────────────────
    if (!enabled) {
      return res.status(400).json({ error: 'Provide enabled=true to start a new cycle, or planId to disable one.' });
    }

    const parsedAmount = Number(amount);
    const price = Number(tslaPrice);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 100) {
      return res.status(400).json({ error: 'AutoTrade amount must be at least $100.' });
    }
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ error: 'Invalid market price. Refresh and try again.' });
    }

    const clampedAmount = Math.round(parsedAmount * 100) / 100;
    const newPlanRef = adminDb.collection(`users/${uid}/autotrades`).doc();

    const result = await adminDb.runTransaction(async (tx) => {
      const [accountSnap, portfolioSnap] = await Promise.all([
        tx.get(accountRef),
        tx.get(portfolioRef),
      ]);

      if (!accountSnap.exists) throw new AutoTradeError('Account not found');

      const account = accountSnap.data()!;
      const balances = account.balances || { cash_settled: 0, buying_power: 0, pending_deposits: 0 };
      const buyingPower = balances.buying_power || 0;

      if (clampedAmount > buyingPower) {
        throw new AutoTradeError(
          `Insufficient buying power. Available: $${buyingPower.toFixed(2)}`
        );
      }

      const portfolio = portfolioSnap.exists
        ? portfolioSnap.data()!
        : { tsla_shares: 0, avg_price: 0 };
      const { tsla_shares = 0, avg_price = 0 } = portfolio;

      tx.update(accountRef, {
        'balances.cash_settled': (balances.cash_settled || 0) - clampedAmount,
        'balances.buying_power': buyingPower - clampedAmount,
      });

      const sharesBought = clampedAmount / price;
      const newShares = tsla_shares + sharesBought;
      const newAvg = newShares > 0
        ? (tsla_shares * avg_price + clampedAmount) / newShares
        : 0;
      tx.set(portfolioRef, { tsla_shares: newShares, avg_price: newAvg }, { merge: true });

      const txRef = adminDb.collection(`users/${uid}/transactions`).doc();
      tx.set(txRef, {
        account_id: uid,
        type: 'WITHDRAWAL',
        amount: clampedAmount,
        status: 'SETTLED',
        timestamp: now,
        bankToken: 'autotrade-allocate',
      });

      const plan = buildAutoTradePlan(uid, clampedAmount, true);
      plan.capitalAllocated = clampedAmount;
      plan.capitalTslaPrice = price;

      tx.set(newPlanRef, plan);

      return {
        planId: newPlanRef.id,
        message: `AutoTrade cycle started: $${clampedAmount.toFixed(2)} allocated to your TSLA position.`,
      };
    });

    return res.status(200).json(result);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err instanceof AutoTradeError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('save-autotrade error:', err);
    return res.status(500).json({ error: 'Unable to save AutoTrade settings.' });
  }
}

class AutoTradeError extends Error {}
