export const DEFAULT_COIN_RATES: Record<string, number> = {
  BTC: 67250,
  ETH: 3515,
  USDT: 1.0,
  USDC: 1.0,
  LTC: 84.5,
  DOGE: 0.145,
};

const COINGECKO_IDS = ['bitcoin', 'ethereum', 'tether', 'usd-coin', 'litecoin', 'dogecoin'];

const SYMBOL_MAPPING: Record<string, string> = {
  bitcoin: 'BTC',
  ethereum: 'ETH',
  tether: 'USDT',
  'usd-coin': 'USDC',
  litecoin: 'LTC',
  dogecoin: 'DOGE',
};

const CACHE_KEY = 'yieldf2_coingecko_rates';
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

interface CachedRates {
  rates: Record<string, number>;
  timestamp: number;
}

/**
 * Fetches live coin rates from CoinGecko.
 * Uses localStorage cache to respect rate limits.
 * Falls back to expired cache or DEFAULT_COIN_RATES on failure.
 */
export async function getLiveCoinRates(): Promise<Record<string, number>> {
  // 1. Check local cache
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const parsed: CachedRates = JSON.parse(cached);
      const age = Date.now() - parsed.timestamp;
      if (age < CACHE_DURATION_MS) {
        console.log('[CoinGecko] Using cached rates (age: ' + Math.round(age / 1000) + 's)');
        return parsed.rates;
      }
    }
  } catch (e) {
    console.warn('[CoinGecko] Error reading cache:', e);
  }

  // 2. Fetch live data
  try {
    const ids = COINGECKO_IDS.join(',');
    const response = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`
    );

    if (!response.ok) {
      throw new Error(`CoinGecko API returned status ${response.status}`);
    }

    const data = await response.json();
    
    // Construct new rates object
    const newRates: Record<string, number> = { ...DEFAULT_COIN_RATES };
    let updatedCount = 0;

    for (const cgId of COINGECKO_IDS) {
      const symbol = SYMBOL_MAPPING[cgId];
      if (data[cgId] && typeof data[cgId].usd === 'number') {
        newRates[symbol] = data[cgId].usd;
        updatedCount++;
      }
    }

    if (updatedCount > 0) {
      // Save to cache
      const cacheData: CachedRates = {
        rates: newRates,
        timestamp: Date.now(),
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(cacheData));
      console.log('[CoinGecko] Successfully updated live rates');
      return newRates;
    }
  } catch (error) {
    console.warn('[CoinGecko] Error fetching live rates, falling back:', error);
  }

  // 3. Fallback: try using expired cache first, then default rates
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const parsed: CachedRates = JSON.parse(cached);
      console.log('[CoinGecko] Fallback to expired cache rates');
      return parsed.rates;
    }
  } catch (e) {
    // Ignore
  }

  console.log('[CoinGecko] Fallback to default static rates');
  return DEFAULT_COIN_RATES;
}
