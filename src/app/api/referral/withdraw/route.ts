import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, getMarketerByUserId, getReferralSettings,
  createReferralWithdrawal, getMarketerPendingBalance,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const marketer = await getMarketerByUserId(user.id);
  if (!marketer) return NextResponse.json({ error: "Not a referral marketer" }, { status: 403 });

  const { amount, network, address } = await req.json();

  if (!amount || !network || !address) {
    return NextResponse.json({ error: "amount, network and address are required" }, { status: 400 });
  }
  if (!["TRC20", "BSC"].includes(network)) {
    return NextResponse.json({ error: "network must be TRC20 or BSC" }, { status: 400 });
  }

  const [settings, pendingBalance] = await Promise.all([
    getReferralSettings(),
    getMarketerPendingBalance(marketer.id),
  ]);
  const availableBalance = Math.max(0, marketer.totalEarned - marketer.totalWithdrawn - pendingBalance);

  if (amount < settings.minWithdrawal) {
    return NextResponse.json({ error: `Minimum withdrawal is ${settings.minWithdrawal} USDT` }, { status: 400 });
  }
  if (amount > availableBalance) {
    return NextResponse.json({
      error: pendingBalance > 0
        ? `Insufficient cleared balance. ${pendingBalance.toFixed(2)} USDT is still in clearance.`
        : "Insufficient balance",
    }, { status: 400 });
  }

  await createReferralWithdrawal({ marketerId: marketer.id, amount, network, address });
  return NextResponse.json({ success: true });
}
