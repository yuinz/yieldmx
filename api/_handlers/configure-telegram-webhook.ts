import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb } from '../_utils/firebaseAdmin.js';
import { verifyAuthToken, AuthError } from '../_utils/verifyAuth.js';

const ADMIN_EMAIL = 'dwightsyeve49@gmail.com';

function normalizeBaseUrl(raw: string): string {
  return raw.replace(/\/+$/, '');
}

function deriveWebhookUrl(req: VercelRequest, explicitUrl?: string): string | null {
  const candidate = explicitUrl?.trim();
  if (candidate) {
    return candidate;
  }

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    return `${normalizeBaseUrl(appUrl)}/api/telegram-webhook`;
  }

  const host = req.headers.host;
  if (host) {
    return `https://${host}/api/telegram-webhook`;
  }

  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const decoded = await verifyAuthToken(req);
    if ((decoded.email || '').toLowerCase() !== ADMIN_EMAIL) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const settingsSnap = await adminDb.doc('settings/telegram').get();
    if (!settingsSnap.exists) {
      return res.status(400).json({ error: 'Telegram settings not found. Save bot token/chat ID first.' });
    }

    const { botToken } = settingsSnap.data() as { botToken?: string };
    if (!botToken?.trim()) {
      return res.status(400).json({ error: 'Bot token missing. Save Telegram settings first.' });
    }

    const webhookUrl = deriveWebhookUrl(
      req,
      (req.body as { webhookUrl?: string } | undefined)?.webhookUrl
    );
    if (!webhookUrl) {
      return res.status(400).json({ error: 'Unable to determine webhook URL' });
    }

    const setWebhookRes = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: webhookUrl,
        allowed_updates: ['message'],
      }),
    });
    const setWebhookData = await setWebhookRes.json();
    if (!setWebhookRes.ok || !setWebhookData?.ok) {
      return res.status(400).json({
        error: setWebhookData?.description || 'Telegram setWebhook failed',
        webhookUrl,
      });
    }

    await adminDb.doc('settings/telegram').set(
      {
        webhookUrl,
        webhookConfiguredAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return res.status(200).json({
      ok: true,
      webhookUrl,
      telegram: setWebhookData?.description || 'Webhook configured',
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('configure-telegram-webhook error:', err);
    return res.status(500).json({ error: 'Webhook configuration failed' });
  }
}
