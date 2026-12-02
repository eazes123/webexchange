-- ============================================================
-- REFERRAL SYSTEM MIGRATION
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor)
-- ============================================================

-- 1. Referral marketers (approved users who have a ref link)
CREATE TABLE IF NOT EXISTS referral_marketers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  ref_code        TEXT NOT NULL UNIQUE,
  total_earned    NUMERIC(20,6) DEFAULT 0 NOT NULL,
  total_withdrawn NUMERIC(20,6) DEFAULT 0 NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Referral signups — which users came via which marketer
CREATE TABLE IF NOT EXISTS referral_signups (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referee_id       UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  marketer_id      UUID NOT NULL REFERENCES referral_marketers(id) ON DELETE CASCADE,
  staked           BOOLEAN DEFAULT FALSE,
  stake_amount     NUMERIC(20,6),
  commission_earned NUMERIC(20,6) DEFAULT 0,
  commission_rate  NUMERIC(5,2) DEFAULT 0,
  staked_at        TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Referral withdrawal requests
CREATE TABLE IF NOT EXISTS referral_withdrawals (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  marketer_id  UUID NOT NULL REFERENCES referral_marketers(id) ON DELETE CASCADE,
  amount       NUMERIC(20,6) NOT NULL,
  network      TEXT NOT NULL CHECK (network IN ('TRC20', 'BSC')),
  address      TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note   TEXT,
  tx_hash      TEXT,
  requested_at TIMESTAMPTZ DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

-- 4. Global referral settings (single row, id=1)
CREATE TABLE IF NOT EXISTS referral_settings (
  id              INT PRIMARY KEY DEFAULT 1,
  commission_rate NUMERIC(5,2) DEFAULT 5.00 NOT NULL,
  min_withdrawal  NUMERIC(20,6) DEFAULT 200.00 NOT NULL,
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default settings (do nothing if already exists)
INSERT INTO referral_settings (id, commission_rate, min_withdrawal)
VALUES (1, 5.00, 200.00)
ON CONFLICT (id) DO NOTHING;

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_referral_signups_marketer ON referral_signups(marketer_id);
CREATE INDEX IF NOT EXISTS idx_referral_withdrawals_marketer ON referral_withdrawals(marketer_id);
CREATE INDEX IF NOT EXISTS idx_referral_marketers_ref_code ON referral_marketers(ref_code);
