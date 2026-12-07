import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail, createSession, getUserWallet, getUserTransactions } from "@/lib/db";
import { verifyPassword, generateToken, SESSION_COOKIE } from "@/lib/auth-utils";
import { storePendingLogin } from "@/lib/totp";
import { createOtpDb, checkRateLimitDb, recordRateLimitDb, clearRateLimitDb } from "@/lib/db-otp";
import { sendOtpEmail } from "@/lib/email";

const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS   = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const { email, password } = await request.json();

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  }

  const rateKey = `login:${email.toLowerCase().trim()}`;
  const rateCheck = await checkRateLimitDb(rateKey, MAX_LOGIN_ATTEMPTS, LOGIN_LOCKOUT_MS);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many failed attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfter) } }
    );
  }

  const user = await findUserByEmail(email);
  if (user?.passwordHash === "GOOGLE_OAUTH") {
    return NextResponse.json(
      { error: "This account uses Google Sign-In. Please use the \"Continue with Google\" button." },
      { status: 401 }
    );
  }
  if (user?.passwordHash === "TWITTER_OAUTH") {
    return NextResponse.json(
      { error: "This account uses X (Twitter) Sign-In. Please use the \"Continue with X\" button." },
      { status: 401 }
    );
  }
  if (!user || !verifyPassword(password, user.passwordHash)) {
    await recordRateLimitDb(rateKey, LOGIN_LOCKOUT_MS);
    // Same message for both "not found" and "wrong password" — prevents email enumeration
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  await clearRateLimitDb(rateKey);

  // If email not verified, rate-limit OTP resends and ask them to verify
  if (!user.emailVerified) {
    const otpResendKey = `email_verify_otp:${user.email.toLowerCase()}`;
    const resendCheck = await checkRateLimitDb(otpResendKey, 3, 60 * 60 * 1000);
    if (!resendCheck.allowed) {
      return NextResponse.json({ needs_email_verify: true });
    }
    const otpCode = await createOtpDb(user.email);
    await recordRateLimitDb(otpResendKey, 60 * 60 * 1000);
    try {
      await sendOtpEmail(user.email, otpCode, "verify");
    } catch {
      return NextResponse.json({ error: "Could not send verification email. Check server logs." }, { status: 500 });
    }
    return NextResponse.json({ needs_email_verify: true });
  }

  // If user has TOTP (Google Authenticator) enabled, require 2FA
  if (user.totpEnabled) {
    const pendingToken = storePendingLogin(user.id);
    return NextResponse.json({ needs2fa: true, pendingToken });
  }

  const token = generateToken();
  await createSession(user.id, token);

  const wallets = await getUserWallet(user.id);
  const transactions = await getUserTransactions(user.id);

  const res = NextResponse.json({
    success: true,
    user: {
      id: user.id, fullName: user.fullName, email: user.email,
      queuePosition: user.queuePosition, kycStatus: user.kycStatus,
      loanStatus: user.loanStatus, loanAmount: user.loanAmount,
      activationFeePaid: user.activationFeePaid,
      activationFeeRefundRequested: user.activationFeeRefundRequested,
      loanWithdrawnToExternal: user.loanWithdrawnToExternal,
    },
    wallets,
    transactions,
  });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  });
  return res;
}
