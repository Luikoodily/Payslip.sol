// Server-side Solana RPC helpers (plain JSON-RPC fetch, no SDK needed here).
// Parses a transaction into "who received what" — the raw material of a payslip.

export interface TokenChange {
  mint: string;
  owner: string;
  change: number; // UI units, signed (positive = received)
}

export interface ParsedPayment {
  signature: string;
  blockTime: number | null; // unix seconds
  slot: number;
  feePayer: string;
  feeLamports: number;
  tokenChanges: TokenChange[]; // only positive (received) changes
  solChanges: { owner: string; changeSol: number }[]; // positive only
  err: unknown;
}

const RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Solana RPC ${method} failed: ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(`Solana RPC ${method}: ${json.error.message}`);
  return json.result as T;
}

interface RawTx {
  slot: number;
  blockTime: number | null;
  meta: {
    err: unknown;
    fee: number;
    preBalances: number[];
    postBalances: number[];
    preTokenBalances: Array<{
      accountIndex: number;
      mint: string;
      owner?: string;
      uiTokenAmount: { uiAmount: number | null };
    }>;
    postTokenBalances: Array<{
      accountIndex: number;
      mint: string;
      owner?: string;
      uiTokenAmount: { uiAmount: number | null };
    }>;
  } | null;
  transaction: {
    message: { accountKeys: Array<{ pubkey: string }> };
  };
}

export async function parsePayment(signature: string): Promise<ParsedPayment> {
  const tx = await rpc<RawTx | null>("getTransaction", [
    signature,
    { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
  ]);
  if (!tx || !tx.meta) {
    throw new Error("Transaction not found on Solana mainnet.");
  }
  const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey);
  const feePayer = keys[0];

  // Token changes: diff post vs pre per (accountIndex)
  const pre = new Map<number, number>();
  for (const b of tx.meta.preTokenBalances) pre.set(b.accountIndex, b.uiTokenAmount.uiAmount ?? 0);
  const tokenChanges: TokenChange[] = [];
  for (const b of tx.meta.postTokenBalances) {
    const before = pre.get(b.accountIndex) ?? 0;
    const after = b.uiTokenAmount.uiAmount ?? 0;
    const change = after - before;
    if (change > 0) {
      tokenChanges.push({ mint: b.mint, owner: b.owner ?? keys[b.accountIndex], change });
    }
  }

  // Native SOL changes (skip the fee payer's fee-only movement)
  const solChanges: ParsedPayment["solChanges"] = [];
  tx.meta.preBalances.forEach((preLamports, i) => {
    const diff = (tx.meta!.postBalances[i] - preLamports) / 1e9;
    if (diff > 0) solChanges.push({ owner: keys[i], changeSol: diff });
  });

  return {
    signature,
    blockTime: tx.blockTime,
    slot: tx.slot,
    feePayer,
    feeLamports: tx.meta.fee,
    tokenChanges,
    solChanges,
    err: tx.meta.err,
  };
}

// Recent signatures for a wallet (used by the wallet-connect picker, client side too)
export async function getRecentSignatures(address: string, limit = 20) {
  return rpc<Array<{ signature: string; blockTime: number | null; err: unknown }>>(
    "getSignaturesForAddress",
    [address, { limit }]
  );
}
