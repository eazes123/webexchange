import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, updateUserSecurity, deleteAllUserSessions } from "@/lib/db";
import { verifyPassword, hashPassword, SESSION_COOKIE } from "@/lib/auth-utils";
import { checkRateLimitDb, recordRateLimitDb } from "@/lib/db-otp";

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS   = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { currentPassword, newPassword } = await request.json();
  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: "All fields required" }, { status: 400 });
  }
  if (newPassword.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  }

  const rateKey   = `change_pw:${user.id}`;
  const rateCheck = await checkRateLimitDb(rateKey, MAX_ATTEMPTS, LOCKOUT_MS);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many failed attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfter) } }
    );
  }

  if (!verifyPassword(currentPassword, user.passwordHash)) {
    await recordRateLimitDb(rateKey, LOCKOUT_MS);
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
  }

  await updateUserSecurity(user.id, { passwordHash: hashPassword(newPassword) });
  // Invalidate all sessions so stolen sessions can't persist after a password change
  await deleteAllUserSessions(user.id);
  const res = NextResponse.json({ success: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
