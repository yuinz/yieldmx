import type { VercelRequest, VercelResponse } from '@vercel/node';

const YAHOO_URL =
  'https://query1.finance.yahoo.com/v8/finance/chart/TSLA?interval=1d&range=1d';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const response = await fetch(YAHOO_URL, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!response.ok) {
      return res.status(response.status).json({ error: 'Yahoo Finance error' });
    }

    const data = await response.json();
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
    return res.status(200).json(data);
  } catch {
    return res.status(500).json({ error: 'Failed to fetch TSLA quote' });
  }
}
