import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb } from '../_utils/firebaseAdmin.js';
import { sendTelegramAdmin } from '../_utils/telegramAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { name, email, message, category } = req.body as {
      name?: string;
      email?: string;
      message?: string;
      category?: string;
    };

    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'All fields required' });
    }

    const ticketId = `YM-TKT-${Date.now().toString(36).toUpperCase()}`;

    await adminDb.collection('contact_tickets').add({
      ticketId,
      name: name.trim(),
      email: email.trim(),
      message: message.trim().slice(0, 2000),
      category: category || 'general',
      timestamp: new Date().toISOString(),
      status: 'OPEN',
    });

    await sendTelegramAdmin(
      `📩 <b>Contact Ticket</b> <code>${ticketId}</code>\n\n` +
        `• <b>Name:</b> ${name.trim()}\n` +
        `• <b>Email:</b> ${email.trim()}\n` +
        `• <b>Category:</b> ${category || 'general'}\n\n` +
        `${message.trim().slice(0, 500)}`
    );

    return res.status(200).json({ ticketId });
  } catch (err) {
    console.error('contact-ticket error:', err);
    return res.status(500).json({ error: 'Failed to submit ticket' });
  }
}
