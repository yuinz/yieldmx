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
    const { message, photoBase64 } = req.body as { message?: string; photoBase64?: string };
    if (!message?.trim()) {
      return res.status(400).json({ error: 'Message required' });
    }
    const accountSnap = await adminDb.doc(`users/${uid}/data/account`).get();
    const email = accountSnap.data()?.email || 'unknown';
    const body =
      `💬 <b>New Support Message</b>\n\n` +
      `• <b>User:</b> ${email}\n` +
      `• <b>UID:</b> <code>[UID:${uid}]</code>\n\n` +
      `<i>User says:</i>\n"${message.trim().slice(0, 500)}"`;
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
