"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  TrendingUp, Lock, Zap, ChevronRight, RefreshCw, Wallet,
  Copy, CheckCircle, Users, Gift, ArrowUpRight, Info,
  Plus, Loader2, AlertCircle, Clock,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Plan {
  id: string;
  name: string;
  type: "fixed" | "flexible";
  apy: number;
  minStake: number;
  lockDays: number | null;
  status: "active" | "paused";
}

interface Position {
  id: string;
  planId: string;
  amount: number;
  pendingEarnings: number;
  totalEarned: number;
  status: "active" | "unstaked";
  stakedAt: string;
  unlockAt: string | null;
  lastCreditedAt: string;
  plan?: Plan;
}

interface RefUser {
  id: string;
  namePreview: string;
  staked: boolean;
  stakeAmount: number | null;
  commissionEarned: number;
  joinedAt: string;
}

interface RefStats {
  refCode: string;
  totalEarned: number;
  totalWithdrawn: number;
  pendingBalance: number;
  availableBalance: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtUsdt(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function dailyEarning(amount: number, apy: number) {
  return (amount * apy) / 365;
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function PlanCard({ plan, onStake }: { plan: Plan; onStake: (plan: Plan) => void }) {
  const daily = dailyEarning(1000, plan.apy);
  return (
    <div className="bg-ex-card border border-ex-border rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {plan.type === "fixed"
              ? <Lock className="w-4 h-4 text-ex-yellow" />
              : <Zap className="w-4 h-4 text-ex-green" />}
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {plan.type === "fixed" ? "Fixed Deposit" : "Flexible Staking"}
            </span>
          </div>
          <h3 className="font-black text-lg text-white">{plan.name}</h3>
        </div>
        <div className="text-right">
          <div className="text-2xl font-black text-ex-yellow">{(plan.apy * 100).toFixed(0)}%</div>
          <div className="text-xs text-gray-500">APY</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-ex-card2 rounded-xl p-3">
          <div className="text-xs text-gray-500 mb-1">Min Stake</div>
          <div className="font-bold text-sm">{plan.minStake} USDT</div>
        </div>
        <div className="bg-ex-card2 rounded-xl p-3">
          <div className="text-xs text-gray-500 mb-1">Daily / 1000 USDT</div>
          <div className="font-bold text-sm text-ex-green">+{fmtUsdt(daily)} USDT</div>
        </div>
        <div className="bg-ex-card2 rounded-xl p-3 col-span-2">
          <div className="text-xs text-gray-500 mb-1">Lock Period</div>
          <div className="font-bold text-sm">
            {plan.lockDays ? `${Math.round(plan.lockDays / 365)} Year${plan.lockDays > 365 ? "s" : ""} Locked` : "No Lock — Withdraw Anytime"}
          </div>
        </div>
      </div>

      <button
        onClick={() => onStake(plan)}
        className="w-full py-3 bg-ex-yellow text-black font-black rounded-xl hover:bg-ex-yellow/90 transition-colors flex items-center justify-center gap-2">
        <Plus className="w-4 h-4" />
        Stake Now
      </button>
    </div>
  );
}

function PositionCard({
  pos, onAction, loading,
}: {
  pos: Position;
  onAction: (posId: string, action: "claim" | "restake" | "unstake") => void;
  loading: boolean;
}) {
  const plan = pos.plan;
  const isFixed = plan?.type === "fixed";
  const unlockDate = pos.unlockAt ? new Date(pos.unlockAt) : null;
  const canUnstake = !isFixed && pos.status === "active";
  const hasPending = pos.pendingEarnings > 0.000001;
  const dailyAmt = plan ? dailyEarning(pos.amount, plan.apy) : 0;

  return (
    <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {isFixed
              ? <Lock className="w-4 h-4 text-ex-yellow" />
              : <Zap className="w-4 h-4 text-ex-green" />}
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {plan?.name ?? (isFixed ? "Fixed Deposit" : "Flexible")}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${pos.status === "active" ? "bg-ex-green/10 text-ex-green" : "bg-gray-500/10 text-gray-400"}`}>
              {pos.status}
            </span>
          </div>
          <div className="text-2xl font-black">{fmtUsdt(pos.amount)} <span className="text-sm text-gray-400 font-normal">USDT</span></div>
          <div className="text-xs text-gray-500 mt-0.5">Principal · Staked {fmtDate(pos.stakedAt)}</div>
        </div>
        <div className="text-right">
          <div className="text-sm font-bold text-ex-yellow">{((plan?.apy ?? 0) * 100).toFixed(0)}% APY</div>
          <div className="text-xs text-gray-500">~{fmtUsdt(dailyAmt)}/day</div>
        </div>
      </div>

      {/* Lock info */}
      {isFixed && unlockDate && (
        <div className="flex items-center gap-2 text-xs text-ex-yellow/80 bg-ex-yellow/5 border border-ex-yellow/15 rounded-xl px-3 py-2 mb-4">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Unlocks {fmtDate(unlockDate.toISOString())}
        </div>
      )}

      {/* Pending earnings box */}
      {pos.status === "active" && (
        <div className="bg-ex-card2 border border-ex-border rounded-xl p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs text-gray-400 font-semibold uppercase tracking-wide">Pending Earnings</div>
            <div className="text-xs text-gray-500">Total earned: {fmtUsdt(pos.totalEarned)} USDT</div>
          </div>
          <div className="text-3xl font-black text-ex-green mb-4">
            +{fmtUsdt(pos.pendingEarnings)} <span className="text-sm font-normal text-gray-400">USDT</span>
          </div>
          {hasPending ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => onAction(pos.id, "claim")}
                disabled={loading}
                className="flex items-center justify-center gap-2 py-2.5 bg-ex-green/10 hover:bg-ex-green/20 border border-ex-green/30 text-ex-green font-bold text-sm rounded-xl transition-colors disabled:opacity-50">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
                Send to Wallet
              </button>
              <button
                onClick={() => onAction(pos.id, "restake")}
                disabled={loading}
                className="flex items-center justify-center gap-2 py-2.5 bg-ex-yellow/10 hover:bg-ex-yellow/20 border border-ex-yellow/30 text-ex-yellow font-bold text-sm rounded-xl transition-colors disabled:opacity-50">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                Restake
              </button>
            </div>
          ) : (
            <p className="text-xs text-gray-500 text-center">Earnings credited daily at midnight</p>
          )}
        </div>
      )}

      {/* Unstake */}
      {canUnstake && (
        <button
          onClick={() => onAction(pos.id, "unstake")}
          disabled={loading}
          className="w-full py-2.5 border border-ex-red/30 text-ex-red hover:bg-ex-red/5 font-semibold text-sm rounded-xl transition-colors disabled:opacity-50">
          Unstake & Withdraw
        </button>
      )}

      {pos.status === "unstaked" && (
        <div className="text-center text-xs text-gray-500 py-2">Position closed · Funds returned to wallet</div>
      )}
    </div>
  );
}

function ReferralSection({ refCode, stats, referredUsers }: {
  refCode: string;
  stats: RefStats | null;
  referredUsers: RefUser[];
}) {
  const [copied, setCopied] = useState(false);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const refLink = `${origin}/register?ref=${refCode}`;

  const copy = () => {
    navigator.clipboard.writeText(refLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-ex-card border border-ex-border rounded-2xl p-5 mt-6">
      <div className="flex items-center gap-2 mb-5">
        <Gift className="w-5 h-5 text-ex-yellow" />
        <h3 className="font-black text-lg">Referral Earnings</h3>
      </div>

      {/* Ref link */}
      <div className="mb-5">
        <div className="text-xs text-gray-400 mb-2">Your Referral Link</div>
        <div className="flex items-center gap-2">
          <div className="flex-1 bg-ex-card2 border border-ex-border rounded-xl px-3 py-2.5 text-sm font-mono text-gray-300 truncate">
            {refLink}
          </div>
          <button onClick={copy}
            className="p-2.5 bg-ex-yellow/10 border border-ex-yellow/30 rounded-xl hover:bg-ex-yellow/20 transition-colors shrink-0">
            {copied ? <CheckCircle className="w-4 h-4 text-ex-green" /> : <Copy className="w-4 h-4 text-ex-yellow" />}
          </button>
        </div>
      </div>

      {/* How it works */}
      <div className="bg-ex-yellow/5 border border-ex-yellow/15 rounded-xl p-4 mb-5 text-sm text-gray-300">
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 text-ex-yellow shrink-0 mt-0.5" />
          <span>When someone you referred earns daily staking rewards, you earn the <strong className="text-ex-yellow">exact same amount</strong> added to your wallet automatically.</span>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="bg-ex-card2 rounded-xl p-3">
            <div className="text-xs text-gray-500 mb-1">Total Earned</div>
            <div className="font-bold text-sm text-ex-green">{fmtUsdt(stats.totalEarned)} USDT</div>
          </div>
          <div className="bg-ex-card2 rounded-xl p-3">
            <div className="text-xs text-gray-500 mb-1">Available</div>
            <div className="font-bold text-sm">{fmtUsdt(stats.availableBalance)} USDT</div>
          </div>
          <div className="bg-ex-card2 rounded-xl p-3">
            <div className="text-xs text-gray-500 mb-1">Pending</div>
            <div className="font-bold text-sm text-ex-yellow">{fmtUsdt(stats.pendingBalance)} USDT</div>
          </div>
          <div className="bg-ex-card2 rounded-xl p-3">
            <div className="text-xs text-gray-500 mb-1">Referred Users</div>
            <div className="font-bold text-sm flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />{referredUsers.length}
            </div>
          </div>
        </div>
      )}

      {/* Referred users list */}
      {referredUsers.length > 0 && (
        <div>
          <div className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-3">Your Referrals</div>
          <div className="space-y-2">
            {referredUsers.map(u => (
              <div key={u.id} className="flex items-center justify-between bg-ex-card2 rounded-xl px-4 py-3">
                <div>
                  <div className="font-semibold text-sm">{u.namePreview}</div>
                  <div className="text-xs text-gray-500">
                    {u.staked ? `Staked ${fmtUsdt(u.stakeAmount ?? 0)} USDT` : "Not yet staked"}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-ex-green">+{fmtUsdt(u.commissionEarned)} USDT</div>
                  <div className="text-xs text-gray-500">commission</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Stake Modal ───────────────────────────────────────────────────────────────
function StakeModal({ plan, onConfirm, onClose, loading }: {
  plan: Plan;
  onConfirm: (amount: number) => void;
  onClose: () => void;
  loading: boolean;
}) {
  const { walletBalances } = useStore();
  const available = walletBalances.USDT?.available ?? 0;
  const [amount, setAmount] = useState(String(plan.minStake));
  const num = Number(amount);
  const valid = !isNaN(num) && num >= plan.minStake && num <= available;
  const daily = valid ? dailyEarning(num, plan.apy) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.6)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-ex-card border border-ex-border rounded-2xl p-6 w-full max-w-md">
        <h2 className="font-black text-xl mb-1">Stake USDT</h2>
        <p className="text-gray-400 text-sm mb-5">{plan.name} · {(plan.apy * 100).toFixed(0)}% APY</p>

        <div className="mb-4">
          <div className="flex justify-between text-xs text-gray-400 mb-1.5">
            <span>Amount (USDT)</span>
            <span>Available: {fmtUsdt(available)}</span>
          </div>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            min={plan.minStake}
            className="w-full bg-ex-card2 border border-ex-border rounded-xl px-4 py-3 text-white font-mono text-sm focus:outline-none focus:border-ex-yellow/50"
            placeholder={`Min ${plan.minStake} USDT`}
          />
          <div className="flex gap-2 mt-2">
            {[25, 50, 100].map(pct => (
              <button key={pct} onClick={() => setAmount(String(Math.floor(available * pct / 100)))}
                className="text-xs px-2 py-1 bg-ex-card2 border border-ex-border rounded-lg hover:border-ex-yellow/40 transition-colors">
                {pct}%
              </button>
            ))}
            <button onClick={() => setAmount(String(Math.floor(available)))}
              className="text-xs px-2 py-1 bg-ex-card2 border border-ex-border rounded-lg hover:border-ex-yellow/40 transition-colors">
              MAX
            </button>
          </div>
        </div>

        {valid && (
          <div className="bg-ex-card2 rounded-xl p-4 mb-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">Daily Earning</span>
              <span className="font-bold text-ex-green">+{fmtUsdt(daily)} USDT</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Monthly (est.)</span>
              <span className="font-bold text-ex-green">+{fmtUsdt(daily * 30)} USDT</span>
            </div>
            {plan.lockDays && (
              <div className="flex justify-between">
                <span className="text-gray-400">Lock Until</span>
                <span className="font-bold">
                  {new Date(Date.now() + plan.lockDays * 86_400_000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                </span>
              </div>
            )}
          </div>
        )}

        {!valid && num > 0 && (
          <div className="flex items-center gap-2 text-xs text-ex-red bg-ex-red/5 border border-ex-red/20 rounded-xl px-3 py-2 mb-4">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {num < plan.minStake ? `Minimum is ${plan.minStake} USDT` : "Insufficient balance"}
          </div>
        )}

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 border border-ex-border text-gray-400 font-bold rounded-xl hover:bg-ex-card2 transition-colors">
            Cancel
          </button>
          <button
            onClick={() => onConfirm(num)}
            disabled={!valid || loading}
            className="flex-1 py-3 bg-ex-yellow text-black font-black rounded-xl disabled:opacity-50 hover:bg-ex-yellow/90 transition-colors flex items-center justify-center gap-2">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Confirm Stake
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function EarnPage() {
  const { demoUser, hydrate } = useStore();

  const [plans,     setPlans]     = useState<Plan[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [refCode,   setRefCode]   = useState("");
  const [refStats,  setRefStats]  = useState<RefStats | null>(null);
  const [refUsers,  setRefUsers]  = useState<RefUser[]>([]);

  const [loading,       setLoading]       = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [stakeModal,    setStakeModal]    = useState<Plan | null>(null);
  const [stakeLoading,  setStakeLoading]  = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, rRes] = await Promise.all([
        fetch("/api/staking"),
        fetch("/api/referral/my-stats"),
      ]);
      if (sRes.ok) {
        const d = await sRes.json();
        setPlans(d.plans ?? []);
        setPositions(d.positions ?? []);
        setRefCode(d.refCode ?? "");
      }
      if (rRes.ok) {
        const d = await rRes.json();
        setRefStats(d.marketer ?? null);
        setRefUsers(d.referredUsers ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleStake = async (amount: number) => {
    if (!stakeModal) return;
    setStakeLoading(true);
    try {
      const res  = await fetch("/api/staking", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: stakeModal.id, amount }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? "Stake failed"); return; }
      toast.success(`Successfully staked ${amount} USDT!`);
      setStakeModal(null);
      await Promise.all([fetchData(), hydrate()]);
    } catch { toast.error("Network error"); }
    finally { setStakeLoading(false); }
  };

  const handlePositionAction = async (posId: string, action: "claim" | "restake" | "unstake") => {
    setActionLoading(posId + action);
    try {
      const res  = await fetch(`/api/staking/${posId}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? "Action failed"); return; }
      toast.success(data.message ?? "Done!");
      await Promise.all([fetchData(), hydrate()]);
    } catch { toast.error("Network error"); }
    finally { setActionLoading(null); }
  };

  const kycApproved = demoUser.kycStatus === "approved";
  const activePositions   = positions.filter(p => p.status === "active");
  const inactivePositions = positions.filter(p => p.status !== "active");

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-ex-yellow" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black flex items-center gap-2">
          <TrendingUp className="w-6 h-6 text-ex-yellow" /> Earn
        </h1>
        <p className="text-gray-400 text-sm mt-1">Stake USDT and earn daily rewards</p>
      </div>

      {/* KYC warning */}
      {!kycApproved && (
        <div className="flex items-center gap-3 bg-ex-yellow/5 border border-ex-yellow/25 rounded-xl px-4 py-3 mb-6">
          <AlertCircle className="w-5 h-5 text-ex-yellow shrink-0" />
          <div>
            <p className="text-sm font-semibold text-ex-yellow">KYC Required</p>
            <p className="text-xs text-gray-500">Complete KYC verification to start staking</p>
          </div>
          <a href="/kyc" className="ml-auto shrink-0">
            <ChevronRight className="w-5 h-5 text-ex-yellow" />
          </a>
        </div>
      )}

      {/* Active positions */}
      {activePositions.length > 0 && (
        <section className="mb-8">
          <h2 className="font-bold text-sm text-gray-400 uppercase tracking-wide mb-3">Your Active Positions</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {activePositions.map(pos => (
              <PositionCard
                key={pos.id}
                pos={pos}
                onAction={handlePositionAction}
                loading={actionLoading?.startsWith(pos.id) ?? false}
              />
            ))}
          </div>
        </section>
      )}

      {/* Available plans */}
      {plans.length > 0 && (
        <section className="mb-8">
          <h2 className="font-bold text-sm text-gray-400 uppercase tracking-wide mb-3">Available Plans</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {plans.map(plan => (
              <PlanCard key={plan.id} plan={plan} onStake={p => {
                if (!kycApproved) { toast.error("Complete KYC first"); return; }
                setStakeModal(p);
              }} />
            ))}
          </div>
        </section>
      )}

      {plans.length === 0 && activePositions.length === 0 && (
        <div className="text-center py-16 text-gray-500">
          <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">No staking plans available yet</p>
          <p className="text-sm mt-1">Check back soon</p>
        </div>
      )}

      {/* Referral section */}
      {refCode && (
        <ReferralSection
          refCode={refCode}
          stats={refStats}
          referredUsers={refUsers}
        />
      )}

      {/* Past positions */}
      {inactivePositions.length > 0 && (
        <section className="mt-8">
          <h2 className="font-bold text-sm text-gray-400 uppercase tracking-wide mb-3">Past Positions</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {inactivePositions.map(pos => (
              <PositionCard key={pos.id} pos={pos} onAction={handlePositionAction} loading={false} />
            ))}
          </div>
        </section>
      )}

      {/* Stake modal */}
      {stakeModal && (
        <StakeModal
          plan={stakeModal}
          onConfirm={handleStake}
          onClose={() => setStakeModal(null)}
          loading={stakeLoading}
        />
      )}
    </div>
  );
}
