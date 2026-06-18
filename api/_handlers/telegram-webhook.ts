import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb } from '../_utils/firebaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const update = req.body;

    // Check if it's a message
    if (update.message && update.message.text) {
      const msg = update.message;

      // Check if it's a reply to another message
      if (msg.reply_to_message && msg.reply_to_message.text) {
        const replyToText = msg.reply_to_message.text;

        // Try to extract [UID:...]
        const uidMatch = replyToText.match(/\[UID:([^\]]+)\]/);
        
        if (uidMatch && uidMatch[1]) {
          const uid = uidMatch[1];
          const adminReply = msg.text;

          // Write to Firestore users/{uid}/chat
          const { FieldValue } = await import('firebase-admin/firestore');
          const chatRef = adminDb.collection('users').doc(uid).collection('chat');
          
          await chatRef.add({
            text: adminReply,
            sender: 'bot', // DashboardContent checks for 'user' and renders others as support/bot
            timestamp: FieldValue.serverTimestamp(),
            time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' }),
          });

          console.log(`Successfully routed admin reply to uid: ${uid}`);
        }
      }
    }

    // Always acknowledge Telegram so it doesn't retry infinitely
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return res.status(200).json({ ok: true });
  }
}
