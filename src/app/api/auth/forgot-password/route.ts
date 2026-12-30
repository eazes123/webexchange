import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail } from "@/lib/db";
import { createOtpDb, checkRateLimitDb, recordRateLimitDb } from "@/lib/db-otp";
import { sendOtpEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

const RATE_LIMIT = 3;
const WINDOW_MS  = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const { email } = await request.json();
  if (!email || typeof email !== "string") {
    return NextResponse.json({ error: "Email required" }, { status: 400 });
  }
  const normalised = email.toLowerCase().trim();

  const rateKey = `forgot_pw_send:${normalised}`;
  const check = await checkRateLimitDb(rateKey, RATE_LIMIT, WINDOW_MS);
  if (!check.allowed) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  const user = await findUserByEmail(normalised);

  if (user) {
    if (user.passwordHash === "GOOGLE_OAUTH" || user.passwordHash === "TWITTER_OAUTH") {
      const provider = user.passwordHash === "GOOGLE_OAUTH" ? "Google" : "X (Twitter)";
      return NextResponse.json(
        { error: `This account uses ${provider} Sign-In. Use the social login button on the login page, then create a password from your profile settings.` },
        { status: 400 }
      );
    }

    await recordRateLimitDb(rateKey, WINDOW_MS);
    const otpKey = `reset:${normalised}`;
    const code = await createOtpDb(otpKey);
    try {
      await sendOtpEmail(normalised, code, "reset");
    } catch {
      return NextResponse.json({ error: "Could not send email. Try again later." }, { status: 500 });
    }
  }
  // Always return success to prevent email enumeration
  return NextResponse.json({ success: true });
}
