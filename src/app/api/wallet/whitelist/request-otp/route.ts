import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { sendWhitelistOtpEmail } from "@/lib/email";
import { supabaseAdmin } from "@/lib/supabase";
import { checkRateLimitDb, recordRateLimitDb } from "@/lib/db-otp";
import { randomInt } from "crypto";

export const dynamic = "force-dynamic";

const OTP_WINDOW_MS    = 10 * 60 * 1000;   // OTP valid for 10 minutes
const RATE_LIMIT_MS    = 60 * 60 * 1000;   // Rate limit window: 1 hour
const RATE_LIMIT_MAX   = 5;                 // Max 5 OTP requests per hour

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const me    = await getSessionUser(token);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json() as {
    entryId: string;
    network: string;
    address: string;
    label: string;
  };

  if (!body.entryId || !body.network || !body.address || !body.label) {
    return NextResponse.json({ error: "entryId, network, address, label required" }, { status: 400 });
  }

  // Rate limit per user
  const rateKey = `whitelist_otp:${me.id}`;
  const check   = await checkRateLimitDb(rateKey, RATE_LIMIT_MAX, RATE_LIMIT_MS);
  if (!check.allowed) {
    return NextResponse.json({ error: "Too many OTP requests. Please try again later." }, { status: 429 });
  }

  // Confirm the entry exists and belongs to this user, still pending_otp
  const { data: entry } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .select("id, status")
    .eq("id", body.entryId)
    .eq("user_id", me.id)
    .single();

  if (!entry) return NextResponse.json({ error: "Whitelist entry not found" }, { status: 404 });
  if (entry.status !== "pending_otp") {
    return NextResponse.json({ error: "Entry is not awaiting OTP verification" }, { status: 400 });
  }

  const code       = String(randomInt(100000, 999999));
  const expiresAt  = new Date(Date.now() + OTP_WINDOW_MS).toISOString();

  await supabaseAdmin
    .from("withdrawal_whitelist")
    .update({ otp_code: code, otp_expires_at: expiresAt })
    .eq("id", body.entryId);

  try {
    await sendWhitelistOtpEmail(me.email, code, body.address, body.network, body.label);
  } catch {
    return NextResponse.json({ error: "Failed to send OTP. Please try again." }, { status: 500 });
  }

  await recordRateLimitDb(rateKey, RATE_LIMIT_MS);

  return NextResponse.json({ ok: true });
}
