// Known Solana mints -> CoinGecko coin id + display info.
// For unknown long-tail tokens we fall back to CoinGecko's onchain API
// (see lib/coingecko.ts), so this map is a fast path, not a limit.
export interface TokenInfo {
  coingeckoId: string;
  symbol: string;
  name: string;
  decimals: number;
}

export const SOL_MINT = "So11111111111111111111111111111111111111112";

export const KNOWN_TOKENS: Record<string, TokenInfo> = {
  [SOL_MINT]: { coingeckoId: "solana", symbol: "SOL", name: "Solana", decimals: 9 },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    coingeckoId: "usd-coin",
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
  },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: {
    coingeckoId: "tether",
    symbol: "USDT",
    name: "Tether",
    decimals: 6,
  },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: {
    coingeckoId: "jupiter-exchange-solana",
    symbol: "JUP",
    name: "Jupiter",
    decimals: 6,
  },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: {
    coingeckoId: "bonk",
    symbol: "BONK",
    name: "Bonk",
    decimals: 5,
  },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: {
    coingeckoId: "dogwifcoin",
    symbol: "WIF",
    name: "dogwifhat",
    decimals: 6,
  },
};
