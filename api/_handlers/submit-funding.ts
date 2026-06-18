import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../_utils/firebaseAdmin.js';
import { verifyAuth, AuthError } from '../_utils/verifyAuth.js';
import { sendTelegramAdmin } from '../_utils/telegramAdmin.js';

type FundingType = 'WIRE_DEPOSIT' | 'CRYPTO_WITHDRAWAL' | 'WIRE_WITHDRAWAL';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const uid = await verifyAuth(req);
    const body = req.body as {
      type: FundingType;
      amount: number;
      screenshotBase64?: string;
      selectedCoin?: string;
      walletAddress?: string;
    };

    const { type, amount, screenshotBase64, selectedCoin, walletAddress } = body;
    if (!type || !amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid funding request' });
    }

    const userRecord = await adminDb.doc(`users/${uid}/data/account`).get();
    if (!userRecord.exists) {
      return res.status(404).json({ error: 'Account not found' });
    }
    const account = userRecord.data()!;
    const balances = account.balances || { cash_settled: 0, buying_power: 0, pending_deposits: 0 };
    const userEmail = account.email || 'anonymous';
    const userWire = account.user_wire_bank || {};
    const now = new Date().toISOString();

    if (type === 'WIRE_DEPOSIT') {
      if (amount < 50) return res.status(400).json({ error: 'Wire minimum is $50.00' });
      if (!screenshotBase64) return res.status(400).json({ error: 'Receipt screenshot required' });

      const txRef = adminDb.collection(`users/${uid}/transactions`).doc();
      const txId = txRef.id;

      await adminDb.runTransaction(async (tx) => {
        tx.set(txRef, {
          account_id: uid,
          type: 'DEPOSIT',
          amount,
          status: 'PENDING',
          timestamp: now,
          bankToken: 'wire',
        });
        tx.update(adminDb.doc(`users/${uid}/data/account`), {
          'balances.pending_deposits': FieldValue.increment(amount),
        });
      });

      await adminDb.collection('admin_requests').add({
        userId: uid,
        userEmail,
        transactionId: txId,
        type: 'DEPOSIT',
        method: 'WIRE',
        amount,
        status: 'PENDING',
        timestamp: now,
        screenshotBase64,
      });

      const refCode = `${txId.slice(0, 8).toUpperCase()}-WIRE`;
      await sendTelegramAdmin(
        `⚡ <b>New Wire Deposit Notice</b>\n\n` +
          `• <b>User:</b> ${userEmail}\n` +
          `• <b>Amount:</b> $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
          `• <b>Memo:</b> <code>${refCode}</code>\n` +
          `• <b>UID:</b> <code>[UID:${uid}]</code>`,
        screenshotBase64
      );

      return res.status(200).json({ refCode, transactionId: txId });
    }

    if (type === 'CRYPTO_WITHDRAWAL') {
      if (amount > (balances.cash_settled || 0)) {
        return res.status(400).json({ error: `Insufficient settled cash: $${(balances.cash_settled || 0).toFixed(2)}` });
      }
      if (!selectedCoin || !walletAddress) {
        return res.status(400).json({ error: 'Wallet address required' });
      }

      const txRef = adminDb.collection(`users/${uid}/transactions`).doc();
      const txId = txRef.id;

      await txRef.set({
        account_id: uid,
        type: 'WITHDRAWAL',
        amount,
        status: 'PENDING',
        timestamp: now,
        bankToken: `crypto-${selectedCoin.toLowerCase()}`,
        withdrawalAddress: walletAddress,
      });

      await adminDb.collection('admin_requests').add({
        userId: uid,
        userEmail,
        transactionId: txId,
        type: 'WITHDRAWAL',
        method: 'CRYPTO',
        amount,
        status: 'PENDING',
        timestamp: now,
        withdrawalAddress: walletAddress,
      });

      await sendTelegramAdmin(
        `📤 <b>New Crypto Withdrawal Request</b>\n\n` +
          `• <b>User:</b> ${userEmail}\n` +
          `• <b>Amount:</b> $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
          `• <b>Coin:</b> ${selectedCoin}\n` +
          `• <b>Address:</b> <code>${walletAddress}</code>\n` +
          `• <b>UID:</b> <code>[UID:${uid}]</code>`
      );

      return res.status(200).json({ refCode: txId.slice(0, 8).toUpperCase(), transactionId: txId });
    }

    if (type === 'WIRE_WITHDRAWAL') {
      if (amount > (balances.cash_settled || 0)) {
        return res.status(400).json({ error: `Insufficient settled cash: $${(balances.cash_settled || 0).toFixed(2)}` });
      }
      if (!userWire.bankName || !userWire.accountNumber) {
        return res.status(400).json({ error: 'Configure your bank details in Wallet first.' });
      }

      const txRef = adminDb.collection(`users/${uid}/transactions`).doc();
      const txId = txRef.id;

      await txRef.set({
        account_id: uid,
        type: 'WITHDRAWAL',
        amount,
        status: 'PENDING',
        timestamp: now,
        bankToken: 'wire',
        wireBankName: userWire.bankName,
        wireRouting: userWire.routingNumber,
        wireAccount: userWire.accountNumber,
        wireBeneficiary: userWire.beneficiaryName,
      });

      await adminDb.collection('admin_requests').add({
        userId: uid,
        userEmail,
        transactionId: txId,
        type: 'WITHDRAWAL',
        method: 'WIRE',
        amount,
        status: 'PENDING',
        timestamp: now,
        wireBankName: userWire.bankName,
        wireRouting: userWire.routingNumber,
        wireAccount: userWire.accountNumber,
        wireBeneficiary: userWire.beneficiaryName,
      });

      await sendTelegramAdmin(
        `📤 <b>New Bank Wire Withdrawal Request</b>\n\n` +
          `• <b>User:</b> ${userEmail}\n` +
          `• <b>Amount:</b> $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}\n` +
          `• <b>Bank:</b> ${userWire.bankName}\n` +
          `• <b>Beneficiary:</b> ${userWire.beneficiaryName}\n` +
          `• <b>Routing:</b> <code>${userWire.routingNumber}</code>\n` +
          `• <b>Account:</b> <code>${userWire.accountNumber}</code>\n` +
          `• <b>UID:</b> <code>[UID:${uid}]</code>`
      );

      return res.status(200).json({ refCode: txId.slice(0, 8).toUpperCase(), transactionId: txId });
    }

    return res.status(400).json({ error: 'Unknown funding type' });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('submit-funding error:', err);
    return res.status(500).json({ error: 'Funding request failed' });
  }
}
