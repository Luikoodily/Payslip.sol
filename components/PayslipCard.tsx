import type { Payslip } from "@/lib/types";
import { forwardRef } from "react";

const inr = (v: number | null) =>
  v === null ? "—" : `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const usd = (v: number | null) =>
  v === null ? "—" : `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

// The payslip itself — designed to look like a real payslip and to be
// screenshotted / exported as the shareable receipt image.
const PayslipCard = forwardRef<HTMLDivElement, { payslip: Payslip }>(function PayslipCard(
  { payslip },
  ref
) {
  const date = payslip.dateIso ? new Date(payslip.dateIso) : null;
  const gain =
    payslip.totalAtDateInr !== null && payslip.totalNowInr !== null
      ? payslip.totalNowInr - payslip.totalAtDateInr
      : null;
  return (
    <div ref={ref} className="bg-white text-neutral-900 rounded-2xl shadow-xl p-6 w-full max-w-xl mx-auto">
      <div className="flex items-start justify-between border-b-2 border-dashed border-neutral-200 pb-4">
        <div>
          <h2 className="text-2xl font-black tracking-tight">
            Payslip<span className="text-violet-600">.sol</span>
          </h2>
          <p className="text-xs text-neutral-500">Solana payment receipt · Powered by CoinGecko API</p>
        </div>
        <div className="text-right text-xs text-neutral-500">
          <p>{date ? date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</p>
          <p>{date ? date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : ""}</p>
          <p>Slot {payslip.slot.toLocaleString("en-IN")}</p>
        </div>
      </div>

      <table className="w-full text-sm mt-4">
        <thead>
          <tr className="text-left text-neutral-400 text-xs uppercase">
            <th className="py-1">Received</th>
            <th className="py-1 text-right">Value then</th>
            <th className="py-1 text-right">Value now</th>
          </tr>
        </thead>
        <tbody>
          {payslip.lines.map((l, i) => (
            <tr key={i} className="border-t border-neutral-100">
              <td className="py-2">
                <span className="font-bold">
                  {l.amount.toLocaleString("en-IN", { maximumFractionDigits: 6 })} {l.symbol}
                </span>
                <span className="block text-xs text-neutral-400">
                  {l.name} · to {short(l.receiver)}
                </span>
              </td>
              <td className="py-2 text-right">
                {inr(l.valueAtDateInr)}
                <span className="block text-xs text-neutral-400">{usd(l.valueAtDateUsd)}</span>
              </td>
              <td className="py-2 text-right">
                {inr(l.valueNowInr)}
                <span className="block text-xs text-neutral-400">{usd(l.valueNowUsd)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="border-t-2 border-dashed border-neutral-200 mt-4 pt-4 flex justify-between items-end">
        <div className="text-xs text-neutral-400">
          <p>Paid by {short(payslip.feePayer)}</p>
          <a className="underline" href={payslip.explorerUrl} target="_blank" rel="noreferrer">
            View on-chain proof ↗
          </a>
        </div>
        <div className="text-right">
          <p className="text-xs text-neutral-400 uppercase">Total received</p>
          <p className="text-2xl font-black">{inr(payslip.totalAtDateInr)}</p>
          {gain !== null && (
            <p className={`text-xs font-semibold ${gain >= 0 ? "text-emerald-600" : "text-red-500"}`}>
              {gain >= 0 ? "▲" : "▼"} {inr(Math.abs(gain))} since receipt
            </p>
          )}
        </div>
      </div>
    </div>
  );
});

export default PayslipCard;
