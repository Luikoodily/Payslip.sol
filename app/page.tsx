"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useWallet } from "@solana/wallet-adapter-react";
import { toPng } from "html-to-image";
import PayslipCard from "@/components/PayslipCard";
import type { Payslip } from "@/lib/types";

const WalletMultiButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false }
);

const LOG_KEY = "payslip-sol-log";

export default function Home() {
  const [signature, setSignature] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payslip, setPayslip] = useState<Payslip | null>(null);
  const [log, setLog] = useState<Payslip[]>([]);
  const [recentSigs, setRecentSigs] = useState<{ signature: string; blockTime: number | null }[]>([]);
  const cardRef = useRef<HTMLDivElement>(null);
  const { publicKey } = useWallet();

  useEffect(() => {
    try {
      setLog(JSON.parse(localStorage.getItem(LOG_KEY) || "[]"));
    } catch {
      setLog([]);
    }
  }, []);

  useEffect(() => {
    if (!publicKey) {
      setRecentSigs([]);
      return;
    }
    fetch(`/api/signatures?address=${publicKey.toBase58()}`)
      .then((r) => r.json())
      .then((d) => setRecentSigs(d.signatures ?? []))
      .catch(() => setRecentSigs([]));
  }, [publicKey]);

  async function build(sig: string) {
    setLoading(true);
    setError(null);
    setPayslip(null);
    try {
      const res = await fetch("/api/payslip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signature: sig.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to build payslip");
      setPayslip(data as Payslip);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function addToLog() {
    if (!payslip) return;
    const next = [payslip, ...log.filter((p) => p.signature !== payslip.signature)];
    setLog(next);
    localStorage.setItem(LOG_KEY, JSON.stringify(next));
  }

  function downloadCsv() {
    const rows = [
      ["date", "token", "symbol", "amount", "receiver", "value_inr_then", "value_inr_now", "signature"],
      ...log.flatMap((p) =>
        p.lines.map((l) => [
          p.dateIso ?? "",
          l.name,
          l.symbol,
          String(l.amount),
          l.receiver,
          l.valueAtDateInr?.toFixed(2) ?? "",
          l.valueNowInr?.toFixed(2) ?? "",
          p.signature,
        ])
      ),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "payslip-sol-income-log.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function downloadPng() {
    if (!cardRef.current) return;
    // Capture the padded wrapper (not the card alone) at 2x, with an explicit
    // width/height — capturing the card directly clipped its right edge.
    const node = cardRef.current;
    const url = await toPng(node, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: "#0a0a0a",
      width: node.scrollWidth,
      height: node.scrollHeight,
    });
    const a = document.createElement("a");
    a.href = url;
    a.download = "payslip.png";
    a.click();
  }

  const logTotal = log.reduce((a, p) => a + (p.totalAtDateInr ?? 0), 0);

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-50 px-4 py-10">
      <div className="max-w-3xl mx-auto">
        <header className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-4xl font-black tracking-tight">
              Payslip<span className="text-violet-400">.sol</span>
            </h1>
            <p className="text-neutral-400 mt-1">
              Turn any Solana payment into a tax-ready payslip. Built for bounty hunters & freelancers.
            </p>
          </div>
          <WalletMultiButton />
        </header>

        <section className="mt-8 bg-neutral-900 rounded-2xl p-5">
          <label className="text-sm font-semibold">Paste a Solana transaction signature</label>
          <div className="flex gap-2 mt-2 flex-col sm:flex-row">
            <input
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="5xY… transaction signature"
              className="flex-1 bg-neutral-800 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 ring-violet-500"
            />
            <button
              onClick={() => build(signature)}
              disabled={loading || signature.length < 32}
              className="bg-violet-600 hover:bg-violet-500 disabled:opacity-40 rounded-lg px-5 py-2 font-semibold text-sm"
            >
              {loading ? "Building…" : "Build my payslip"}
            </button>
          </div>

          {publicKey && recentSigs.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-neutral-400 mb-1">…or pick a recent transaction from your wallet:</p>
              <div className="flex flex-wrap gap-1">
                {recentSigs.slice(0, 10).map((s) => (
                  <button
                    key={s.signature}
                    onClick={() => {
                      setSignature(s.signature);
                      build(s.signature);
                    }}
                    className="text-xs bg-neutral-800 hover:bg-neutral-700 rounded px-2 py-1 font-mono"
                  >
                    {s.signature.slice(0, 8)}…
                  </button>
                ))}
              </div>
            </div>
          )}
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        </section>

        {payslip && (
          <section className="mt-8">
            <div ref={cardRef} className="p-4 sm:p-6 bg-neutral-950 rounded-3xl">
              <PayslipCard payslip={payslip} />
            </div>
            <div className="flex gap-2 justify-center mt-4 flex-wrap">
              <button onClick={addToLog} className="bg-emerald-600 hover:bg-emerald-500 rounded-lg px-4 py-2 text-sm font-semibold">
                + Add to income log
              </button>
              <button onClick={downloadPng} className="bg-neutral-800 hover:bg-neutral-700 rounded-lg px-4 py-2 text-sm font-semibold">
                Download receipt PNG
              </button>
            </div>
          </section>
        )}

        {log.length > 0 && (
          <section className="mt-10 bg-neutral-900 rounded-2xl p-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-bold">
                Income log · {log.length} payment{log.length > 1 ? "s" : ""} ·{" "}
                ₹{logTotal.toLocaleString("en-IN", { maximumFractionDigits: 0 })} received
              </h2>
              <button onClick={downloadCsv} className="bg-violet-600 hover:bg-violet-500 rounded-lg px-4 py-2 text-sm font-semibold">
                Export CSV for taxes
              </button>
            </div>
            <ul className="mt-3 text-sm divide-y divide-neutral-800">
              {log.map((p) => (
                <li key={p.signature} className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-300">
                    {p.dateIso ? new Date(p.dateIso).toLocaleDateString("en-IN") : "—"} ·{" "}
                    {p.lines.map((l) => `${l.amount} ${l.symbol}`).join(", ")}
                  </span>
                  <span className="font-semibold">
                    {p.totalAtDateInr !== null
                      ? `₹${p.totalAtDateInr.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`
                      : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mt-10 text-center text-xs text-neutral-500">
          Market & onchain data powered by CoinGecko API · Read-only: Payslip.sol never asks for your keys and cannot move funds.
        </footer>
      </div>
    </main>
  );
}
