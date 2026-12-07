import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, unstakePosition, claimPositionEarnings, restakePositionEarnings,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { totpVerify } from "@/lib/totp";
import { verifyOtpDb, checkRateLimitDb, recordRateLimitDb, clearRateLimitDb } from "@/lib/db-otp";

const MAX_TOTP_ATTEMPTS = 5;
const TOTP_LOCKOUT_MS   = 15 * 60 * 1000;

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const positionId = params.id;
  const { action, otp } = await req.json();

  // Only unstake requires 2FA (claim / restake do not move principal)
  if (action === "unstake") {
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
  }

  try {
    if (action === "unstake") {
      await unstakePosition(positionId, user.id);
      return NextResponse.json({ success: true, message: "Position unstaked and funds returned" });
    }

    if (action === "claim") {
      const { amount, earnCoin } = await claimPositionEarnings(positionId, user.id);
      return NextResponse.json({ success: true, amount, message: `${amount.toFixed(4)} ${earnCoin} claimed to wallet` });
    }

    if (action === "restake") {
      const { newAmount, stakeCoin } = await restakePositionEarnings(positionId, user.id);
      return NextResponse.json({ success: true, newAmount, message: `Earnings restaked. New principal: ${newAmount.toFixed(4)} ${stakeCoin}` });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Action failed" }, { status: 400 });
  }
}
