// TOTP (RFC 6238) implementation using @noble/hashes
// Compatible with Google Authenticator and all standard TOTP apps.

import { createHmac, timingSafeEqual } from "crypto";
import { hmac } from "@noble/hashes/hmac.js";
import { sha1 } from "@noble/hashes/legacy.js";

const BASE32_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Decode(input: string): Uint8Array {
  const str = input.toUpperCase().replace(/=/g, "").replace(/\s/g, "");
  let bits = 0, value = 0;
  const output: number[] = [];
  for (const ch of str) {
    const idx = BASE32_CHARS.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(output);
}

export function generateTotpSecret(length = 20): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes).map(b => BASE32_CHARS[b % 32]).join("");
}

function hotp(key: Uint8Array, counter: bigint): number {
  const buf = new Uint8Array(8);
  for (let i = 7; i >= 0; i--) {
    buf[i] = Number(counter & 0xffn);
    counter >>= 8n;
  }
  const h = hmac(sha1, key, buf);
  const offset = h[19] & 0x0f;
  return (
    ((h[offset] & 0x7f) << 24) |
    ((h[offset + 1] & 0xff) << 16) |
    ((h[offset + 2] & 0xff) << 8) |
    (h[offset + 3] & 0xff)
  ) % 1_000_000;
}

/** Verify a 6-digit TOTP code, allowing ±1 time-step (30s) clock skew. */
export function totpVerify(secret: string, token: string, windowSteps = 1): boolean {
  if (!/^\d{6}$/.test(token)) return false;
  const key = base32Decode(secret);
  const counter = BigInt(Math.floor(Date.now() / 30_000));
  const code = parseInt(token, 10);
  for (let i = -windowSteps; i <= windowSteps; i++) {
    if (hotp(key, counter + BigInt(i)) === code) return true;
  }
  return false;
}

/** Generate the otpauth:// URI for a QR code shown in Google Authenticator. */
export function totpUri(email: string, secret: string, issuer = "GROXchange"): string {
  const account = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${account}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

// ── Stateless pending login token (HMAC-signed, no in-memory state) ───────────
// Works across Next.js route module instances and serverless function invocations.

function signingKey(): string {
  const key = process.env.LOGIN_PENDING_SECRET
    ?? process.env.SUPABASE_SECRET_KEY
    ?? process.env.CRON_SECRET;
  if (!key) throw new Error("[totp] LOGIN_PENDING_SECRET is not set — cannot sign pending-login tokens");
  return key;
}

// ── TOTP Setup Token — prevents client-supplied secrets during enrollment ─────
/** Sign a setup token that binds userId + secret for 10 minutes. */
export function signSetupToken(userId: string, secret: string): string {
  const expiresAt = Date.now() + 10 * 60 * 1000;
  const payload = `totp_setup:${userId}:${secret}:${expiresAt}`;
  const sig = createHmac("sha256", signingKey()).update(payload).digest("hex");
  return Buffer.from(payload).toString("base64url") + "." + sig;
}

/** Verify a setup token; returns {userId, secret} or null on failure/expiry. */
export function verifySetupToken(token: string): { userId: string; secret: string } | null {
  try {
    const dot = token.lastIndexOf(".");
    if (dot === -1) return null;
    const payloadB64 = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const payload = Buffer.from(payloadB64, "base64url").toString();
    const expected = createHmac("sha256", signingKey()).update(payload).digest("hex");
    const sigBuf = Buffer.from(sig, "hex");
    const expBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
    const parts = payload.split(":");
    if (parts.length < 4 || parts[0] !== "totp_setup") return null;
    const userId = parts[1];
    const secret = parts[2];
    const expiresAt = parseInt(parts[3], 10);
    if (!userId || !secret || isNaN(expiresAt) || Date.now() > expiresAt) return null;
    return { userId, secret };
  } catch {
    return null;
  }
}

/** Create a signed pending-login token encoding userId + expiry. */
export function storePendingLogin(userId: string): string {
  const expiresAt = Date.now() + 5 * 60 * 1000;
  const payload = `${userId}:${expiresAt}`;
  const sig = createHmac("sha256", signingKey()).update(payload).digest("hex");
  return Buffer.from(payload).toString("base64url") + "." + sig;
}

/** Verify token signature + expiry, return userId or null. */
export function popPendingLogin(token: string): string | null {
  try {
    const dot = token.lastIndexOf(".");
    if (dot === -1) return null;
    const payloadB64 = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const payload = Buffer.from(payloadB64, "base64url").toString();
    const expected = createHmac("sha256", signingKey()).update(payload).digest("hex");
    const sigBuf = Buffer.from(sig, "hex");
    const expBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
    const colon = payload.lastIndexOf(":");
    const userId = payload.slice(0, colon);
    const expiresAt = parseInt(payload.slice(colon + 1), 10);
    if (!userId || isNaN(expiresAt) || Date.now() > expiresAt) return null;
    return userId;
  } catch {
    return null;
  }
}
