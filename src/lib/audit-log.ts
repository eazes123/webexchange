/**
 * Admin audit log helper (L8).
 *
 * Every destructive or sensitive admin action is recorded here.
 * The admin_audit_log table is append-only (no UPDATE/DELETE via RLS).
 * Logs are non-blocking: a logging failure never aborts the main action.
 */

import { NextRequest } from "next/server";
import { supabaseAdmin } from "./supabase";

export type AuditAction =
  // Withdrawals
  | "withdrawal.approve"
  | "withdrawal.reject"
  | "withdrawal.reset_to_pending"
  // KYC
  | "kyc.approve"
  | "kyc.reject"
  // Rewards
  | "reward.distribute"
  | "reward.distribute_all"
  // Settings
  | "settings.update"
  | "settings.toggle_withdrawals"
  | "settings.update_fees"
  // Sweep
  | "sweep.execute"
  // Admin auth
  | "admin.login"
  | "admin.logout";

export type AuditTargetType =
  | "withdrawal"
  | "user"
  | "kyc"
  | "setting"
  | "sweep"
  | "admin_session";

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    req.headers.get("x-real-ip") ??
    "unknown"
  );
}

/** Fire-and-forget admin audit log. Never throws — log failure must not abort the action. */
export async function logAdminAction(
  req: NextRequest,
  adminEmail: string,
  action: AuditAction,
  targetType?: AuditTargetType,
  targetId?: string,
  details?: Record<string, unknown>,
): Promise<void> {
  try {
    await supabaseAdmin.from("admin_audit_log").insert({
      admin_email: adminEmail,
      action,
      target_type: targetType ?? null,
      target_id:   targetId   ?? null,
      details:     details    ?? null,
      ip_address:  getClientIp(req),
      user_agent:  req.headers.get("user-agent") ?? null,
    });
  } catch (err) {
    console.error("[audit-log] Failed to write audit entry:", err);
  }
}
