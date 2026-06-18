import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb } from '../_utils/firebaseAdmin.js';
import { verifyAuth, AuthError } from '../_utils/verifyAuth.js';
import {
  getUncreditedElapsedDays,
  todayIsoDate,
  type AutoTradeDay,
  type AutoTradePlan,
} from '../_utils/autotrade.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const uid = await verifyAuth(req);
    const today = todayIsoDate();
    const now = new Date().toISOString();

    // Read all enabled plans outside the transaction (Firestore limitation).
    const plansSnap = await adminDb
      .collection(`users/${uid}/autotrades`)
      .where('enabled', '==', true)
      .get();

    if (plansSnap.empty) {
      return res.status(200).json({ credited: 0, total: 0, message: 'No active AutoTrade plans.' });
    }

    const planDocs = plansSnap.docs.filter((d) => {
      const p = d.data() as AutoTradePlan;
      return getUncreditedElapsedDays(p, today).length > 0;
    });

    if (planDocs.length === 0) {
      return res.status(200).json({ credited: 0, total: 0, message: 'AutoTrade yields are up to date.' });
    }

    const accountRef = adminDb.doc(`users/${uid}/data/account`);
    const planRefs = planDocs.map((d) => adminDb.doc(`users/${uid}/autotrades/${d.id}`));

    const result = await adminDb.runTransaction(async (tx) => {
      const [accountSnap, ...freshPlanSnaps] = await Promise.all([
        tx.get(accountRef),
        ...planRefs.map((ref) => tx.get(ref)),
      ]);

      if (!accountSnap.exists) throw new SyncError('Account not found');

      const account = accountSnap.data()!;
      const balances = account.balances || { cash_settled: 0, buying_power: 0 };
      let totalCredited = 0;
      let totalDays = 0;

      for (const planSnap of freshPlanSnaps) {
        if (!planSnap.exists) continue;
        const plan = planSnap.data() as AutoTradePlan;
        if (!plan.enabled) continue;

        const pendingDays = getUncreditedElapsedDays(plan, today);
        if (pendingDays.length === 0) continue;

        const credit = Math.round(
          pendingDays.reduce((s, d) => s + d.projectedProfit, 0) * 100
        ) / 100;

        totalCredited += credit;
        totalDays += pendingDays.length;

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

        const cycleComplete = updatedDays.every((d) =>
          d.date <= plan.endDate ? d.credited : true
        );
        tx.set(
          planSnap.ref,
          {
            days: updatedDays,
            updatedAt: now,
            enabled: cycleComplete ? false : plan.enabled,
          },
          { merge: true }
        );
      }

      totalCredited = Math.round(totalCredited * 100) / 100;

      if (totalCredited > 0) {
        tx.update(accountRef, {
          'balances.cash_settled': (balances.cash_settled || 0) + totalCredited,
          'balances.buying_power': (balances.buying_power || 0) + totalCredited,
        });
      }

      return {
        credited: totalDays,
        total: totalCredited,
        message:
          totalCredited > 0
            ? `AutoTrade credited $${totalCredited.toFixed(2)} across ${totalDays} session(s).`
            : 'AutoTrade yields are up to date.',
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
