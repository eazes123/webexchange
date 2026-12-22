"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import { useReferralStats } from "@/hooks/useReferralStats";
import { useStore } from "@/lib/store";
import {
  Users, Copy, CheckCircle, Gift, TrendingUp, Wallet,
  Info, Loader2, ArrowUpRight,
  Clock, Shield, Zap, X, KeyRound, ChevronDown, ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { fmtCoin, fmtUsd } from "@/lib/utils";

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ReferralPage() {
  const t = useTranslations("referral");
  const { referralStats, referralLoading, mutateReferral } = useReferralStats();
  const { demoUser } = useStore();
  const stats          = referralStats?.marketer    ?? null;
  const referredUsers  = referralStats?.referredUsers ?? [];
  const withdrawals    = referralStats?.withdrawals   ?? [];
  const earningHistory = referralStats?.earningHistory ?? [];

  // per-coin available balances: { USDT: 10.5, GRXT: 50, BTC: 0.001 }
  const coinAvailable: Record<string, number> = stats?.coinAvailableBalances ?? {};
  // coins with nonzero balance
  const availableCoins = Object.entries(coinAvailable).filter(([, v]) => v > 0);

  const [commissionRate, setCommissionRate] = useState<number | null>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const loading = referralLoading || !settingsLoaded;

  const [copied, setCopied] = useState(false);
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const [visibleDateCount, setVisibleDateCount] = useState(10);

  // amount -> namePreview lookup (each staker has a unique daily earning)
  const earningNameLookup = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of referredUsers) {
      if (u.dailyEarning > 0) map[u.dailyEarning.toFixed(6)] = u.namePreview;
    }
    return map;
  }, [referredUsers]);

  const earningsByDate = useMemo(() => {
    const map: Record<string, { date: string; total: number; asset: string; entries: typeof earningHistory }> = {};
    for (const e of earningHistory) {
      if (!map[e.date]) map[e.date] = { date: e.date, total: 0, asset: e.asset ?? "USDT", entries: [] };
      map[e.date].total = parseFloat((map[e.date].total + e.amount).toFixed(6));
      map[e.date].entries.push(e);
    }
    return Object.values(map).sort((a, b) => b.date.localeCompare(a.date));
  }, [earningHistory]);

  const toggleDate = (date: string) => {
    setExpandedDates(prev => {
      const next = new Set(prev);
      next.has(date) ? next.delete(date) : next.add(date);
      return next;
    });
  };

  // Auth modal state
  const [authModal, setAuthModal]       = useState<{ coin: string; amount: number } | null>(null);
  const [authCode,  setAuthCode]        = useState("");
  const [authLoading, setAuthLoading]   = useState(false);
  const [otpSent,   setOtpSent]         = useState(false);
  const [otpSending, setOtpSending]     = useState(false);
  const codeInputRef = useRef<HTMLInputElement>(null);

  const origin  = typeof window !== "undefined" ? window.location.origin : "";
  const refLink = stats ? `${origin}/register?ref=${stats.refCode}` : "";

  useEffect(() => {
    fetch("/api/referral/settings")
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.commissionRate) setCommissionRate(d.commissionRate); })
      .finally(() => setSettingsLoaded(true));
  }, []);

  const copy = () => {
    navigator.clipboard.writeText(refLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const openAuthModal = (coin: string, amount: number) => {
    setAuthModal({ coin, amount });
    setAuthCode("");
    setOtpSent(false);
    setTimeout(() => codeInputRef.current?.focus(), 100);
  };

  const closeAuthModal = () => {
    setAuthModal(null);
    setAuthCode("");
    setOtpSent(false);
  };

  const requestOtp = async () => {
    setOtpSending(true);
    try {
      const res = await fetch("/api/referral/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: authModal?.amount ?? 0, network: "INTERNAL" }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error ?? "Failed to send code"); return; }
      setOtpSent(true);
      toast.success("Code sent to your email");
    } catch { toast.error("Network error"); }
    finally { setOtpSending(false); }
  };

  const handleTransfer = async () => {
    if (!authModal) return;
    if (!/^\d{6}$/.test(authCode)) { toast.error("Enter a valid 6-digit code"); return; }
    if (!demoUser?.totpEnabled && !otpSent) { toast.error("Send the code to your email first"); return; }
    const { coin, amount } = authModal;
    setAuthLoading(true);
    try {
      const res = await fetch("/api/referral/transfer-to-wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coin, amount, otp: authCode }),
      });
      const d = await res.json();
      if (!res.ok) { toast.error(d.error ?? t("transfer_failed_toast")); return; }
      toast.success(`${fmtCoin(amount, coin)} ${coin} transferred to wallet!`);
      closeAuthModal();
      await mutateReferral();
    } catch { toast.error(t("network_error_toast")); }
    finally { setAuthLoading(false); }
  };

  const stakedCount  = referredUsers.filter(u => u.staked).length;
  const pendingCount = referredUsers.filter(u => !u.staked).length;

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto w-full space-y-6">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-black flex items-center gap-2">
          <Users className="w-6 h-6 text-ex-yellow" /> {t("page_title")}
        </h1>
        <p className="text-gray-400 text-sm mt-1">
          {t("subtitle_before")}<span className="font-bold text-ex-yellow">
            {loading ? <span className="inline-block h-4 w-8 skeleton" /> : commissionRate !== null ? `${commissionRate}%` : "…"}
          </span>{t("subtitle_after")}
        </p>
      </div>

      {/* Commission rate hero */}
      <div className="relative overflow-hidden rounded-2xl border border-ex-yellow/20 bg-ex-card p-6">
        <div className="absolute inset-0 bg-gradient-to-br from-ex-yellow/5 via-transparent to-transparent pointer-events-none" />
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-ex-yellow/8 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-6">
          <div className="flex-1">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">{t("commission_rate_label")}</div>
            <div className="text-5xl font-black text-ex-yellow">
              {loading ? <span className="inline-block h-12 w-20 skeleton" /> : commissionRate !== null ? `${commissionRate}%` : "-"}
            </div>
            <p className="text-sm text-gray-400 mt-2 max-w-sm">
              {t("commission_desc_before")}<strong className="text-white">{commissionRate}%</strong>{t("commission_desc_mid")}<span className="text-ex-green font-semibold">{t("commission_desc_credited")}</span>{t("commission_desc_after")}
            </p>
          </div>
          <div className="flex gap-3 md:flex-col shrink-0">
            <div className="text-center bg-ex-card2 border border-ex-border rounded-xl px-5 py-3">
              <div className="text-2xl font-black text-ex-green">
                {loading ? <span className="inline-block h-7 w-8 skeleton" /> : referredUsers.length}
              </div>
              <div className="text-xs text-gray-500">{t("total_referred_label")}</div>
            </div>
            <div className="text-center bg-ex-card2 border border-ex-border rounded-xl px-5 py-3">
              <div className="text-2xl font-black text-white">
                {loading ? <span className="inline-block h-7 w-8 skeleton" /> : stakedCount}
              </div>
              <div className="text-xs text-gray-500">{t("staked_label")}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Referral link */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Gift className="w-5 h-5 text-ex-yellow" />
          <h2 className="font-bold">{t("your_link_title")}</h2>
        </div>
        <div className="flex items-center gap-2 mb-3">
          <div className="flex-1 bg-ex-card2 border border-ex-border rounded-xl px-3 py-3 text-sm font-mono text-gray-300 truncate">
            {loading ? <span className="inline-block h-4 w-48 skeleton" /> : refLink || t("loading_link")}
          </div>
          <button onClick={copy}
            className="p-3 bg-ex-yellow/10 border border-ex-yellow/30 rounded-xl hover:bg-ex-yellow/20 transition-colors shrink-0">
            {copied ? <CheckCircle className="w-4 h-4 text-ex-green" /> : <Copy className="w-4 h-4 text-ex-yellow" />}
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500 bg-ex-card2 border border-ex-border rounded-xl px-3 py-2">
          <span className="text-ex-yellow font-semibold">{t("code_label")}</span>
          <span className="font-mono font-bold text-white">{stats?.refCode ?? "-"}</span>
        </div>
      </div>

      {/* Earnings stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {[
          { icon: TrendingUp,   color: "text-ex-green",  bg: "bg-ex-green/10",  label: t("total_earned_label"),    value: stats ? `$${fmtUsd(stats.totalEarned)}` : null },
          { icon: Wallet,       color: "text-ex-yellow", bg: "bg-ex-yellow/10", label: t("available_now_label"),   value: stats ? `$${fmtUsd(availableCoins.reduce((s,[,v]) => s + v, 0))}` : null },
          { icon: ArrowUpRight, color: "text-ex-blue",   bg: "bg-ex-blue/10",   label: t("transferred_out_label"), value: stats ? `$${fmtUsd(stats.totalWithdrawn)}` : null },
        ].map(({ icon: Icon, color, bg, label, value }) => (
          <div key={label} className="bg-ex-card border border-ex-border rounded-2xl p-4">
            <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center mb-3`}>
              <Icon className={`w-4 h-4 ${color}`} />
            </div>
            <div className={`text-lg font-black ${color}`}>
              {value === null ? <span className="inline-block h-5 w-20 skeleton" /> : value}
            </div>
            <div className="text-xs text-gray-500 mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* Per-coin balances + transfer to wallet */}
      {stats && (
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-1">
            <Wallet className="w-5 h-5 text-ex-green" />
            <h2 className="font-bold">{t("transfer_title")}</h2>
          </div>
          <p className="text-xs text-gray-500 mb-4">{t("transfer_desc")}</p>

          {availableCoins.length === 0 ? (
            <div className="text-center py-4 text-sm text-gray-500">
              {t("no_earnings_msg")}
            </div>
          ) : (
            <div className="space-y-3">
              {availableCoins.map(([coin, available]) => (
                <div key={coin}
                  className="flex items-center justify-between bg-ex-card2 border border-ex-border rounded-xl px-4 py-3">
                  <div>
                    <div className="text-xs text-gray-500 mb-0.5">Available</div>
                    <div className="text-base font-black text-ex-green">
                      {fmtCoin(available, coin)} <span className="text-sm font-bold">{coin}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => openAuthModal(coin, available)}
                    className="px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-opacity hover:opacity-80"
                    style={{ background: "var(--ex-green, #22c55e)", color: "#000" }}>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    {t("transfer_btn")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* How it works */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Info className="w-5 h-5 text-ex-blue" />
          <h2 className="font-bold">{t("how_it_works_title")}</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-4 mb-4">
          {[
            { step: "1", icon: Gift,   color: "text-ex-yellow", bg: "bg-ex-yellow/10", title: t("step1_title"), desc: t("step1_desc") },
            { step: "2", icon: Shield, color: "text-ex-blue",   bg: "bg-ex-blue/10",   title: t("step2_title"), desc: t("step2_desc") },
            { step: "3", icon: Zap,    color: "text-ex-green",  bg: "bg-ex-green/10",  title: t("step3_title", { rate: commissionRate ?? "…" }), desc: t("step3_desc", { rate: commissionRate ?? "…" }) },
          ].map(({ step, icon: Icon, color, bg, title, desc }) => (
            <div key={step} className="bg-ex-card2 border border-ex-border rounded-xl p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <div>
                  <div className="text-[10px] text-gray-500 uppercase tracking-wide">{t("step_label", { step })}</div>
                  <div className="font-bold text-sm text-white">{title}</div>
                </div>
              </div>
              <p className="text-sm text-gray-400">{desc}</p>
            </div>
          ))}
        </div>
        <div className="bg-ex-yellow/5 border border-ex-yellow/15 rounded-xl p-4">
          <ul className="space-y-2 text-sm text-gray-300">
            <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5 shrink-0">•</span> {t("bullet1")}</li>
            <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5 shrink-0">•</span> {t("bullet2")}</li>
            <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5 shrink-0">•</span> {t("bullet3")}</li>
            <li className="flex items-start gap-2"><span className="text-ex-yellow mt-0.5 shrink-0">•</span> {t("bullet4", { rate: commissionRate ?? "…" })}</li>
          </ul>
        </div>
      </div>

      {/* Referred users */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-ex-green" />
            <h2 className="font-bold">{t("referred_users_title")}</h2>
          </div>
          <div className="flex gap-2 text-xs">
            <span className="bg-ex-green/10 text-ex-green border border-ex-green/20 rounded-full px-2.5 py-1 font-semibold">{t("staking_badge", { count: stakedCount })}</span>
            {pendingCount > 0 && <span className="bg-gray-500/10 text-gray-400 border border-gray-500/15 rounded-full px-2.5 py-1 font-semibold">{t("not_staked_badge", { count: pendingCount })}</span>}
          </div>
        </div>

        {referredUsers.length === 0 ? (
          <div className="text-center py-10">
            <Users className="w-12 h-12 mx-auto mb-3 text-gray-700" />
            <p className="font-semibold text-gray-400">{t("no_referrals_title")}</p>
            <p className="text-sm text-gray-500 mt-1">{t("no_referrals_desc")}</p>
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
                    {t("joined_label", { date: fmtDate(u.joinedAt) })}
                    {u.staked && u.stakedAt ? <> · {t("staked_since", { amount: fmtCoin(u.stakeAmount ?? 0, "USDT"), date: fmtDate(u.stakedAt) })}</> : ` · ${t("not_yet_staked")}`}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  {u.staked ? (
                    <span className="text-xs font-bold text-ex-green bg-ex-green/10 border border-ex-green/20 rounded-full px-2.5 py-1">
                      {t("daily_earning_badge", { rate: commissionRate ?? u.commissionRate })}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-500 bg-gray-500/10 border border-gray-500/15 rounded-full px-2.5 py-1">{t("awaiting_stake")}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Daily earning history */}
      <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="w-4 h-4 text-ex-yellow" />
            <h2 className="font-bold text-sm">{t("daily_history_title")}</h2>
          </div>
          {earningsByDate.length > 0 && (
            <span className="text-[11px] text-gray-600 tabular-nums">{earningsByDate.length} days</span>
          )}
        </div>

        {earningsByDate.length === 0 ? (
          <div className="text-center py-10 px-5">
            <TrendingUp className="w-9 h-9 mx-auto mb-3 text-gray-700" />
            <p className="text-sm text-gray-500">{t("no_earnings_title")}</p>
            <p className="text-xs text-gray-600 mt-1">{t("no_earnings_desc")}</p>
          </div>
        ) : (
          <>
            <div className="space-y-0.5 px-2 pb-2">
              {earningsByDate.slice(0, visibleDateCount).map((group) => {
                const isOpen  = expandedDates.has(group.date);
                const coin    = group.asset;
                const d       = new Date(group.date + "T00:00:00Z");
                const weekday = d.toLocaleDateString("en-US", { weekday: "short" });
                const dayNum  = d.getUTCDate();
                const month   = d.toLocaleDateString("en-US", { month: "short" });
                const year    = d.getUTCFullYear();

                return (
                  <div key={group.date} className={`rounded-xl overflow-hidden transition-colors ${isOpen ? "bg-ex-yellow/[0.06]" : ""}`}>
                    {/* Date header */}
                    <button
                      onClick={() => toggleDate(group.date)}
                      className="w-full flex items-center justify-between px-3 py-3 hover:bg-white/[0.03] transition-colors group rounded-xl"
                    >
                      <div className="flex items-center gap-3">
                        {/* Date block - pure text, no box or border */}
                        <div className="w-9 text-center shrink-0">
                          <div className={`text-[9px] font-semibold uppercase tracking-widest ${isOpen ? "text-ex-yellow/60" : "text-gray-600"}`}>{weekday}</div>
                          <div className={`text-lg font-black leading-tight tabular-nums ${isOpen ? "text-ex-yellow" : "text-gray-300"}`}>{dayNum}</div>
                        </div>
                        <div className="text-left">
                          <div className="text-sm font-medium text-gray-200">{month} {year}</div>
                          <div className="text-[11px] text-gray-600 mt-0.5">{group.entries.length} earning{group.entries.length !== 1 ? "s" : ""}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-bold tabular-nums text-ex-green">+{fmtCoin(group.total, coin)} {coin}</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform shrink-0 ${isOpen ? "rotate-180 text-ex-yellow/60" : "text-gray-700 group-hover:text-gray-500"}`} />
                      </div>
                    </button>

                    {/* Expanded entries */}
                    {isOpen && (
                      <div className="pb-1.5">
                        {group.entries.map((e) => {
                          const name    = earningNameLookup[e.amount.toFixed(6)];
                          const initial = name ? name.slice(0, 1).toUpperCase() : "?";
                          const hue     = (initial.charCodeAt(0) * 53) % 360;
                          return (
                            <div key={e.id} className="flex items-center justify-between px-4 py-2 ml-12">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[9px] font-black text-white/80"
                                  style={{ background: `hsl(${hue} 35% 25%)` }}
                                >
                                  {initial}
                                </div>
                                <span className="text-xs text-gray-500">{name ?? "Referral earning"}</span>
                              </div>
                              <span className="text-xs font-semibold text-ex-green/80 tabular-nums">+{fmtCoin(e.amount, coin)} {coin}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {visibleDateCount < earningsByDate.length && (
              <div className="px-4 pb-4">
                <button
                  onClick={() => setVisibleDateCount(c => c + 10)}
                  className="w-full py-2.5 rounded-xl bg-white/[0.03] hover:bg-ex-yellow/[0.08] text-xs font-semibold text-gray-600 hover:text-ex-yellow/80 transition-all"
                >
                  Load {Math.min(10, earningsByDate.length - visibleDateCount)} more days
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Transfer history */}
      {withdrawals.length > 0 && (
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-5 h-5 text-gray-400" />
            <h2 className="font-bold">{t("transfer_history_title")}</h2>
          </div>
          <div className="space-y-2">
            {withdrawals.map(w => {
              const coin = w.coin ?? "USDT";
              return (
                <div key={w.id} className="flex items-center justify-between bg-ex-card2 border border-ex-border rounded-xl px-4 py-3">
                  <div>
                    <div className="font-bold text-sm">{fmtCoin(w.amount, coin)} {coin}</div>
                    <div className="text-xs text-gray-500">
                      {w.network === "INTERNAL" ? t("to_main_wallet") : `${w.network} · ${w.address.slice(0, 10)}…`}
                      {" · "}{fmtDate(w.requestedAt)}
                    </div>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                    w.status === "completed" ? "bg-ex-green/10 text-ex-green" :
                    w.status === "rejected"  ? "bg-ex-red/10 text-ex-red"    :
                    "bg-ex-yellow/10 text-ex-yellow"
                  }`}>
                    {w.status === "completed" && w.network === "INTERNAL" ? t("transferred_status") : w.status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Authenticator / OTP modal */}
      {authModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)" }}
          onClick={e => { if (e.target === e.currentTarget) closeAuthModal(); }}>
          <div className="w-full max-w-sm rounded-2xl border border-ex-border bg-ex-card p-6 space-y-5 shadow-2xl">

            {/* Header */}
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-8 h-8 rounded-xl bg-ex-green/10 border border-ex-green/20 flex items-center justify-center">
                    <Shield className="w-4 h-4 text-ex-green" />
                  </div>
                  <h3 className="font-black text-base">Confirm Transfer</h3>
                </div>
                <p className="text-xs text-gray-500 ml-10">
                  {fmtCoin(authModal.amount, authModal.coin)} {authModal.coin} → Main Wallet
                </p>
              </div>
              <button onClick={closeAuthModal}
                className="p-1.5 rounded-lg hover:bg-ex-card2 text-gray-500 hover:text-white transition-colors shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Method badge */}
            <div className={`flex items-center gap-2 text-xs rounded-xl px-3 py-2 border ${
              demoUser?.totpEnabled
                ? "bg-purple-500/10 border-purple-500/25 text-purple-300"
                : "bg-ex-blue/10 border-ex-blue/25 text-ex-blue"
            }`}>
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              {demoUser?.totpEnabled
                ? <span>Enter your Authenticator App code</span>
                : <span>A 6-digit code will be sent to your email</span>}
            </div>

            {/* Send code button (email OTP only) */}
            {!demoUser?.totpEnabled && (
              <button onClick={requestOtp} disabled={otpSending}
                className="w-full py-2.5 rounded-xl text-xs font-black border border-ex-blue/40 text-ex-blue bg-ex-blue/10 hover:bg-ex-blue/15 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {otpSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                {otpSent ? "Resend Code" : "Send Code to Email"}
                {otpSent && <CheckCircle className="w-3.5 h-3.5" />}
              </button>
            )}

            {/* Code input */}
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
                {demoUser?.totpEnabled ? "Authenticator Code" : "Enter Code"}
              </label>
              <input
                ref={codeInputRef}
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                value={authCode}
                onChange={e => setAuthCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                onKeyDown={e => { if (e.key === "Enter") handleTransfer(); }}
                placeholder="000000"
                className="w-full bg-ex-card2 border border-ex-border rounded-xl px-4 py-3 text-white text-lg font-mono tracking-widest text-center focus:outline-none focus:border-ex-green/50"
              />
            </div>

            {/* Confirm button */}
            <button
              onClick={handleTransfer}
              disabled={authLoading || authCode.length !== 6 || (!demoUser?.totpEnabled && !otpSent)}
              className="btn-primary w-full py-3.5 font-black flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed">
              {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUpRight className="w-4 h-4" />}
              Confirm Transfer
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
