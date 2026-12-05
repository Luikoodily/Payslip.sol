import { NextRequest, NextResponse } from "next/server";
import { getRecentSignatures } from "@/lib/solana";

// GET /api/signatures?address=<wallet> -> recent tx signatures for the picker
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address");
  if (!address) return NextResponse.json({ error: "address required" }, { status: 400 });
  try {
    const sigs = await getRecentSignatures(address, 20);
    return NextResponse.json({ signatures: sigs });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "RPC error" },
      { status: 500 }
    );
  }
}
