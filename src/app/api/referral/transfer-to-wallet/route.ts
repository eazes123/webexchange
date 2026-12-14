import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, getMarketerByUserId, transferReferralToWallet,
  getReferralWithdrawals,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { totpVerify } from "@/lib/totp";
import { verifyOtpDb, checkRateLimitDb, recordRateLimitDb, clearRateLimitDb } from "@/lib/db-otp";

export const dynamic = "force-dynamic";

const MAX_TOTP_ATTEMPTS = 5;
const TOTP_LOCKOUT_MS   = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const marketer = await getMarketerByUserId(user.id);
  if (!marketer) return NextResponse.json({ error: "No referral account" }, { status: 403 });

  const { amount, coin = "USDT", otp } = await req.json();
  const num = Number(amount);
  if (!num || num <= 0 || isNaN(num)) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }
  if (!otp || !/^\d{6}$/.test(String(otp))) {
    return NextResponse.json({ error: "Enter a valid 6-digit code" }, { status: 400 });
  }

  // Verify OTP / TOTP
  if (user.totpEnabled && user.totpSecret) {
    const rateKey   = `totp:${user.id}`;
    const rateCheck = await checkRateLimitDb(rateKey, MAX_TOTP_ATTEMPTS, TOTP_LOCKOUT_MS);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many failed attempts. Please try again later." },
        { status: 429 },
      );
    }
    if (!totpVerify(user.totpSecret, String(otp))) {
      await recordRateLimitDb(rateKey, TOTP_LOCKOUT_MS);
      return NextResponse.json({ error: "Invalid authenticator code" }, { status: 400 });
    }
    await clearRateLimitDb(rateKey);
  } else {
    const result = await verifyOtpDb(`referral_withdraw:${user.id}`, String(otp));
    if (result === "expired") {
      return NextResponse.json({ error: "OTP has expired. Please request a new code." }, { status: 400 });
    }
    if (result === "locked") {
      return NextResponse.json({ error: "Too many failed attempts. Request a new code." }, { status: 429 });
    }
    if (result === "invalid") {
      return NextResponse.json({ error: "Invalid OTP. Please check and try again." }, { status: 400 });
    }
  }

  const coinSymbol = String(coin).toUpperCase();

  // Per-coin available balance
  const coinEarned    = marketer.coinBalances[coinSymbol]  ?? 0;
  const coinWithdrawn = marketer.coinWithdrawn[coinSymbol] ?? 0;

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
