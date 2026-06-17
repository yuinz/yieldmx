import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb } from '../_utils/firebaseAdmin';
import { verifyAuth, AuthError } from '../_utils/verifyAuth';
import {
  getUncreditedElapsedDays,
  todayIsoDate,
  type AutoTradeDay,
  type AutoTradePlan,
} from '../_utils/autotrade';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const uid = await verifyAuth(req);
    const accountRef = adminDb.doc(`users/${uid}/data/account`);
    const autotradeRef = adminDb.doc(`users/${uid}/data/autotrade`);
    const today = todayIsoDate();
    const now = new Date().toISOString();

    const result = await adminDb.runTransaction(async (tx) => {
      const [accountSnap, autotradeSnap] = await Promise.all([
        tx.get(accountRef),
        tx.get(autotradeRef),
      ]);

      if (!autotradeSnap.exists) {
        return { credited: 0, total: 0, message: 'No AutoTrade plan.' };
      }

      const plan = autotradeSnap.data() as AutoTradePlan;
      if (!plan.enabled) {
        return { credited: 0, total: 0, message: 'AutoTrade is off.' };
      }

      const pendingDays = getUncreditedElapsedDays(plan, today);
      if (pendingDays.length === 0) {
        return { credited: 0, total: 0, message: 'AutoTrade yield is up to date.' };
      }

      if (!accountSnap.exists) throw new SyncError('Account not found');

      const account = accountSnap.data()!;
      const balances = account.balances || { cash_settled: 0, buying_power: 0, pending_deposits: 0 };
      let creditTotal = 0;

      for (const day of pendingDays) {
        creditTotal += day.projectedProfit;
      }
      creditTotal = Math.round(creditTotal * 100) / 100;

      tx.update(accountRef, {
        'balances.cash_settled': (balances.cash_settled || 0) + creditTotal,
        'balances.buying_power': (balances.buying_power || 0) + creditTotal,
      });

      const updatedDays: AutoTradeDay[] = plan.days.map((d) =>
        pendingDays.some((p) => p.day === d.day)
          ? { ...d, credited: true, status: 'COMPLETED' as const }
          : d
      );

      for (const day of pendingDays) {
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

      const cycleComplete = updatedDays.every((d) => d.date <= plan.endDate ? d.credited : true);
      tx.set(
        autotradeRef,
        {
          days: updatedDays,
          updatedAt: now,
          enabled: cycleComplete && today > plan.endDate ? false : plan.enabled,
        },
        { merge: true }
      );

      return {
        credited: pendingDays.length,
        total: creditTotal,
        message:
          creditTotal > 0
            ? `AutoTrade credited $${creditTotal.toFixed(2)} across ${pendingDays.length} session(s).`
            : 'AutoTrade yield is up to date.',
      };
    });

    return res.status(200).json(result);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err instanceof SyncError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('sync-autotrade error:', err);
    return res.status(500).json({ error: 'AutoTrade sync failed.' });
  }
}

class SyncError extends Error {}
