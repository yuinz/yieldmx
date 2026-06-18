import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../_utils/firebaseAdmin.js';
import { verifyAuth, AuthError } from '../_utils/verifyAuth.js';
import { sendTelegramAdmin } from '../_utils/telegramAdmin.js';

type TradeAction = 'BUY' | 'SELL';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const uid = await verifyAuth(req);
    const { action, investMode, inputValue, tslaPrice } = req.body as {
      action: TradeAction;
      investMode: 'AMOUNT' | 'SHARES';
      inputValue: number;
      tslaPrice: number;
    };

    if (!action || !investMode || !inputValue || !tslaPrice || tslaPrice <= 0) {
      return res.status(400).json({ error: 'Invalid trade parameters' });
    }

    const amountOrShares = Number(inputValue);
    if (!Number.isFinite(amountOrShares) || amountOrShares <= 0) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    const accountRef = adminDb.doc(`users/${uid}/data/account`);
    const portfolioRef = adminDb.doc(`users/${uid}/data/portfolio`);

    const result = await adminDb.runTransaction(async (tx) => {
      const [accountSnap, portfolioSnap] = await Promise.all([
        tx.get(accountRef),
        tx.get(portfolioRef),
      ]);

      if (!accountSnap.exists) throw new Error('Account not found');

      const account = accountSnap.data()!;
      const portfolio = portfolioSnap.exists
        ? portfolioSnap.data()!
        : { tsla_shares: 0, avg_price: 0 };

      const balances = account.balances || { cash_settled: 0, buying_power: 0, pending_deposits: 0 };
      let { tsla_shares = 0, avg_price = 0 } = portfolio;
      const now = new Date().toISOString();

      if (action === 'BUY') {
        const amountToSpend = investMode === 'AMOUNT' ? amountOrShares : amountOrShares * tslaPrice;
        if (amountToSpend > (balances.buying_power || 0)) {
          throw new TradeError(`Insufficient buying power. Available: $${(balances.buying_power || 0).toFixed(2)}`);
        }
        const sharesBought = amountToSpend / tslaPrice;
        const newShares = tsla_shares + sharesBought;
        const newAvg = newShares > 0
          ? (tsla_shares * avg_price + amountToSpend) / newShares
          : 0;

        tx.update(accountRef, {
          'balances.cash_settled': (balances.cash_settled || 0) - amountToSpend,
          'balances.buying_power': (balances.buying_power || 0) - amountToSpend,
        });
        tx.set(portfolioRef, { tsla_shares: newShares, avg_price: newAvg }, { merge: true });

        const txRef = adminDb.collection(`users/${uid}/transactions`).doc();
        tx.set(txRef, {
          account_id: uid,
          type: 'WITHDRAWAL',
          amount: amountToSpend,
          status: 'SETTLED',
          timestamp: now,
          bankToken: 'tsla-buy',
        });

        return { message: `Buy confirmed: ${sharesBought.toFixed(4)} TSLA shares purchased.` };
      }

      const sharesToSell = investMode === 'SHARES' ? amountOrShares : amountOrShares / tslaPrice;
      if (sharesToSell > tsla_shares) {
        throw new TradeError(`Insufficient shares. You hold ${tsla_shares.toFixed(4)} TSLA.`);
      }

      const proceeds = sharesToSell * tslaPrice;
      const newShares = tsla_shares - sharesToSell;
      const newAvg = newShares > 0 ? avg_price : 0;

      tx.update(accountRef, {
        'balances.cash_settled': (balances.cash_settled || 0) + proceeds,
        'balances.buying_power': (balances.buying_power || 0) + proceeds,
      });
      tx.set(portfolioRef, { tsla_shares: newShares, avg_price: newAvg }, { merge: true });

      const txRef = adminDb.collection(`users/${uid}/transactions`).doc();
      tx.set(txRef, {
        account_id: uid,
        type: 'DEPOSIT',
        amount: proceeds,
        status: 'SETTLED',
        timestamp: now,
        bankToken: 'tsla-sell',
      });

      return { message: `Sell confirmed: ${sharesToSell.toFixed(4)} TSLA sold for $${proceeds.toFixed(2)}.` };
    });

    return res.status(200).json(result);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err instanceof TradeError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('execute-trade error:', err);
    return res.status(500).json({ error: 'Trade execution failed' });
  }
}

class TradeError extends Error {}
