import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, getStakingPlans, getUserStakingPositions,
  createStakingPosition, ensureUserMarketer, getSetting,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { totpVerify } from "@/lib/totp";
import { verifyOtpDb, checkRateLimitDb, recordRateLimitDb, clearRateLimitDb } from "@/lib/db-otp";

const MAX_TOTP_ATTEMPTS = 5;
const TOTP_LOCKOUT_MS   = 15 * 60 * 1000;

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [plans, positions, marketer] = await Promise.all([
    getStakingPlans("active"),
    getUserStakingPositions(user.id),
    ensureUserMarketer(user.id),
  ]);

  return NextResponse.json({ plans, positions, refCode: marketer.refCode });
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.kycStatus !== "approved") {
    return NextResponse.json({ error: "KYC must be approved before staking" }, { status: 400 });
  }

  const { planId, amount, otp } = await req.json();
  if (!planId || !amount) return NextResponse.json({ error: "planId and amount required" }, { status: 400 });

  // Verify 2FA
  if (!otp || !/^\d{6}$/.test(String(otp))) {
    return NextResponse.json({ error: "Enter a valid 6-digit code" }, { status: 400 });
  }
  if (user.totpEnabled && user.totpSecret) {
    const totpRateKey   = `totp:${user.id}`;
    const totpRateCheck = await checkRateLimitDb(totpRateKey, MAX_TOTP_ATTEMPTS, TOTP_LOCKOUT_MS);
    if (!totpRateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many failed attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(totpRateCheck.retryAfter) } }
      );
    }
    if (!totpVerify(user.totpSecret, String(otp))) {
      await recordRateLimitDb(totpRateKey, TOTP_LOCKOUT_MS);
      return NextResponse.json({ error: "Invalid authenticator code" }, { status: 400 });
    }
    await clearRateLimitDb(totpRateKey);
  } else {
    const result = await verifyOtpDb(`staking:${user.id}`, String(otp));
    if (result === "expired") return NextResponse.json({ error: "OTP expired. Request a new code." }, { status: 400 });
    if (result === "locked")  return NextResponse.json({ error: "Too many failed attempts. Request a new code." }, { status: 429 });
    if (result === "invalid") return NextResponse.json({ error: "Invalid OTP. Please check and try again." }, { status: 400 });
  }

  const plans = await getStakingPlans("active");
  const plan  = plans.find(p => p.id === planId);
  if (!plan) return NextResponse.json({ error: "Plan not found or inactive" }, { status: 404 });

  const numAmount = Number(amount);
  if (isNaN(numAmount) || !isFinite(numAmount) || numAmount < plan.minStake) {
    return NextResponse.json({ error: `Minimum stake is ${plan.minStake} ${plan.stakeCoin ?? "USDT"}` }, { status: 400 });
  }
  const maxStakeSetting = await getSetting("stake_max");
  const maxStake = parseFloat(maxStakeSetting ?? "0");
  if (maxStake > 0 && numAmount > maxStake) {
    return NextResponse.json({ error: `Maximum stake is ${maxStake} ${plan.stakeCoin ?? "USDT"}` }, { status: 400 });
  }

  try {
    const position = await createStakingPosition({
      userId: user.id, planId, amount: numAmount, lockDays: plan.lockDays,
      stakeCoin: plan.stakeCoin,
    });
    return NextResponse.json({ success: true, position });
  } catch (e: any) {
    if (e?.message?.includes("insufficient") || e?.message?.includes("INSUFFICIENT")) {
      return NextResponse.json({ error: `Insufficient ${plan.stakeCoin ?? "USDT"} balance` }, { status: 400 });
    }
    console.error("[staking] Error:", e);
    return NextResponse.json({ error: "Staking failed. Please try again." }, { status: 500 });
  }
}
