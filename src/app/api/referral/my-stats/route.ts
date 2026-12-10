import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, ensureUserMarketer, getMarketerSignups, getReferralWithdrawals } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const marketer = await ensureUserMarketer(user.id);

  const [signups, withdrawals, earningTxns] = await Promise.all([
    getMarketerSignups(marketer.id),
    getReferralWithdrawals(marketer.id),
    supabaseAdmin
      .from("wallet_transactions")
      .select("id, amount, date, desc, status")
      .eq("user_id", user.id)
      .eq("type", "staking_referral")
      .order("date", { ascending: false })
      .limit(90)
      .then(r => r.data ?? []),
  ]);

  // Daily referral earning: use stakeAmount from signup × plan_apy/365 × commissionRate/100
  const stakedSignups = signups.filter(s => s.staked && s.stakeAmount && s.stakeAmount > 0);
  let dailyReferralEarning = 0;
  if (stakedSignups.length > 0) {
    const { data: plan } = await supabaseAdmin
      .from("staking_plans")
      .select("apy")
      .eq("status", "active")
      .limit(1)
      .single();
    const planApy = Number(plan?.apy ?? 1.2);
    for (const s of stakedSignups) {
      const amount = Number(s.stakeAmount ?? 0);
      const commissionRate = Number(s.commissionRate ?? 100);
      dailyReferralEarning += amount * (planApy / 365) * (commissionRate / 100);
    }
  }

  const totalEarned    = marketer.totalEarned;
  const totalWithdrawn = marketer.totalWithdrawn;
  const pendingAmount  = withdrawals
    .filter(w => w.status === "pending")
    .reduce((sum, w) => sum + w.amount, 0);
  const availableBalance = Math.max(0, totalEarned - totalWithdrawn - pendingAmount);

  const referredUsers = signups.map(s => ({
    id: s.id,
    namePreview: s.referee ? s.referee.fullName.slice(0, 3) + "***" : "???",
    staked: s.staked,
    stakeAmount: s.stakeAmount,
    commissionRate: s.commissionRate,
    joinedAt: s.createdAt,
    stakedAt: s.stakedAt,
  }));

  return NextResponse.json({
    marketer: {
      refCode: marketer.refCode,
      totalEarned,
      totalWithdrawn,
      pendingBalance: 0,
      availableBalance,
      dailyReferralEarning,
    },
    referredUsers,
    earningHistory: earningTxns.map(t => ({
      id: t.id,
      amount: Number(t.amount),
      date: t.date,
      desc: t.desc ?? "Referral daily earning",
      status: t.status,
    })),
    withdrawals: withdrawals.map(w => ({
      id: w.id, amount: w.amount, network: w.network, address: w.address,
      status: w.status, adminNote: w.adminNote, txHash: w.txHash,
      requestedAt: w.requestedAt, processedAt: w.processedAt,
    })),
  });
}
