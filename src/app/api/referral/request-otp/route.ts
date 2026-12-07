import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, getMarketerByUserId } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { createOtpDb, canResendDb, recordResendDb, hasOtpDb } from "@/lib/db-otp";
import { sendWithdrawOtpEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.totpEnabled) {
    return NextResponse.json({ error: "TOTP is enabled; use your authenticator app" }, { status: 400 });
  }

  const marketer = await getMarketerByUserId(user.id);
  if (!marketer) return NextResponse.json({ error: "Not a referral marketer" }, { status: 403 });

  const body = await request.json() as { amount?: number; network?: string };
  const amount  = Number(body.amount)  || 0;
  const network = String(body.network || "TRC20");

  const otpKey = `referral_withdraw:${user.id}`;
  const resendCheck = await canResendDb(otpKey);
  if (resendCheck) {
    if (resendCheck === "max_resend") {
      return NextResponse.json({ error: "Too many OTP requests. Please try again later." }, { status: 429 });
    }
    if (resendCheck.startsWith("cooldown:")) {
      const secs = resendCheck.split(":")[1];
      return NextResponse.json({ error: `Please wait ${secs}s before requesting another OTP.` }, { status: 429 });
    }
  }

  const hasExisting = await hasOtpDb(otpKey);
  const code = hasExisting ? await recordResendDb(otpKey) : await createOtpDb(otpKey);

  try {
    await sendWithdrawOtpEmail(user.email, code, amount, "USDT (referral)", network);
  } catch {
    return NextResponse.json({ error: "Failed to send OTP. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
