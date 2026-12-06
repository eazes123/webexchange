"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight, Shield, Zap, Globe, Users,
  ChevronDown, ChevronUp, TrendingUp, BarChart2,
  Lock, ArrowUpRight, ArrowDownRight, Layers,
} from "lucide-react";
import { COINS } from "@/lib/mock-data";
import { formatPrice, formatChange, getChangeColor } from "@/lib/utils";
import { useStore } from "@/lib/store";

const PARTNERS = [
  { name: "Binance",       src: "/partners/binance.svg" },
  { name: "Coinbase",      src: "/partners/coinbase.svg" },
  { name: "TradingView",   src: "/partners/tradingview.svg" },
  { name: "CoinMarketCap", src: "/partners/coinmarketcap.svg" },
  { name: "Tron",          src: "/partners/tron.png" },
  { name: "Grok",          src: "/partners/grok.png" },
];

const FEATURES = [
  { icon: Shield,   title: "Institutional Security",    desc: "95% cold storage, multi-sig wallets, and third-party audits protect every asset on the platform." },
  { icon: Zap,      title: "High-Speed Engine",         desc: "Process 100,000+ orders per second with sub-millisecond matching for the best execution." },
  { icon: Globe,    title: "Deep Liquidity",            desc: "350+ spot pairs with tight spreads backed by professional market makers worldwide." },
  { icon: BarChart2,"title": "TradingView Charts",      desc: "Full TradingView integration with 100+ indicators, drawing tools, and multi-timeframe views." },
  { icon: Layers,   title: "Multi-Chain Wallets",       desc: "Deposit and withdraw on TRC20, BEP20, ERC20 and more — all from one unified wallet." },
  { icon: Users,    title: "24/7 Live Support",         desc: "Real agents available around the clock to help with trading, verification, and withdrawals." },
];

const EARN_PLANS = [
  {
    name: "Flexible",
    apy: "8",
    lock: "No Lock Period",
    desc: "Withdraw anytime. Earnings credited daily.",
    color: "#0ecb81",
    badge: "Most Flexible",
    badgeColor: "rgba(14,203,129,0.12)",
    badgeTxt: "#0ecb81",
  },
  {
    name: "Fixed 1 Year",
    apy: "36",
    lock: "365-Day Lock",
    desc: "Higher rewards for committed stakers.",
    color: "#f0b90b",
    badge: "Most Popular",
    badgeColor: "rgba(240,185,11,0.12)",
    badgeTxt: "#f0b90b",
  },
  {
    name: "Fixed 2 Years",
    apy: "120",
    lock: "730-Day Lock",
    desc: "Maximum APY for long-term holders.",
    color: "#c084fc",
    badge: "Max Yield",
    badgeColor: "rgba(192,132,252,0.12)",
    badgeTxt: "#c084fc",
  },
];

const FAQS = [
  { q: "How do I start trading on GROXchange?", a: "Register an account, complete KYC in under 10 minutes, deposit funds via crypto, and you can start trading immediately on 350+ pairs." },
  { q: "What are the trading fees?", a: "We charge a competitive 0.1% maker/taker fee on spot trading. Volume-based discounts apply for high-frequency traders." },
  { q: "How does Simple Earn work?", a: "Deposit crypto into a staking plan and earn daily rewards. Flexible plans allow withdrawal anytime; fixed plans offer higher APY in exchange for a lock period." },
  { q: "What cryptocurrencies are supported?", a: "We support BTC, ETH, BNB, SOL, XRP, and 300+ more trading pairs all quoted against USDT." },
  { q: "Is my crypto safe on GROXchange?", a: "Yes. We store 95% of funds in offline cold wallets, use multi-signature custody, and run regular independent security audits." },
  { q: "What networks are supported for deposits?", a: "We support TRC20, BEP20 (BSC), ERC20, and native networks for supported coins. Check the wallet page for exact network options per coin." },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [marketTab, setMarketTab] = useState<"hot" | "gainers" | "losers">("hot");
  const { coins, updatePrices, fetchLivePrices } = useStore();

  useEffect(() => {
    fetchLivePrices();
    const bigPoll  = setInterval(fetchLivePrices, 30_000);
    const miniTick = setInterval(updatePrices, 3_000);
    return () => { clearInterval(bigPoll); clearInterval(miniTick); };
  }, [fetchLivePrices, updatePrices]);

  const displayCoins = [...coins].slice(0, 10);

  const sortedCoins = marketTab === "gainers"
    ? [...displayCoins].sort((a, b) => b.change24h - a.change24h)
    : marketTab === "losers"
    ? [...displayCoins].sort((a, b) => a.change24h - b.change24h)
    : displayCoins;

  const heroCoins = coins.slice(0, 4);

  return (
    <div style={{ background: "var(--ex-bg)" }}>

      {/* ─── TICKER ─── */}
      <div style={{ background: "var(--ex-card2)", borderBottom: "1px solid var(--ex-border)", overflow: "hidden" }}>
        <div className="ticker-wrap py-2">
          <div className="ticker-inner animate-ticker-scroll">
            {[...displayCoins, ...displayCoins].map((c, i) => (
              <span key={i} className="inline-flex items-center gap-2 mr-10 text-xs" style={{ color: "var(--ex-fg-muted)" }}>
                <span className="font-semibold" style={{ color: "var(--ex-fg-secondary)" }}>{c.symbol}/USDT</span>
                <span className="font-num" style={{ color: "var(--ex-fg-secondary)" }}>{formatPrice(c.price)}</span>
                <span className={getChangeColor(c.change24h)}>{formatChange(c.change24h)}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ─── HERO ─── */}
      <section className="relative overflow-hidden" style={{ padding: "80px 16px 72px" }}>
        {/* Background glows */}
        <div className="absolute inset-0 pointer-events-none">
          <div style={{ position: "absolute", top: "-160px", left: "50%", transform: "translateX(-50%)", width: "800px", height: "600px", background: "radial-gradient(ellipse, rgba(240,185,11,0.05) 0%, transparent 60%)" }} />
          <div style={{ position: "absolute", bottom: "-80px", right: "0", width: "500px", height: "400px", background: "radial-gradient(ellipse, rgba(14,203,129,0.03) 0%, transparent 65%)" }} />
        </div>

        <div className="max-w-6xl mx-auto relative z-10">
          <div className="grid md:grid-cols-2 gap-12 items-center">

            {/* Left — text */}
            <motion.div initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }}>
              <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold mb-6"
                style={{ background: "rgba(14,203,129,0.08)", border: "1px solid rgba(14,203,129,0.2)", color: "#0ecb81", letterSpacing: "0.04em" }}>
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#0ecb81" }} />
                Live Markets · 350+ Pairs
              </div>

              <h1 style={{ fontSize: "clamp(38px, 6vw, 72px)", fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.04em", marginBottom: "20px", color: "var(--ex-fg)" }}>
                Trade Crypto
                <br />
                <span className="gradient-text">Like a Pro</span>
              </h1>

              <p style={{ fontSize: "15px", color: "var(--ex-fg-secondary)", marginBottom: "32px", lineHeight: 1.75, maxWidth: "420px" }}>
                Buy, sell, and earn on 350+ spot pairs with deep liquidity, low 0.1% fees, and professional-grade charts — all in one place.
              </p>

              <div className="flex flex-wrap gap-3" style={{ marginBottom: "48px" }}>
                <Link href="/register"
                  className="inline-flex items-center gap-2 font-bold px-7 py-3.5 rounded-xl text-sm transition-all glow-yellow"
                  style={{ background: "#f0b90b", color: "#000" }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.background = "#ffc929")}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.background = "#f0b90b")}
                >
                  Get Started Free <ArrowRight className="w-4 h-4" />
                </Link>
                <Link href="/trade/BTC-USDT"
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-semibold transition-all"
                  style={{ border: "1px solid var(--ex-border)", color: "var(--ex-fg-secondary)" }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "rgba(240,185,11,0.4)"; (e.currentTarget as HTMLElement).style.color = "#f0b90b"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--ex-border)"; (e.currentTarget as HTMLElement).style.color = "var(--ex-fg-secondary)"; }}
                >
                  <BarChart2 className="w-4 h-4" /> Trade BTC/USDT
                </Link>
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4" style={{ maxWidth: "420px" }}>
                {[
                  { label: "24h Volume", value: "$2.4B+",  color: "#f0b90b" },
                  { label: "Trading Pairs", value: "350+",   color: "var(--ex-fg)" },
                  { label: "Active Users", value: "2M+",    color: "#0ecb81" },
                  { label: "Trading Fee",  value: "0.10%",  color: "var(--ex-fg-secondary)" },
                ].map(s => (
                  <div key={s.label}>
                    <div style={{ fontSize: "18px", fontWeight: 800, color: s.color, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{s.value}</div>
                    <div style={{ fontSize: "10px", color: "var(--ex-fg-muted)", marginTop: "2px", letterSpacing: "0.06em", textTransform: "uppercase" }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right — live coin cards */}
            <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.15 }}
              className="hidden md:flex flex-col gap-3">
              {heroCoins.map((coin, i) => (
                <Link href={`/trade/${coin.symbol}-USDT`} key={coin.id}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    background: "var(--ex-card)", border: "1px solid var(--ex-border)", borderRadius: "14px", padding: "14px 18px",
                    transition: "border-color 0.15s, transform 0.15s",
                    animationDelay: `${i * 80}ms`,
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "rgba(240,185,11,0.3)"; (e.currentTarget as HTMLElement).style.transform = "translateX(4px)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--ex-border)"; (e.currentTarget as HTMLElement).style.transform = "translateX(0)"; }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <img src={coin.image} alt={coin.symbol} style={{ width: "32px", height: "32px", borderRadius: "50%" }}
                      onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "13px", color: "var(--ex-fg)" }}>{coin.symbol}<span style={{ color: "var(--ex-fg-muted)", fontWeight: 400 }}>/USDT</span></div>
                      <div style={{ fontSize: "11px", color: "var(--ex-fg-muted)" }}>{coin.name}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontWeight: 700, fontSize: "14px", color: "var(--ex-fg)", fontVariantNumeric: "tabular-nums" }}>{formatPrice(coin.price)}</div>
                    <div style={{ fontSize: "12px", fontWeight: 600, display: "flex", alignItems: "center", gap: "2px", justifyContent: "flex-end" }}
                      className={getChangeColor(coin.change24h)}>
                      {coin.change24h >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                      {formatChange(coin.change24h)}
                    </div>
                  </div>
                </Link>
              ))}
              <Link href="/markets"
                style={{ textAlign: "center", fontSize: "12px", color: "var(--ex-fg-muted)", padding: "10px", display: "block" }}
                onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = "#f0b90b")}
                onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = "var(--ex-fg-muted)")}
              >
                View all 350+ markets <ArrowRight className="w-3 h-3 inline" />
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ─── TRUSTED BY ─── */}
      <section style={{ background: "var(--ex-card2)", borderTop: "1px solid var(--ex-border)", borderBottom: "1px solid var(--ex-border)", padding: "28px 16px" }}>
        <div style={{ maxWidth: "1280px", margin: "0 auto" }}>
          <p style={{ textAlign: "center", fontSize: "10px", color: "var(--ex-fg-dim)", letterSpacing: "0.14em", textTransform: "uppercase", fontWeight: 700, marginBottom: "24px" }}>
            Trusted & Integrated With
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: "10px 48px" }}>
            {PARTNERS.map(p => (
              <div key={p.name} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", minWidth: "72px" }}>
                <img src={p.src} alt={p.name} width={36} height={36}
                  style={{ objectFit: "contain", opacity: 0.5, filter: "grayscale(1)" }}
                  onError={e => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                <span style={{ fontSize: "9px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ex-fg-dim)" }}>{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── LIVE MARKETS ─── */}
      <section style={{ padding: "72px 16px", maxWidth: "1280px", margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: "24px", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <span style={{ fontSize: "10px", color: "#f0b90b", letterSpacing: "0.12em", fontWeight: 700, textTransform: "uppercase" }}>Live Prices</span>
            <h2 style={{ fontSize: "clamp(22px, 3vw, 32px)", fontWeight: 900, letterSpacing: "-0.03em", color: "var(--ex-fg)", marginTop: "6px" }}>
              Market Overview
            </h2>
          </div>
          <div style={{ display: "flex", gap: "4px", background: "var(--ex-card2)", border: "1px solid var(--ex-border)", borderRadius: "10px", padding: "4px" }}>
            {(["hot", "gainers", "losers"] as const).map(tab => (
              <button key={tab} onClick={() => setMarketTab(tab)}
                style={{
                  padding: "5px 14px", borderRadius: "7px", fontSize: "11px", fontWeight: 700, border: "none", cursor: "pointer",
                  textTransform: "capitalize", letterSpacing: "0.02em",
                  background: marketTab === tab ? "var(--ex-card)" : "transparent",
                  color: marketTab === tab ? (tab === "gainers" ? "#0ecb81" : tab === "losers" ? "#f6465d" : "#f0b90b") : "var(--ex-fg-muted)",
                  boxShadow: marketTab === tab ? "0 1px 3px rgba(0,0,0,0.3)" : "none",
                  transition: "all 0.15s",
                }}>
                {tab === "hot" ? "🔥 Hot" : tab === "gainers" ? "↑ Gainers" : "↓ Losers"}
              </button>
            ))}
          </div>
        </div>

        {/* Table header */}
        <div className="market-table-row" style={{ padding: "0 16px 10px", borderBottom: "1px solid var(--ex-border)" }}>
          <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--ex-fg-muted)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Name</div>
          <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--ex-fg-muted)", letterSpacing: "0.08em", textTransform: "uppercase", textAlign: "right" }}>Price</div>
          <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--ex-fg-muted)", letterSpacing: "0.08em", textTransform: "uppercase", textAlign: "right" }}>24h Change</div>
          <div className="market-col-trade" style={{ fontSize: "10px", fontWeight: 700, color: "var(--ex-fg-muted)", letterSpacing: "0.08em", textTransform: "uppercase", textAlign: "right" }}></div>
        </div>

        {sortedCoins.map((coin, i) => (
          <motion.div key={coin.id}
            initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03, duration: 0.3 }} viewport={{ once: true }}
          >
            <Link href={`/trade/${coin.symbol}-USDT`}
              className="market-table-row"
              style={{
                alignItems: "center", padding: "13px 16px",
                borderBottom: "1px solid var(--ex-border)",
                transition: "background 0.1s",
              }}
              onMouseEnter={e => ((e.currentTarget as HTMLElement).style.background = "var(--ex-card)")}
              onMouseLeave={e => ((e.currentTarget as HTMLElement).style.background = "transparent")}
            >
              {/* Name */}
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <img src={coin.image} alt={coin.symbol} style={{ width: "32px", height: "32px", borderRadius: "50%", flexShrink: 0 }}
                  onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: "13px", color: "var(--ex-fg)" }}>{coin.symbol}<span style={{ color: "var(--ex-fg-muted)", fontWeight: 400, fontSize: "11px" }}>/USDT</span></div>
                  <div style={{ fontSize: "11px", color: "var(--ex-fg-muted)" }}>{coin.name}</div>
                </div>
              </div>
              {/* Price */}
              <div style={{ fontWeight: 700, fontSize: "13px", color: "var(--ex-fg)", fontVariantNumeric: "tabular-nums", textAlign: "right" }}>
                {formatPrice(coin.price)}
              </div>
              {/* Change */}
              <div style={{ textAlign: "right" }}>
                <span style={{
                  display: "inline-flex", alignItems: "center", gap: "2px",
                  fontSize: "12px", fontWeight: 600, padding: "2px 8px", borderRadius: "6px",
                  background: coin.change24h >= 0 ? "rgba(14,203,129,0.08)" : "rgba(246,70,93,0.08)",
                  color: coin.change24h >= 0 ? "#0ecb81" : "#f6465d",
                }}>
                  {coin.change24h >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {formatChange(coin.change24h)}
                </span>
              </div>
              {/* Trade button */}
              <div className="market-col-trade" style={{ textAlign: "right" }}>
                <span style={{
                  display: "inline-block", padding: "5px 14px", borderRadius: "8px", fontSize: "11px", fontWeight: 700,
                  background: "rgba(240,185,11,0.08)", border: "1px solid rgba(240,185,11,0.2)", color: "#f0b90b",
                }}>
                  Trade
                </span>
              </div>
            </Link>
          </motion.div>
        ))}

        <div style={{ textAlign: "center", marginTop: "24px" }}>
          <Link href="/markets"
            className="inline-flex items-center gap-2 text-sm font-semibold transition-all"
            style={{ color: "var(--ex-fg-secondary)", border: "1px solid var(--ex-border)", padding: "10px 24px", borderRadius: "10px" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "#f0b90b"; (e.currentTarget as HTMLElement).style.color = "#f0b90b"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--ex-border)"; (e.currentTarget as HTMLElement).style.color = "var(--ex-fg-secondary)"; }}
          >
            View All Markets <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <hr className="section-divider" style={{ margin: "0 5%" }} />

      {/* ─── WHY GROXCHANGE ─── */}
      <section style={{ padding: "80px 16px", maxWidth: "1280px", margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: "52px" }}>
          <span style={{ fontSize: "10px", color: "#f0b90b", letterSpacing: "0.12em", fontWeight: 700, textTransform: "uppercase" }}>Why GROXchange</span>
          <h2 style={{ fontSize: "clamp(26px, 4vw, 40px)", fontWeight: 900, letterSpacing: "-0.03em", color: "var(--ex-fg)", marginTop: "8px", marginBottom: "12px" }}>
            Everything a Trader Needs
          </h2>
          <p style={{ color: "var(--ex-fg-muted)", fontSize: "14px", maxWidth: "460px", margin: "0 auto" }}>
            Built for speed, security, and simplicity — from your first trade to your thousandth.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {FEATURES.map((f, i) => (
            <motion.div key={i}
              initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07, duration: 0.45 }} viewport={{ once: true }}
              style={{
                background: "var(--ex-card)", border: "1px solid var(--ex-border)", borderRadius: "14px",
                padding: "24px", transition: "border-color 0.15s, transform 0.15s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "rgba(240,185,11,0.25)"; (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--ex-border)"; (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; }}
            >
              <div style={{ width: "42px", height: "42px", borderRadius: "11px", background: "rgba(240,185,11,0.08)", border: "1px solid rgba(240,185,11,0.12)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "16px" }}>
                <f.icon className="w-5 h-5" style={{ color: "#f0b90b" }} />
              </div>
              <h3 style={{ fontWeight: 700, fontSize: "14px", color: "var(--ex-fg)", marginBottom: "8px" }}>{f.title}</h3>
              <p style={{ fontSize: "12px", color: "var(--ex-fg-secondary)", lineHeight: 1.65 }}>{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <hr className="section-divider" style={{ margin: "0 5%" }} />

      {/* ─── SIMPLE EARN ─── */}
      <section style={{ padding: "80px 16px", maxWidth: "1280px", margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: "48px", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <span style={{ fontSize: "10px", color: "#0ecb81", letterSpacing: "0.12em", fontWeight: 700, textTransform: "uppercase" }}>Simple Earn</span>
            <h2 style={{ fontSize: "clamp(26px, 4vw, 40px)", fontWeight: 900, letterSpacing: "-0.03em", color: "var(--ex-fg)", marginTop: "8px", marginBottom: "10px" }}>
              Put Your Crypto to Work
            </h2>
            <p style={{ color: "var(--ex-fg-muted)", fontSize: "14px", maxWidth: "400px" }}>
              Stake USDT, BTC, ETH and more. Earn up to <span style={{ color: "#0ecb81", fontWeight: 700 }}>120% APY</span> with daily rewards.
            </p>
          </div>
          <Link href="/earn"
            className="inline-flex items-center gap-2 font-semibold text-sm transition-all"
            style={{ color: "#0ecb81", border: "1px solid rgba(14,203,129,0.3)", padding: "9px 20px", borderRadius: "10px" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(14,203,129,0.08)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            View All Plans <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {EARN_PLANS.map((plan, i) => (
            <motion.div key={i}
              initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1, duration: 0.5 }} viewport={{ once: true }}
              style={{
                background: "var(--ex-card)", border: `1px solid var(--ex-border)`, borderRadius: "18px",
                padding: "28px", position: "relative", overflow: "hidden", transition: "border-color 0.2s, transform 0.2s",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = plan.color + "55"; (e.currentTarget as HTMLElement).style.transform = "translateY(-3px)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--ex-border)"; (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; }}
            >
              {/* Background glow */}
              <div style={{ position: "absolute", top: "-40px", right: "-40px", width: "160px", height: "160px", background: `radial-gradient(ellipse, ${plan.color}10 0%, transparent 70%)`, pointerEvents: "none" }} />

              {/* Badge */}
              {plan.badge && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: plan.badgeColor, border: `1px solid ${plan.color}30`, borderRadius: "20px", padding: "3px 10px", fontSize: "10px", fontWeight: 700, color: plan.badgeTxt, letterSpacing: "0.04em", marginBottom: "20px" }}>
                  <span className="w-1 h-1 rounded-full" style={{ background: plan.color, display: "inline-block" }} />
                  {plan.badge}
                </div>
              )}
              {!plan.badge && <div style={{ marginBottom: "20px", height: "22px" }} />}

              <div style={{ marginBottom: "20px" }}>
                <div style={{ fontSize: "11px", color: "var(--ex-fg-muted)", letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 600, marginBottom: "4px" }}>{plan.name}</div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                  <span style={{ fontSize: "52px", fontWeight: 900, color: plan.color, letterSpacing: "-0.04em", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{plan.apy}</span>
                  <span style={{ fontSize: "18px", fontWeight: 700, color: plan.color }}>%</span>
                  <span style={{ fontSize: "12px", color: "var(--ex-fg-muted)", marginLeft: "2px" }}>APY</span>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <span style={{ color: "var(--ex-fg-muted)" }}>Lock Period</span>
                  <span style={{ fontWeight: 600, color: "var(--ex-fg-secondary)" }}>{plan.lock}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <span style={{ color: "var(--ex-fg-muted)" }}>Earnings</span>
                  <span style={{ fontWeight: 600, color: "#0ecb81" }}>Credited Daily</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <span style={{ color: "var(--ex-fg-muted)" }}>Supported Coins</span>
                  <span style={{ fontWeight: 600, color: "var(--ex-fg-secondary)" }}>USDT · BTC · ETH</span>
                </div>
              </div>

              <Link href="/earn"
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                  width: "100%", padding: "11px", borderRadius: "11px", fontSize: "12px", fontWeight: 700,
                  background: `${plan.color}15`, border: `1px solid ${plan.color}30`, color: plan.color,
                  transition: "background 0.15s",
                }}
                onMouseEnter={e => ((e.currentTarget as HTMLElement).style.background = `${plan.color}25`)}
                onMouseLeave={e => ((e.currentTarget as HTMLElement).style.background = `${plan.color}15`)}
              >
                Start Earning <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Earn stats bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          {[
            { label: "Total Staked", value: "$48M+",   color: "#f0b90b" },
            { label: "Active Stakers", value: "12,000+", color: "var(--ex-fg)" },
            { label: "Paid Out", value: "$3.2M+",  color: "#0ecb81" },
            { label: "Min Stake", value: "$10",     color: "var(--ex-fg-secondary)" },
          ].map(s => (
            <div key={s.label} style={{ background: "var(--ex-card)", border: "1px solid var(--ex-border)", borderRadius: "12px", padding: "16px 20px" }}>
              <div style={{ fontSize: "18px", fontWeight: 800, color: s.color, letterSpacing: "-0.03em" }}>{s.value}</div>
              <div style={{ fontSize: "10px", color: "var(--ex-fg-muted)", marginTop: "2px", letterSpacing: "0.07em", textTransform: "uppercase" }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <hr className="section-divider" style={{ margin: "0 5%" }} />

      {/* ─── FAQ ─── */}
      <section style={{ padding: "80px 16px" }} id="faq">
        <div style={{ maxWidth: "680px", margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: "48px" }}>
            <span style={{ fontSize: "10px", color: "#f0b90b", letterSpacing: "0.12em", fontWeight: 700, textTransform: "uppercase" }}>FAQ</span>
            <h2 style={{ fontSize: "clamp(26px, 4vw, 36px)", fontWeight: 900, letterSpacing: "-0.03em", color: "var(--ex-fg)", marginTop: "8px" }}>
              Frequently Asked Questions
            </h2>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {FAQS.map((faq, i) => (
              <div key={i} style={{ background: "var(--ex-card)", border: "1px solid var(--ex-border)", borderRadius: "12px", overflow: "hidden", transition: "border-color 0.15s" }}>
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", textAlign: "left", background: "transparent", border: "none", cursor: "pointer" }}
                >
                  <span style={{ fontSize: "13px", fontWeight: 600, color: openFaq === i ? "var(--ex-fg)" : "var(--ex-fg-secondary)", paddingRight: "16px", lineHeight: 1.4 }}>
                    {faq.q}
                  </span>
                  {openFaq === i
                    ? <ChevronUp className="w-4 h-4 shrink-0" style={{ color: "#f0b90b" }} />
                    : <ChevronDown className="w-4 h-4 shrink-0" style={{ color: "var(--ex-fg-muted)" }} />
                  }
                </button>
                {openFaq === i && (
                  <div style={{ padding: "0 20px 16px 20px", fontSize: "13px", color: "var(--ex-fg-secondary)", lineHeight: 1.75, borderTop: "1px solid var(--ex-border)", paddingTop: "14px" }}>
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FINAL CTA ─── */}
      <section style={{ padding: "60px 16px 88px" }}>
        <div style={{ maxWidth: "640px", margin: "0 auto" }}>
          <div style={{
            background: "var(--ex-card)", border: "1px solid var(--ex-border)", borderRadius: "22px",
            padding: "52px 36px", textAlign: "center", position: "relative", overflow: "hidden",
          }}>
            <div style={{ position: "absolute", top: "-80px", left: "50%", transform: "translateX(-50%)", width: "400px", height: "300px", background: "radial-gradient(ellipse, rgba(240,185,11,0.07) 0%, transparent 70%)", pointerEvents: "none" }} />
            <div style={{ position: "relative" }}>
              <div style={{ display: "flex", justifyContent: "center", gap: "-8px", marginBottom: "24px" }}>
                {coins.slice(0, 5).map((c, i) => (
                  <img key={c.id} src={c.image} alt={c.symbol}
                    style={{ width: "40px", height: "40px", borderRadius: "50%", border: "2px solid var(--ex-bg)", marginLeft: i > 0 ? "-10px" : "0", zIndex: 5 - i }}
                    onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                ))}
              </div>
              <h2 style={{ fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 900, letterSpacing: "-0.03em", color: "var(--ex-fg)", marginBottom: "12px" }}>
                Start Trading in <span className="gradient-text">Minutes</span>
              </h2>
              <p style={{ color: "var(--ex-fg-secondary)", marginBottom: "32px", fontSize: "14px", lineHeight: 1.75 }}>
                Join 2M+ traders on GROXchange. Register free, verify your identity, and trade 350+ crypto pairs with deep liquidity and 0.1% fees.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link href="/register"
                  className="inline-flex items-center justify-center gap-2 font-bold px-9 py-4 rounded-xl text-base transition-all glow-yellow"
                  style={{ background: "#f0b90b", color: "#000" }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.background = "#ffc929")}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.background = "#f0b90b")}
                >
                  Create Free Account <ArrowRight className="w-4 h-4" />
                </Link>
                <Link href="/trade/BTC-USDT"
                  className="inline-flex items-center justify-center gap-2 font-semibold px-9 py-4 rounded-xl text-sm transition-all"
                  style={{ border: "1px solid var(--ex-border)", color: "var(--ex-fg-secondary)" }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--ex-fg-dim)"; (e.currentTarget as HTMLElement).style.color = "var(--ex-fg)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "var(--ex-border)"; (e.currentTarget as HTMLElement).style.color = "var(--ex-fg-secondary)"; }}
                >
                  <TrendingUp className="w-4 h-4" /> Explore Markets
                </Link>
              </div>
              <p style={{ fontSize: "11px", color: "var(--ex-fg-muted)", marginTop: "18px" }}>
                No credit card required · Withdraw anytime · KYC required for trading
              </p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
