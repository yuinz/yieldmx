import { adminDb } from './firebaseAdmin.js';

export async function sendTelegramAdmin(message: string, base64Photo?: string): Promise<void> {
  const snap = await adminDb.doc('settings/telegram').get();
  if (!snap.exists) {
    console.warn('[Telegram] settings/telegram not configured');
    return;
  }
  const { botToken, chatId } = snap.data() as { botToken?: string; chatId?: string };
  if (!botToken || !chatId) return;

  if (base64Photo) {
    const base64Data = base64Photo.includes(',') ? base64Photo.split(',')[1] : base64Photo;
    const buffer = Buffer.from(base64Data, 'base64');
    const formData = new FormData();
    formData.append('chat_id', chatId);
    formData.append('caption', message);
    formData.append('photo', new Blob([buffer], { type: 'image/jpeg' }), 'receipt.jpg');
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error(`Telegram sendPhoto failed: ${await res.text()}`);
    return;
  }

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: 'HTML' }),
  });
  if (!res.ok) throw new Error(`Telegram sendMessage failed: ${await res.text()}`);
}
