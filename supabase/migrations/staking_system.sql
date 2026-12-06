-- ============================================================
-- Staking System Migration
-- Run in Supabase SQL editor
-- ============================================================

-- 1. Staking Plans (admin creates/manages)
CREATE TABLE IF NOT EXISTS staking_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('fixed', 'flexible')),
  apy NUMERIC(10,4) NOT NULL,
  min_stake NUMERIC(18,6) DEFAULT 10,
  lock_days INT,                        -- NULL for flexible, 730 for 2-year fixed
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Staking Positions (each user stake)
CREATE TABLE IF NOT EXISTS staking_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES staking_plans(id),
  amount NUMERIC(18,6) NOT NULL,
  pending_earnings NUMERIC(18,6) DEFAULT 0,
  total_earned NUMERIC(18,6) DEFAULT 0,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'unstaked')),
  staked_at TIMESTAMPTZ DEFAULT NOW(),
  unstaked_at TIMESTAMPTZ,
  unlock_at TIMESTAMPTZ,                -- staked_at + lock_days (for fixed)
  last_credited_at DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staking_positions_user ON staking_positions(user_id);
CREATE INDEX IF NOT EXISTS idx_staking_positions_status ON staking_positions(status, last_credited_at);

-- 3. Enable referral for all users:
--    Auto-create referral_marketers row for every existing user that doesn't have one
INSERT INTO referral_marketers (user_id, ref_code)
SELECT u.id,
  -- Generate 8-char alphanumeric code
  upper(substr(md5(u.id::text), 1, 8))
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM referral_marketers rm WHERE rm.user_id = u.id
)
ON CONFLICT DO NOTHING;
