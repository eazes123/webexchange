"use client";
import { useState, useEffect, useCallback } from "react";
import {
  Users, Copy, CheckCircle, Gift, TrendingUp, Wallet,
  Info, ChevronRight, Loader2, ArrowUpRight,
  Clock, Shield, Zap,
} from "lucide-react";
import { toast } from "sonner";

interface ReferredUser {
  id: string;
  namePreview: string;
  staked: boolean;
  stakeAmount: number | null;
  commissionRate: number;
  joinedAt: string;
  stakedAt: string | null;
}

interface EarningEntry {
  id: string;
  amount: number;
  date: string;
  desc: string;
  status: string;
}

interface RefStats {
  refCode: string;
  totalEarned: number;
  totalWithdrawn: number;
  pendingBalance: number;
  availableBalance: number;
}

interface Withdrawal {
  id: string;
  amount: number;
  network: string;
  address: string;
  status: string;
  adminNote: string | null;
  txHash: string | null;
  requestedAt: string;
  processedAt: string | null;
}

function fmt(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ReferralPage() {
  const [stats,          setStats]          = useState<RefStats | null>(null);
  const [referredUsers,  setReferredUsers]  = useState<ReferredUser[]>([]);
  const [withdrawals,    setWithdrawals]    = useState<Withdrawal[]>([]);
  const [earningHistory, setEarningHistory] = useState<EarningEntry[]>([]);
  const [commissionRate, setCommissionRate] = useState<number | null>(null);
  const [loading,        setLoading]        = useState(true);

  const [copied,     setCopied]     = useState(false);
  const [transferAmt, setTransferAmt] = useState("");
  const [transferLoading, setTransferLoading] = useState(false);

  const origin  = typeof window !== "undefined" ? window.location.origin : "";
  const refLink = stats ? `${origin}/register?ref=${stats.refCode}` : "";

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, sRes] = await Promise.all([
        fetch("/api/referral/my-stats"),
        fetch("/api/referral/settings"),
      ]);
      if (rRes.ok) {
        const d = await rRes.json();
        setStats(d.marketer ?? null);
        setReferredUsers(d.referredUsers ?? []);
        setWithdrawals(d.withdrawals ?? []);
        setEarningHistory(d.earningHistory ?? []);
      }
      if (sRes.ok) {
        const d = await sRes.json();
        setCommissionRate(d.commissionRate ?? 5);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const copy = () => {
    navigator.clipboard.writeText(refLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTransfer = async () => {
    const amount = parseFloat(transferAmt);
    if (!amount || amount <= 0 || isNaN(amount)) { toast.error("Enter a valid amount"); return; }
    if (!stats || amount > stats.availableBalance + 0.000001) {
      toast.error(`Insufficient balance. Available: ${fmt(stats?.availableBalance ?? 0)} USDT`);
      return;
    }
    setTransferLoading(true);
    try {
      const res = await fetch("/api/referral/transfer-to-wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error ?? "Transfer failed"); return; }
      toast.success(`${fmt(amount)} USDT transferred to your main wallet!`);
      setTransferAmt("");
      await fetchAll();
    } catch { toast.error("Network error"); }
    finally { setTransferLoading(false); }
  };

  const stakedCount  = referredUsers.filter(u => u.staked).length;
  const pendingCount = referredUsers.filter(u => !u.staked).length;
  const availableBalance = stats?.availableBalance ?? 0;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-ex-yellow" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto w-full space-y-6">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-black flex items-center gap-2">
          <Users className="w-6 h-6 text-ex-yellow" /> Referral Program
        </h1>
        <p className="text-gray-400 text-sm mt-1">
          Invite friends — earn <span className="font-bold text-ex-yellow">
            {commissionRate !== null ? `${commissionRate}%` : "…"}
          </span> of their <strong className="text-white">daily staking rewards</strong> every day, automatically
        </p>
      </div>

      {/* Commission rate hero */}
      <div className="relative overflow-hidden rounded-2xl border border-ex-yellow/20 bg-ex-card p-6">
        <div className="absolute inset-0 bg-gradient-to-br from-ex-yellow/5 via-transparent to-transparent pointer-events-none" />
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-ex-yellow/8 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-6">
          <div className="flex-1">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Your Commission Rate</div>
            <div className="text-5xl font-black text-ex-yellow">
              {commissionRate !== null ? `${commissionRate}%` : "—"}
            </div>
            <p className="text-sm text-gray-400 mt-2 max-w-sm">
              Every day your referred friends earn staking rewards, you get <strong className="text-white">{commissionRate}%</strong> of their daily earnings — <span className="text-ex-green font-semibold">credited daily</span> to your referral balance.
            </p>
          </div>
          <div className="flex gap-3 md:flex-col shrink-0">
            <div className="text-center bg-ex-card2 border border-ex-border rounded-xl px-5 py-3">
              <div className="text-2xl font-black text-ex-green">{referredUsers.length}</div>
              <div className="text-xs text-gray-500">Total Referred</div>
            </div>
            <div className="text-center bg-ex-card2 border border-ex-border rounded-xl px-5 py-3">
              <div className="text-2xl font-black text-white">{stakedCount}</div>
              <div className="text-xs text-gray-500">Staked</div>
            </div>
          </div>
        </div>
      </div>

      {/* Referral link */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Gift className="w-5 h-5 text-ex-yellow" />
          <h2 className="font-bold">Your Referral Link</h2>
        </div>
        <div className="flex items-center gap-2 mb-3">
          <div className="flex-1 bg-ex-card2 border border-ex-border rounded-xl px-3 py-3 text-sm font-mono text-gray-300 truncate">
            {refLink || "Loading…"}
          </div>
          <button onClick={copy}
            className="p-3 bg-ex-yellow/10 border border-ex-yellow/30 rounded-xl hover:bg-ex-yellow/20 transition-colors shrink-0">
            {copied ? <CheckCircle className="w-4 h-4 text-ex-green" /> : <Copy className="w-4 h-4 text-ex-yellow" />}
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500 bg-ex-card2 border border-ex-border rounded-xl px-3 py-2">
          <span className="text-ex-yellow font-semibold">Code:</span>
          <span className="font-mono font-bold text-white">{stats?.refCode ?? "—"}</span>
        </div>
      </div>

      {/* Earnings stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { icon: TrendingUp,   color: "text-ex-green",  bg: "bg-ex-green/10",  label: "Total Earned",    value: `${fmt(stats.totalEarned)} USDT`    },
            { icon: Wallet,       color: "text-ex-yellow", bg: "bg-ex-yellow/10", label: "Available Now",   value: `${fmt(availableBalance)} USDT`       },
            { icon: ArrowUpRight, color: "text-ex-blue",   bg: "bg-ex-blue/10",   label: "Transferred Out", value: `${fmt(stats.totalWithdrawn)} USDT`   },
          ].map(({ icon: Icon, color, bg, label, value }) => (
            <div key={label} className="bg-ex-card border border-ex-border rounded-2xl p-4">
              <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center mb-3`}>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <div className={`text-lg font-black ${color}`}>{value}</div>
              <div className="text-xs text-gray-500 mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Transfer to main wallet */}
      {stats && (
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-1">
            <Wallet className="w-5 h-5 text-ex-green" />
            <h2 className="font-bold">Transfer to Main Wallet</h2>
          </div>
          <p className="text-xs text-gray-500 mb-4">
            Move your referral earnings to your main USDT wallet — then withdraw from there as usual.
          </p>

          <div className="flex items-center gap-2 bg-ex-green/5 border border-ex-green/15 rounded-xl px-4 py-2.5 mb-4">
            <Zap className="w-4 h-4 text-ex-green shrink-0" />
            <span className="text-sm text-gray-300">Available to transfer: <strong className="text-ex-green">{fmt(availableBalance)} USDT</strong></span>
          </div>

          {availableBalance > 0 ? (
            <div className="flex gap-3">
              <div className="flex-1 relative">
                <input
                  type="number"
                  value={transferAmt}
                  onChange={e => setTransferAmt(e.target.value)}
                  placeholder="Amount (USDT)"
                  className="w-full bg-ex-card2 border border-ex-border rounded-xl px-4 py-3 text-white text-sm font-mono focus:outline-none focus:border-ex-green/50 pr-16"
                />
                <button
                  onClick={() => setTransferAmt(String(availableBalance.toFixed(6)))}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-ex-yellow font-bold bg-ex-yellow/10 border border-ex-yellow/20 rounded-lg px-2 py-1 hover:bg-ex-yellow/15 transition-colors">
                  MAX
                </button>
              </div>
              <button
                onClick={handleTransfer}
                disabled={transferLoading}
                className="btn-primary px-5 py-3 text-sm font-black flex items-center gap-2 shrink-0 disabled:opacity-50">
                {transferLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUpRight className="w-4 h-4" />}
                Transfer
              </button>
            </div>
          ) : (
            <div className="text-center py-4 text-sm text-gray-500">
              No referral earnings to transfer yet. Share your link to start earning.
            </div>
          )}
        </div>
      )}

      {/* How it works */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Info className="w-5 h-5 text-ex-blue" />
          <h2 className="font-bold">How It Works</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-4 mb-4">
          {[
            { step: "1", icon: Gift,   color: "text-ex-yellow", bg: "bg-ex-yellow/10", title: "Share Your Link",         desc: "Share your unique referral link with friends or on social media." },
            { step: "2", icon: Shield, color: "text-ex-blue",   bg: "bg-ex-blue/10",   title: "They Verify & Stake",      desc: "Friend registers, completes KYC, and stakes USDT in any plan." },
            { step: "3", icon: Zap,    color: "text-ex-green",  bg: "bg-ex-green/10",  title: `Earn ${commissionRate ?? "…"}% Daily`,    desc: `${commissionRate ?? "…"}% of their daily staking rewards is added to your referral balance every day.` },
          ].map(({ step, icon: Icon, color, bg, title, desc }) => (
            <div key={step} className="bg-ex-card2 border border-ex-border rounded-xl p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <div>
                  <div className="text-[10px] text-gray-500 uppercase tracking-wide">Step {step}</div>
                  <div className="font-bold text-sm text-white">{title}</div>
                </div>
              </div>
              <p className="text-sm text-gray-400">{desc}</p>
            </div>
          ))}
        </div>
        <div className="bg-ex-yellow/5 border border-ex-yellow/15 rounded-xl p-4">
          <ul className="space-y-2 text-sm text-gray-300">
            <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5 shrink-0">•</span> Earnings are <strong className="text-white">credited daily</strong> — same time as your friend's staking reward</li>
            <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5 shrink-0">•</span> You earn as long as your friend's staking position is <strong className="text-white">active</strong></li>
            <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5 shrink-0">•</span> Transfer to your main wallet anytime — then withdraw from main wallet</li>
            <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5 shrink-0">•</span> Current daily rate: <strong className="text-ex-yellow">{commissionRate ?? "…"}%</strong> of referred user's daily staking reward (set by admin)</li>
          </ul>
        </div>
      </div>

      {/* Commission history / referred users */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-ex-green" />
            <h2 className="font-bold">Referred Users</h2>
          </div>
          <div className="flex gap-2 text-xs">
            <span className="bg-ex-green/10 text-ex-green border border-ex-green/20 rounded-full px-2.5 py-1 font-semibold">{stakedCount} staking</span>
            {pendingCount > 0 && <span className="bg-gray-500/10 text-gray-400 border border-gray-500/15 rounded-full px-2.5 py-1 font-semibold">{pendingCount} not yet staked</span>}
          </div>
        </div>

        {referredUsers.length === 0 ? (
          <div className="text-center py-10">
            <Users className="w-12 h-12 mx-auto mb-3 text-gray-700" />
            <p className="font-semibold text-gray-400">No referrals yet</p>
            <p className="text-sm text-gray-500 mt-1">Share your link to start earning daily commissions</p>
          </div>
        ) : (
          <div className="space-y-2">
            {referredUsers.map(u => (
              <div key={u.id} className="flex items-center gap-3 bg-ex-card2 border border-ex-border rounded-xl px-4 py-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold text-sm ${u.staked ? "bg-ex-green/15 text-ex-green border border-ex-green/20" : "bg-gray-500/10 text-gray-500 border border-gray-500/15"}`}>
                  {u.namePreview[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">{u.namePreview}</div>
                  <div className="text-xs text-gray-500">
                    Joined {fmtDate(u.joinedAt)}
                    {u.staked && u.stakedAt ? <> · Staked <strong className="text-white">{fmt(u.stakeAmount ?? 0)} USDT</strong> · earning since {fmtDate(u.stakedAt)}</> : " · Not yet staked"}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  {u.staked ? (
                    <div>
                      <span className="text-xs font-bold text-ex-green bg-ex-green/10 border border-ex-green/20 rounded-full px-2.5 py-1">
                        {commissionRate ?? u.commissionRate}% daily earning
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-gray-500 bg-gray-500/10 border border-gray-500/15 rounded-full px-2.5 py-1">Awaiting stake</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Daily earning history */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-5 h-5 text-ex-yellow" />
          <h2 className="font-bold">Daily Earning History</h2>
        </div>

        {earningHistory.length === 0 ? (
          <div className="text-center py-8">
            <TrendingUp className="w-10 h-10 mx-auto mb-3 text-gray-700" />
            <p className="text-sm text-gray-500">No daily earnings yet.</p>
            <p className="text-xs text-gray-600 mt-1">Earnings appear here each day your referred friends earn staking rewards.</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {earningHistory.map(e => (
              <div key={e.id} className="flex items-center justify-between bg-ex-card2 border border-ex-border rounded-xl px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-ex-yellow/10 border border-ex-yellow/20 flex items-center justify-center shrink-0">
                    <Zap className="w-3.5 h-3.5 text-ex-yellow" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{e.desc}</div>
                    <div className="text-xs text-gray-500">{e.date}</div>
                  </div>
                </div>
                <div className="text-sm font-black text-ex-green">+{fmt(e.amount)} USDT</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Transfer history (internal transfers to wallet) */}
      {withdrawals.length > 0 && (
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-5 h-5 text-gray-400" />
            <h2 className="font-bold">Transfer History</h2>
          </div>
          <div className="space-y-2">
            {withdrawals.map(w => (
              <div key={w.id} className="flex items-center justify-between bg-ex-card2 border border-ex-border rounded-xl px-4 py-3">
                <div>
                  <div className="font-bold text-sm">{fmt(w.amount)} USDT</div>
                  <div className="text-xs text-gray-500">
                    {w.network === "INTERNAL" ? "→ Main Wallet" : `${w.network} · ${w.address.slice(0, 10)}…`}
                    {" · "}{fmtDate(w.requestedAt)}
                  </div>
                </div>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                  w.status === "completed" ? "bg-ex-green/10 text-ex-green" :
                  w.status === "rejected"  ? "bg-ex-red/10 text-ex-red"    :
                  "bg-ex-yellow/10 text-ex-yellow"
                }`}>
                  {w.status === "completed" && w.network === "INTERNAL" ? "Transferred" : w.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
