"use client";
import React, { useState, useEffect, useCallback } from "react";
import { useStaking } from "@/hooks/useStaking";
import {
  TrendingUp, Lock, Zap, ChevronRight, RefreshCw, Wallet,
  Gift, ArrowUpRight, Info, CheckCircle,
  Plus, Loader2, AlertCircle, Clock, Eye,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { useTranslations } from "next-intl";

// ── Coin icons map ────────────────────────────────────────────────────────────
const DEFAULT_COIN_IMG: Record<string, string> = {
  USDT: "https://assets.coingecko.com/coins/images/325/large/Tether.png",
  BTC:  "https://assets.coingecko.com/coins/images/1/large/bitcoin.png",
  ETH:  "https://assets.coingecko.com/coins/images/279/large/ethereum.png",
  BNB:  "https://assets.coingecko.com/coins/images/825/large/bnb-icon2_2x.png",
  SOL:  "https://assets.coingecko.com/coins/images/4128/large/solana.png",
};

const CoinImgCtx = React.createContext<Record<string, string>>(DEFAULT_COIN_IMG);

function CoinIcon({ symbol }: { symbol: string }) {
  const coinImg = React.useContext(CoinImgCtx);
  return (
    <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-ex-card2 border border-ex-border overflow-hidden shrink-0">
      {coinImg[symbol]
        ? <img src={coinImg[symbol]} alt={symbol} className="w-5 h-5 object-contain" />
        : <span className="text-[9px] font-bold text-gray-300">{symbol.slice(0, 4)}</span>}
    </div>
  );
}

function CoinPair({ stake, earn }: { stake: string; earn: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <CoinIcon symbol={stake} />
      <svg width="16" height="10" viewBox="0 0 16 10" fill="none" className="shrink-0 opacity-50">
        <path d="M1 5h12M9 1l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <CoinIcon symbol={earn} />
    </div>
  );
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface Plan {
  id: string;
  name: string;
  type: "fixed" | "flexible";
  apy: number;
  minStake: number;
  lockDays: number | null;
  status: "active" | "paused";
  stakeCoin: string;
  earnCoin: string;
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


// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtUsdt(n: number) {
  const v = Math.floor(n * 1e6) / 1e6;
  return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function dailyEarning(amount: number, apy: number) {
  return (amount * apy) / 365;
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function PlanInfoPopup({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const t      = useTranslations("earn");
  const daily   = dailyEarning(1000, plan.apy);
  const monthly = daily * 30;
  const yearly  = 1000 * plan.apy;
  const lockYrs = plan.lockDays ? Math.round(plan.lockDays / 365) : 0;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.65)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-ex-card border border-ex-border rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-ex-blue" />
            <h2 className="font-black text-lg">{t("plan_details_title")}</h2>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors text-xl leading-none">×</button>
        </div>

        <div className="space-y-4">
          {/* Plan info */}
          <div className="bg-ex-card2 border border-ex-border rounded-xl p-4">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-2 font-semibold">{t("plan_info_section")}</div>
            <ul className="space-y-1.5 text-sm text-gray-300">
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("plan_name_label")} <span className="font-semibold text-white ml-auto">{plan.name}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("plan_type_label")} <span className="font-semibold text-white ml-auto">{plan.type === "fixed" ? t("plan_type_fixed") : t("plan_type_flexible")}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("plan_apy_label")} <span className="font-black text-ex-yellow ml-auto">{(plan.apy * 100).toFixed(0)}%</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("plan_min_stake_label")} <span className="font-semibold text-white ml-auto">{plan.minStake} {plan.stakeCoin}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("plan_earn_coin_label")} <span className="font-semibold text-white ml-auto">{plan.earnCoin}</span></li>
              {plan.lockDays
                ? <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("plan_lock_label")} <span className="font-semibold text-white ml-auto">{plan.lockDays > 365 ? t("plan_lock_years", { n: lockYrs }) : t("plan_lock_year", { n: lockYrs })}</span></li>
                : <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("plan_lock_label")} <span className="font-semibold text-ex-green ml-auto">{t("plan_lock_none")}</span></li>}
            </ul>
          </div>

          {/* Earning breakdown per 1000 */}
          <div className="bg-ex-card2 border border-ex-border rounded-xl p-4">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-2 font-semibold">{t("earning_breakdown_title")} <span className="normal-case font-normal">{t("per_1000_suffix", { coin: plan.stakeCoin })}</span></div>
            <ul className="space-y-1.5 text-sm text-gray-300">
              <li className="flex items-start gap-2"><span className="text-ex-green mt-0.5">•</span> {t("daily_label")} <span className="font-bold text-ex-green ml-auto">+{fmtUsdt(daily)} {plan.earnCoin}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-green mt-0.5">•</span> {t("monthly_est_label")} <span className="font-bold text-ex-green ml-auto">+{fmtUsdt(monthly)} {plan.earnCoin}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-green mt-0.5">•</span> {t("yearly_est_label")} <span className="font-bold text-ex-green ml-auto">+{fmtUsdt(yearly)} {plan.earnCoin}</span></li>
            </ul>
          </div>

          {/* How it works */}
          <div className="bg-ex-card2 border border-ex-border rounded-xl p-4">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-2 font-semibold">{t("how_it_works_title")}</div>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> {t("how_bullet_auto")}</li>
              <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> <strong className="text-white">{t("how_send_wallet_title")}</strong>: {t("how_send_wallet_desc", { coin: plan.earnCoin })}</li>
              <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> <strong className="text-white">{t("how_restake_title")}</strong>: {t("how_restake_desc")}</li>
              {plan.type === "fixed"
                ? <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> <strong className="text-white">{t("plan_type_fixed")}</strong>: {t("how_fixed_note")}</li>
                : <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> <strong className="text-white">{t("plan_type_flexible")}</strong>: {t("how_flexible_note")}</li>}
            </ul>
          </div>

          {/* Referral */}
          <div className="bg-ex-yellow/5 border border-ex-yellow/15 rounded-xl p-4">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-2 font-semibold">{t("referral_section_title")}</div>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("ref_bullet_a")}</li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("ref_bullet_b")}</li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("ref_bullet_c")}</li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("ref_bullet_d")}</li>
            </ul>
          </div>
        </div>

        <button onClick={onClose}
          className="w-full mt-5 py-3 border border-ex-border text-gray-400 font-bold rounded-xl hover:bg-ex-card2 transition-colors">
          {t("close_btn")}
        </button>
      </div>
    </div>
  );
}

function PlanCard({ plan, onStake }: { plan: Plan; onStake: (plan: Plan) => void }) {
  const t     = useTranslations("earn");
  const daily = dailyEarning(1000, plan.apy);
  const [showInfo, setShowInfo] = useState(false);
  const lockYrs = plan.lockDays ? Math.round(plan.lockDays / 365) : 0;
  return (
    <div className="bg-ex-card border border-ex-border rounded-2xl p-5 flex flex-col gap-4">
      {showInfo && <PlanInfoPopup plan={plan} onClose={() => setShowInfo(false)} />}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {plan.type === "fixed"
              ? <Lock className="w-4 h-4 text-ex-yellow" />
              : <Zap className="w-4 h-4 text-ex-green" />}
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {plan.type === "fixed" ? t("fixed_deposit_label") : t("flexible_staking_label")}
            </span>
            <button onClick={() => setShowInfo(true)}
              className="ml-1 w-5 h-5 rounded-full bg-ex-blue/10 border border-ex-blue/25 flex items-center justify-center hover:bg-ex-blue/20 transition-colors"
              title={t("plan_details_title")}>
              <Info className="w-3 h-3 text-ex-blue" />
            </button>
          </div>
          <h3 className="font-black text-lg text-white">{plan.name}</h3>
        </div>
        <div className="text-right">
          <div className="text-2xl font-black text-ex-yellow">{(plan.apy * 100).toFixed(0)}%</div>
          <div className="text-xs text-gray-500">{t("apy_label")}</div>
        </div>
      </div>

      <CoinPair stake={plan.stakeCoin} earn={plan.earnCoin} />

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-ex-card2 rounded-xl p-3">
          <div className="text-xs text-gray-500 mb-1">{t("min_stake_label")}</div>
          <div className="font-bold text-sm">{plan.minStake} {plan.stakeCoin}</div>
        </div>
        <div className="bg-ex-card2 rounded-xl p-3">
          <div className="text-xs text-gray-500 mb-1">{t("daily_per_1000_label", { coin: plan.stakeCoin })}</div>
          <div className="font-bold text-sm text-ex-green">+{fmtUsdt(daily)} {plan.earnCoin}</div>
        </div>
        <div className="bg-ex-card2 rounded-xl p-3 col-span-2">
          <div className="text-xs text-gray-500 mb-1">{t("lock_period_label")}</div>
          <div className="font-bold text-sm">
            {plan.lockDays
              ? t("lock_years_locked", { n: lockYrs, s: plan.lockDays > 365 ? "s" : "" })
              : t("lock_no_lock_label")}
          </div>
        </div>
      </div>

      <button
        onClick={() => onStake(plan)}
        className="w-full py-3 bg-ex-yellow text-black font-black rounded-xl hover:bg-ex-yellow/90 transition-colors flex items-center justify-center gap-2">
        <Eye className="w-4 h-4" />
        {t("preview_btn")}
      </button>
    </div>
  );
}

function PositionInfoPopup({ pos, onClose }: { pos: Position; onClose: () => void }) {
  const t    = useTranslations("earn");
  const plan = pos.plan;
  const apy  = (plan?.apy ?? 0) * 100;
  const daily = plan ? dailyEarning(pos.amount, plan.apy) : 0;
  const monthly = daily * 30;
  const yearly = pos.amount * (plan?.apy ?? 0);
  const unlockDate = pos.unlockAt ? new Date(pos.unlockAt) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.65)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-ex-card border border-ex-border rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-ex-blue" />
            <h2 className="font-black text-lg">{t("position_details_title")}</h2>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors text-xl leading-none">×</button>
        </div>

        <div className="space-y-4">
          {/* Plan info */}
          <div className="bg-ex-card2 border border-ex-border rounded-xl p-4">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-2 font-semibold">{t("plan_info_section")}</div>
            <ul className="space-y-1.5 text-sm text-gray-300">
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("pos_plan_label")} <span className="font-semibold text-white ml-auto">{plan?.name ?? "-"}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("plan_type_label")} <span className="font-semibold text-white ml-auto">{plan?.type === "fixed" ? t("plan_type_fixed") : t("plan_type_flexible")}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("plan_apy_label")} <span className="font-black text-ex-yellow ml-auto">{apy.toFixed(0)}%</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("pos_principal_label")} <span className="font-semibold text-white ml-auto">{fmtUsdt(pos.amount)} {plan?.stakeCoin ?? "USDT"}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("pos_staked_on")} <span className="font-semibold text-white ml-auto">{fmtDate(pos.stakedAt)}</span></li>
              {unlockDate && <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("pos_unlocks_label")} <span className="font-semibold text-white ml-auto">{fmtDate(unlockDate.toISOString())}</span></li>}
            </ul>
          </div>

          {/* Earnings breakdown */}
          <div className="bg-ex-card2 border border-ex-border rounded-xl p-4">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-2 font-semibold">{t("earning_breakdown_title")}</div>
            <ul className="space-y-1.5 text-sm text-gray-300">
              <li className="flex items-start gap-2"><span className="text-ex-green mt-0.5">•</span> {t("pos_daily_label")} <span className="font-bold text-ex-green ml-auto">+{fmtUsdt(daily)} {plan?.earnCoin ?? "USDT"}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-green mt-0.5">•</span> {t("pos_monthly_label")} <span className="font-bold text-ex-green ml-auto">+{fmtUsdt(monthly)} {plan?.earnCoin ?? "USDT"}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-green mt-0.5">•</span> {t("pos_yearly_label")} <span className="font-bold text-ex-green ml-auto">+{fmtUsdt(yearly)} {plan?.earnCoin ?? "USDT"}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-green mt-0.5">•</span> {t("pos_pending_label")} <span className="font-bold text-ex-green ml-auto">+{fmtUsdt(pos.pendingEarnings)} {plan?.earnCoin ?? "USDT"}</span></li>
              <li className="flex items-start gap-2"><span className="text-ex-green mt-0.5">•</span> {t("pos_total_earned_label")} <span className="font-bold text-white ml-auto">{fmtUsdt(pos.totalEarned)} {plan?.earnCoin ?? "USDT"}</span></li>
            </ul>
          </div>

          {/* How it works */}
          <div className="bg-ex-card2 border border-ex-border rounded-xl p-4">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-2 font-semibold">{t("how_it_works_title")}</div>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> {t("how_bullet_auto")}</li>
              <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> <strong className="text-white">{t("how_send_wallet_title")}</strong>: {t("how_send_wallet_desc_pos")}</li>
              <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> <strong className="text-white">{t("how_restake_title")}</strong>: {t("how_restake_desc_pos")}</li>
              {plan?.type === "fixed"
                ? <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> {t("how_fixed_note_pos")}</li>
                : <li className="flex items-start gap-2"><span className="text-ex-blue mt-0.5">•</span> {t("how_flexible_note_pos")}</li>}
            </ul>
          </div>

          {/* Referral info */}
          <div className="bg-ex-yellow/5 border border-ex-yellow/15 rounded-xl p-4">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-2 font-semibold">{t("referral_section_title")}</div>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("ref_bullet_a_pos")}</li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("ref_bullet_b_pos")}</li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("ref_bullet_c_pos")}</li>
              <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5">•</span> {t("ref_bullet_d_pos")}</li>
            </ul>
          </div>
        </div>

        <button onClick={onClose}
          className="w-full mt-5 py-3 border border-ex-border text-gray-400 font-bold rounded-xl hover:bg-ex-card2 transition-colors">
          {t("close_btn")}
        </button>
      </div>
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
  const t    = useTranslations("earn");
  const plan = pos.plan;
  const isFixed = plan?.type === "fixed";
  const unlockDate = pos.unlockAt ? new Date(pos.unlockAt) : null;
  const isUnlocked = !isFixed || (unlockDate !== null && unlockDate <= new Date());
  const canUnstake = pos.status === "active" && isUnlocked;
  const hasPending = pos.pendingEarnings > 0.000001;
  const dailyAmt = plan ? dailyEarning(pos.amount, plan.apy) : 0;
  const [showInfo, setShowInfo] = useState(false);

  return (
    <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
      {showInfo && <PositionInfoPopup pos={pos} onClose={() => setShowInfo(false)} />}
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {isFixed
              ? <Lock className="w-4 h-4 text-ex-yellow" />
              : <Zap className="w-4 h-4 text-ex-green" />}
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {plan?.name ?? (isFixed ? t("fixed_deposit_label") : t("plan_type_flexible"))}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${pos.status === "active" ? "bg-ex-green/10 text-ex-green" : "bg-gray-500/10 text-gray-400"}`}>
              {pos.status === "active" ? t("status_active") : t("status_unstaked")}
            </span>
            <button onClick={() => setShowInfo(true)}
              className="ml-1 w-5 h-5 rounded-full bg-ex-blue/10 border border-ex-blue/25 flex items-center justify-center hover:bg-ex-blue/20 transition-colors"
              title={t("position_details_title")}>
              <Info className="w-3 h-3 text-ex-blue" />
            </button>
          </div>
          <div className="text-2xl font-black">{fmtUsdt(pos.amount)} <span className="text-sm text-gray-400 font-normal">{plan?.stakeCoin ?? "USDT"}</span></div>
          <div className="text-xs text-gray-500 mt-0.5">{t("pos_principal_staked", { date: fmtDate(pos.stakedAt) })}</div>
        </div>
        <div className="text-right">
          <div className="text-sm font-bold text-ex-yellow">{((plan?.apy ?? 0) * 100).toFixed(0)}% {t("apy_label")}</div>
          <div className="text-xs text-gray-500">~{fmtUsdt(dailyAmt)} {plan?.earnCoin ?? "USDT"}/day</div>
        </div>
      </div>

      {/* Lock info */}
      {isFixed && unlockDate && (
        unlockDate <= new Date()
          ? <div className="flex items-center gap-2 text-xs text-ex-green/90 bg-ex-green/5 border border-ex-green/20 rounded-xl px-3 py-2 mb-4">
              <CheckCircle className="w-3.5 h-3.5 shrink-0" />
              {t("lock_ended_msg")}
            </div>
          : <div className="flex items-center gap-2 text-xs text-ex-yellow/80 bg-ex-yellow/5 border border-ex-yellow/15 rounded-xl px-3 py-2 mb-4">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              {t("unlocks_on_msg", { date: fmtDate(unlockDate.toISOString()) })}
            </div>
      )}

      {/* Daily Earning box */}
      {pos.status === "active" && (
        <div className="bg-ex-card2 border border-ex-border rounded-xl p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs text-gray-400 font-semibold uppercase tracking-wide">{t("daily_earning_section")}</div>
            <div className="text-xs text-gray-500">{t("total_earned_display", { amount: fmtUsdt(pos.totalEarned), coin: plan?.earnCoin ?? "USDT" })}</div>
          </div>
          <div className="text-3xl font-black text-ex-green mb-1">
            +{fmtUsdt(pos.pendingEarnings)} <span className="text-sm font-normal text-gray-400">{plan?.earnCoin ?? "USDT"}</span>
          </div>
          <div className="text-xs text-gray-500 mb-4">
            ~+{fmtUsdt(dailyAmt)} {plan?.earnCoin ?? "USDT"} / day
          </div>
          {hasPending ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => onAction(pos.id, "claim")}
                disabled={loading}
                className="flex items-center justify-center gap-2 py-2.5 bg-ex-green/10 hover:bg-ex-green/20 border border-ex-green/30 text-ex-green font-bold text-sm rounded-xl transition-colors disabled:opacity-50">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
                {t("send_to_wallet_btn")}
              </button>
              <button
                onClick={() => onAction(pos.id, "restake")}
                disabled={loading}
                className="flex items-center justify-center gap-2 py-2.5 bg-ex-yellow/10 hover:bg-ex-yellow/20 border border-ex-yellow/30 text-ex-yellow font-bold text-sm rounded-xl transition-colors disabled:opacity-50">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                {t("restake_btn")}
              </button>
            </div>
          ) : (
            <p className="text-xs text-gray-500 text-center">{t("earnings_daily_note")}</p>
          )}
        </div>
      )}

      {/* Unstake */}
      {canUnstake && (
        <button
          onClick={() => onAction(pos.id, "unstake")}
          disabled={loading}
          className="w-full py-2.5 border border-ex-red/30 text-ex-red hover:bg-ex-red/5 font-semibold text-sm rounded-xl transition-colors disabled:opacity-50">
          {t("unstake_btn")}
        </button>
      )}

      {pos.status === "unstaked" && (
        <div className="text-center text-xs text-gray-500 py-2">{t("position_closed_msg", { coin: plan?.stakeCoin ?? "USDT" })}</div>
      )}
    </div>
  );
}

// ── 2FA Modal ─────────────────────────────────────────────────────────────────
function TwoFAModal({
  totpEnabled, onVerified, onClose, action, amount, coin,
}: {
  totpEnabled: boolean;
  onVerified: (code: string) => void;
  onClose: () => void;
  action: "stake" | "unstake";
  amount: number;
  coin: string;
}) {
  const [code,    setCode]    = useState("");
  const [sending, setSending] = useState(false);
  const [sent,    setSent]    = useState(false);
  const [error,   setError]   = useState("");
  const [resendIn, setResendIn] = useState(0);

  const t = useTranslations("earn");

  const requestOtp = useCallback(async () => {
    setSending(true); setError("");
    try {
      const r = await fetch("/api/staking/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, amount, coin }),
      });
      const d = await r.json();
      if (!r.ok) { setError(d.error ?? t("failed_otp_error")); return; }
      setSent(true);
      setResendIn(30);
    } catch { setError(t("network_error_toast")); }
    finally { setSending(false); }
  }, [action, amount, coin, t]);

  // Auto-send on mount if email OTP
  useEffect(() => {
    if (!totpEnabled) requestOtp();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resend countdown
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn(r => r - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const handleSubmit = () => {
    if (!/^\d{6}$/.test(code)) { setError(t("invalid_code_error")); return; }
    onVerified(code);
  };

  const isStake = action === "stake";

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.75)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-ex-card border border-ex-border rounded-2xl p-6 w-full max-w-sm">
        <div className="text-center mb-5">
          <div className="w-12 h-12 rounded-full bg-ex-yellow/10 border border-ex-yellow/30 flex items-center justify-center mx-auto mb-3">
            {totpEnabled
              ? <svg className="w-6 h-6 text-ex-yellow" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12" y2="18"/></svg>
              : <svg className="w-6 h-6 text-ex-yellow" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 7L2 7"/></svg>
            }
          </div>
          <h3 className="font-black text-lg">{t("verification_title")}</h3>
          <p className="text-sm text-gray-400 mt-1">
            {totpEnabled
              ? t("totp_desc")
              : sent
                ? t("email_sent_desc")
                : t("email_sending_desc")}
          </p>
        </div>

        <div className="mb-1 text-xs text-gray-500 text-center font-semibold uppercase tracking-wide">
          {isStake ? t("staking_action_label", { amount, coin }) : t("unstaking_action_label", { amount, coin })}
        </div>

        {error && (
          <div className="flex items-center gap-2 text-xs text-ex-red bg-ex-red/5 border border-ex-red/20 rounded-xl px-3 py-2 mb-3 mt-3">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {error}
          </div>
        )}

        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="000000"
          autoComplete="one-time-code"
          value={code}
          onChange={e => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }}
          onKeyDown={e => { if (e.key === "Enter") handleSubmit(); }}
          className="w-full text-center text-2xl font-mono tracking-[0.4em] bg-ex-card2 border border-ex-border rounded-xl px-4 py-4 text-white focus:outline-none focus:border-ex-yellow/50 mt-4 mb-4"
          autoFocus
        />

        {!totpEnabled && (
          <div className="text-center mb-4">
            <button
              disabled={resendIn > 0 || sending}
              onClick={() => { setCode(""); requestOtp(); }}
              className="text-xs text-ex-yellow hover:text-ex-yellow/80 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors">
              {resendIn > 0 ? t("resend_in_label", { secs: resendIn }) : sending ? t("sending_label") : t("resend_code_label")}
            </button>
          </div>
        )}

        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-3 border border-ex-border text-gray-400 font-bold rounded-xl hover:bg-ex-card2 transition-colors text-sm">
            {t("cancel_btn")}
          </button>
          <button
            onClick={handleSubmit}
            disabled={code.length !== 6 || (!totpEnabled && !sent)}
            className="flex-1 py-3 bg-ex-yellow text-black font-black rounded-xl disabled:opacity-50 hover:bg-ex-yellow/90 transition-colors text-sm">
            {t("confirm_btn")}
          </button>
        </div>
      </div>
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
  const t = useTranslations("earn");
  const { walletBalances } = useStore();
  const stakeCoin = plan.stakeCoin ?? "USDT";
  const earnCoin  = plan.earnCoin  ?? "USDT";
  const available = (walletBalances as any)[stakeCoin]?.available ?? 0;
  const [amount, setAmount] = useState(String(plan.minStake));
  const num = Number(amount);
  const valid = !isNaN(num) && num >= plan.minStake && num <= available;
  const daily = valid ? dailyEarning(num, plan.apy) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.6)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-ex-card border border-ex-border rounded-2xl p-6 w-full max-w-md">
        <h2 className="font-black text-xl mb-1">{t("stake_title", { coin: stakeCoin })}</h2>
        <div className="flex items-center gap-3 mb-5">
          <span className="text-gray-400 text-sm">{plan.name} · {(plan.apy * 100).toFixed(0)}% {t("apy_label")}</span>
          <CoinPair stake={stakeCoin} earn={earnCoin} />
        </div>

        <div className="mb-4">
          <div className="flex justify-between text-xs text-gray-400 mb-1.5">
            <span>{t("amount_input_label", { coin: stakeCoin })}</span>
            <span>{t("available_input_label", { amount: fmtUsdt(available), coin: stakeCoin })}</span>
          </div>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            min={plan.minStake}
            className="w-full bg-ex-card2 border border-ex-border rounded-xl px-4 py-3 text-white font-mono text-sm focus:outline-none focus:border-ex-yellow/50"
            placeholder={`Min ${plan.minStake} ${stakeCoin}`}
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
              {t("max_btn")}
            </button>
          </div>
        </div>

        {valid && (
          <div className="bg-ex-card2 rounded-xl p-4 mb-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">{t("daily_earning_preview")}</span>
              <span className="font-bold text-ex-green">+{fmtUsdt(daily)} {earnCoin}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">{t("monthly_preview")}</span>
              <span className="font-bold text-ex-green">+{fmtUsdt(daily * 30)} {earnCoin}</span>
            </div>
            {plan.lockDays && (
              <div className="flex justify-between">
                <span className="text-gray-400">{t("lock_until_preview")}</span>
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
            {num < plan.minStake ? t("min_error_msg", { min: plan.minStake, coin: stakeCoin }) : t("insufficient_error_msg", { coin: stakeCoin })}
          </div>
        )}

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 border border-ex-border text-gray-400 font-bold rounded-xl hover:bg-ex-card2 transition-colors">
            {t("cancel_btn")}
          </button>
          <button
            onClick={() => onConfirm(num)}
            disabled={!valid || loading}
            className="flex-1 py-3 bg-ex-yellow text-black font-black rounded-xl disabled:opacity-50 hover:bg-ex-yellow/90 transition-colors flex items-center justify-center gap-2">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {t("confirm_btn")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function EarnPage() {
  const t = useTranslations("earn");
  const { demoUser, hydrate } = useStore();

  const { staking, stakingLoading: loading, mutateStaking } = useStaking();
  const plans     = staking?.plans     ?? [];
  const positions = staking?.positions ?? [];
  const refCode   = staking?.refCode   ?? "";

  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [stakeModal,    setStakeModal]    = useState<Plan | null>(null);
  const [stakeLoading,  setStakeLoading]  = useState(false);
  const [coinImgs,      setCoinImgs]      = useState<Record<string, string>>(DEFAULT_COIN_IMG);

  useEffect(() => {
    fetch("/api/coins").then(r => r.json()).then((coins: { symbol: string; imageUrl?: string }[]) => {
      if (!Array.isArray(coins)) return;
      const map: Record<string, string> = { ...DEFAULT_COIN_IMG };
      coins.forEach(c => { if (c.imageUrl) map[c.symbol] = c.imageUrl; });
      setCoinImgs(map);
    }).catch(() => {});
  }, []);
  // 2FA state
  const [twoFA, setTwoFA] = useState<{
    action: "stake" | "unstake";
    amount: number;
    coin: string;
    posId?: string;
  } | null>(null);


  // Called when StakeModal "Confirm" is pressed - open 2FA
  const handleStakeIntent = (amount: number) => {
    if (!stakeModal) return;
    setTwoFA({ action: "stake", amount, coin: stakeModal.stakeCoin ?? "USDT" });
  };

  // Called after 2FA verified for stake
  const handleStakeVerified = async (otp: string) => {
    if (!stakeModal || !twoFA) return;
    setStakeLoading(true);
    try {
      const res  = await fetch("/api/staking", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: stakeModal.id, amount: twoFA.amount, otp }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? t("stake_failed_toast")); return; }
      toast.success(t("stake_success_toast", { amount: twoFA.amount, coin: twoFA.coin }));
      setTwoFA(null);
      setStakeModal(null);
      await Promise.all([mutateStaking(), hydrate()]);
    } catch { toast.error(t("network_error_toast")); }
    finally { setStakeLoading(false); }
  };

  const handlePositionAction = async (posId: string, action: "claim" | "restake" | "unstake") => {
    // unstake requires 2FA - open modal first
    if (action === "unstake") {
      const pos = positions.find(p => p.id === posId);
      setTwoFA({
        action: "unstake",
        amount: pos?.amount ?? 0,
        coin: pos?.plan?.stakeCoin ?? "USDT",
        posId,
      });
      return;
    }
    setActionLoading(posId + action);
    try {
      const res  = await fetch(`/api/staking/${posId}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? t("action_failed_toast")); return; }
      toast.success(data.message ?? "Done!");
      await Promise.all([mutateStaking(), hydrate()]);
    } catch { toast.error(t("network_error_toast")); }
    finally { setActionLoading(null); }
  };

  // Called after 2FA verified for unstake
  const handleUnstakeVerified = async (otp: string) => {
    if (!twoFA?.posId) return;
    const posId = twoFA.posId;
    setActionLoading(posId + "unstake");
    try {
      const res  = await fetch(`/api/staking/${posId}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unstake", otp }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? t("action_failed_toast")); return; }
      toast.success(data.message ?? "Done!");
      setTwoFA(null);
      await Promise.all([mutateStaking(), hydrate()]);
    } catch { toast.error(t("network_error_toast")); }
    finally { setActionLoading(null); }
  };

  const kycApproved = demoUser.kycStatus === "approved";
  const activePositions   = positions.filter(p => p.status === "active");
  const inactivePositions = positions.filter(p => p.status !== "active");

  return (
    <CoinImgCtx.Provider value={coinImgs}>
    <div className="p-4 sm:p-6 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black flex items-center gap-2">
          <TrendingUp className="w-6 h-6 text-ex-yellow" /> {t("page_title")}
        </h1>
        <p className="text-gray-400 text-sm mt-1">{t("page_subtitle")}</p>
      </div>

      {/* KYC warning */}
      {!kycApproved && (
        <div className="flex items-center gap-3 bg-ex-yellow/5 border border-ex-yellow/25 rounded-xl px-4 py-3 mb-6">
          <AlertCircle className="w-5 h-5 text-ex-yellow shrink-0" />
          <div>
            <p className="text-sm font-semibold text-ex-yellow">{t("kyc_required_title")}</p>
            <p className="text-xs text-gray-500">{t("kyc_required_desc")}</p>
          </div>
          <a href="/kyc" className="ml-auto shrink-0">
            <ChevronRight className="w-5 h-5 text-ex-yellow" />
          </a>
        </div>
      )}

      {/* Active positions */}
      {activePositions.length > 0 && (
        <section className="mb-8">
          <h2 className="font-bold text-sm text-gray-400 uppercase tracking-wide mb-3">{t("active_positions_title")}</h2>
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

      {/* Available plans - skeletons while loading */}
      {loading ? (
        <section className="mb-8">
          <div className="h-3.5 w-28 skeleton mb-4" />
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2].map(i => (
              <div key={i} className="bg-ex-card border border-ex-border rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="h-4 w-20 skeleton" />
                  <div className="h-6 w-16 skeleton rounded-full" />
                </div>
                <div className="h-8 w-24 skeleton" />
                <div className="h-3 w-full skeleton" />
                <div className="h-3 w-3/4 skeleton" />
                <div className="h-10 w-full skeleton rounded-xl mt-2" />
              </div>
            ))}
          </div>
        </section>
      ) : plans.length > 0 ? (
        <section className="mb-8">
          <h2 className="font-bold text-sm text-gray-400 uppercase tracking-wide mb-3">{t("available_plans_title")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {plans.map(plan => (
              <PlanCard key={plan.id} plan={plan} onStake={p => {
                if (!kycApproved) { toast.error(t("kyc_first_toast")); return; }
                setStakeModal(p);
              }} />
            ))}
          </div>
        </section>
      ) : activePositions.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">{t("no_plans_title")}</p>
          <p className="text-sm mt-1">{t("no_plans_desc")}</p>
        </div>
      ) : null}

      {/* Referral teaser - full page at /referral */}
      {refCode && (
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5 mt-6 flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-ex-yellow/10 flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5 text-ex-yellow" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-white">{t("ref_teaser_title")}</p>
            <p className="text-sm text-gray-400 mt-0.5">
              {t("ref_teaser_desc")} <span className="font-mono font-bold text-ex-yellow">{refCode}</span>
            </p>
          </div>
          <a href="/referral"
            className="flex items-center gap-1.5 text-sm font-bold text-ex-yellow bg-ex-yellow/10 border border-ex-yellow/20 rounded-xl px-4 py-2.5 hover:bg-ex-yellow/15 transition-colors shrink-0">
            {t("ref_teaser_view_btn")} <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Past positions */}
      {inactivePositions.length > 0 && (
        <section className="mt-8">
          <h2 className="font-bold text-sm text-gray-400 uppercase tracking-wide mb-3">{t("past_positions_title")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {inactivePositions.map(pos => (
              <PositionCard key={pos.id} pos={pos} onAction={handlePositionAction} loading={false} />
            ))}
          </div>
        </section>
      )}

      {/* Stake modal */}
      {stakeModal && !twoFA && (
        <StakeModal
          plan={stakeModal}
          onConfirm={handleStakeIntent}
          onClose={() => setStakeModal(null)}
          loading={stakeLoading}
        />
      )}

      {/* 2FA modal - stake */}
      {twoFA?.action === "stake" && (
        <TwoFAModal
          totpEnabled={demoUser.totpEnabled}
          action="stake"
          amount={twoFA.amount}
          coin={twoFA.coin}
          onVerified={handleStakeVerified}
          onClose={() => setTwoFA(null)}
        />
      )}

      {/* 2FA modal - unstake */}
      {twoFA?.action === "unstake" && (
        <TwoFAModal
          totpEnabled={demoUser.totpEnabled}
          action="unstake"
          amount={twoFA.amount}
          coin={twoFA.coin}
          onVerified={handleUnstakeVerified}
          onClose={() => setTwoFA(null)}
        />
      )}
    </div>
    </CoinImgCtx.Provider>
  );
}
