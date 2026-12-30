import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, updateUserSecurity } from "@/lib/db";
import { verifyOtpDb, createOtpDb, checkRateLimitDb, recordRateLimitDb } from "@/lib/db-otp";
import { hashPassword, verifyPassword, SESSION_COOKIE } from "@/lib/auth-utils";
import { sendOtpEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

const MIN_PW = 8;

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { action } = body;

  // ── Send OTP for OAuth user creating password ───────────────────────────
  if (action === "send_otp") {
    const rateKey = `create_pw_send:${user.id}`;
    const check = await checkRateLimitDb(rateKey, 3, 15 * 60 * 1000);
    if (!check.allowed) {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }
    if (user.passwordHash !== "GOOGLE_OAUTH" && user.passwordHash !== "TWITTER_OAUTH") {
      return NextResponse.json({ error: "Only available for social login accounts" }, { status: 400 });
    }
    await recordRateLimitDb(rateKey, 15 * 60 * 1000);
    const otpKey = `create_pw:${user.id}`;
    const code = await createOtpDb(otpKey);
    try {
      await sendOtpEmail(user.email, code, "reset");
    } catch {
      return NextResponse.json({ error: "Could not send email. Try again later." }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }

  // ── Create password (OAuth user, verifies OTP) ──────────────────────────
  if (action === "create") {
    const { code, newPassword } = body;
    if (!code || !newPassword) {
      return NextResponse.json({ error: "Code and new password required" }, { status: 400 });
    }
    if (newPassword.length < MIN_PW) {
      return NextResponse.json({ error: `Password must be at least ${MIN_PW} characters` }, { status: 400 });
    }

    const otpKey = `create_pw:${user.id}`;
    const result = await verifyOtpDb(otpKey, String(code));
    if (result === "expired") return NextResponse.json({ error: "Code expired. Request a new one." }, { status: 400 });
    if (result === "locked")  return NextResponse.json({ error: "Too many attempts. Request a new code." }, { status: 400 });
    if (result !== "ok")      return NextResponse.json({ error: "Invalid code" }, { status: 400 });

    const passwordHash = hashPassword(newPassword);
    await updateUserSecurity(user.id, { passwordHash });
    return NextResponse.json({ success: true });
  }

  // ── Change password (regular user, verifies old password) ───────────────
  if (action === "change") {
    const { currentPassword, newPassword } = body;
    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "Current and new password required" }, { status: 400 });
    }
    if (newPassword.length < MIN_PW) {
      return NextResponse.json({ error: `Password must be at least ${MIN_PW} characters` }, { status: 400 });
    }
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
    }
    if (currentPassword === newPassword) {
      return NextResponse.json({ error: "New password must be different" }, { status: 400 });
    }
    const passwordHash = hashPassword(newPassword);
    await updateUserSecurity(user.id, { passwordHash });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
