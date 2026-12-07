import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser,
  getWhitelistEntries,
  createWhitelistEntry,
  verifyWhitelistOtp,
  removeWhitelistEntry,
  countActiveWhitelistEntries,
  getSetting,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { sendWhitelistOtpEmail } from "@/lib/email";
import { checkRateLimitDb, recordRateLimitDb } from "@/lib/db-otp";
import { randomInt } from "crypto";

export const dynamic = "force-dynamic";

const MAX_PER_NETWORK = 10;
const OTP_WINDOW_MS   = 10 * 60 * 1000;
const RATE_LIMIT_MAX  = 5;
const RATE_LIMIT_MS   = 60 * 60 * 1000;

// Basic address format validation
function isValidAddress(address: string, network: "TRC20" | "BSC"): boolean {
  if (network === "TRC20") return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
  if (network === "BSC")   return /^0x[0-9a-fA-F]{40}$/.test(address);
  return false;
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const me    = await getSessionUser(token);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Auto-activate entries whose cooldown has passed (best-effort, non-blocking)
  const entries = await getWhitelistEntries(me.id);
  const now     = Date.now();

  // Activate entries whose cooldown has elapsed (do not await — non-critical)
  const toActivate = entries.filter(
    e => e.status === "pending_activation" && e.activatedAt && new Date(e.activatedAt).getTime() <= now,
  );
  if (toActivate.length > 0) {
    const { supabaseAdmin } = await import("@/lib/supabase");
    void Promise.resolve(
      supabaseAdmin
        .from("withdrawal_whitelist")
        .update({ status: "active" })
        .in("id", toActivate.map(e => e.id)),
    ).catch(() => {});
  }

  // Enrich returned data with activation_in_hours for pending_activation entries
  const enriched = entries.map(e => ({
    ...e,
    activationInHours: e.status === "pending_activation" && e.activatedAt
      ? Math.max(0, Math.ceil((new Date(e.activatedAt).getTime() - now) / 3_600_000))
      : null,
  }));

  const enforcementEnabled = (await getSetting("whitelist_enforcement")) !== "false";

  return NextResponse.json({ entries: enriched, enforcementEnabled });
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const me    = await getSessionUser(token);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json() as {
    action: "add" | "verify_otp" | "remove";
    network?: "TRC20" | "BSC";
    address?: string;
    label?: string;
    entryId?: string;
    otp?: string;
  };

  // ── ADD ──────────────────────────────────────────────────────────────────────
  if (body.action === "add") {
    const { network, address, label } = body;

    if (!network || !["TRC20", "BSC"].includes(network)) {
      return NextResponse.json({ error: "network must be TRC20 or BSC" }, { status: 400 });
    }
    if (!address || !isValidAddress(address, network)) {
      return NextResponse.json({ error: `Invalid ${network} address format` }, { status: 400 });
    }
    if (!label || label.trim().length < 1 || label.length > 50) {
      return NextResponse.json({ error: "label must be 1–50 characters" }, { status: 400 });
    }

    const rateKey = `whitelist_add:${me.id}`;
    const check   = await checkRateLimitDb(rateKey, RATE_LIMIT_MAX, RATE_LIMIT_MS);
    if (!check.allowed) {
      return NextResponse.json({ error: "Too many whitelist requests. Try again later." }, { status: 429 });
    }

    const existing = await countActiveWhitelistEntries(me.id, network);
    if (existing >= MAX_PER_NETWORK) {
      return NextResponse.json(
        { error: `Maximum ${MAX_PER_NETWORK} addresses per network reached` },
        { status: 400 },
      );
    }

    const code      = String(randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + OTP_WINDOW_MS).toISOString();

    let entry;
    try {
      entry = await createWhitelistEntry({
        userId: me.id, network, address: address.trim(), label: label.trim(),
        otpCode: code, otpExpiresAt: expiresAt,
      });
    } catch (err: any) {
      if (err.message === "ADDRESS_EXISTS") {
        return NextResponse.json({ error: "This address is already in your whitelist" }, { status: 409 });
      }
      return NextResponse.json({ error: "Failed to add address" }, { status: 500 });
    }

    try {
      await sendWhitelistOtpEmail(me.email, code, address, network, label.trim());
    } catch {
      return NextResponse.json({ error: "Failed to send OTP. Please try again." }, { status: 500 });
    }

    await recordRateLimitDb(rateKey, RATE_LIMIT_MS);

    return NextResponse.json({
      ok: true,
      entryId: entry.id,
      message: "Verification code sent. After OTP confirmation, the address activates after a 24-hour cooling period.",
    });
  }

  // ── VERIFY OTP ───────────────────────────────────────────────────────────────
  if (body.action === "verify_otp") {
    const { entryId, otp } = body;
    if (!entryId || !otp) {
      return NextResponse.json({ error: "entryId and otp required" }, { status: 400 });
    }

    const rateKey  = `whitelist_verify:${me.id}`;
    const check    = await checkRateLimitDb(rateKey, 10, 15 * 60 * 1000);
    if (!check.allowed) {
      return NextResponse.json({ error: "Too many verification attempts. Try again in 15 minutes." }, { status: 429 });
    }

    const result = await verifyWhitelistOtp(entryId, me.id, otp.trim());
    if (!result.ok) {
      await recordRateLimitDb(rateKey, 15 * 60 * 1000);
      return NextResponse.json({ error: result.error ?? "Verification failed" }, { status: 400 });
    }

    const activatesAt = result.entry?.activatedAt;
    const hoursLeft   = activatesAt
      ? Math.max(0, Math.ceil((new Date(activatesAt).getTime() - Date.now()) / 3_600_000))
      : 24;

    return NextResponse.json({
      ok: true,
      message: `Address verified. It will become active in approximately ${hoursLeft} hour(s).`,
      activatesAt,
    });
  }

  // ── REMOVE ───────────────────────────────────────────────────────────────────
  if (body.action === "remove") {
    const { entryId } = body;
    if (!entryId) return NextResponse.json({ error: "entryId required" }, { status: 400 });

    const ok = await removeWhitelistEntry(entryId, me.id);
    if (!ok) return NextResponse.json({ error: "Entry not found" }, { status: 404 });

    return NextResponse.json({ ok: true, message: "Address removed from whitelist." });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
