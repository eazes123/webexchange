-- ============================================================
-- Migration: transactions improvements + uid uniqueness
-- Run in Supabase SQL editor
-- ============================================================

-- 1. Add withdrawal_id FK to transactions
--    Links each withdrawal tx row directly to its withdrawal_requests row,
--    so approve/reject/finalize can match by ID instead of by amount.
ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS withdrawal_id UUID REFERENCES withdrawal_requests(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS transactions_withdrawal_id_idx ON transactions(withdrawal_id);

-- 2. Add network column to transactions
--    Distinguishes TRC20 / BEP20 / admin / BSC deposits and withdrawals.
ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS network TEXT;

-- 3. Partial unique index on users.uid (NULL = not yet assigned)
--    Prevents two concurrent registrations from getting the same UID.
CREATE UNIQUE INDEX IF NOT EXISTS users_uid_unique
  ON users(uid)
  WHERE uid IS NOT NULL;
