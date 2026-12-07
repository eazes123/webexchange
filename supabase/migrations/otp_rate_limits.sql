-- ============================================================
-- Migration: DB-backed OTP codes and rate-limit counters
-- Purpose: Replaces in-memory globalThis stores so rate limits
--          and OTP codes survive serverless cold starts.
-- Run in Supabase SQL editor
-- ============================================================

-- OTP code storage (replaces globalThis.__otpStore)
CREATE TABLE IF NOT EXISTS otp_codes (
  key                TEXT        PRIMARY KEY,
  code               TEXT        NOT NULL,
  expires_at         TIMESTAMPTZ NOT NULL,
  attempts           INTEGER     NOT NULL DEFAULT 0,
  resend_count       INTEGER     NOT NULL DEFAULT 0,
  resend_locked_until TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-cleanup index — a periodic vacuum or cron can DELETE WHERE expires_at < NOW()
CREATE INDEX IF NOT EXISTS otp_codes_expires_at_idx ON otp_codes(expires_at);

-- Rate-limit counters (replaces __loginFailMap and __registerRateMap)
CREATE TABLE IF NOT EXISTS rate_limits (
  key      TEXT        PRIMARY KEY,
  count    INTEGER     NOT NULL DEFAULT 1,
  reset_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS rate_limits_reset_at_idx ON rate_limits(reset_at);

-- RLS: only service role may touch these tables (no anon/user access)
ALTER TABLE otp_codes   ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;

-- No SELECT/INSERT/UPDATE/DELETE policies = service role only
