/**
 * Serves /api/* Vercel handlers during `vite` dev.
 */
import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import type { VercelRequest, VercelResponse } from '@vercel/node';

dotenv.config({ path: '.env.local' });
dotenv.config();

const API_ROUTES: Record<string, string> = {
  '/api/diag': 'api/_handlers/diag.ts',
  '/api/configure-telegram-webhook': 'api/_handlers/configure-telegram-webhook.ts',
  '/api/contact-ticket': 'api/_handlers/contact-ticket.ts',
  '/api/create-invoice': 'api/_handlers/create-invoice.ts',
  '/api/execute-trade': 'api/_handlers/execute-trade.ts',
  '/api/notify-telegram': 'api/_handlers/notify-telegram.ts',
  '/api/save-autotrade': 'api/_handlers/save-autotrade.ts',
  '/api/submit-funding': 'api/_handlers/submit-funding.ts',
  '/api/sync-autotrade': 'api/_handlers/sync-autotrade.ts',
  '/api/telegram-webhook': 'api/_handlers/telegram-webhook.ts',
  '/api/webhook': 'api/_handlers/webhook.ts',
};

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function createVercelResponse(res: ServerResponse): VercelResponse {
  let statusCode = 200;
  const self = {
    status(code: number) {
      statusCode = code;
      return self;
    },
    json(body: unknown) {
      if (!res.headersSent) {
        res.statusCode = statusCode;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(body));
      }
      return self;
    },
    send(body: string) {
      if (!res.headersSent) {
        res.statusCode = statusCode;
        res.end(body);
      }
      return self;
    },
    setHeader(name: string, value: string | number | readonly string[]) {
      res.setHeader(name, value);
      return self;
    },
  };
  return self as VercelResponse;
}

async function handleApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
  server: ViteDevServer
): Promise<boolean> {
  if (!pathname.startsWith('/api/') || pathname === '/api/tsla-quote') {
    return false;
  }

  const rel = API_ROUTES[pathname];
  if (!rel) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: `Unknown API route: ${pathname}` }));
    return true;
  }

  try {
    const abs = path.resolve(process.cwd(), rel);
    const mod = await server.ssrLoadModule(abs);
    const handler = mod.default as (req: VercelRequest, res: VercelResponse) => Promise<void>;

    const rawBody = await readBody(req);
    let body: unknown = {};
    if (rawBody) {
      try { body = JSON.parse(rawBody); } catch { body = rawBody; }
    }

    const url = new URL(req.url || '/', 'http://localhost');
    const vercelReq = {
      method: req.method,
      headers: req.headers,
      body,
      query: Object.fromEntries(url.searchParams.entries()),
    } as unknown as VercelRequest;

    await handler(vercelReq, createVercelResponse(res));
    return true;
  } catch (err) {
    console.error(`[api-dev] ${pathname} failed:`, err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Local API handler error — check server console.' }));
    }
    return true;
  }
}

export function vercelApiDev(): Plugin {
  return {
    name: 'vercel-api-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0];
        const handled = await handleApiRequest(req, res, pathname, server);
        if (!handled) next();
      });
    },
  };
}
