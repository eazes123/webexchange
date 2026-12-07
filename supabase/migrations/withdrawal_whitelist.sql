-- M11: Withdrawal address allowlist
-- Status flow: pending_otp → pending_activation → active → removed

CREATE TABLE IF NOT EXISTS withdrawal_whitelist (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  network         TEXT NOT NULL CHECK (network IN ('TRC20', 'BSC')),
  address         TEXT NOT NULL,
  label           TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending_otp'
                  CHECK (status IN ('pending_otp', 'pending_activation', 'active', 'removed')),
  otp_code        TEXT,
  otp_expires_at  TIMESTAMPTZ,
  otp_verified_at TIMESTAMPTZ,
  activated_at    TIMESTAMPTZ,
  removed_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, network, address)
);

CREATE INDEX IF NOT EXISTS idx_whitelist_user_id ON withdrawal_whitelist(user_id);
CREATE INDEX IF NOT EXISTS idx_whitelist_status ON withdrawal_whitelist(status);

-- RLS: users can only see their own whitelist entries
ALTER TABLE withdrawal_whitelist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own whitelist"
  ON withdrawal_whitelist FOR SELECT
  USING (user_id = auth.uid());

-- Service role bypasses RLS (used by API routes via supabaseAdmin)
