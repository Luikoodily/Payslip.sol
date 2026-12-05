# Payslip.sol

**Turn any Solana payment into a tax-ready payslip.**

Solana bounty hunters, hackathon winners and Web3 freelancers get paid in SOL, USDC and long-tail SPL tokens — and at tax time they have nothing but explorer links. Payslip.sol fixes that: paste a transaction signature (or connect your wallet and pick a payment) and get a proper payslip showing what you received, what it was worth in **USD and INR on the day you received it**, what it's worth now, and the gain/loss since — with a downloadable receipt image and a CSV income log for your taxes.

Built for the **Superteam × CoinGecko "Long Tail" Hackathon** (1–15 Dec 2026) — Consumer Apps track.

## Live demo
**Try it now: https://payslip-sol-coral.vercel.app/**

Example signature to try (a real 300 USDC payment):
`5skzPvz1ndehCmLTL6ThyE1GwrJJC9jHLHgPrLE4XdYdbUTCGSzM6vqR9WAiBsALodiTkesrYYKtDfZPDdaDKbcY`

## How CoinGecko API is used
CoinGecko data is the core of every payslip:
- `/simple/price` — current token price in USD **and INR**
- `/coins/{id}/history` — the token's price **on the receipt date** (this is the number taxes are filed on)
- GeckoTerminal onchain endpoints (`/networks/solana/tokens/{mint}`, `/simple/networks/solana/token_price/{mint}`) — resolve and price **long-tail SPL tokens** that aren't listed as CoinGecko coins
- All calls are made **server-side** (Next.js API routes) so the API key never reaches the browser.

## How Solana is used
- Real mainnet transaction parsing via Solana JSON-RPC `getTransaction` (jsonParsed): token balance diffs + native SOL diffs identify exactly who received what
- `getSignaturesForAddress` powers the wallet picker
- `@solana/wallet-adapter-react` (Phantom / Solflare) for wallet connect
- Read-only by design: the app never asks for private keys and cannot move funds

## Run it (judges start here)
```bash
npm install
cp .env.example .env.local   # add your CoinGecko API key (optional — keyless fallback works, rate-limited)
npm run dev                  # http://localhost:3000
npm run build                # production build check
```

Environment variables (see `.env.example`):
| Variable | Required | Notes |
|---|---|---|
| `COINGECKO_API_KEY` | No (recommended) | Server-side only. **Never commit it, never prefix it with NEXT_PUBLIC_.** Without it, public/keyless endpoints are used. |
| `SOLANA_RPC_URL` | No | Defaults to public mainnet RPC |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | No | Client RPC for the wallet adapter |

## Try it
1. Find any Solana mainnet transaction where a wallet received SOL or tokens (e.g. a bounty payout on explorer.solana.com).
2. Paste its signature → your payslip appears.
3. **Add to income log**, repeat for other payments, then **Export CSV for taxes**.
4. **Download receipt PNG** to share your win.

## Project structure
```
app/
  page.tsx               # UI: signature form, wallet picker, income log
  layout.tsx             # root layout + wallet provider
  api/payslip/route.ts   # POST a signature -> a full Payslip (server-side)
  api/signatures/route.ts# recent signatures for a wallet
components/
  PayslipCard.tsx        # the payslip / receipt design
  WalletProvider.tsx     # wallet-adapter setup
lib/
  solana.ts              # RPC tx parsing (who received what)
  coingecko.ts           # CoinGecko pricing: now + on receipt date, USD/INR
  tokens.ts              # known Solana mints -> CoinGecko ids
  types.ts               # shared Payslip types
docs/PROJECT-PLAN.md     # hackathon plan, demo script, submission checklist
```

## Attribution
Market & onchain data powered by **CoinGecko API**.

## License
MIT
