import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as crypto from 'crypto';
import { initializeApp, getApps, cert } from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize Firebase Admin if not already initialized
if (!getApps().length) {
  try {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
    initializeApp({
      credential: cert(serviceAccount)
    });
  } catch (error) {
    console.error('Firebase Admin initialization error', error);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // 1. Verify NOWPayments HMAC Signature
    const nowpaymentsSig = req.headers['x-nowpayments-sig'];
    const ipnSecret = process.env.NOWPAYMENTS_IPN_SECRET;

    if (!nowpaymentsSig || !ipnSecret) {
      console.error('Missing signature or IPN secret configuration');
      return res.status(401).json({ error: 'Unauthorized: Missing credentials' });
    }

    const payloadString = JSON.stringify(req.body);
    const hmac = crypto.createHmac('sha512', ipnSecret);
    hmac.update(payloadString);
    const signature = hmac.digest('hex');

    if (signature !== nowpaymentsSig) {
      console.error('Invalid NOWPayments signature');
      return res.status(401).json({ error: 'Unauthorized: Invalid signature' });
    }

    // 2. Parse IPN Data
    const {
      payment_id,
      payment_status,
      pay_amount,
      pay_currency,
      price_amount,
      price_currency,
      order_id, // We map this to our Firestore transaction ID
    } = req.body;

    // NOWPayments "finished" means fully settled
    if (payment_status !== 'finished') {
      console.log(`Payment ${payment_id} status is ${payment_status}, ignoring for now.`);
      return res.status(200).json({ status: 'ignored' });
    }

    // 3. Update Firestore Transaction securely using Admin SDK
    const db = getFirestore();
    
    // We expect order_id to be our internal txId or reference
    if (!order_id) {
      console.error('No order_id found in IPN payload');
      return res.status(400).json({ error: 'Missing order_id' });
    }

    const txQuery = await db.collection('transactions').where('id', '==', order_id).limit(1).get();
    
    if (txQuery.empty) {
      console.error(`Transaction ${order_id} not found in database.`);
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const txDoc = txQuery.docs[0];
    const txData = txDoc.data();

    // Prevent double-processing
    if (txData.status === 'SETTLED') {
      console.log(`Transaction ${order_id} already settled.`);
      return res.status(200).json({ status: 'already_settled' });
    }

    const userId = txData.userId;

    // 4. Run a Firestore Transaction to atomically update balance
    await db.runTransaction(async (transaction) => {
      const userRef = db.collection('users').doc(userId);
      const userDoc = await transaction.get(userRef);

      if (!userDoc.exists) {
        throw new Error('User not found');
      }

      const userData = userDoc.data()!;
      const currentBalances = userData.account?.balances || { cash_settled: 0, buying_power: 0 };

      // Deposit amount in USD
      const depositAmountUsd = parseFloat(price_amount) || 0;

      // Update balances
      const newBalances = {
        ...currentBalances,
        cash_settled: (currentBalances.cash_settled || 0) + depositAmountUsd,
        buying_power: (currentBalances.buying_power || 0) + depositAmountUsd,
      };

      // Update User Doc
      transaction.update(userRef, {
        'account.balances': newBalances
      });

      // Update Transaction Status
      transaction.update(txDoc.ref, {
        status: 'SETTLED',
        settledAt: new Date().toISOString(),
        networkFee: 0, // Could be parsed from NOWPayments if needed
      });
    });

    console.log(`Successfully settled deposit ${order_id} for user ${userId}`);
    return res.status(200).json({ status: 'success' });

  } catch (error) {
    console.error('Webhook processing error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
