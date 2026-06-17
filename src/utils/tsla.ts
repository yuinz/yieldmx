export const DEFAULT_TSLA_QUOTE = {
  price: 214.5,
  changePercent: 0,
};

export interface TslaQuote {
  price: number;
  changePercent: number;
}

const CACHE_KEY = 'yieldf2_tsla_quote';
const CACHE_DURATION_MS = 60 * 1000; // 1 minute

interface CachedQuote {
  quote: TslaQuote;
  timestamp: number;
}

function readCache(): TslaQuote | null {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    const parsed: CachedQuote = JSON.parse(cached);
    if (Date.now() - parsed.timestamp < CACHE_DURATION_MS) {
      return parsed.quote;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeCache(quote: TslaQuote): void {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ quote, timestamp: Date.now() })
    );
  } catch {
    // ignore
  }
}

function readExpiredCache(): TslaQuote | null {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    return (JSON.parse(cached) as CachedQuote).quote;
  } catch {
    return null;
  }
}

function parseYahooChart(data: unknown): TslaQuote | null {
  const chart = (data as { chart?: { result?: Array<{ meta?: Record<string, number> }> } })?.chart;
  const meta = chart?.result?.[0]?.meta;
  if (!meta || typeof meta.regularMarketPrice !== 'number') return null;

  const price = meta.regularMarketPrice;
  const prevClose =
    meta.chartPreviousClose ??
    meta.previousClose ??
    meta.regularMarketPreviousClose ??
    price;
  const changePercent =
    prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0;

  return { price, changePercent };
}

/**
 * Fetches a live TSLA quote via /api/tsla-quote (proxied to Yahoo Finance in dev + Vercel).
 * Falls back to cached or default values on failure.
 */
export async function getLiveTslaQuote(): Promise<TslaQuote> {
  const cached = readCache();
  if (cached) return cached;

  try {
    const response = await fetch('/api/tsla-quote');
    if (!response.ok) throw new Error(`TSLA quote API returned ${response.status}`);
    const data = await response.json();
    const quote = parseYahooChart(data);
    if (quote) {
      writeCache(quote);
      return quote;
    }
  } catch (error) {
    console.warn('[TSLA] Live quote fetch failed, using fallback:', error);
  }

  return readExpiredCache() ?? DEFAULT_TSLA_QUOTE;
}
