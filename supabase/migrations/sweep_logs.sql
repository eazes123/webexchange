-- M22: Sweep idempotency log
-- Prevents double-sweeping the same user wallet on the same day

CREATE TABLE IF NOT EXISTS sweep_logs (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chain      TEXT NOT NULL CHECK (chain IN ('TRC20', 'BSC')),
  sweep_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount     NUMERIC(20, 6) NOT NULL,
  tx_hash    TEXT NOT NULL,
  gas_tx_hash TEXT,
  status     TEXT NOT NULL DEFAULT 'completed'
             CHECK (status IN ('completed', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, chain, sweep_date)
);

CREATE INDEX IF NOT EXISTS idx_sweep_logs_user_id ON sweep_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_sweep_logs_created_at ON sweep_logs(created_at);
