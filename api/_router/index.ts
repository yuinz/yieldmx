import type { VercelRequest, VercelResponse } from '@vercel/node';

type ApiHandler = (req: VercelRequest, res: VercelResponse) => unknown;

/** Lazy-loaded so routes like tsla-quote never pull firebase-admin at startup. */
const ROUTES: Record<string, () => Promise<{ default: ApiHandler }>> = {
  'contact-ticket': () => import('../_handlers/contact-ticket.js'),
  'create-invoice': () => import('../_handlers/create-invoice.js'),
  diag: () => import('../_handlers/diag.js'),
  'execute-trade': () => import('../_handlers/execute-trade.js'),
  'notify-telegram': () => import('../_handlers/notify-telegram.js'),
  'save-autotrade': () => import('../_handlers/save-autotrade.js'),
  'submit-funding': () => import('../_handlers/submit-funding.js'),
  'sync-autotrade': () => import('../_handlers/sync-autotrade.js'),
  'telegram-webhook': () => import('../_handlers/telegram-webhook.js'),
  'tsla-quote': () => import('../_handlers/tsla-quote.js'),
  webhook: () => import('../_handlers/webhook.js'),
};

function resolveRoute(req: VercelRequest): string {
  const raw = req.query.path;
  if (Array.isArray(raw)) return raw.join('/').replace(/^\/+|\/+$/g, '');
  if (typeof raw === 'string') return raw.replace(/^\/+|\/+$/g, '');

  // Fallback when rewrite query param is missing — parse /api/<route> from URL.
  const url = req.url || '';
  const match = url.match(/\/api\/([^?]+)/);
  return match ? match[1].replace(/^\/+|\/+$/g, '') : '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const route = resolveRoute(req);
  const loader = ROUTES[route];
  if (!loader) {
    return res.status(404).json({ error: `Unknown API route: /api/${route || ''}` });
  }
  try {
    const mod = await loader();
    return mod.default(req, res);
  } catch (err) {
    console.error(`[api] failed to load route "${route}":`, err);
    return res.status(500).json({ error: 'API handler failed to load' });
  }
}
