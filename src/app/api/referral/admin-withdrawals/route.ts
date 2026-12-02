import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, getReferralWithdrawals, processReferralWithdrawal } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL!;

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user || user.email !== ADMIN_EMAIL) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const withdrawals = await getReferralWithdrawals();
  return NextResponse.json({ withdrawals });
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user || user.email !== ADMIN_EMAIL) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, action, txHash, adminNote } = await req.json();
  if (!id || !action) return NextResponse.json({ error: "id and action required" }, { status: 400 });
  if (!["approved", "rejected"].includes(action)) return NextResponse.json({ error: "action must be approved or rejected" }, { status: 400 });

  await processReferralWithdrawal(id, action, { txHash, adminNote });
  return NextResponse.json({ success: true });
}
