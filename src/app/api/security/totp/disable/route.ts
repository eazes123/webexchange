import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, updateUserSecurity, invalidateSessionCache } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { totpVerify } from "@/lib/totp";
import { checkRateLimitDb, recordRateLimitDb, clearRateLimitDb } from "@/lib/db-otp";

const MAX_TOTP_ATTEMPTS = 5;
const TOTP_LOCKOUT_MS   = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!user.totpEnabled || !user.totpSecret) {
    return NextResponse.json({ error: "Google Authenticator is not enabled" }, { status: 400 });
  }

  const { code } = await request.json();
  if (!code) return NextResponse.json({ error: "Code required" }, { status: 400 });

  const rateKey   = `totp_disable:${user.id}`;
  const rateCheck = await checkRateLimitDb(rateKey, MAX_TOTP_ATTEMPTS, TOTP_LOCKOUT_MS);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many failed attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfter) } }
    );
  }

  if (!totpVerify(user.totpSecret, code.trim())) {
    await recordRateLimitDb(rateKey, TOTP_LOCKOUT_MS);
    return NextResponse.json({ error: "Invalid authenticator code" }, { status: 400 });
  }

  await clearRateLimitDb(rateKey);
  await updateUserSecurity(user.id, { totpSecret: null, totpEnabled: false });
  if (token) invalidateSessionCache(token);
  return NextResponse.json({ success: true });
}
