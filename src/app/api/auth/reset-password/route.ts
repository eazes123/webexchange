import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail, updateUserSecurity } from "@/lib/db";
import { verifyOtpDb } from "@/lib/db-otp";
import { hashPassword } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

const MIN_PW = 8;

export async function POST(request: NextRequest) {
  const { email, code, newPassword } = await request.json();
  if (!email || !code || !newPassword) {
    return NextResponse.json({ error: "Email, code and new password are required" }, { status: 400 });
  }
  if (newPassword.length < MIN_PW) {
    return NextResponse.json({ error: `Password must be at least ${MIN_PW} characters` }, { status: 400 });
  }

  const normalised = email.toLowerCase().trim();
  const otpKey = `reset:${normalised}`;
  const result = await verifyOtpDb(otpKey, String(code));

  if (result === "expired")  return NextResponse.json({ error: "Code has expired. Request a new one." }, { status: 400 });
  if (result === "locked")   return NextResponse.json({ error: "Too many attempts. Request a new code." }, { status: 400 });
  if (result !== "ok")       return NextResponse.json({ error: "Invalid code" }, { status: 400 });

  const user = await findUserByEmail(normalised);
  if (!user) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const passwordHash = hashPassword(newPassword);
  await updateUserSecurity(user.id, { passwordHash });

  return NextResponse.json({ success: true });
}
