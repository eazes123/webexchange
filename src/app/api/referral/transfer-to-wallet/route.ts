import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, getMarketerByUserId, transferReferralToWallet,
  getReferralWithdrawals,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const marketer = await getMarketerByUserId(user.id);
  if (!marketer) return NextResponse.json({ error: "No referral account" }, { status: 403 });

  const { amount, coin = "USDT" } = await req.json();
  const num = Number(amount);
  if (!num || num <= 0 || isNaN(num)) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }

  const coinSymbol = String(coin).toUpperCase();

  // Per-coin available balance
  const coinEarned    = marketer.coinBalances[coinSymbol]  ?? 0;
  const coinWithdrawn = marketer.coinWithdrawn[coinSymbol] ?? 0;

  // Deduct pending withdrawals for this coin
  const pendingWithdrawals = await getReferralWithdrawals(marketer.id);
  const pendingForCoin = pendingWithdrawals
    .filter(w => w.status === "pending" && w.coin === coinSymbol)
    .reduce((sum, w) => sum + w.amount, 0);

  const availableBalance = Math.max(0, coinEarned - coinWithdrawn - pendingForCoin);
  if (num > availableBalance + 0.000001) {
    return NextResponse.json(
      { error: `Insufficient balance. Available: ${availableBalance.toFixed(6)} ${coinSymbol}` },
      { status: 400 },
    );
  }

  await transferReferralToWallet({ marketerId: marketer.id, userId: user.id, amount: num, coin: coinSymbol });

  return NextResponse.json({ success: true, amount: num, coin: coinSymbol });
}
