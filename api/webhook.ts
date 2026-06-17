import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { adminDb } from './utils/firebaseAdmin';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ipnSecret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!ipnSecret) {
    console.error('NOWPAYMENTS_IPN_SECRET is missing');
    return res.status(500).json({ error: 'Webhook secret not configured' });
  }

  const signature = req.headers['x-nowpayments-sig'];
  if (!signature) {
    return res.status(401).json({ error: 'Missing signature' });
  }

  const payload = req.body;
  const sortedKeys = Object.keys(payload).sort();
  const sortedPayload: Record<string, any> = {};
  for (const key of sortedKeys) {
    sortedPayload[key] = payload[key];
  }
  const hmac = crypto.createHmac('sha512', ipnSecret);
  hmac.update(JSON.stringify(sortedPayload));
  const expectedSignature = hmac.digest('hex');

  if (signature !== expectedSignature) {
    console.error('Invalid signature.', { expected: expectedSignature, received: signature });
    return res.status(401).json({ error: 'Invalid signature' });
  }

  const { payment_id, payment_status, price_amount, order_id } = payload;

  console.log(`Received IPN for payment_id: ${payment_id}, status: ${payment_status}, order_id: ${order_id}`);

  // order_id is formatted as `${uid}_${txId}`
  if (!order_id || !order_id.includes('_')) {
    console.error('Invalid order_id format.', order_id);
    return res.status(400).json({ error: 'Invalid order_id' });
  }

  const [uid, txId] = order_id.split('_');

  if (payment_status === 'finished') {
    try {
      const amount = parseFloat(price_amount);

      const txRef = adminDb.collection('users').doc(uid).collection('transactions').doc(txId);
      const txDoc = await txRef.get();

      if (!txDoc.exists) {
        console.warn(`No pending transaction found for txId: ${txId}`);
        return res.status(404).json({ error: 'Transaction not found' });
      }

      if (txDoc.data()?.status === 'SETTLED') {
        console.log(`Transaction ${txId} is already SETTLED. Skipping.`);
        return res.status(200).json({ status: 'OK' });
      }

      // Mark transaction as SETTLED
      await txRef.update({ status: 'SETTLED', bankToken: `crypto-np-${payment_id}` });

      // Increment user balances
      const accountRef = adminDb.collection('users').doc(uid).collection('data').doc('account');
      
      const { FieldValue } = await import('firebase-admin/firestore');
      
      await accountRef.update({
        'balances.cash_settled': FieldValue.increment(amount),
        'balances.buying_power': FieldValue.increment(amount),
      });

      console.log(`Successfully credited $${amount} to uid: ${uid}`);

    } catch (error) {
      console.error('Error processing webhook database update:', error);
      return res.status(500).json({ error: 'Internal database error' });
    }
  }

  return res.status(200).json({ status: 'OK' });
}
