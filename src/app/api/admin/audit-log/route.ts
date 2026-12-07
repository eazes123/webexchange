import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(request.url);
  const action     = searchParams.get("action")      ?? undefined;
  const targetType = searchParams.get("target_type") ?? undefined;
  const targetId   = searchParams.get("target_id")   ?? undefined;
  const adminEmail = searchParams.get("admin_email") ?? undefined;
  const from       = searchParams.get("from")        ?? undefined;
  const to         = searchParams.get("to")          ?? undefined;
  const limit      = Math.min(parseInt(searchParams.get("limit") ?? "100"), 500);
  const offset     = Math.max(parseInt(searchParams.get("offset") ?? "0"), 0);

  let query = supabaseAdmin
    .from("admin_audit_log")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (action)     query = query.eq("action", action);
  if (targetType) query = query.eq("target_type", targetType);
  if (targetId)   query = query.eq("target_id", targetId);
  if (adminEmail) query = query.eq("admin_email", adminEmail);
  if (from)       query = query.gte("created_at", from);
  if (to)         query = query.lte("created_at", to);

  const { data, count, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const logs = (data ?? []).map((r: any) => ({
    id:          r.id,
    adminEmail:  r.admin_email,
    action:      r.action,
    targetType:  r.target_type ?? null,
    targetId:    r.target_id   ?? null,
    details:     r.details     ?? null,
    ipAddress:   r.ip_address  ?? null,
    userAgent:   r.user_agent  ?? null,
    createdAt:   r.created_at,
  }));

  return NextResponse.json({ logs, total: count ?? 0, limit, offset });
}
