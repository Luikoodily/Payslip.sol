// CoinGecko pricing — SERVER SIDE ONLY. The API key must never reach the
// browser or the repo (a leaked key disqualifies a hackathon entry).
// Analyst/hackathon keys use the pro base URL; without a key we fall back
// to the public API + GeckoTerminal onchain endpoints (rate-limited, cached).
import { KNOWN_TOKENS } from "./tokens";

const KEY = process.env.COINGECKO_API_KEY;
const BASE = KEY ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const GT_BASE = "https://api.geckoterminal.com/api/v2";

const cache = new Map<string, { at: number; data: unknown }>();
const TTL_MS = 60_000;

async function cg<T>(url: string): Promise<T | null> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data as T;
  try {
    const res = await fetch(url, {
      headers: KEY ? { "x-cg-pro-api-key": KEY } : {},
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as T;
    cache.set(url, { at: Date.now(), data });
    return data;
  } catch {
    return null;
  }
}

export interface TokenPrice {
  symbol: string;
  name: string;
  priceNowUsd: number | null;
  priceAtDateUsd: number | null; // price on the receipt date (USD)
  priceAtDateInr: number | null;
  priceNowInr: number | null;
}

// Resolve a Solana mint to a CoinGecko coin id.
// Fast path: KNOWN_TOKENS. Long-tail path: GeckoTerminal token info
// returns a coingecko_coin_id for many SPL tokens.
export async function resolveCoinId(mint: string): Promise<{ id: string; symbol: string; name: string } | null> {
  const known = KNOWN_TOKENS[mint];
  if (known) return { id: known.coingeckoId, symbol: known.symbol, name: known.name };

  const gt = await cg<{ data?: { attributes?: { coingecko_coin_id?: string; symbol?: string; name?: string } } }>(
    `${GT_BASE}/networks/solana/tokens/${mint}`
  );
  const attrs = gt?.data?.attributes;
  if (attrs?.coingecko_coin_id) {
    return { id: attrs.coingecko_coin_id, symbol: attrs.symbol ?? "TOKEN", name: attrs.name ?? "Unknown token" };
  }
  return attrs ? { id: "", symbol: attrs.symbol ?? "TOKEN", name: attrs.name ?? "Unknown token" } : null;
}

// Current + historical price for a coin id. Historical uses /coins/{id}/history
// for the receipt date; if that fails we approximate with the current price
// and the caller must label it (we return null instead — honest numbers only).
export async function getPrices(coinId: string, date: Date): Promise<Omit<TokenPrice, "symbol" | "name">> {
  const out: Omit<TokenPrice, "symbol" | "name"> = {
    priceNowUsd: null,
    priceAtDateUsd: null,
    priceAtDateInr: null,
    priceNowInr: null,
  };
  if (!coinId) return out;

  const now = await cg<Record<string, { usd?: number; inr?: number }>>(
    `${BASE}/simple/price?ids=${coinId}&vs_currencies=usd,inr`
  );
  out.priceNowUsd = now?.[coinId]?.usd ?? null;
  out.priceNowInr = now?.[coinId]?.inr ?? null;

  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = date.getUTCFullYear();
  const hist = await cg<{ market_data?: { current_price?: { usd?: number; inr?: number } } }>(
    `${BASE}/coins/${coinId}/history?date=${dd}-${mm}-${yyyy}`
  );
  out.priceAtDateUsd = hist?.market_data?.current_price?.usd ?? null;
  out.priceAtDateInr = hist?.market_data?.current_price?.inr ?? null;

  // Same-day payments: history endpoint can lag; fall back to current price
  // for the "at receipt" value when the tx is from today.
  const isToday = date.toDateString() === new Date().toDateString();
  if (isToday) {
    out.priceAtDateUsd = out.priceAtDateUsd ?? out.priceNowUsd;
    out.priceAtDateInr = out.priceAtDateInr ?? out.priceNowInr;
  }
  return out;
}

// Onchain price for tokens CoinGecko doesn't list as coins (deep long tail).
export async function getOnchainPriceUsd(mint: string): Promise<number | null> {
  const data = await cg<{ data?: { attributes?: { token_prices?: Record<string, string> } } }>(
    `${GT_BASE}/simple/networks/solana/token_price/${mint}`
  );
  const p = data?.data?.attributes?.token_prices?.[mint];
  return p ? parseFloat(p) : null;
}
