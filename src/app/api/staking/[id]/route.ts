import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, unstakePosition, claimPositionEarnings, restakePositionEarnings,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { totpVerify } from "@/lib/totp";
import { verifyOtp } from "@/lib/otp-store";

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
      if (!totpVerify(user.totpSecret, String(otp))) {
        return NextResponse.json({ error: "Invalid authenticator code" }, { status: 400 });
      }
    } else {
      const result = verifyOtp(`staking:${user.id}`, String(otp));
      if (result === "expired") return NextResponse.json({ error: "OTP expired. Request a new code." }, { status: 400 });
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
