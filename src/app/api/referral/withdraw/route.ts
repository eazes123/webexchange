import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, getMarketerByUserId, getReferralSettings,
  createReferralWithdrawal, getMarketerPendingBalance,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { totpVerify } from "@/lib/totp";
import { verifyOtpDb, checkRateLimitDb, recordRateLimitDb, clearRateLimitDb } from "@/lib/db-otp";

const MAX_TOTP_ATTEMPTS = 5;
const TOTP_LOCKOUT_MS   = 15 * 60 * 1000;

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const marketer = await getMarketerByUserId(user.id);
  if (!marketer) return NextResponse.json({ error: "Not a referral marketer" }, { status: 403 });

  const { amount, network, address, otp } = await req.json();

  if (!amount || !network || !address) {
    return NextResponse.json({ error: "amount, network and address are required" }, { status: 400 });
  }
  if (!otp || !/^\d{6}$/.test(String(otp))) {
    return NextResponse.json({ error: "Enter a valid 6-digit verification code" }, { status: 400 });
  }

  // Verify OTP / TOTP
  if (user.totpEnabled && user.totpSecret) {
    const rateKey = `totp:${user.id}`;
    const rateCheck = await checkRateLimitDb(rateKey, MAX_TOTP_ATTEMPTS, TOTP_LOCKOUT_MS);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many failed attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rateCheck.retryAfter) } }
      );
    }
    if (!totpVerify(user.totpSecret, String(otp))) {
      await recordRateLimitDb(rateKey, TOTP_LOCKOUT_MS);
      return NextResponse.json({ error: "Invalid authenticator code" }, { status: 400 });
    }
    await clearRateLimitDb(rateKey);
  } else {
    const result = await verifyOtpDb(`referral_withdraw:${user.id}`, String(otp));
    if (result === "expired") return NextResponse.json({ error: "OTP expired. Request a new code." }, { status: 400 });
    if (result === "locked")  return NextResponse.json({ error: "Too many failed attempts. Request a new code." }, { status: 429 });
    if (result === "invalid") return NextResponse.json({ error: "Invalid OTP. Please check and try again." }, { status: 400 });
  }

  if (!["TRC20", "BSC"].includes(network)) {
    return NextResponse.json({ error: "network must be TRC20 or BSC" }, { status: 400 });
  }
  const addr = String(address).trim();
  if (network === "BSC"   && !(addr.startsWith("0x") && addr.length === 42)) {
    return NextResponse.json({ error: "Invalid BSC address (must start with 0x, 42 chars)" }, { status: 400 });
  }
  if (network === "TRC20" && !(addr.startsWith("T") && addr.length === 34)) {
    return NextResponse.json({ error: "Invalid TRC20 address (must start with T, 34 chars)" }, { status: 400 });
  }

  const [settings, pendingBalance] = await Promise.all([
    getReferralSettings(),
    getMarketerPendingBalance(marketer.id),
  ]);
  const availableBalance = Math.max(0, marketer.totalEarned - marketer.totalWithdrawn - pendingBalance);

  if (amount < settings.minWithdrawal) {
    return NextResponse.json({ error: `Minimum withdrawal is ${settings.minWithdrawal} USDT` }, { status: 400 });
  }
  if (amount > availableBalance) {
    return NextResponse.json({
      error: pendingBalance > 0
        ? `Insufficient cleared balance. ${pendingBalance.toFixed(2)} USDT is still in clearance.`
        : "Insufficient balance",
    }, { status: 400 });
  }

  await createReferralWithdrawal({ marketerId: marketer.id, amount, network, address });
  return NextResponse.json({ success: true });
}
