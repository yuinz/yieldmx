import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../_utils/firebaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ipnSecret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!ipnSecret) {
    return res.status(500).json({ error: 'Webhook secret not configured' });
  }

  const signature = req.headers['x-nowpayments-sig'];
  if (!signature) {
    return res.status(401).json({ error: 'Missing signature' });
  }

  const payload = req.body;
  const sortedKeys = Object.keys(payload).sort();
  const sortedPayload: Record<string, unknown> = {};
  for (const key of sortedKeys) {
    sortedPayload[key] = payload[key];
  }
  const hmac = crypto.createHmac('sha512', ipnSecret);
  hmac.update(JSON.stringify(sortedPayload));
  const expectedSignature = hmac.digest('hex');

  if (signature !== expectedSignature) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  const { payment_id, payment_status, price_amount, order_id } = payload;

  if (!order_id || !String(order_id).includes('__')) {
    return res.status(400).json({ error: 'Invalid order_id' });
  }

  const [uid, txId] = String(order_id).split('__', 2);
  if (!uid || !txId) {
    return res.status(400).json({ error: 'Invalid order_id format' });
  }

  if (payment_status !== 'finished') {
    return res.status(200).json({ status: 'ignored' });
  }

  try {
    const paidAmount = parseFloat(price_amount);
    const txRef = adminDb.doc(`users/${uid}/transactions/${txId}`);
    const txDoc = await txRef.get();

    if (!txDoc.exists) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const txData = txDoc.data()!;
    if (txData.status === 'SETTLED') {
      return res.status(200).json({ status: 'OK' });
    }

    const expectedAmount = Number(txData.amount);
    if (!Number.isFinite(expectedAmount) || Math.abs(paidAmount - expectedAmount) > 0.01) {
      console.error('Amount mismatch', { paidAmount, expectedAmount, txId });
      return res.status(400).json({ error: 'Amount mismatch' });
    }

    const accountRef = adminDb.doc(`users/${uid}/data/account`);

    await adminDb.runTransaction(async (tx) => {
      const freshTx = await tx.get(txRef);
      if (!freshTx.exists || freshTx.data()?.status === 'SETTLED') return;

      tx.update(txRef, { status: 'SETTLED', bankToken: `crypto-np-${payment_id}` });
      tx.update(accountRef, {
        'balances.cash_settled': FieldValue.increment(expectedAmount),
        'balances.buying_power': FieldValue.increment(expectedAmount),
        'balances.pending_deposits': FieldValue.increment(-expectedAmount),
      });
    });

    return res.status(200).json({ status: 'OK' });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return res.status(500).json({ error: 'Internal database error' });
  }
}
