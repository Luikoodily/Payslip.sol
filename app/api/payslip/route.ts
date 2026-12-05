import { NextRequest, NextResponse } from "next/server";
import { parsePayment } from "@/lib/solana";
import { resolveCoinId, getPrices, getOnchainPriceUsd } from "@/lib/coingecko";
import { KNOWN_TOKENS, SOL_MINT } from "@/lib/tokens";
import type { Payslip, PayslipLine } from "@/lib/types";

// POST /api/payslip  { signature: string }  ->  Payslip
// All CoinGecko + RPC calls happen server-side so the API key stays secret.
export async function POST(req: NextRequest) {
  try {
    const { signature } = await req.json();
    if (!signature || typeof signature !== "string" || signature.length < 32) {
      return NextResponse.json({ error: "Paste a valid Solana transaction signature." }, { status: 400 });
    }
    if (signature.trim().startsWith("0x")) {
      return NextResponse.json(
        {
          error:
            "That is an Ethereum/EVM transaction hash (it starts with 0x), not a Solana signature. Solana signatures are base58 — long strings of letters and numbers with no 0x, like the ones in your wallet's Solana history or on explorer.solana.com.",
        },
        { status: 400 }
      );
    }
    if (!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(signature.trim())) {
      return NextResponse.json(
        { error: "That doesn't look like a Solana transaction signature (base58, 87–88 characters). Check you copied the full signature." },
        { status: 400 }
      );
    }

    const parsed = await parsePayment(signature.trim());
    if (parsed.err) {
      return NextResponse.json({ error: "That transaction failed on-chain, so no payment was made." }, { status: 400 });
    }
    const date = parsed.blockTime ? new Date(parsed.blockTime * 1000) : new Date();

    // Normalise everything into (mint, amount, receiver) lines
    const rawLines: { mint: string; amount: number; receiver: string }[] = [
      ...parsed.tokenChanges.map((c) => ({ mint: c.mint, amount: c.change, receiver: c.owner })),
      ...parsed.solChanges.map((c) => ({ mint: SOL_MINT, amount: c.changeSol, receiver: c.owner })),
    ];
    if (rawLines.length === 0) {
      return NextResponse.json(
        { error: "No token or SOL receipts found in this transaction. It may be a swap or a send, not a payment received." },
        { status: 400 }
      );
    }

    const lines: PayslipLine[] = [];
    for (const raw of rawLines) {
      const resolved = await resolveCoinId(raw.mint);
      const known = KNOWN_TOKENS[raw.mint];
      let prices = { priceNowUsd: null as number | null, priceAtDateUsd: null as number | null, priceAtDateInr: null as number | null, priceNowInr: null as number | null };
      if (resolved?.id) prices = await getPrices(resolved.id, date);
      if (prices.priceNowUsd === null) {
        // Deep long-tail fallback: onchain DEX price (now only, no history)
        prices.priceNowUsd = await getOnchainPriceUsd(raw.mint);
      }
      lines.push({
        mint: raw.mint,
        symbol: resolved?.symbol ?? known?.symbol ?? "TOKEN",
        name: resolved?.name ?? known?.name ?? "Unknown token",
        amount: raw.amount,
        receiver: raw.receiver,
        priceAtDateUsd: prices.priceAtDateUsd,
        priceAtDateInr: prices.priceAtDateInr,
        priceNowUsd: prices.priceNowUsd,
        priceNowInr: prices.priceNowInr,
        valueAtDateInr: prices.priceAtDateInr !== null ? raw.amount * prices.priceAtDateInr : null,
        valueNowInr: prices.priceNowInr !== null ? raw.amount * prices.priceNowInr : null,
        valueAtDateUsd: prices.priceAtDateUsd !== null ? raw.amount * prices.priceAtDateUsd : null,
        valueNowUsd: prices.priceNowUsd !== null ? raw.amount * prices.priceNowUsd : null,
      });
    }

    const sum = (vals: (number | null)[]) =>
      vals.every((v) => v === null) ? null : vals.reduce<number>((a, v) => a + (v ?? 0), 0);

    const payslip: Payslip = {
      signature: parsed.signature,
      dateIso: parsed.blockTime ? date.toISOString() : null,
      slot: parsed.slot,
      feePayer: parsed.feePayer,
      explorerUrl: `https://explorer.solana.com/tx/${parsed.signature}`,
      lines,
      totalAtDateInr: sum(lines.map((l) => l.valueAtDateInr)),
      totalNowInr: sum(lines.map((l) => l.valueNowInr)),
    };
    return NextResponse.json(payslip);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Something went wrong building this payslip." },
      { status: 500 }
    );
  }
}