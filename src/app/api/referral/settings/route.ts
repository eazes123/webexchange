import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, getReferralSettings, setReferralSettings } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL!;

export async function GET(req: NextRequest) {
  const settings = await getReferralSettings();
  return NextResponse.json(settings);
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user || user.email !== ADMIN_EMAIL) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { commissionRate, minWithdrawal, clearanceDays } = await req.json();
  await setReferralSettings({ commissionRate, minWithdrawal, clearanceDays });
  return NextResponse.json({ success: true });
}
