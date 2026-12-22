import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, ensureUserMarketer, getMarketerSignups,
  getReferralWithdrawals, getPlatformCoins,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const marketer = await ensureUserMarketer(user.id);

  const [signups, withdrawals, earningTxns, platformCoins] = await Promise.all([
    getMarketerSignups(marketer.id),
    getReferralWithdrawals(marketer.id),
    supabaseAdmin
      .from("transactions")
      .select("id, amount, asset, date, description, status")
      .eq("user_id", user.id)
      .eq("type", "staking_referral")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500)
      .then(r => (r.data ?? []).map((t: any) => ({ ...t, desc: t.description }))),
    getPlatformCoins(),
  ]);

  // Build per-coin available balances
  const coinBalances  = marketer.coinBalances;
  const coinWithdrawn = marketer.coinWithdrawn;

  // Per-coin pending withdrawals
  const pendingByCoin: Record<string, number> = {};
  for (const w of withdrawals.filter(w => w.status === "pending")) {
    pendingByCoin[w.coin] = (pendingByCoin[w.coin] ?? 0) + w.amount;
  }

  const coinAvailableBalances: Record<string, number> = {};
  for (const sym of Object.keys(coinBalances)) {
    const earned    = coinBalances[sym]  ?? 0;
    const withdrawn = coinWithdrawn[sym] ?? 0;
    const pending   = pendingByCoin[sym] ?? 0;
    coinAvailableBalances[sym] = Math.max(0, earned - withdrawn - pending);
  }

  // Legacy USDT single-value for backwards compat
  const totalEarned    = marketer.totalEarned;
  const totalWithdrawn = marketer.totalWithdrawn;
  const pendingAmount  = withdrawals
    .filter(w => w.status === "pending" && w.coin === "USDT")
    .reduce((sum, w) => sum + w.amount, 0);
  const availableBalance = Math.max(0, totalEarned - totalWithdrawn - pendingAmount);

  // APY per referred staker (used for daily earning estimate + per-user label)
  const stakedSignups = signups.filter(s => s.staked && s.stakeAmount && s.stakeAmount > 0);
  const apyByUser: Record<string, number> = {};
  if (stakedSignups.length > 0) {
    const refereeIds = stakedSignups.map(s => s.refereeId).filter(Boolean) as string[];
    const { data: positions } = await supabaseAdmin
      .from("staking_positions")
      .select("user_id, staking_plans(apy)")
      .in("user_id", refereeIds)
      .eq("status", "active");
    for (const p of positions ?? []) {
      const apy = Number((p as any).staking_plans?.apy ?? 0);
      if (apy > (apyByUser[p.user_id] ?? 0)) apyByUser[p.user_id] = apy;
    }
  }
  let dailyReferralEarning = 0;
  for (const s of stakedSignups) {
    const amount         = Number(s.stakeAmount ?? 0);
    const commissionRate = Number(s.commissionRate ?? 100);
    const apy            = apyByUser[s.refereeId] ?? 0;
    dailyReferralEarning += amount * (apy / 365) * (commissionRate / 100);
  }

  const referredUsers = signups.map(s => {
    const amount         = Number(s.stakeAmount ?? 0);
    const commissionRate = Number(s.commissionRate ?? 100);
    const apy            = apyByUser[s.refereeId] ?? 0;
    const dailyEarning   = amount && apy
      ? parseFloat((amount * apy / 365 * commissionRate / 100).toFixed(6))
      : 0;
    return {
      id: s.id,
      namePreview: s.referee ? s.referee.fullName.slice(0, 3) + "***" : "???",
      staked: s.staked,
      stakeAmount: s.stakeAmount,
      commissionRate: s.commissionRate,
      dailyEarning,
      joinedAt: s.createdAt,
      stakedAt: s.stakedAt,
    };
  });

  // Build earningsChart: last 6 calendar months, sum by month
  const now = new Date();
  const earningsChart: { month: string; earned: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    earningsChart.push({ month: key, earned: 0 });
  }
  for (const t of earningTxns) {
    const key = t.date.slice(0, 7);
    const slot = earningsChart.find(e => e.month === key);
    if (slot) slot.earned += Number(t.amount);
  }

  return NextResponse.json({
    marketer: {
      refCode: marketer.refCode,
      totalEarned,
      totalWithdrawn,
      coinBalances,
      coinWithdrawn,
      coinAvailableBalances,
      pendingBalance: 0,
      availableBalance,
      dailyReferralEarning,
    },
    stats: {
      totalSignups: signups.length,
      totalStaked: signups.filter(s => s.staked).length,
    },
    earningsChart,
    coins: platformCoins,
    referredUsers,
    earningHistory: earningTxns.map(t => ({
      id: t.id,
      amount: Number(t.amount),
      asset: t.asset ?? "USDT",
      date: t.date,
      desc: t.desc ?? "Referral daily earning",
      status: t.status,
    })),
    withdrawals: withdrawals.map(w => ({
      id: w.id, amount: w.amount, coin: w.coin, network: w.network, address: w.address,
      status: w.status, adminNote: w.adminNote, txHash: w.txHash,
      requestedAt: w.requestedAt, processedAt: w.processedAt,
    })),
  });
}
