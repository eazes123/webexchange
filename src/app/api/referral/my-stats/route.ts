import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, getMarketerByUserId, getMarketerSignups, getReferralWithdrawals } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const marketer = await getMarketerByUserId(user.id);
  if (!marketer) return NextResponse.json({ error: "Not a referral marketer" }, { status: 403 });

  const [signups, withdrawals] = await Promise.all([
    getMarketerSignups(marketer.id),
    getReferralWithdrawals(marketer.id),
  ]);

  const totalSignups   = signups.length;
  const totalStaked    = signups.filter(s => s.staked).length;
  const totalEarned    = marketer.totalEarned;
  const totalWithdrawn = marketer.totalWithdrawn;
  const now = new Date();
  const pendingBalance = signups
    .filter(s => s.staked && s.clearsAt && new Date(s.clearsAt) > now)
    .reduce((sum, s) => sum + s.commissionEarned, 0);
  const availableBalance = Math.max(0, totalEarned - totalWithdrawn - pendingBalance);

  // Build monthly earnings chart data (last 6 months)
  const monthlyMap: Record<string, number> = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthlyMap[key] = 0;
  }
  for (const s of signups) {
    if (!s.staked || !s.stakedAt) continue;
    const key = s.stakedAt.slice(0, 7);
    if (key in monthlyMap) monthlyMap[key] += s.commissionEarned;
  }
  const earningsChart = Object.entries(monthlyMap).map(([month, earned]) => ({ month, earned }));

  // Referred users (anonymized)
  const referredUsers = signups.map(s => ({
    id: s.id,
    namePreview: s.referee ? s.referee.fullName.slice(0, 3) + "***" : "???",
    staked: s.staked,
    stakeAmount: s.stakeAmount,
    commissionEarned: s.commissionEarned,
    commissionRate: s.commissionRate,
    joinedAt: s.createdAt,
    stakedAt: s.stakedAt,
  }));

  return NextResponse.json({
    marketer: {
      refCode: marketer.refCode,
      totalEarned,
      totalWithdrawn,
      pendingBalance,
      availableBalance,
    },
    stats: { totalSignups, totalStaked },
    earningsChart,
    referredUsers,
    withdrawals: withdrawals.map(w => ({
      id: w.id, amount: w.amount, network: w.network, address: w.address,
      status: w.status, adminNote: w.adminNote, txHash: w.txHash,
      requestedAt: w.requestedAt, processedAt: w.processedAt,
    })),
  });
}
