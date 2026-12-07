import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireAdminSession } from "@/lib/admin-auth";
import { getSetting, setSetting } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  const { data, error } = await supabaseAdmin
    .from("internal_transfers")
    .select(`
      id, asset, amount, status, note, created_at,
      sender:sender_id ( id, full_name, email, uid ),
      recipient:recipient_id ( id, full_name, email, uid )
    `)
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    // Table may not exist yet (migration not run)
    if (error.code === "42P01") {
      return NextResponse.json({ transfers: [], error: "migration_pending" });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const transfers = (data ?? []).map((r: any) => ({
    id: r.id,
    asset: r.asset,
    amount: Number(r.amount),
    status: r.status,
    note: r.note ?? null,
    createdAt: r.created_at,
    sender: {
      id: r.sender?.id ?? "",
      fullName: r.sender?.full_name ?? "Unknown",
      email: r.sender?.email ?? "",
      uid: r.sender?.uid ?? null,
    },
    recipient: {
      id: r.recipient?.id ?? "",
      fullName: r.recipient?.full_name ?? "Unknown",
      email: r.recipient?.email ?? "",
      uid: r.recipient?.uid ?? null,
    },
  }));

  // Aggregate stats
  const totalVolume = transfers.reduce((s: number, t: any) => s + t.amount, 0);
  const uniqueSenders = new Set(transfers.map((t: any) => t.sender.id)).size;
  const assetBreakdown: Record<string, number> = {};
  for (const t of transfers) {
    assetBreakdown[t.asset] = (assetBreakdown[t.asset] ?? 0) + t.amount;
  }

  const [minSetting, maxSetting] = await Promise.all([
    getSetting("transfer_min"),
    getSetting("transfer_max"),
  ]);

  return NextResponse.json({
    transfers,
    stats: {
      count: transfers.length,
      totalVolume,
      uniqueSenders,
      assetBreakdown,
    },
    limits: {
      min: parseFloat(minSetting ?? "1"),
      max: parseFloat(maxSetting ?? "50000"),
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  const body = await request.json();
  const { action, min, max } = body;

  if (action === "update_transfer_limits") {
    const minVal = parseFloat(min);
    const maxVal = parseFloat(max);
    if (isNaN(minVal) || minVal < 0) return NextResponse.json({ error: "Invalid minimum" }, { status: 400 });
    if (isNaN(maxVal) || maxVal <= 0) return NextResponse.json({ error: "Invalid maximum" }, { status: 400 });
    if (minVal >= maxVal) return NextResponse.json({ error: "Minimum must be less than maximum" }, { status: 400 });
    await Promise.all([
      setSetting("transfer_min", String(minVal)),
      setSetting("transfer_max", String(maxVal)),
    ]);
    return NextResponse.json({ success: true, message: "Transfer limits updated", min: minVal, max: maxVal });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
