import type { VercelRequest, VercelResponse } from '@vercel/node';
import contactTicket from './_handlers/contact-ticket';
import createInvoice from './_handlers/create-invoice';
import executeTrade from './_handlers/execute-trade';
import notifyTelegram from './_handlers/notify-telegram';
import saveAutotrade from './_handlers/save-autotrade';
import submitFunding from './_handlers/submit-funding';
import syncAutotrade from './_handlers/sync-autotrade';
import telegramWebhook from './_handlers/telegram-webhook';
import webhook from './_handlers/webhook';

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
