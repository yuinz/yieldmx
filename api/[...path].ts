import type { VercelRequest, VercelResponse } from '@vercel/node';
import contactTicket from '../lib/handlers/contact-ticket';
import createInvoice from '../lib/handlers/create-invoice';
import executeTrade from '../lib/handlers/execute-trade';
import notifyTelegram from '../lib/handlers/notify-telegram';
import saveAutotrade from '../lib/handlers/save-autotrade';
import submitFunding from '../lib/handlers/submit-funding';
import syncAutotrade from '../lib/handlers/sync-autotrade';
import telegramWebhook from '../lib/handlers/telegram-webhook';
import webhook from '../lib/handlers/webhook';

type ApiHandler = (req: VercelRequest, res: VercelResponse) => unknown;

const ROUTES: Record<string, ApiHandler> = {
  'contact-ticket': contactTicket,
  'create-invoice': createInvoice,
  'execute-trade': executeTrade,
  'notify-telegram': notifyTelegram,
  'save-autotrade': saveAutotrade,
  'submit-funding': submitFunding,
  'sync-autotrade': syncAutotrade,
  'telegram-webhook': telegramWebhook,
  webhook,
};

function resolveRoute(req: VercelRequest): string {
  const raw = req.query.path;
  if (Array.isArray(raw)) return raw.join('/').replace(/^\/+|\/+$/g, '');
  if (typeof raw === 'string') return raw.replace(/^\/+|\/+$/g, '');
  return '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const route = resolveRoute(req);
  const fn = ROUTES[route];
  if (!fn) {
    return res.status(404).json({ error: `Unknown API route: /api/${route || ''}` });
  }
  return fn(req, res);
}

export { ROUTES, resolveRoute };
