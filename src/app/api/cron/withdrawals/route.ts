import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { fetchDailyProofs } from "@/lib/tron-proofs";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // 5 min — TRONSCAN caps at 50/page so we may need 100 pages

function verifyCronSecret(authHeader: string | null): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || !authHeader) return false;
  const expected = `Bearer ${cronSecret}`;
  if (authHeader.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
  } catch { return false; }
}

export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Fetch YESTERDAY's data — the full day is complete, no future-timestamp 400 errors
  const yesterday = Date.now() - 86_400_000;
  const proofs = await fetchDailyProofs(yesterday, 7);

  if (proofs.length === 0) {
    return NextResponse.json({ success: true, inserted: 0, message: "No qualifying transactions found today" });
  }

  const rows = proofs.map((p) => ({
    tx_hash:         p.txHash,
    from_address:    p.fromAddress,
    to_address:      p.toAddress,
    amount_raw:      p.amountRaw,
    block_timestamp: p.blockTimestamp,
    block_number:    p.blockNumber,
  }));

  const { error } = await supabaseAdmin
    .from("withdrawal_proof_txns")
    .upsert(rows, { onConflict: "tx_hash", ignoreDuplicates: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true, inserted: rows.length, date: new Date(yesterday).toISOString().split("T")[0] });
}
