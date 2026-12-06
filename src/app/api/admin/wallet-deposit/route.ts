import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireAdminSession } from "@/lib/admin-auth";
import { updateWalletBalance } from "@/lib/db";

export const dynamic = "force-dynamic";

const VALID_COINS = ["USDT", "BTC", "ETH", "BNB", "SOL"];

export async function POST(request: NextRequest) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  let body: { userId?: string; symbol?: string; amount?: number; note?: string };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const { userId, symbol, amount, note } = body;

  if (!userId || typeof userId !== "string") {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }
  if (!symbol || !VALID_COINS.includes(symbol)) {
    return NextResponse.json({ error: `symbol must be one of: ${VALID_COINS.join(", ")}` }, { status: 400 });
  }
  if (!amount || typeof amount !== "number" || amount <= 0 || !isFinite(amount)) {
    return NextResponse.json({ error: "amount must be a positive number" }, { status: 400 });
  }

  // Confirm user exists
  const { data: user, error: userErr } = await supabaseAdmin
    .from("users")
    .select("id, full_name, email")
    .eq("id", userId)
    .single();

  if (userErr || !user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Credit wallet
  await updateWalletBalance(userId, symbol, { available: amount });

  // Log the admin deposit as a transaction
  await supabaseAdmin.from("transactions").insert({
    user_id:  userId,
    type:     "deposit",
    asset:    symbol,
    amount,
    status:   "completed",
    note:     note ? `[Admin deposit] ${note}` : "[Admin deposit]",
    tx_hash:  null,
    network:  "admin",
  }).throwOnError().then(() => {}).catch(() => {});
  // Non-fatal if transactions table schema differs

  return NextResponse.json({
    success: true,
    message: `${amount} ${symbol} deposited to ${user.full_name ?? user.email}`,
  });
}
