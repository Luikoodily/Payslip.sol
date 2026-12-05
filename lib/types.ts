export interface PayslipLine {
  mint: string;
  symbol: string;
  name: string;
  amount: number;
  receiver: string;
  priceAtDateUsd: number | null;
  priceAtDateInr: number | null;
  priceNowUsd: number | null;
  priceNowInr: number | null;
  valueAtDateInr: number | null;
  valueNowInr: number | null;
  valueAtDateUsd: number | null;
  valueNowUsd: number | null;
}

export interface Payslip {
  signature: string;
  dateIso: string | null;
  slot: number;
  feePayer: string;
  explorerUrl: string;
  lines: PayslipLine[];
  totalAtDateInr: number | null;
  totalNowInr: number | null;
}
