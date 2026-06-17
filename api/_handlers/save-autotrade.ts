import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb } from '../_utils/firebaseAdmin';
import { verifyAuth, AuthError } from '../_utils/verifyAuth';
import {
  buildAutoTradePlan,
  isActiveCycle,
  getUncreditedElapsedDays,
  todayIsoDate,
  type AutoTradePlan,
} from '../_utils/autotrade';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const uid = await verifyAuth(req);
    const { enabled, amount, tslaPrice } = req.body as {
      enabled?: boolean;
      amount?: number;
      tslaPrice?: number;
    };

    const accountRef = adminDb.doc(`users/${uid}/data/account`);
    const portfolioRef = adminDb.doc(`users/${uid}/data/portfolio`);
    const autotradeRef = adminDb.doc(`users/${uid}/data/autotrade`);
    const today = todayIsoDate();
    const now = new Date().toISOString();

    const result = await adminDb.runTransaction(async (tx) => {
      const [accountSnap, portfolioSnap, autotradeSnap] = await Promise.all([
        tx.get(accountRef),
        tx.get(portfolioRef),
        tx.get(autotradeRef),
      ]);

      if (!accountSnap.exists) throw new AutoTradeError('Account not found');

      const existing = autotradeSnap.exists ? (autotradeSnap.data() as AutoTradePlan) : null;

      if (!enabled) {
        // Credit any uncredited elapsed days before disabling so no profits are lost.
        if (autotradeSnap.exists) {
          const plan = autotradeSnap.data() as AutoTradePlan;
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
            tx.set(autotradeRef, { days: updatedDays, enabled: false, updatedAt: now }, { merge: true });
            return { message: `AutoTrade turned off. $${creditTotal.toFixed(2)} of pending yield credited.` };
          }
        }
        tx.set(autotradeRef, { enabled: false, updatedAt: now }, { merge: true });
        return { message: 'AutoTrade has been turned off.' };
      }

      const parsedAmount = Number(amount);
      const price = Number(tslaPrice);
      if (!Number.isFinite(parsedAmount) || parsedAmount < 100) {
        throw new AutoTradeError('AutoTrade amount must be at least $100.');
      }
      if (!Number.isFinite(price) || price <= 0) {
        throw new AutoTradeError('Invalid market price. Refresh and try again.');
      }

      const clampedAmount = Math.round(parsedAmount * 100) / 100;

      if (
        existing?.enabled &&
        existing.amount === clampedAmount &&
        isActiveCycle(existing, today)
      ) {
        return { message: 'AutoTrade plan already active for this amount.' };
      }

      if (existing?.enabled && isActiveCycle(existing, today)) {
        throw new AutoTradeError(
          'Your current 30-day cycle is still active. Turn it off or wait for it to finish before starting a new one.'
        );
      }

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
      const newAvg =
        newShares > 0
          ? (tsla_shares * avg_price + clampedAmount) / newShares
          : 0;

      tx.set(
        portfolioRef,
        { tsla_shares: newShares, avg_price: newAvg },
        { merge: true }
      );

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

      tx.set(autotradeRef, plan);

      return {
        message: `AutoTrade activated: $${clampedAmount.toFixed(2)} allocated to your TSLA position.`,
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
