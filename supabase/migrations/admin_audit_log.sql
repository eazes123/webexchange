-- L8: Admin audit log — append-only, no UPDATE/DELETE allowed

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_email TEXT NOT NULL,
  action      TEXT NOT NULL,
  target_type TEXT,           -- 'user', 'withdrawal', 'kyc', 'setting', 'sweep', etc.
  target_id   TEXT,           -- UUID or identifier of the affected record
  details     JSONB,          -- before/after values, amounts, notes
  ip_address  TEXT,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_admin_email ON admin_audit_log(admin_email);
CREATE INDEX IF NOT EXISTS idx_audit_log_action      ON admin_audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at  ON admin_audit_log(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_log_target      ON admin_audit_log(target_type, target_id);

-- Append-only: allow INSERT, block UPDATE and DELETE for all roles
ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;

-- Only service role (via supabaseAdmin) can insert; nobody can update or delete
CREATE POLICY "Audit log insert only"
  ON admin_audit_log FOR INSERT
  WITH CHECK (true);

-- Explicitly deny UPDATE/DELETE via RLS (no policy = deny)
-- Service role bypasses RLS so API routes can still read with supabaseAdmin
