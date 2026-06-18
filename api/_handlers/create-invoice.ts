import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../_utils/firebaseAdmin.js';
import { verifyAuth, AuthError } from '../_utils/verifyAuth.js';
import { sendTelegramAdmin } from '../_utils/telegramAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const uid = await verifyAuth(req);
    const { amount, currency } = req.body as { amount: number; currency: string };

    if (!amount || amount < 5 || !currency) {
      return res.status(400).json({ error: 'Minimum deposit is $5.00 with a valid currency' });
    }

    const accountSnap = await adminDb.doc(`users/${uid}/data/account`).get();
    const userEmail = accountSnap.exists ? (accountSnap.data()?.email || 'anonymous') : 'anonymous';
    const now = new Date().toISOString();

    const txRef = adminDb.collection(`users/${uid}/transactions`).doc();
    const txId = txRef.id;

    await adminDb.runTransaction(async (tx) => {
      tx.set(txRef, {
        account_id: uid,
        type: 'DEPOSIT',
        amount,
        status: 'PENDING',
        timestamp: now,
        bankToken: 'crypto-np-pending',
      });
      tx.update(adminDb.doc(`users/${uid}/data/account`), {
        'balances.pending_deposits': FieldValue.increment(amount),
      });
    });

    const apiKey = process.env.NOWPAYMENTS_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'NOWPAYMENTS_API_KEY not configured' });
    }

    const baseUrl = process.env.APP_URL || 'http://localhost:3000';
    const orderId = `${uid}__${txId}`;

    const response = await fetch('https://api.nowpayments.io/v1/invoice', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        price_amount: amount,
        price_currency: 'usd',
        pay_currency: currency.toLowerCase(),
        order_id: orderId,
        order_description: `YieldMax FX Deposit for ${uid}`,
        success_url: `${baseUrl}/dashboard/funding?success=1`,
        cancel_url: `${baseUrl}/dashboard/funding?cancel=1`,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      await txRef.delete().catch(() => {});
      await adminDb.doc(`users/${uid}/data/account`).update({
        'balances.pending_deposits': FieldValue.increment(-amount),
      }).catch(() => {});
      return res.status(response.status).json({ error: data.message || 'Failed to create invoice' });
    }

    await sendTelegramAdmin(
      `⚡ <b>New Crypto Deposit</b>\n\n` +
        `• <b>User:</b> ${userEmail}\n` +
        `• <b>Amount:</b> $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
        `• <b>Coin:</b> ${currency}\n` +
        `• <b>Ref:</b> <code>${txId.slice(0, 8).toUpperCase()}-NP</code>\n` +
        `• <b>UID:</b> <code>[UID:${uid}]</code>`
    );

    return res.status(200).json({
      invoice_url: data.invoice_url,
      invoice_id: data.id,
      transactionId: txId,
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('create-invoice error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
