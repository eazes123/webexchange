import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, updateUserSecurity, invalidateSessionCache } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { totpVerify, verifySetupToken } from "@/lib/totp";
import { checkRateLimitDb, recordRateLimitDb, clearRateLimitDb } from "@/lib/db-otp";

const MAX_ENABLE_ATTEMPTS = 5;
const ENABLE_LOCKOUT_MS   = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { code, setupToken } = await request.json();
  if (!code || !setupToken) {
    return NextResponse.json({ error: "Code and setup token required" }, { status: 400 });
  }

  const rateKey = `totp_enable:${user.id}`;
  const rateCheck = await checkRateLimitDb(rateKey, MAX_ENABLE_ATTEMPTS, ENABLE_LOCKOUT_MS);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many failed attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfter) } }
    );
  }

  const setup = verifySetupToken(setupToken);
  if (!setup || setup.userId !== user.id) {
    await recordRateLimitDb(rateKey, ENABLE_LOCKOUT_MS);
    return NextResponse.json({ error: "Invalid or expired setup token. Please restart TOTP setup." }, { status: 400 });
  }

  if (!totpVerify(setup.secret, code.trim())) {
    await recordRateLimitDb(rateKey, ENABLE_LOCKOUT_MS);
    return NextResponse.json({ error: "Invalid code. Scan the QR again and try." }, { status: 400 });
  }

  await clearRateLimitDb(rateKey);
  await updateUserSecurity(user.id, { totpSecret: setup.secret, totpEnabled: true });
  if (token) invalidateSessionCache(token);
  return NextResponse.json({ success: true });
}
