"use client";
import Link from "next/link";
import {
  Clock, CheckCircle, Shield, Wallet, TrendingUp, ChevronRight,
  Lock, AlertCircle, Zap, UserCircle, Loader2, ArrowUpRight,
  Sparkles, BarChart2, Users, Globe
} from "lucide-react";
import { useStore } from "@/lib/store";
import { formatPrice, fmtCoin, fmtUsd, fmtQty } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useStaking } from "@/hooks/useStaking";
import { useReferralStats } from "@/hooks/useReferralStats";

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  const { demoUser, coins, walletBalances } = useStore();
  const { staking, stakingLoading } = useStaking();
  const { referralStats, referralLoading } = useReferralStats();
  const loaded = !stakingLoading && !referralLoading;

  const stakingData = staking
    ? { plans: staking.plans ?? [], positions: staking.positions ?? [] }
    : null;
  const referralEarned       = Number(referralStats?.marketer?.totalEarned)         || 0;
  const referralAvailable    = Number(referralStats?.marketer?.availableBalance)     || 0;
  const referralDailyEarning = Number(referralStats?.marketer?.dailyReferralEarning) || 0;

  const kycDone     = demoUser.kycStatus === "approved";
  const kycPend     = demoUser.kycStatus === "under_review" || demoUser.kycStatus === "pending";
  const kycRejected = demoUser.kycStatus === "rejected";

  const usdtAvail   = walletBalances.USDT?.available ?? 0;
  const usdtLocked  = walletBalances.USDT?.locked    ?? 0;
  const coinPrices: Record<string, number> = { USDT: 1 };
  coins.forEach(c => { coinPrices[c.symbol] = c.price; });
  const totalPortfolio = Object.values(walletBalances).reduce((acc, wb) => {
    return acc + (wb.available + wb.locked) * (coinPrices[wb.symbol] ?? 0);
  }, 0) + referralAvailable;

  const profileIncomplete = !demoUser.phone || !demoUser.country;
  const activePositions   = (stakingData?.positions ?? []).filter(p => p.status === "active");
  const availablePlans    = stakingData?.plans ?? [];
  const totalStaked       = activePositions.reduce((sum, p) => sum + Number(p.amount), 0);
  const totalEarnings     = activePositions.reduce((sum, p) => sum + Number(p.pendingEarnings), 0);
  const positionsTotalEarned = activePositions.reduce((sum, p) => sum + Number(p.totalEarned ?? 0), 0);
  const combinedTotalEarned  = positionsTotalEarned + referralEarned;
  const dailyEarnings     = activePositions.reduce((sum, p) => sum + (Number(p.amount) * (p.plan?.apy ?? 0)) / 365, 0);
  const bestApy           = availablePlans.length > 0 ? Math.max(...availablePlans.map(p => p.apy)) : 0;

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto w-full space-y-5">

      {/* Profile incomplete banner */}
      {profileIncomplete && (
        <Link href="/profile" className="flex items-center gap-3 bg-amber-500/8 border border-amber-500/25 rounded-xl px-4 py-3 hover:bg-amber-500/12 transition-colors group">
          <UserCircle className="w-5 h-5 text-amber-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-amber-300">{t("complete_profile")}</p>
            <p className="text-xs text-gray-500 truncate">{t("complete_profile_desc")}</p>
          </div>
          <ChevronRight className="w-4 h-4 text-amber-500 group-hover:translate-x-0.5 transition-transform shrink-0" />
        </Link>
      )}

      {/* KYC Rejected Banner */}
      {kycRejected && (
        <div className="flex items-center gap-3 bg-red-500/8 border border-red-500/25 rounded-xl px-4 py-3">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-400">{t("kyc_rejected_banner_title")}</p>
            <p className="text-xs text-gray-500">{t("kyc_rejected_banner_desc")}</p>
          </div>
          <Link href="/kyc" className="text-xs font-bold text-red-400 border border-red-500/30 rounded-lg px-3 py-1.5 hover:bg-red-500/10 transition-colors shrink-0">
            {t("resubmit_btn")}
          </Link>
        </div>
      )}

      {/* ── Portfolio Hero ── */}
      <div className="relative overflow-hidden rounded-2xl border border-ex-border bg-ex-card p-6">
        <div className="absolute inset-0 bg-gradient-to-br from-ex-yellow/4 via-transparent to-ex-green/4 pointer-events-none" />
        <div className="absolute -top-16 -right-16 w-56 h-56 bg-ex-yellow/6 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-ex-green/6 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-6">

          {/* Left: total value */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              {kycDone && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-ex-green bg-ex-green/10 border border-ex-green/20 rounded-full px-2 py-0.5">
                  <CheckCircle className="w-3 h-3" /> {t("kyc_verified_badge")}
                </span>
              )}
              <span className="text-sm text-gray-400">{t("welcome_back")} <span className="font-semibold text-white">{demoUser.name}</span></span>
            </div>
            <div className="text-[2.4rem] font-black leading-none text-white">
              {loaded
                ? `$${fmtUsd(totalPortfolio)}`
                : <span className="inline-block h-9 w-36 skeleton" />}
            </div>
            <div className="text-xs text-gray-500 mt-1">{t("total_portfolio_value")}</div>
            {/* Per-coin balances as pills */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {Object.values(walletBalances).filter(wb => (wb.available + wb.locked) > 0).map(wb => {
                const sym = wb.symbol;
                const bal = wb.available + wb.locked;
                const coin   = coins.find(c => c.symbol === sym);
                const imgSrc = coin?.image ?? (sym === "USDT" ? "https://assets.coingecko.com/coins/images/325/large/Tether.png" : null);
                return (
                  <div key={sym} className="flex items-center gap-1 bg-white/5 border border-white/8 rounded-full px-2 py-0.5">
                    {imgSrc
                      ? <img src={imgSrc} alt={sym} className="w-3.5 h-3.5 rounded-full shrink-0" onError={e => { (e.target as HTMLImageElement).style.display="none"; }} />
                      : <div className="w-3.5 h-3.5 rounded-full bg-white/15 flex items-center justify-center text-[7px] font-black shrink-0">{sym[0]}</div>}
                    <span className="text-[11px] font-semibold text-gray-300">{fmtCoin(bal, sym)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center: stats */}
          <div className="flex gap-6 md:gap-8">
            <div className="text-center">
              <div className="text-xl font-black text-ex-green">
                {loaded ? fmtUsd(totalStaked) : <span className="inline-block h-5 w-14 skeleton" />}
              </div>
              <div className="text-[11px] text-gray-500 mt-0.5">{t("staked_usdt_label")}</div>
            </div>
            <div className="w-px bg-ex-border" />
            <div className="text-center">
              <div className="text-xl font-black text-ex-blue">{fmtCoin(usdtAvail, "USDT")}</div>
              <div className="text-[11px] text-gray-500 mt-0.5">{t("available_usdt_label")}</div>
            </div>
          </div>

          {/* Right: CTAs */}
          <div className="flex gap-2 md:flex-col lg:flex-row shrink-0">
            <Link href="/wallet" className="btn-outline px-4 py-2.5 text-sm flex items-center gap-2 justify-center">
              <Wallet className="w-4 h-4" /> {t("deposit_btn")}
            </Link>
            <Link href="/earn" className="btn-primary px-4 py-2.5 text-sm flex items-center gap-2 justify-center">
              <Zap className="w-4 h-4" /> {t("earn_now_btn")}
            </Link>
          </div>
        </div>
      </div>

      {/* ── Quick Stats ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          {
            icon: Wallet,
            color: "text-ex-blue",
            bg: "bg-ex-blue/10",
            label: t("stat_available"),
            value: `${fmtCoin(usdtAvail, "USDT")}`,
            sub: "USDT",
            href: "/wallet",
          },
          {
            icon: Sparkles,
            color: "text-ex-yellow",
            bg: "bg-ex-yellow/10",
            label: t("stat_total_earned"),
            value: !loaded ? null : (combinedTotalEarned > 0 ? `+${fmtQty(combinedTotalEarned, 4)}` : "-"),
            sub: !loaded ? null : (combinedTotalEarned > 0 ? t("stat_staking_referral") : t("stat_start_staking")),
            href: "/earn",
          },
          {
            icon: TrendingUp,
            color: "text-ex-green",
            bg: "bg-ex-green/10",
            label: t("stat_daily_earning"),
            value: !loaded ? null : (dailyEarnings > 0 ? `+${fmtQty(dailyEarnings, 4)}` : "-"),
            sub: !loaded ? null : (dailyEarnings > 0 ? t("stat_usdt_per_day") : t("stat_no_active_positions")),
            href: "/earn",
          },
          {
            icon: Users,
            color: "text-purple-400",
            bg: "bg-purple-500/10",
            label: t("stat_referral_earned"),
            value: !loaded ? null : (referralDailyEarning > 0 ? `+${fmtQty(referralDailyEarning, 4)}` : (referralEarned > 0 ? `+${fmtQty(referralEarned, 4)}` : "-")),
            sub: !loaded ? null : (referralDailyEarning > 0 ? t("stat_usdt_per_day") : (referralEarned > 0 ? t("stat_from_referrals") : t("stat_no_referral_earnings"))),
            href: "/referral",
          },
        ].map(({ icon: Icon, color, bg, label, value, sub, href }) => (
          <Link key={label} href={href} className="bg-ex-card border border-ex-border rounded-2xl p-4 block hover:border-ex-fg-dim transition-colors">
            <div className="flex items-center justify-between mb-3">
              <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center`}>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <span className="text-[10px] text-gray-500 uppercase tracking-wide">{label}</span>
            </div>
            <div className={`text-xl font-black ${color}`}>
              {value === null ? <span className="inline-block h-5 w-14 skeleton" /> : value}
            </div>
            <div className="text-xs text-gray-500 mt-0.5">
              {sub === null ? <span className="inline-block h-3 w-20 skeleton" /> : sub}
            </div>
          </Link>
        ))}
      </div>

      {/* ── KYC CTA (if not done) ── */}
      {!kycDone && !kycPend && (
        <Link href="/kyc"
          className="flex items-center gap-4 bg-ex-card border border-ex-yellow/20 hover:border-ex-yellow/40 rounded-2xl px-5 py-4 transition-colors group">
          <div className="w-11 h-11 rounded-2xl bg-ex-yellow/10 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-ex-yellow" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white">{t("verify_identity_title")}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {t("verify_identity_desc")}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-ex-yellow bg-ex-yellow/10 border border-ex-yellow/20 rounded-xl px-4 py-2 group-hover:bg-ex-yellow/15 transition-colors shrink-0">
            {t("start_kyc_hero_btn")} <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </Link>
      )}

      {kycPend && (
        <div className="flex items-center gap-4 bg-ex-card border border-ex-yellow/20 rounded-2xl px-5 py-4">
          <div className="w-11 h-11 rounded-2xl bg-ex-yellow/10 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-ex-yellow animate-pulse" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-white">{t("docs_under_review")}</p>
            <p className="text-xs text-gray-500 mt-0.5">{t("docs_review_desc")}</p>
          </div>
          <span className="text-xs font-bold text-ex-yellow bg-ex-yellow/10 border border-ex-yellow/20 rounded-xl px-3 py-1.5 shrink-0">
            {t("kyc_under_review_badge")}
          </span>
        </div>
      )}

      {/* ── Main Grid: Active Positions + Earning Plans ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {/* Active Positions */}
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-ex-green/10 flex items-center justify-center">
                <Lock className="w-4 h-4 text-ex-green" />
              </div>
              <h2 className="font-bold">{t("active_positions_title")}</h2>
            </div>
            {activePositions.length > 0 && (
              <Link href="/earn" className="text-xs text-ex-yellow hover:underline flex items-center gap-0.5">
                {t("manage_positions_link")} <ChevronRight className="w-3 h-3" />
              </Link>
            )}
          </div>

          {!stakingData ? (
            <div className="flex items-center justify-center py-12 flex-1">
              <Loader2 className="w-5 h-5 animate-spin text-gray-600" />
            </div>
          ) : activePositions.length > 0 ? (
            <div className="space-y-3 flex-1">
              {activePositions.map(pos => {
                const apy      = (pos.plan?.apy ?? 0) * 100;
                const daily    = (Number(pos.amount) * (pos.plan?.apy ?? 0)) / 365;
                const credited = Number(pos.pendingEarnings);
                return (
                  <div key={pos.id} className="bg-ex-card2 border border-ex-border rounded-xl p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="flex items-center gap-1.5 mb-0.5">
                          {pos.plan?.type === "fixed"
                            ? <Lock className="w-3.5 h-3.5 text-ex-yellow" />
                            : <Zap className="w-3.5 h-3.5 text-ex-green" />}
                          <span className="text-sm font-bold">{pos.plan?.name ?? "Position"}</span>
                        </div>
                        <span className="text-[11px] text-gray-500">
                          {pos.plan?.type === "fixed" ? t("plan_type_fixed") : t("plan_type_flexible")}
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-black text-ex-yellow">{apy.toFixed(0)}%</div>
                        <div className="text-[10px] text-gray-500">{t("position_apy_label")}</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-ex-border">
                      <div>
                        <div className="text-[11px] text-gray-500 mb-0.5">{t("position_staked_label")}</div>
                        <div className="text-sm font-bold">{fmtCoin(Number(pos.amount), pos.plan?.stakeCoin ?? "USDT")} {pos.plan?.stakeCoin ?? "USDT"}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-gray-500 mb-0.5">{t("position_daily_earning_label")}</div>
                        <div className="text-sm font-bold text-ex-green">
                          +{fmtQty(daily, 4)} {pos.plan?.earnCoin ?? "USDT"}
                        </div>
                        {credited > 0.000001 && (
                          <div className="text-[10px] text-ex-green/70 mt-0.5">
                            +{fmtQty(credited, 4)} {t("position_added_suffix")}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <Link href="/earn"
                className="flex items-center justify-center gap-1.5 w-full py-2.5 text-sm font-semibold text-ex-yellow border border-ex-yellow/20 rounded-xl hover:bg-ex-yellow/5 transition-colors mt-2">
                {t("view_all_positions_btn")} <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center flex-1">
              <div className="w-14 h-14 rounded-2xl bg-ex-green/8 border border-ex-green/15 flex items-center justify-center mb-3">
                <TrendingUp className="w-7 h-7 text-ex-green opacity-40" />
              </div>
              <p className="text-sm font-semibold text-gray-300">{t("no_active_positions_title")}</p>
              <p className="text-xs text-gray-500 mt-1 max-w-[200px]">
                {t("no_active_positions_desc")}
              </p>
              <Link href="/earn" className="mt-5 btn-primary px-6 py-2.5 text-sm">
                {t("start_earning_btn")}
              </Link>
            </div>
          )}
        </div>

        {/* Earning Plans */}
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-ex-yellow/10 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-ex-yellow" />
              </div>
              <h2 className="font-bold">{t("earning_plans_title")}</h2>
            </div>
            <Link href="/earn" className="text-xs text-ex-yellow hover:underline flex items-center gap-0.5">
              {t("all_plans_link")} <ChevronRight className="w-3 h-3" />
            </Link>
          </div>

          {!stakingData ? (
            <div className="flex items-center justify-center py-12 flex-1">
              <Loader2 className="w-5 h-5 animate-spin text-gray-600" />
            </div>
          ) : availablePlans.length > 0 ? (
            <div className="space-y-3 flex-1">
              {availablePlans.slice(0, 3).map((plan, i) => (
                <Link href="/earn" key={plan.id}
                  className="flex items-center justify-between bg-ex-card2 border border-ex-border hover:border-gray-600 rounded-xl p-4 transition-colors group">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      {i === 0 && (
                        <span className="text-[10px] font-bold text-ex-yellow bg-ex-yellow/10 border border-ex-yellow/20 px-1.5 py-0.5 rounded-full shrink-0">
                          {t("plan_popular_badge")}
                        </span>
                      )}
                      <span className="text-sm font-bold truncate">{plan.name}</span>
                    </div>
                    <div className="text-xs text-gray-500">
                      {t("plan_min_stake", { amount: plan.minStake })} &middot; {plan.type === "fixed" ? t("plan_fixed_badge") : t("plan_flexible_badge")}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    <div className="text-right">
                      <div className="text-2xl font-black text-ex-yellow">{(plan.apy * 100).toFixed(0)}%</div>
                      <div className="text-[10px] text-gray-500 text-right">APY</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-ex-yellow transition-colors" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center flex-1">
              <Sparkles className="w-10 h-10 text-gray-600 mb-3" />
              <p className="text-sm font-semibold text-gray-400">{t("plans_coming_soon_title")}</p>
              <p className="text-xs text-gray-500 mt-1">{t("plans_coming_soon_desc")}</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Trust Signals ── */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {[
            { icon: Shield,     color: "text-ex-blue",    bg: "bg-ex-blue/10",    label: t("trust_security_label"),  sub: t("trust_security_sub")  },
            { icon: Zap,        color: "text-ex-yellow",  bg: "bg-ex-yellow/10",  label: t("trust_payouts_label"),   sub: t("trust_payouts_sub")   },
            { icon: Users,      color: "text-ex-green",   bg: "bg-ex-green/10",   label: t("trust_users_label"),     sub: t("trust_users_sub")     },
            { icon: Globe,      color: "text-purple-400", bg: "bg-purple-500/10", label: t("trust_available_label"), sub: t("trust_available_sub") },
          ].map(({ icon: Icon, color, bg, label, sub }) => (
            <div key={label} className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">{label}</div>
                <div className="text-[11px] text-gray-500 mt-0.5">{sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Wallet Balances ── */}
      {Object.values(walletBalances).some(wb => wb.available > 0 || wb.locked > 0) && (
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-ex-green" />
              <h2 className="font-bold">{t("wallet_balances_title")}</h2>
            </div>
            <Link href="/wallet" className="text-xs text-ex-yellow hover:underline flex items-center gap-1">
              {t("manage_link")} <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {Object.values(walletBalances).filter(wb => wb.available > 0 || wb.locked > 0).map(wb => {
              const sym   = wb.symbol;
              const bal   = wb.available;
              const lkd   = wb.locked;
              const price = coinPrices[sym] ?? 0;
              const usd   = bal * price;
              const coin  = coins.find(c => c.symbol === sym);
              return (
                <div key={sym} className="bg-ex-card2 border border-ex-border rounded-xl p-3">
                  <div className="flex items-center gap-2 mb-2">
                    {coin
                      ? <img src={coin.image} alt={sym} className="w-5 h-5 rounded-full"
                          onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                      : sym === "USDT"
                        ? <img src="https://assets.coingecko.com/coins/images/325/large/Tether.png" alt="USDT" className="w-5 h-5 rounded-full" />
                        : <div className="w-5 h-5 rounded-full bg-ex-card flex items-center justify-center text-[8px] font-black">{sym[0]}</div>}
                    <span className="text-sm font-semibold text-gray-300">{sym}</span>
                  </div>
                  <div className="font-black font-num">{fmtCoin(bal, sym)}</div>
                  {lkd > 0 && <div className="text-xs text-purple-400 mt-0.5">{t("locked_in_wallet", { amount: fmtCoin(lkd, sym) })}</div>}
                  <div className="text-xs text-gray-500">${fmtUsd(usd)}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Market Overview ── */}
      <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-ex-blue" />
            <h2 className="font-bold">{t("market_overview_title")}</h2>
          </div>
          <Link href="/markets" className="text-xs text-ex-yellow hover:underline flex items-center gap-1">
            {t("all_markets_link")} <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {coins.slice(0, 4).map(c => (
            <Link href={`/trade/${c.symbol}-USDT`} key={c.id}
              className="bg-ex-card2 border border-ex-border rounded-xl p-3 hover:border-gray-500 transition-colors">
              <div className="flex items-center gap-2 mb-2">
                <img src={c.image} alt={c.symbol} className="w-6 h-6 rounded-full"
                  onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                <span className="text-sm font-semibold">{c.symbol}</span>
              </div>
              <div className="font-num text-sm font-bold">{formatPrice(c.price)}</div>
              <div className={`text-xs font-semibold ${c.change24h >= 0 ? "text-ex-green" : "text-ex-red"}`}>
                {c.change24h >= 0 ? "+" : ""}{c.change24h.toFixed(2)}%
              </div>
            </Link>
          ))}
        </div>
      </div>

    </div>
  );
}
