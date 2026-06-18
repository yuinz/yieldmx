import type { VercelRequest, VercelResponse } from '@vercel/node';
import contactTicket from './_handlers/contact-ticket.js';
import createInvoice from './_handlers/create-invoice.js';
import diag from './_handlers/diag.js';
import executeTrade from './_handlers/execute-trade.js';
import notifyTelegram from './_handlers/notify-telegram.js';
import saveAutotrade from './_handlers/save-autotrade.js';
import submitFunding from './_handlers/submit-funding.js';
import syncAutotrade from './_handlers/sync-autotrade.js';
import telegramWebhook from './_handlers/telegram-webhook.js';
import tslaQuote from './_handlers/tsla-quote.js';
import webhook from './_handlers/webhook.js';

type ApiHandler = (req: VercelRequest, res: VercelResponse) => unknown;

const ROUTES: Record<string, ApiHandler> = {
  'contact-ticket': contactTicket,
  'create-invoice': createInvoice,
  diag,
  'execute-trade': executeTrade,
  'notify-telegram': notifyTelegram,
  'save-autotrade': saveAutotrade,
  'submit-funding': submitFunding,
  'sync-autotrade': syncAutotrade,
  'telegram-webhook': telegramWebhook,
  'tsla-quote': tslaQuote,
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
