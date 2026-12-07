// Email OTP store — uses globalThis so the same Map is shared across all
// Next.js route module instances (dev HMR) and within a single serverless worker.

interface OtpEntry {
  code: string;
  expiresAt: number;
  resendCount: number;
  resendLockedUntil: number;
  attempts: number; // failed verification attempts
}

declare global {
  // eslint-disable-next-line no-var
  var __otpStore: Map<string, OtpEntry> | undefined;
}

function store(): Map<string, OtpEntry> {
  if (!globalThis.__otpStore) globalThis.__otpStore = new Map();
  return globalThis.__otpStore;
}

function generate6(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

const MAX_OTP_ATTEMPTS = 5;

/** Create or refresh an OTP for `key` (usually email). Returns the code. */
export function createOtp(key: string): string {
  const code = generate6();
  const existing = store().get(key);
  store().set(key, {
    code,
    expiresAt: Date.now() + 10 * 60 * 1000,
    resendCount: existing?.resendCount ?? 0,
    resendLockedUntil: existing?.resendLockedUntil ?? 0,
    attempts: 0, // reset on new code
  });
  return code;
}

/** Verify `code` for `key`. Invalidates on success. Returns "locked" after MAX_OTP_ATTEMPTS failures. */
export function verifyOtp(key: string, code: string): "ok" | "invalid" | "expired" | "locked" {
  const entry = store().get(key);
  if (!entry) return "invalid";
  if (Date.now() > entry.expiresAt) { store().delete(key); return "expired"; }
  if ((entry.attempts ?? 0) >= MAX_OTP_ATTEMPTS) { store().delete(key); return "locked"; }
  if (entry.code !== code) {
    entry.attempts = (entry.attempts ?? 0) + 1;
    if (entry.attempts >= MAX_OTP_ATTEMPTS) store().delete(key); // invalidate after last allowed attempt
    return "invalid";
  }
  store().delete(key);
  return "ok";
}

/** Check whether a resend is allowed. Returns error string or null. */
export function canResend(key: string): string | null {
  const entry = store().get(key);
  if (!entry) return null;
  if (entry.resendCount >= 3) return "max_resend";
  if (Date.now() < entry.resendLockedUntil) {
    const secs = Math.ceil((entry.resendLockedUntil - Date.now()) / 1000);
    return `cooldown:${secs}`;
  }
  return null;
}

/** Record a resend and return new code. Must call `canResend` first. */
export function recordResend(key: string): string {
  const code = generate6();
  const existing = store().get(key);
  store().set(key, {
    code,
    expiresAt: Date.now() + 10 * 60 * 1000,
    resendCount: (existing?.resendCount ?? 0) + 1,
    resendLockedUntil: Date.now() + 30 * 1000,
    attempts: 0, // reset on resend
  });
  return code;
}

/** Get remaining resend info for the client UI. */
export function getResendInfo(key: string): { remaining: number; lockedUntil: number } {
  const entry = store().get(key);
  if (!entry) return { remaining: 3, lockedUntil: 0 };
  return {
    remaining: Math.max(0, 3 - entry.resendCount),
    lockedUntil: entry.resendLockedUntil,
  };
}
