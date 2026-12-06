import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { createOtp, canResend, recordResend } from "@/lib/otp-store";
import { sendStakingOtpEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const me    = await getSessionUser(token);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (me.totpEnabled) {
    return NextResponse.json({ error: "TOTP is enabled; use your authenticator app" }, { status: 400 });
  }

  const body = await request.json() as { action?: string; amount?: number; coin?: string };
  const action = body.action === "unstake" ? "unstake" : "stake";
  const amount = Number(body.amount) || 0;
  const coin   = String(body.coin || "USDT");

  const otpKey = `staking:${me.id}`;
  const resendCheck = canResend(otpKey);
  if (resendCheck) {
    if (resendCheck === "max_resend") {
      return NextResponse.json({ error: "Too many OTP requests. Please try again later." }, { status: 429 });
    }
    if (resendCheck.startsWith("cooldown:")) {
      const secs = resendCheck.split(":")[1];
      return NextResponse.json({ error: `Please wait ${secs}s before requesting another OTP.` }, { status: 429 });
    }
  }

  const existing = (globalThis as any).__otpStore?.get(otpKey);
  const code = existing ? recordResend(otpKey) : createOtp(otpKey);

  try {
    await sendStakingOtpEmail(me.email, code, action, amount, coin);
  } catch {
    return NextResponse.json({ error: "Failed to send OTP. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
