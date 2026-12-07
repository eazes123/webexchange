// DB-backed OTP codes and rate-limit counters.
// Replaces in-process globalThis maps so limits survive serverless cold starts.
// All functions are async and use the Supabase service-role client.

import { supabaseAdmin } from "@/lib/supabase";

const MAX_OTP_ATTEMPTS = 5;

// ── OTP code operations ─────────────────────────────────────────────────────

/** Check if an active (non-expired) OTP exists for `key`. */
export async function hasOtpDb(key: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("otp_codes").select("key").eq("key", key)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return !!data;
}

function generate6(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

/** Create or refresh an OTP for `key`. Returns the new code. */
export async function createOtpDb(key: string): Promise<string> {
  const code = generate6();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const { data: existing } = await supabaseAdmin
    .from("otp_codes").select("resend_count").eq("key", key).single();

  await supabaseAdmin.from("otp_codes").upsert({
    key,
    code,
    expires_at: expiresAt,
    attempts: 0,
    resend_count: existing?.resend_count ?? 0,
    resend_locked_until: null,
  }, { onConflict: "key" });

  return code;
}

/** Verify `code` for `key`. Invalidates on success or after MAX_OTP_ATTEMPTS failures. */
export async function verifyOtpDb(key: string, code: string): Promise<"ok" | "invalid" | "expired" | "locked"> {
  const { data } = await supabaseAdmin
    .from("otp_codes").select("*").eq("key", key).single();

  if (!data) return "invalid";
  if (new Date(data.expires_at) < new Date()) {
    await supabaseAdmin.from("otp_codes").delete().eq("key", key);
    return "expired";
  }
  if (data.attempts >= MAX_OTP_ATTEMPTS) {
    await supabaseAdmin.from("otp_codes").delete().eq("key", key);
    return "locked";
  }
  if (data.code !== code) {
    const newAttempts = data.attempts + 1;
    if (newAttempts >= MAX_OTP_ATTEMPTS) {
      await supabaseAdmin.from("otp_codes").delete().eq("key", key);
    } else {
      await supabaseAdmin.from("otp_codes").update({ attempts: newAttempts }).eq("key", key);
    }
    return "invalid";
  }

  await supabaseAdmin.from("otp_codes").delete().eq("key", key);
  return "ok";
}

/** Check whether a resend is allowed. Returns null (allowed) or an error string. */
export async function canResendDb(key: string): Promise<string | null> {
  const { data } = await supabaseAdmin
    .from("otp_codes").select("resend_count, resend_locked_until").eq("key", key).single();
  if (!data) return null;
  if (data.resend_count >= 3) return "max_resend";
  if (data.resend_locked_until && new Date(data.resend_locked_until) > new Date()) {
    const secs = Math.ceil((new Date(data.resend_locked_until).getTime() - Date.now()) / 1000);
    return `cooldown:${secs}`;
  }
  return null;
}

/** Record a resend and return the new code. Call `canResendDb` first. */
export async function recordResendDb(key: string): Promise<string> {
  const code = generate6();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const lockedUntil = new Date(Date.now() + 30 * 1000).toISOString();

  const { data: existing } = await supabaseAdmin
    .from("otp_codes").select("resend_count").eq("key", key).single();

  await supabaseAdmin.from("otp_codes").upsert({
    key,
    code,
    expires_at: expiresAt,
    attempts: 0,
    resend_count: (existing?.resend_count ?? 0) + 1,
    resend_locked_until: lockedUntil,
  }, { onConflict: "key" });

  return code;
}

/** Get remaining resend info. */
export async function getResendInfoDb(key: string): Promise<{ remaining: number; lockedUntil: number }> {
  const { data } = await supabaseAdmin
    .from("otp_codes").select("resend_count, resend_locked_until").eq("key", key).single();
  if (!data) return { remaining: 3, lockedUntil: 0 };
  return {
    remaining: Math.max(0, 3 - (data.resend_count ?? 0)),
    lockedUntil: data.resend_locked_until ? new Date(data.resend_locked_until).getTime() : 0,
  };
}

// ── Rate-limit operations ───────────────────────────────────────────────────

/** Returns true if the action is allowed. maxCount per windowMs. */
export async function checkRateLimitDb(key: string, maxCount: number, windowMs: number): Promise<{ allowed: boolean; retryAfter?: number }> {
  const { data } = await supabaseAdmin
    .from("rate_limits").select("count, reset_at").eq("key", key).single();

  if (!data || new Date(data.reset_at) < new Date()) return { allowed: true };
  if (data.count >= maxCount) {
    const retryAfter = Math.ceil((new Date(data.reset_at).getTime() - Date.now()) / 1000);
    return { allowed: false, retryAfter };
  }
  return { allowed: true };
}

/** Record a rate-limit event (e.g. failed login attempt). */
export async function recordRateLimitDb(key: string, windowMs: number): Promise<void> {
  const resetAt = new Date(Date.now() + windowMs).toISOString();

  const { data } = await supabaseAdmin
    .from("rate_limits").select("count, reset_at").eq("key", key).single();

  if (!data || new Date(data.reset_at) < new Date()) {
    await supabaseAdmin.from("rate_limits").upsert(
      { key, count: 1, reset_at: resetAt },
      { onConflict: "key" }
    );
  } else {
    await supabaseAdmin.from("rate_limits")
      .update({ count: data.count + 1 })
      .eq("key", key);
  }
}

/** Clear a rate-limit entry (e.g. on successful login). */
export async function clearRateLimitDb(key: string): Promise<void> {
  await supabaseAdmin.from("rate_limits").delete().eq("key", key);
}
