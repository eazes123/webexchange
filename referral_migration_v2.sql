-- Referral v2 migration: clearance period + clears_at timestamp
-- Run this in your Supabase SQL editor

ALTER TABLE referral_settings ADD COLUMN IF NOT EXISTS clearance_days INT DEFAULT 1 NOT NULL;
ALTER TABLE referral_signups ADD COLUMN IF NOT EXISTS clears_at TIMESTAMPTZ;

-- Update the default clearance_days value (1 day)
UPDATE referral_settings SET clearance_days = 1 WHERE id = 1;
