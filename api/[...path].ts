import type { VercelRequest, VercelResponse } from '@vercel/node';
import contactTicket from './handlers/contact-ticket';
import createInvoice from './handlers/create-invoice';
import executeTrade from './handlers/execute-trade';
import notifyTelegram from './handlers/notify-telegram';
import saveAutotrade from './handlers/save-autotrade';
import submitFunding from './handlers/submit-funding';
import syncAutotrade from './handlers/sync-autotrade';
import telegramWebhook from './handlers/telegram-webhook';
import webhook from './handlers/webhook';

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
