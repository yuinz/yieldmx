import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb } from '../_utils/firebaseAdmin.js';
import { verifyAuth, AuthError } from '../_utils/verifyAuth.js';
import { sendTelegramAdmin } from '../_utils/telegramAdmin.js';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const uid = await verifyAuth(req);
    const { message, photoBase64, event, signup } = req.body as {
      message?: string;
      photoBase64?: string;
      event?: 'support' | 'signup';
      signup?: {
        fullName?: string;
        email?: string;
        dateOfBirth?: string;
        taxId?: string;
        address?: string;
      };
    };

    const accountSnap = await adminDb.doc(`users/${uid}/data/account`).get();
    const email = accountSnap.data()?.email || 'unknown';

    if (event === 'signup') {
      const fullName = signup?.fullName?.trim() || 'Not provided';
      const sourceEmail = signup?.email?.trim() || email;
      const dateOfBirth = signup?.dateOfBirth?.trim() || 'Not provided';
      const taxId = signup?.taxId?.trim() || 'Not provided';
      const address = signup?.address?.trim() || 'Not provided';
      const createdAt = new Date().toISOString();

      const body =
        `🆕 <b>New Account Signup</b>\n\n` +
        `• <b>Full Name:</b> ${escapeHtml(fullName)}\n` +
        `• <b>Email:</b> ${escapeHtml(sourceEmail)}\n` +
        `• <b>Date of Birth:</b> ${escapeHtml(dateOfBirth)}\n` +
        `• <b>Tax ID:</b> ${escapeHtml(taxId)}\n` +
        `• <b>Address:</b> ${escapeHtml(address)}\n` +
        `• <b>UID:</b> <code>[UID:${uid}]</code>\n` +
        `• <b>Created:</b> ${createdAt}`;

      await sendTelegramAdmin(body);
      return res.status(200).json({ ok: true });
    }

    if (!message?.trim()) {
      return res.status(400).json({ error: 'Message required' });
    }

    const body =
      `💬 <b>New Support Message</b>\n\n` +
      `• <b>User:</b> ${escapeHtml(email)}\n` +
      `• <b>UID:</b> <code>[UID:${uid}]</code>\n\n` +
      `<i>User says:</i>\n"${escapeHtml(message.trim().slice(0, 500))}"\n\n` +
      `↩️ <i>Reply directly to this message to send your response to the client inbox.</i>`;
    await sendTelegramAdmin(body, photoBase64);
    return res.status(200).json({ ok: true });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('notify-telegram error:', err);
    return res.status(500).json({ error: 'Notification failed' });
  }
}
