"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useStaking } from "@/hooks/useStaking";
import { useReferralStats } from "@/hooks/useReferralStats";
import {
  Wallet, ArrowDownLeft, ArrowUpRight, Copy, CheckCircle,
  X, Clock, TrendingUp, Eye, EyeOff, RefreshCw, Shield,
  Info, ArrowRightLeft, Loader2, ExternalLink, AlertTriangle,
  Lock, Zap, Radio, Send, QrCode, UserCheck, ScanLine, ChevronRight, ChevronLeft,
  LayoutGrid, History, Layers, ShieldCheck, Plus, Trash2, CheckCircle2, Download
} from "lucide-react";
import { useStore, type Transaction } from "@/lib/store";
import { COINS, WITHDRAWAL_FEES } from "@/lib/mock-data";
import { fmtCoin, fmtUsd, fmtQty } from "@/lib/utils";
import { gtmEvent } from "@/lib/gtm";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import { useTranslations } from "next-intl";

type ActiveTab = "overview" | "assets" | "deposit" | "transfer" | "history" | "whitelist";
type HistoryFilter = "all" | "deposit" | "withdrawal" | "transfer" | "other";

const BASE_ASSETS = ["USDT", "BTC", "ETH", "BNB", "SOL", "XRP"];
const TRON_SCAN = "https://tronscan.org/#/transaction";
const BSC_SCAN  = "https://bscscan.com/tx";
const POLL_INTERVAL_MS = 30_000;

// Images for assets not in COINS array
const ASSET_IMAGES: Record<string, string> = {
  USDT: "https://assets.coingecko.com/coins/images/325/large/Tether.png",
  USDC: "https://assets.coingecko.com/coins/images/6319/large/usdc.png",
};

const COIN_PRICES: Record<string, number> = Object.fromEntries(
  COINS.map(c => [c.symbol, c.price])
);
COIN_PRICES["USDT"] = 1;
COIN_PRICES["USDC"] = 1;

interface IncomingDeposit {
  txHash: string;
  amount: number;
  timestamp: number;
  confirmed: boolean;
}

function timeAgo(ms: number): string {
  const diff = Math.floor((Date.now() - ms) / 1000);
  if (diff < 60)   return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

function TxIcon({ type }: { type: string }) {
  const cfg: Record<string, { icon: React.ReactNode; cls: string }> = {
    deposit:      { icon: <ArrowDownLeft  className="w-4 h-4" />, cls: "bg-ex-green/10 text-ex-green" },
    withdrawal:   { icon: <ArrowUpRight   className="w-4 h-4" />, cls: "bg-ex-red/10 text-ex-red" },
    loan_credit:  { icon: <TrendingUp     className="w-4 h-4" />, cls: "bg-ex-yellow/10 text-ex-yellow" },
    reward:       { icon: <TrendingUp     className="w-4 h-4" />, cls: "bg-ex-yellow/10 text-ex-yellow" },
    trade:        { icon: <ArrowRightLeft className="w-4 h-4" />, cls: "bg-ex-blue/10 text-ex-blue" },
    stake:            { icon: <Lock           className="w-4 h-4" />, cls: "bg-purple-900/30 text-purple-400" },
    unstake:          { icon: <RefreshCw      className="w-4 h-4" />, cls: "bg-ex-green/10 text-ex-green" },
    staking_claim:    { icon: <TrendingUp     className="w-4 h-4" />, cls: "bg-ex-green/10 text-ex-green" },
    staking_referral: { icon: <TrendingUp     className="w-4 h-4" />, cls: "bg-ex-yellow/10 text-ex-yellow" },
    staking_earning:  { icon: <TrendingUp     className="w-4 h-4" />, cls: "bg-ex-green/10 text-ex-green" },
    fee:          { icon: <Info           className="w-4 h-4" />, cls: "bg-ex-card2 text-gray-400" },
    refund:       { icon: <RefreshCw      className="w-4 h-4" />, cls: "bg-ex-green/10 text-ex-green" },
    transfer_out: { icon: <Send           className="w-4 h-4" />, cls: "bg-orange-500/10 text-orange-400" },
    transfer_in:  { icon: <ArrowDownLeft  className="w-4 h-4" />, cls: "bg-ex-green/10 text-ex-green" },
    convert_out:  { icon: <ArrowRightLeft className="w-4 h-4" />, cls: "bg-ex-blue/10 text-ex-blue" },
    convert_in:   { icon: <ArrowRightLeft className="w-4 h-4" />, cls: "bg-ex-blue/10 text-ex-blue" },
  };
  const c = cfg[type] ?? cfg["fee"];
  return <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${c.cls}`}>{c.icon}</div>;
}

function StatusChip({ status }: { status: string }) {
  const t = useTranslations("wallet");
  const m: Record<string, string> = {
    completed:  "bg-ex-green/10 text-ex-green",
    pending:    "bg-ex-yellow/10 text-ex-yellow",
    processing: "bg-ex-blue/10 text-ex-blue",
    failed:     "bg-ex-red/10 text-ex-red",
  };
  const label = t(`tx_status_${status}` as "tx_status_completed") || status;
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${m[status] ?? m.pending}`}>
      {label}
    </span>
  );
}

function TxRow({ tx, hideBalance }: { tx: Transaction; hideBalance: boolean }) {
  const isIncoming = ["deposit","loan_credit","refund","reward","unstake","transfer_in","staking_claim","staking_referral","staking_earning","convert_in"].includes(tx.type);
  const isOutgoing = ["withdrawal","fee","stake","transfer_out","convert_out"].includes(tx.type);
  return (
    <div className="flex items-center gap-4 px-5 py-4 hover:bg-ex-card2/30 transition-colors">
      <TxIcon type={tx.type} />
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm truncate">{tx.desc}</div>
        <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-2 flex-wrap">
          <span>{tx.date}</span>
          {tx.txHash && (
            <a
              href={tx.desc?.includes("BEP20") ? `${BSC_SCAN}/${tx.txHash}` : `${TRON_SCAN}/${tx.txHash}`}
              target="_blank" rel="noopener noreferrer"
              className="font-mono text-ex-blue hover:underline flex items-center gap-0.5 truncate max-w-[140px]"
              onClick={e => e.stopPropagation()}>
              {tx.txHash.slice(0, 16)}…<ExternalLink className="w-3 h-3 inline" />
            </a>
          )}
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className={`font-semibold font-num text-sm ${isIncoming ? "text-ex-green" : isOutgoing ? "text-ex-red" : "text-white"}`}>
          {isIncoming ? "+" : "−"}
          {hideBalance ? "••••" : fmtCoin(tx.amount, tx.asset)} {tx.asset}
        </div>
        <div className="mt-1"><StatusChip status={tx.status} /></div>
      </div>
    </div>
  );
}

export default function WalletPage() {
  const t = useTranslations("wallet");
  const { walletBalances, transactions, withdraw, coins, demoUser, hydrate } = useStore();

  // Withdrawable coins from platform_coins (fetched once on mount alongside /api/wallet)
  const [withdrawableSymbols, setWithdrawableSymbols] = useState<Set<string>>(new Set(["USDT"]));
  // platform_coins sorted by admin sort_order
  const [platformCoinOrder, setPlatformCoinOrder]     = useState<string[]>([]);

  // All asset symbols: admin sort_order first, then extras; nonzero-balance coins bubble up
  const ASSETS = (() => {
    const orderList = platformCoinOrder.length > 0 ? platformCoinOrder : BASE_ASSETS;
    const orderSet  = new Set(orderList);
    const extras    = Object.keys(walletBalances).filter(s => !orderSet.has(s));
    const all       = [...orderList, ...extras];
    return all.sort((a, b) => {
      const aHas = (walletBalances[a]?.available ?? 0) + (walletBalances[a]?.locked ?? 0) > 0 ? 0 : 1;
      const bHas = (walletBalances[b]?.available ?? 0) + (walletBalances[b]?.locked ?? 0) > 0 ? 0 : 1;
      if (aHas !== bHas) return aHas - bHas;
      return all.indexOf(a) - all.indexOf(b);
    });
  })();

  // ── UI ─────────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab]           = useState<ActiveTab>("overview");
  const [hideBalance, setHideBalance]       = useState(false);
  const [showWithdraw, setShowWithdraw]     = useState(false);
  const [selectedAsset, setSelectedAsset]   = useState("USDT");
  const [historyFilter, setHistoryFilter]   = useState<HistoryFilter>("all");
  const [txCurrentPage, setTxCurrentPage]   = useState(1);

  // ── Deposit ────────────────────────────────────────────────────────────────
  const [network, setNetwork]               = useState<"TRC20" | "BEP20">("TRC20");
  const [copied, setCopied]                 = useState(false);
  const [checkingDeposit, setCheckingDeposit] = useState(false);
  const [creatingWallet, setCreatingWallet] = useState(false);
  const [lastChecked, setLastChecked]       = useState<number | null>(null);
  const [incoming, setIncoming]             = useState<IncomingDeposit[]>([]);
  const [incomingBsc, setIncomingBsc]       = useState<IncomingDeposit[]>([]);
  const [adminFees, setAdminFees]           = useState({ trc20: 1, bsc: 1 });
  const [transferLimits, setTransferLimits] = useState({ min: 1, max: 50000 });
  const [walletApiLoaded, setWalletApiLoaded] = useState(false);
  const [, setTick]                         = useState(0);

  // ── SWR shared cache ──────────────────────────────────────────────────────
  const { staking, stakingLoading } = useStaking();
  const { referralStats, referralLoading } = useReferralStats();
  const walletLoaded = walletApiLoaded && !stakingLoading && !referralLoading;

  // ── Withdraw ───────────────────────────────────────────────────────────────
  const [withdrawAmount, setWithdrawAmount]     = useState("");
  const [withdrawAddress, setWithdrawAddress]   = useState("");
  const [withdrawLoading, setWithdrawLoading]   = useState(false);
  const [withdrawNetwork, setWithdrawNetwork]   = useState<"TRC20" | "BSC">("TRC20");
  const [wdOtp, setWdOtp]                       = useState("");
  const [wdOtpSending, setWdOtpSending]         = useState(false);
  const [wdOtpSent, setWdOtpSent]               = useState(false);
  const [wdResendIn, setWdResendIn]             = useState(0);

  // ── Whitelist ──────────────────────────────────────────────────────────────
  interface WhitelistEntry { id: string; network: string; address: string; label: string; status: string; activatedAt: string | null; activationInHours: number | null; createdAt: string; }
  const [wlEntries,    setWlEntries]    = useState<WhitelistEntry[]>([]);
  const [wlEnforced,   setWlEnforced]   = useState(false);
  const [wlLoading,    setWlLoading]    = useState(false);
  const [wlAddOpen,    setWlAddOpen]    = useState(false);
  const [wlNetwork,    setWlNetwork]    = useState<"TRC20" | "BSC">("TRC20");
  const [wlAddress,    setWlAddress]    = useState("");
  const [wlLabel,      setWlLabel]      = useState("");
  const [wlSubmitting, setWlSubmitting] = useState(false);
  const [wlOtpEntry,   setWlOtpEntry]   = useState<{ id: string; network: string; address: string; label: string } | null>(null);
  const [wlOtp,        setWlOtp]        = useState("");
  const [wlVerifying,  setWlVerifying]  = useState(false);
  const [wlOtpSending, setWlOtpSending] = useState(false);

  const fetchWhitelist = async () => {
    setWlLoading(true);
    try {
      const r = await fetch("/api/wallet/whitelist");
      if (r.ok) {
        const d = await r.json();
        setWlEntries(d.entries ?? []);
        setWlEnforced(d.enforcementEnabled ?? false);
      }
    } finally {
      setWlLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "whitelist") fetchWhitelist();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const intervalRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const intervalRefBsc = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Transfer ───────────────────────────────────────────────────────────────
  const [transferTab, setTransferTab]           = useState<"send" | "myqr">("send");
  const [txUid, setTxUid]                       = useState("");
  const [txRecipient, setTxRecipient]           = useState<{ uid: number; name: string } | null>(null);
  const [txLookupLoading, setTxLookupLoading]   = useState(false);
  const [txLookupError, setTxLookupError]       = useState("");
  const [txAsset, setTxAsset]                   = useState("USDT");
  const [txAmount, setTxAmount]                 = useState("");
  const [txShowConfirm, setTxShowConfirm]       = useState(false);
  const [txOtp, setTxOtp]                       = useState("");
  const [txOtpSending, setTxOtpSending]         = useState(false);
  const [txOtpSent, setTxOtpSent]               = useState(false);
  const [txSubmitting, setTxSubmitting]         = useState(false);
  const [txSuccess, setTxSuccess]               = useState(false);
  const [txError, setTxError]                   = useState("");
  const [myUidCopied, setMyUidCopied]           = useState(false);
  const [scanning, setScanning]                 = useState(false);
  const videoRef  = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef    = useRef<number | null>(null);

  // ── Earning summaries (derived from SWR cache) ────────────────────────────
  const earnTotals: Record<string, number> = {};
  (staking?.positions ?? []).forEach(p => {
    const coin = p.plan?.earnCoin ?? "USDT";
    earnTotals[coin] = (earnTotals[coin] ?? 0) + (p.pendingEarnings ?? 0);
  });
  const simpleEarnTotal = Object.values(earnTotals).reduce((s, v) => s + v, 0);
  const refBalance = referralStats?.marketer?.availableBalance ?? 0;

  // ── Derived ────────────────────────────────────────────────────────────────
  const livePrices: Record<string, number> = { USDT: 1, USDC: 1 };
  coins.forEach(c => { livePrices[c.symbol] = c.price; });

  const totalUSD = ASSETS.reduce((acc, sym) => {
    const bal    = walletBalances[sym]?.available ?? 0;
    const locked = walletBalances[sym]?.locked    ?? 0;
    return acc + (bal + locked) * (livePrices[sym] ?? COIN_PRICES[sym] ?? 0);
  }, 0) + refBalance;

  const depositAddress    = demoUser.depositAddress;
  const bscDepositAddress = demoUser.bscDepositAddress;
  const activeAddress     = network === "TRC20" ? depositAddress : bscDepositAddress;

  const avail = walletBalances[selectedAsset]?.available ?? 0;
  const wdFee = selectedAsset === "USDT"
    ? { fee: withdrawNetwork === "TRC20" ? adminFees.trc20 : adminFees.bsc, min: 10, network: withdrawNetwork === "TRC20" ? "TRON (TRC20)" : "BSC (BEP20)" }
    : WITHDRAWAL_FEES[selectedAsset];

  const filteredTxns = transactions.filter(tx => {
    if (tx.type === "staking_referral") return false;
    if (historyFilter === "all")        return true;
    if (historyFilter === "deposit")    return tx.type === "deposit";
    if (historyFilter === "withdrawal") return tx.type === "withdrawal";
    if (historyFilter === "transfer")   return tx.type === "transfer_in" || tx.type === "transfer_out";
    return !["deposit","withdrawal","transfer_in","transfer_out"].includes(tx.type);
  });
  const TX_PER_PAGE   = 15;
  const totalTxPages  = Math.max(1, Math.ceil(filteredTxns.length / TX_PER_PAGE));
  const paginatedTxns = filteredTxns.slice((txCurrentPage - 1) * TX_PER_PAGE, txCurrentPage * TX_PER_PAGE);

  const exportTxCSV = () => {
    const header = ["Date","Description","Type","Amount","Asset","Fee","Status"];
    const rows   = filteredTxns.map(tx => [
      tx.date, `"${tx.desc}"`, tx.type, tx.amount, tx.asset, tx.fee, tx.status,
    ]);
    const csv    = [header, ...rows].map(r => r.join(",")).join("\n");
    const url    = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a      = Object.assign(document.createElement("a"), { href: url, download: "transactions.csv" });
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // ── Effects ────────────────────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([
      fetch("/api/wallet").then(r => r.json()).then(d => {
        if (d.withdrawalFees)                 setAdminFees(d.withdrawalFees);
        if (d.transferLimits)                 setTransferLimits(d.transferLimits);
        if (d.whitelistEnforced !== undefined) setWlEnforced(d.whitelistEnforced);
      }).catch(() => {}),
      fetch("/api/coins").then(r => r.json()).then((platformCoins: any[]) => {
        const sorted = [...platformCoins].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        const withdrawable = new Set(sorted.filter((c: any) => c.isWithdrawable).map((c: any) => c.symbol as string));
        if (withdrawable.size > 0) setWithdrawableSymbols(withdrawable);
        if (sorted.length > 0) setPlatformCoinOrder(sorted.map((c: any) => c.symbol as string));
      }).catch(() => {}),
      fetchWhitelist(),
    ]).finally(() => setWalletApiLoaded(true));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setTick(n => n + 1), 10_000);
    return () => clearInterval(timer);
  }, []);

  const fetchIncoming = useCallback(async () => {
    try {
      const res = await fetch("/api/wallet/incoming");
      if (!res.ok) return;
      const { pending = [], unprocessed = [] } = await res.json();
      setIncoming([
        ...pending.map((t: any) => ({ ...t, confirmed: false })),
        ...unprocessed.map((t: any) => ({ ...t, confirmed: true })),
      ]);
    } catch {}
  }, []);

  const handleCreateWallet = async () => {
    setCreatingWallet(true);
    try {
      const res  = await fetch("/api/wallet/create-address", { method: "POST" });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? t("create_wallet_failed")); return; }
      toast.success(t("create_wallet_success"));
      await hydrate();
    } catch {
      toast.error(t("create_wallet_failed"));
    } finally {
      setCreatingWallet(false);
    }
  };

  const runDepositCheck = useCallback(async (silent = true) => {
    if (!depositAddress) return;
    if (!silent) setCheckingDeposit(true);
    try {
      const res  = await fetch("/api/wallet/check-deposit", { method: "POST" });
      const data = await res.json();
      setLastChecked(Date.now());
      if (data.credited > 0) {
        gtmEvent("deposit_credited", { asset: "USDT", amount: data.credited, network: "TRC20" });
        toast.success(t("deposit_credited_msg", { amount: data.credited }));
        await hydrate();
      }
      await fetchIncoming();
    } catch {
      if (!silent) toast.error(t("check_deposit_failed"));
    } finally {
      if (!silent) setCheckingDeposit(false);
    }
  }, [depositAddress, hydrate, fetchIncoming]);

  useEffect(() => {
    if (!depositAddress) return;
    if (!document.hidden) runDepositCheck(true);
    intervalRef.current = setInterval(() => { if (!document.hidden) runDepositCheck(true); }, POLL_INTERVAL_MS);
    const onVisibility = () => { if (!document.hidden) runDepositCheck(true); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [depositAddress, runDepositCheck]);

  const fetchIncomingBsc = useCallback(async () => {
    try {
      const res = await fetch("/api/wallet/incoming-bsc");
      if (!res.ok) return;
      const { unprocessed = [] } = await res.json();
      setIncomingBsc(unprocessed.map((t: any) => ({ ...t, confirmed: true })));
    } catch {}
  }, []);

  const runDepositCheckBsc = useCallback(async (silent = true) => {
    if (!bscDepositAddress) return;
    if (!silent) setCheckingDeposit(true);
    try {
      const res  = await fetch("/api/wallet/check-deposit-bsc", { method: "POST" });
      const data = await res.json();
      setLastChecked(Date.now());
      if (data.credited > 0) {
        gtmEvent("deposit_credited", { asset: "USDT", amount: data.credited, network: "BEP20" });
        toast.success(t("deposit_bsc_credited_msg", { amount: data.credited }));
        await hydrate();
      }
      await fetchIncomingBsc();
    } catch {
      if (!silent) toast.error(t("check_deposit_failed"));
    } finally {
      if (!silent) setCheckingDeposit(false);
    }
  }, [bscDepositAddress, hydrate, fetchIncomingBsc]);

  useEffect(() => {
    if (!bscDepositAddress) return;
    if (!document.hidden) runDepositCheckBsc(true);
    intervalRefBsc.current = setInterval(() => { if (!document.hidden) runDepositCheckBsc(true); }, POLL_INTERVAL_MS);
    const onVisibilityBsc = () => { if (!document.hidden) runDepositCheckBsc(true); };
    document.addEventListener("visibilitychange", onVisibilityBsc);
    return () => {
      if (intervalRefBsc.current) clearInterval(intervalRefBsc.current);
      document.removeEventListener("visibilitychange", onVisibilityBsc);
    };
  }, [bscDepositAddress, runDepositCheckBsc]);

  // Resend countdown for withdraw OTP
  useEffect(() => {
    if (wdResendIn <= 0) return;
    const t = setTimeout(() => setWdResendIn(r => r - 1), 1000);
    return () => clearTimeout(t);
  }, [wdResendIn]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleCopyAddress = () => {
    if (!activeAddress) return;
    navigator.clipboard.writeText(activeAddress).catch(() => {});
    gtmEvent("deposit_address_copied", { network });
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleManualCheck = () => network === "TRC20" ? runDepositCheck(false) : runDepositCheckBsc(false);

  const requestWdOtp = async () => {
    setWdOtpSending(true);
    try {
      const r = await fetch("/api/wallet/request-withdraw-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parseFloat(withdrawAmount) || 0,
          coin: selectedAsset,
          address: withdrawAddress,
        }),
      });
      const d = await r.json();
      if (!r.ok) { toast.error(d.error ?? t("send_otp_failed")); return; }
      setWdOtpSent(true);
      setWdResendIn(30);
      toast.success(t("otp_sent_msg"));
    } catch { toast.error(t("network_error")); }
    finally { setWdOtpSending(false); }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(withdrawAmount);
    if (!amt || amt <= 0)   { toast.error(t("enter_valid_amount")); return; }
    if (amt > avail)        { toast.error(t("insufficient_balance")); return; }
    if (!withdrawAddress)   { toast.error(t("enter_destination_addr")); return; }
    if (!/^\d{6}$/.test(wdOtp)) { toast.error(t("enter_valid_otp")); return; }
    if (!demoUser.totpEnabled && !wdOtpSent) { toast.error(t("send_otp_first")); return; }
    setWithdrawLoading(true);
    try {
      const res  = await fetch("/api/wallet", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "withdraw", asset: selectedAsset, amount: amt, address: withdrawAddress,
          otp: wdOtp,
          ...(selectedAsset === "USDT" && { network: withdrawNetwork }),
        }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || t("withdrawal_failed")); return; }
      gtmEvent("withdrawal_submitted", { asset: selectedAsset, amount: amt, network: selectedAsset === "USDT" ? withdrawNetwork : undefined });
      toast.success(data.message ?? t("withdrawal_submitted"));
      withdraw(selectedAsset, amt, withdrawAddress);
      setShowWithdraw(false);
    } catch {
      toast.error(t("network_error"));
    } finally {
      setWithdrawLoading(false);
    }
  };

  const openWithdraw = (asset: string) => {
    setSelectedAsset(asset); setWithdrawAmount(""); setWithdrawAddress(""); setWithdrawNetwork("TRC20");
    setWdOtp(""); setWdOtpSent(false); setWdResendIn(0);
    setShowWithdraw(true);
  };

  // ── Transfer handlers ──────────────────────────────────────────────────────
  const lookupUid = async () => {
    if (!/^\d{9}$/.test(txUid)) { setTxLookupError(t("enter_valid_uid")); return; }
    setTxLookupLoading(true); setTxLookupError(""); setTxRecipient(null);
    try {
      const res  = await fetch(`/api/wallet/lookup?uid=${txUid}`);
      const data = await res.json();
      if (!res.ok) { setTxLookupError(data.error ?? t("user_not_found")); return; }
      setTxRecipient(data);
    } catch { setTxLookupError(t("network_error")); }
    finally   { setTxLookupLoading(false); }
  };

  const resetTransfer = () => {
    setTxUid(""); setTxRecipient(null); setTxLookupError("");
    setTxAsset("USDT"); setTxAmount(""); setTxShowConfirm(false);
    setTxOtp(""); setTxOtpSent(false); setTxSuccess(false); setTxError("");
  };

  const requestOtp = async () => {
    setTxOtpSending(true); setTxError("");
    try {
      const res = await fetch("/api/wallet/transfer/request-otp", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientUid: txRecipient!.uid, asset: txAsset, amount: parseFloat(txAmount) }),
      });
      const data = await res.json();
      if (!res.ok) { setTxError(data.error ?? t("send_otp_failed")); return; }
      setTxOtpSent(true);
      toast.success(t("otp_sent_msg"));
    } catch { setTxError(t("network_error")); }
    finally   { setTxOtpSending(false); }
  };

  const submitTransfer = async () => {
    setTxSubmitting(true); setTxError("");
    try {
      const res = await fetch("/api/wallet/transfer", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientUid: txRecipient!.uid, asset: txAsset, amount: parseFloat(txAmount), otp: txOtp }),
      });
      const data = await res.json();
      if (!res.ok) { setTxError(data.error ?? t("transfer_failed")); return; }
      setTxSuccess(true);
      toast.success(t("transfer_sent_toast", { amount: txAmount, asset: txAsset, name: txRecipient!.name }));
      await hydrate();
    } catch { setTxError(t("network_error")); }
    finally   { setTxSubmitting(false); }
  };

  const openTransferConfirm = () => {
    const amt = parseFloat(txAmount);
    const bal = walletBalances[txAsset]?.available ?? 0;
    if (!txRecipient)                       { toast.error(t("lookup_recipient_first")); return; }
    if (!amt || amt <= 0)                   { toast.error(t("enter_amount")); return; }
    if (amt < transferLimits.min)           { toast.error(t("min_transfer_error", { min: transferLimits.min, asset: txAsset })); return; }
    if (amt > transferLimits.max)           { toast.error(t("max_transfer_error", { max: transferLimits.max, asset: txAsset })); return; }
    if (amt > bal)                          { toast.error(t("insufficient_balance")); return; }
    setTxOtp(""); setTxOtpSent(false); setTxError(""); setTxShowConfirm(true);
  };

  // QR scanner
  const startScanner = async () => {
    setScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        scanFrame();
      }
    } catch { toast.error(t("camera_denied")); setScanning(false); }
  };

  const stopScanner = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    streamRef.current = null; rafRef.current = null; setScanning(false);
  };

  const scanFrame = () => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(scanFrame); return;
    }
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    import("jsqr").then(({ default: jsQR }) => {
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      if (code?.data && /^\d{9}$/.test(code.data)) {
        stopScanner();
        setTxUid(code.data);
        setTransferTab("send");
        setActiveTab("transfer");
        toast.success(t("qr_scanned_msg"));
      } else {
        rafRef.current = requestAnimationFrame(scanFrame);
      }
    });
  };

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto w-full">

      {/* ═══════════════ PORTFOLIO HEADER ═══════════════ */}
      <div className="relative bg-ex-card border border-ex-border rounded-2xl p-6 mb-4 overflow-hidden shadow-lg">
        {/* Ambient glows */}
        <div className="absolute top-0 right-0 w-72 h-72 bg-ex-yellow/[0.07] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-56 h-56 bg-ex-blue/[0.06] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent pointer-events-none" />

        <div className="relative">
          <div className="flex items-start justify-between mb-6">
            <div>
              <div className="flex items-center gap-2 text-gray-600 text-[11px] mb-3 uppercase tracking-[0.15em] font-semibold">
                <Wallet className="w-3 h-3" />
                <span>{t("total_portfolio_value")}</span>
              </div>
              <div className="text-4xl sm:text-5xl font-black font-num tracking-tight leading-none text-white">
                {hideBalance
                  ? <span className="text-white/20 select-none">$•••••••</span>
                  : !walletLoaded
                    ? <span className="inline-block h-10 w-40 skeleton" />
                    : `$${fmtUsd(totalUSD)}`}
              </div>
              <div className="mt-2.5 text-xs text-gray-600">
                {t("active_assets", { count: ASSETS.filter(a => (walletBalances[a]?.available ?? 0) > 0).length })}
              </div>
            </div>
            <button onClick={() => setHideBalance(!hideBalance)}
              className="flex items-center gap-1.5 text-gray-500 hover:text-gray-300 px-3 py-2 bg-ex-card2 hover:bg-ex-border border border-ex-border rounded-xl transition-all">
              {hideBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span className="hidden sm:inline text-xs font-medium">{hideBalance ? t("show_balance") : t("hide_balance")}</span>
            </button>
          </div>

          {/* Quick action buttons */}
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: t("deposit_tab"),  icon: <ArrowDownLeft className="w-4 h-4" />, color: "text-ex-green  bg-ex-green/[0.12]  border-ex-green/20  hover:bg-ex-green/20",  action: () => setActiveTab("deposit") },
              { label: t("withdraw_tab"), icon: <ArrowUpRight  className="w-4 h-4" />, color: "text-ex-red    bg-ex-red/[0.12]    border-ex-red/20    hover:bg-ex-red/20",    action: () => { setSelectedAsset("USDT"); setWithdrawAmount(""); setWithdrawAddress(""); setWithdrawNetwork("TRC20"); setShowWithdraw(true); } },
              { label: t("transfer_tab"), icon: <Send          className="w-4 h-4" />, color: "text-ex-yellow bg-ex-yellow/[0.12] border-ex-yellow/20 hover:bg-ex-yellow/20", action: () => setActiveTab("transfer") },
              { label: t("history_tab"),  icon: <History       className="w-4 h-4" />, color: "text-ex-blue   bg-ex-blue/[0.12]   border-ex-blue/20   hover:bg-ex-blue/20",   action: () => setActiveTab("history") },
            ].map(btn => (
              <button key={btn.label} onClick={btn.action}
                className={`flex flex-col items-center gap-2 py-4 rounded-xl border transition-all active:scale-95 ${btn.color}`}>
                {btn.icon}
                <span className="text-[11px] font-bold tracking-wide">{btn.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ═══════════════ TAB NAVIGATION ═══════════════ */}
      <div className="flex bg-ex-card2 border border-ex-border rounded-xl p-1 mb-4 gap-1 overflow-x-auto scrollbar-hide">
        {([
          { id: "overview"   as const, labelKey: "overview_tab",   icon: <LayoutGrid    className="w-3.5 h-3.5" /> },
          { id: "assets"     as const, labelKey: "assets_tab",     icon: <Layers        className="w-3.5 h-3.5" /> },
          { id: "deposit"    as const, labelKey: "deposit_tab",    icon: <ArrowDownLeft className="w-3.5 h-3.5" /> },
          { id: "transfer"   as const, labelKey: "transfer_tab",   icon: <Send          className="w-3.5 h-3.5" /> },
          { id: "history"    as const, labelKey: "history_tab",    icon: <History       className="w-3.5 h-3.5" /> },
          { id: "whitelist"  as const, labelKey: "whitelist_tab",  icon: <ShieldCheck   className="w-3.5 h-3.5" /> },
        ]).map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 flex-1 justify-center px-3 py-2.5 text-xs font-bold whitespace-nowrap rounded-lg transition-all ${
              activeTab === tab.id
                ? "bg-ex-card2 text-ex-yellow shadow-sm border border-ex-border"
                : "text-gray-600 hover:text-gray-400"
            }`}>
            {tab.icon}
            <span className="hidden sm:inline">{t(tab.labelKey)}</span>
            <span className="sm:hidden">{t(tab.labelKey).slice(0,3)}</span>
          </button>
        ))}
      </div>

      {/* ═══════════════ TAB: OVERVIEW ═══════════════ */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* Asset grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {ASSETS.map(sym => {
              const bal    = walletBalances[sym]?.available ?? 0;
              const locked = walletBalances[sym]?.locked    ?? 0;
              const price  = livePrices[sym] ?? COIN_PRICES[sym] ?? 0;
              const usd    = (bal + locked) * price;
              const pct    = totalUSD > 0 ? (usd / totalUSD) * 100 : 0;
              const coin   = coins.find(c => c.symbol === sym);
              const imgSrc = coin?.image ?? ASSET_IMAGES[sym];
              const hasBalance = bal + locked > 0;
              return (
                <div key={sym}
                  className={`bg-gradient-to-br from-ex-card to-ex-card/80 border rounded-2xl p-4 transition-all ${
                    hasBalance ? "border-ex-border hover:border-ex-yellow/30 hover:shadow-lg hover:shadow-ex-yellow/5 cursor-pointer" : "border-ex-border/30 opacity-40"
                  }`}
                  onClick={() => hasBalance && setActiveTab("assets")}>
                  <div className="flex items-center gap-2.5 mb-3">
                    {imgSrc
                      ? <img src={imgSrc} alt={sym} className="w-8 h-8 rounded-full ring-1 ring-white/10" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                      : <div className="w-8 h-8 rounded-full bg-ex-card2 flex items-center justify-center text-xs font-black ring-1 ring-white/10">{sym[0]}</div>}
                    <div>
                      <div className="font-bold text-sm">{sym}</div>
                      <div className="text-[10px] text-gray-500">{coin?.name ?? sym}</div>
                    </div>
                  </div>
                  <div className="font-semibold font-num text-sm mb-0.5">
                    {hideBalance ? "••••" : fmtCoin(bal, sym)}
                  </div>
                  <div className="text-xs text-gray-500 mb-2">
                    {hideBalance ? "••" : `$${fmtUsd(usd)}`}
                  </div>
                  <div className="h-1 bg-ex-bg rounded-full overflow-hidden">
                    <div className="h-full bg-ex-yellow/70 rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%` }} />
                  </div>
                  {locked > 0 && (
                    <div className="mt-1.5 text-[10px] text-purple-400 font-semibold">{t("locked_amount", { amount: fmtCoin(locked, sym) })}</div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Earnings summary */}
          {(simpleEarnTotal > 0 || refBalance > 0) && (
            <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">{t("earnings_summary")}</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-ex-card2 border border-ex-border rounded-xl p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Zap className="w-3.5 h-3.5 text-ex-yellow" />
                    <span className="text-xs text-gray-500 font-semibold">{t("simple_earn_label")}</span>
                  </div>
                  <div className="font-black text-ex-yellow">
                    {hideBalance ? "••••" : Object.entries(earnTotals).length > 0
                      ? Object.entries(earnTotals).map(([coin, amt]) => `${fmtCoin(amt, coin)} ${coin}`).join(" + ")
                      : `${fmtCoin(simpleEarnTotal, "USDT")} USDT`}
                  </div>
                  <div className="text-[10px] text-gray-600 mt-0.5">{t("pending_earnings")}</div>
                </div>
                <div className="bg-ex-card2 border border-ex-border rounded-xl p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="w-3.5 h-3.5 text-ex-green" />
                    <span className="text-xs text-gray-500 font-semibold">{t("referral_wallet")}</span>
                  </div>
                  <div className="font-black text-ex-green">
                    {hideBalance ? "••••" : `${fmtCoin(refBalance, "USDT")} USDT`}
                  </div>
                  <div className="text-[10px] text-gray-600 mt-0.5">{t("available_to_transfer")}</div>
                </div>
              </div>
            </div>
          )}

          {/* Recent activity */}
          <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-ex-border flex items-center justify-between">
              <h3 className="font-semibold text-sm text-gray-200">{t("recent_activity")}</h3>
              <button onClick={() => setActiveTab("history")}
                className="text-xs text-ex-yellow/80 hover:text-ex-yellow font-semibold transition-colors">{t("view_all_btn")} →</button>
            </div>
            {transactions.length === 0 ? (
              <div className="text-center py-10 text-gray-600">
                <Clock className="w-7 h-7 mx-auto mb-2 opacity-30" />
                <p className="text-sm">{t("no_transactions_yet")}</p>
              </div>
            ) : (
              <div className="divide-y divide-ex-border/50">
                {transactions.slice(0, 5).map(tx => (
                  <TxRow key={tx.id} tx={tx} hideBalance={hideBalance} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════ TAB: ASSETS ═══════════════ */}
      {activeTab === "assets" && (
        <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-ex-border flex items-center justify-between">
            <h2 className="font-bold">{t("your_assets_title")}</h2>
            <span className="text-xs text-gray-500">{t("assets_count", { count: ASSETS.length })}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead>
                <tr className="text-xs text-gray-600 border-b border-ex-border/50 bg-ex-card2/30">
                  <th className="text-left px-5 py-3 font-semibold">{t("th_asset")}</th>
                  <th className="text-right px-5 py-3 font-semibold">{t("th_available")}</th>
                  <th className="text-right px-5 py-3 font-semibold hidden md:table-cell">{t("th_locked")}</th>
                  <th className="text-right px-5 py-3 font-semibold hidden md:table-cell">{t("th_usd")}</th>
                  <th className="text-center px-5 py-3 font-semibold">{t("th_actions")}</th>
                </tr>
              </thead>
              <tbody>
                {ASSETS.map(sym => {
                  const bal    = walletBalances[sym]?.available ?? 0;
                  const locked = walletBalances[sym]?.locked    ?? 0;
                  const price  = livePrices[sym] ?? COIN_PRICES[sym] ?? 0;
                  const usd    = (bal + locked) * price;
                  const coin   = coins.find(c => c.symbol === sym);
                  const imgSrc = coin?.image ?? ASSET_IMAGES[sym];
                  return (
                    <tr key={sym} className="border-b border-ex-border/40 last:border-0 hover:bg-ex-card2/30 transition-colors group">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {imgSrc
                            ? <img src={imgSrc} alt={sym} className="w-9 h-9 rounded-full ring-1 ring-white/10" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                            : <div className="w-9 h-9 rounded-full bg-ex-card2 flex items-center justify-center text-xs font-black ring-1 ring-white/10">{sym[0]}</div>}
                          <div>
                            <div className="font-bold">{sym}</div>
                            <div className="text-xs text-gray-500">{coin?.name ?? (sym === "USDT" ? "Tether" : sym)}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right font-num font-semibold">
                        {hideBalance ? "••••" : fmtCoin(bal, sym)}
                      </td>
                      <td className="px-5 py-4 text-right font-num hidden md:table-cell">
                        {hideBalance ? "••••" : locked > 0
                          ? <span className="text-purple-400 font-semibold">{fmtCoin(locked, sym)}</span>
                          : <span className="text-gray-600">-</span>}
                      </td>
                      <td className="px-5 py-4 text-right font-num hidden md:table-cell text-gray-300">
                        {hideBalance ? "••••" : `$${fmtUsd(usd)}`}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button onClick={() => setActiveTab("deposit")}
                            className="px-2.5 py-1.5 bg-ex-green/10 text-ex-green text-xs font-bold rounded-lg hover:bg-ex-green/20 border border-ex-green/20 transition-colors flex items-center gap-1">
                            <ArrowDownLeft className="w-3 h-3" /> {t("deposit_btn")}
                          </button>
                          <button onClick={() => openWithdraw(sym)} disabled={bal <= 0 || !withdrawableSymbols.has(sym)}
                            title={!withdrawableSymbols.has(sym) ? "Withdrawal not available for this coin" : undefined}
                            className="px-2.5 py-1.5 bg-ex-card2 text-gray-300 text-xs font-bold rounded-lg hover:bg-ex-border border border-ex-border transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1">
                            <ArrowUpRight className="w-3 h-3" /> {t("withdraw_btn")}
                          </button>
                          <button onClick={() => { setTxAsset(sym); setActiveTab("transfer"); }} disabled={bal <= 0}
                            className="px-2.5 py-1.5 bg-ex-yellow/10 text-ex-yellow text-xs font-bold rounded-lg hover:bg-ex-yellow/20 border border-ex-yellow/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1">
                            <Send className="w-3 h-3" /> {t("transfer_tab")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════ TAB: DEPOSIT ═══════════════ */}
      {activeTab === "deposit" && (
        <div className="max-w-md mx-auto">
          <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden shadow-xl shadow-black/20">
            {/* Header */}
            <div className="px-6 py-5 border-b border-ex-border flex items-center justify-between bg-gradient-to-r from-ex-green/[0.05] to-transparent">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-ex-green/15 border border-ex-green/20 flex items-center justify-center shadow-lg shadow-ex-green/10">
                  <ArrowDownLeft className="w-5 h-5 text-ex-green" />
                </div>
                <div>
                  <h2 className="font-bold text-white">{t("deposit_usdt_title")}</h2>
                  <p className="text-xs text-gray-500">{t("deposit_usdt_subtitle")}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs bg-ex-green/10 border border-ex-green/20 rounded-full px-2.5 py-1">
                <span className="w-1.5 h-1.5 rounded-full bg-ex-green animate-pulse" />
                <span className="text-ex-green font-semibold">
                  {lastChecked ? timeAgo(lastChecked) : t("live_badge")}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* Network selector */}
              <div className="flex p-1 bg-ex-bg border border-ex-border rounded-xl gap-1">
                {(["TRC20", "BEP20"] as const).map(n => (
                  <button key={n} onClick={() => setNetwork(n)}
                    className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-all ${
                      network === n
                        ? n === "TRC20"
                          ? "bg-red-500/20 text-red-400 shadow-sm"
                          : "bg-yellow-500/20 text-yellow-400 shadow-sm"
                        : "text-gray-500 hover:text-white"
                    }`}>
                    {n === "TRC20" ? "🔴 TRC20" : "🟡 BEP20"}
                  </button>
                ))}
              </div>

              {activeAddress ? (
                <>
                  {/* QR Code */}
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-5 bg-white rounded-2xl shadow-md">
                      <QRCodeSVG value={activeAddress} size={160} bgColor="#ffffff" fgColor="#000000" level="M" />
                    </div>
                    <div className="w-full font-mono text-xs text-gray-300 break-all bg-ex-bg rounded-xl p-3 select-all border border-ex-border text-center leading-relaxed">
                      {activeAddress}
                    </div>
                  </div>

                  {/* Incoming deposits */}
                  {(network === "TRC20" ? incoming : incomingBsc).map(tx => (
                    <div key={tx.txHash}
                      className={`flex items-center justify-between p-3 rounded-xl border text-xs ${
                        tx.confirmed ? "bg-ex-yellow/10 border-ex-yellow/30" : "bg-ex-blue/10 border-ex-blue/30"
                      }`}>
                      <div className="flex items-center gap-2">
                        {tx.confirmed
                          ? <Zap className="w-3.5 h-3.5 text-ex-yellow" />
                          : <Radio className="w-3.5 h-3.5 text-ex-blue animate-pulse" />}
                        <span className={`font-bold ${tx.confirmed ? "text-ex-yellow" : "text-ex-blue"}`}>
                          {tx.confirmed ? t("deposit_detected_label") : t("incoming")}
                        </span>
                      </div>
                      <span className="font-bold font-num text-ex-green">+{fmtCoin(tx.amount, "USDT")} USDT</span>
                    </div>
                  ))}

                  {/* Action buttons */}
                  <div className="flex gap-2">
                    <button onClick={handleCopyAddress}
                      className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold border transition-all active:scale-95 ${
                        copied
                          ? "bg-ex-green/15 text-ex-green border-ex-green/30"
                          : "bg-ex-card2 text-white border-ex-border hover:bg-ex-border"
                      }`}>
                      {copied ? <><CheckCircle className="w-4 h-4" /> {t("copied_btn")}</> : <><Copy className="w-4 h-4" /> {t("copy_address_btn")}</>}
                    </button>
                    <button onClick={handleManualCheck} disabled={checkingDeposit}
                      className="px-4 flex items-center gap-2 py-3 bg-ex-blue/10 text-ex-blue border border-ex-blue/20 rounded-xl text-sm font-bold hover:bg-ex-blue/20 transition-colors disabled:opacity-50">
                      {checkingDeposit
                        ? <Loader2 className="w-4 h-4 animate-spin" />
                        : <RefreshCw className="w-4 h-4" />}
                      <span className="hidden sm:inline">{t("check_btn")}</span>
                    </button>
                  </div>

                  {/* Info grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {(network === "TRC20" ? [
                      { label: t("info_network"),        value: "TRON (TRC20)" },
                      { label: t("info_min_deposit"),    value: "1 USDT" },
                      { label: t("info_confirmations"),  value: "20 blocks" },
                      { label: t("info_credit_time"),    value: "~1–5 min" },
                    ] : [
                      { label: t("info_network"),        value: "BSC (BEP20)" },
                      { label: t("info_min_deposit"),    value: "1 USDT" },
                      { label: t("info_confirmations"),  value: "15 blocks" },
                      { label: t("info_credit_time"),    value: "~1–3 min" },
                    ]).map(r => (
                      <div key={r.label} className="bg-ex-card2 border border-ex-border/50 rounded-xl p-3">
                        <div className="text-gray-600 mb-0.5">{r.label}</div>
                        <div className="font-bold">{r.value}</div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-start gap-2.5 bg-ex-yellow/8 border border-ex-yellow/25 rounded-xl p-3 text-xs text-ex-yellow">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      Only send USDT via <strong>{network === "TRC20" ? "TRON (TRC20)" : "BSC (BEP20)"}</strong> to this address.
                      Sending other networks will result in <strong>permanent loss</strong>.
                    </span>
                  </div>
                </>
              ) : (
                /* ── No deposit address: Create Wallet ── */
                <div className="flex flex-col items-center gap-5 py-4">
                  {/* Icon */}
                  <div className="relative">
                    <div className="w-20 h-20 rounded-2xl bg-ex-green/10 border border-ex-green/20 flex items-center justify-center shadow-lg shadow-ex-green/10">
                      <Wallet className="w-9 h-9 text-ex-green" />
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-ex-bg border border-ex-border flex items-center justify-center">
                      <Plus className="w-3.5 h-3.5 text-ex-green" />
                    </div>
                  </div>

                  {/* Text */}
                  <div className="text-center space-y-1.5">
                    <h3 className="text-base font-bold text-white">{t("create_wallet_title")}</h3>
                    <p className="text-xs text-gray-400 leading-relaxed max-w-[260px]">{t("create_wallet_desc")}</p>
                  </div>

                  {/* Feature pills */}
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      { icon: <Shield className="w-3 h-3" />, label: t("create_wallet_secure") },
                      { icon: <Zap className="w-3 h-3" />    , label: t("create_wallet_instant") },
                      { icon: <RefreshCw className="w-3 h-3" />, label: t("create_wallet_onetime") },
                    ].map(f => (
                      <span key={f.label} className="flex items-center gap-1.5 text-xs font-medium text-gray-300 bg-ex-card2 border border-ex-border rounded-full px-2.5 py-1">
                        <span className="text-ex-green">{f.icon}</span>
                        {f.label}
                      </span>
                    ))}
                  </div>

                  {/* Create button */}
                  <button
                    onClick={handleCreateWallet}
                    disabled={creatingWallet}
                    className="w-full flex items-center justify-center gap-2 py-3.5 bg-ex-green text-black font-black rounded-xl text-sm hover:bg-green-400 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-ex-green/20">
                    {creatingWallet
                      ? <><Loader2 className="w-4 h-4 animate-spin" />{t("create_wallet_creating")}</>
                      : <><Wallet className="w-4 h-4" />{t("create_wallet_btn")}</>
                    }
                  </button>

                  {/* Security notice */}
                  <div className="flex items-start gap-2 bg-ex-blue/8 border border-ex-blue/20 rounded-xl p-3 text-xs text-ex-blue w-full">
                    <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{t("create_wallet_security_note")}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════ TAB: TRANSFER ═══════════════ */}
      {activeTab === "transfer" && (
        <div className="max-w-xl mx-auto">
          <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
            {/* Sub-tabs */}
            <div className="flex p-1 m-4 bg-ex-bg border border-ex-border rounded-xl gap-1">
              {(["send", "myqr"] as const).map(tab => (
                <button key={tab} onClick={() => setTransferTab(tab)}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                    transferTab === tab
                      ? "bg-ex-card text-white shadow-sm"
                      : "text-gray-500 hover:text-gray-300"
                  }`}>
                  {tab === "send"
                    ? <><Send className="w-4 h-4" /> {t("transfer_send_sub")}</>
                    : <><QrCode className="w-4 h-4" /> {t("transfer_myqr_sub")}</>}
                </button>
              ))}
            </div>

            <div className="px-5 pb-6">
              {/* Free badge */}
              <div className="flex items-center justify-center mb-5">
                <span className="text-xs bg-ex-green/10 text-ex-green border border-ex-green/25 rounded-full px-3 py-1 font-bold">
                  ✓ {t("transfer_free_msg")}
                </span>
              </div>

              {transferTab === "send" && (
                <div className="space-y-5">
                  {/* Recipient UID */}
                  <div>
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">{t("recipient_uid_label")}</label>
                    <div className="flex gap-2">
                      <input
                        className="ex-input font-mono flex-1 text-lg tracking-[0.2em] text-center"
                        type="text" maxLength={9} placeholder="· · · · · · · · ·"
                        value={txUid}
                        onChange={e => { setTxUid(e.target.value.replace(/\D/g, "").slice(0, 9)); setTxRecipient(null); setTxLookupError(""); }}
                        onKeyDown={e => e.key === "Enter" && lookupUid()}
                      />
                      <button
                        onClick={() => { setTransferTab("myqr"); setTimeout(startScanner, 100); }}
                        title="Scan QR"
                        className="w-12 flex items-center justify-center bg-ex-card2 border border-ex-border rounded-xl text-gray-400 hover:text-ex-blue hover:border-ex-blue/40 transition-colors">
                        <ScanLine className="w-5 h-5" />
                      </button>
                      <button onClick={lookupUid} disabled={txLookupLoading || txUid.length !== 9}
                        className="px-5 py-2 bg-ex-yellow text-black rounded-xl text-sm font-black hover:bg-yellow-400 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed">
                        {txLookupLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : t("find_btn")}
                      </button>
                    </div>
                    {txLookupError && (
                      <p className="text-xs text-ex-red mt-2 flex items-center gap-1.5">
                        <AlertTriangle className="w-3 h-3 shrink-0" /> {txLookupError}
                      </p>
                    )}
                    {txRecipient && (
                      <div className="mt-3 flex items-center gap-3 bg-ex-green/10 border border-ex-green/25 rounded-xl px-4 py-3">
                        <div className="w-9 h-9 rounded-full bg-ex-green/20 flex items-center justify-center shrink-0 font-black text-ex-green">
                          {txRecipient.name[0].toUpperCase()}
                        </div>
                        <div className="flex-1">
                          <div className="font-bold text-sm text-ex-green">{txRecipient.name}</div>
                          <div className="text-xs text-gray-500">UID: {txRecipient.uid}</div>
                        </div>
                        <button onClick={() => { setTxUid(""); setTxRecipient(null); }}
                          className="text-gray-600 hover:text-white p-1 rounded-lg hover:bg-ex-card2 transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Asset selector */}
                  <div>
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">{t("asset_label")}</label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {ASSETS.map(a => (
                        <button key={a} onClick={() => setTxAsset(a)}
                          className={`py-2 rounded-lg text-xs font-black transition-all ${
                            txAsset === a
                              ? "bg-ex-yellow text-black scale-105 shadow-md shadow-ex-yellow/20"
                              : "bg-ex-card2 text-gray-400 hover:text-white border border-ex-border hover:border-gray-600"
                          }`}>
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Amount */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t("transfer_amount_label")}</label>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-gray-600">{t("th_available")}:</span>
                        <span className="font-bold text-white">
                          {fmtCoin(walletBalances[txAsset]?.available ?? 0, txAsset)} {txAsset}
                        </span>
                        <button onClick={() => setTxAmount(String(walletBalances[txAsset]?.available ?? 0))}
                          className="text-ex-yellow hover:underline font-black">{t("max_btn")}</button>
                      </div>
                    </div>
                    <div className="relative">
                      <input className="ex-input font-num w-full text-xl pr-20" type="number" step="any" min="0"
                        placeholder="0.00"
                        value={txAmount} onChange={e => setTxAmount(e.target.value)} />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-black text-gray-500">{txAsset}</span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 px-0.5">
                      <span>{t("transfer_min_label")} <span className="font-num text-gray-400">{transferLimits.min.toLocaleString()} {txAsset}</span></span>
                      <span>{t("transfer_max_label")} <span className="font-num text-gray-400">{transferLimits.max.toLocaleString()} {txAsset}</span></span>
                    </div>
                  </div>

                  <button onClick={openTransferConfirm}
                    disabled={!txRecipient || !txAmount || parseFloat(txAmount) <= 0}
                    className="btn-primary w-full py-4 text-base font-black flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-all">
                    <Send className="w-5 h-5" /> {t("review_transfer_btn")} <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}

              {transferTab === "myqr" && (
                <div className="flex flex-col items-center gap-5">
                  {!scanning ? (
                    <>
                      <p className="text-sm text-gray-400 text-center">
                        {t("share_uid_desc")}
                      </p>
                      {demoUser.uid ? (
                        <>
                          <div className="p-5 bg-white rounded-2xl shadow-lg">
                            <QRCodeSVG value={String(demoUser.uid)} size={180} bgColor="#ffffff" fgColor="#000000" level="M" />
                          </div>
                          <div className="text-center bg-ex-card2 border border-ex-border rounded-xl px-8 py-5 w-full">
                            <div className="text-xs text-gray-500 uppercase tracking-widest mb-2">{t("your_uid_title")}</div>
                            <div className="text-3xl font-black font-mono tracking-[0.4em] text-white">{demoUser.uid}</div>
                          </div>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(String(demoUser.uid)).catch(() => {});
                              setMyUidCopied(true); setTimeout(() => setMyUidCopied(false), 2500);
                            }}
                            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold border transition-all active:scale-95 ${
                              myUidCopied
                                ? "bg-ex-green/15 text-ex-green border-ex-green/30"
                                : "bg-ex-card2 text-white border-ex-border hover:bg-ex-border"
                            }`}>
                            {myUidCopied ? <><CheckCircle className="w-4 h-4" /> {t("copied_btn")}</> : <><Copy className="w-4 h-4" /> {t("copy_uid_btn")}</>}
                          </button>
                        </>
                      ) : (
                        <div className="text-sm text-gray-500">{t("uid_not_assigned")}</div>
                      )}
                      <button onClick={startScanner}
                        className="w-full flex items-center justify-center gap-2 py-3 bg-ex-card2 border border-ex-border rounded-xl text-sm font-bold hover:bg-ex-border transition-colors">
                        <ScanLine className="w-4 h-4 text-ex-blue" /> {t("scan_qr_code_btn")}
                      </button>
                    </>
                  ) : (
                    <div className="w-full flex flex-col items-center gap-4">
                      <p className="text-sm text-gray-400">{t("point_camera_msg")}</p>
                      <div className="relative rounded-2xl overflow-hidden bg-black w-full max-w-xs aspect-square border-2 border-ex-yellow/40">
                        <video ref={videoRef} className="w-full h-full object-cover" muted playsInline autoPlay />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-48 h-48 border-2 border-ex-yellow rounded-2xl" style={{ boxShadow: "0 0 0 9999px rgba(0,0,0,0.5)" }} />
                        </div>
                        <canvas ref={canvasRef} className="hidden" />
                      </div>
                      <button onClick={stopScanner}
                        className="flex items-center gap-2 px-6 py-2.5 bg-ex-red/10 border border-ex-red/30 text-ex-red rounded-xl text-sm font-bold hover:bg-ex-red/20 transition-colors">
                        <X className="w-4 h-4" /> {t("scan_cancel")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════ TAB: HISTORY ═══════════════ */}
      {activeTab === "history" && (
        <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 border-b border-ex-border flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold">{t("transaction_history")}</h2>
              <p className="text-xs text-gray-500 mt-0.5">{t("records_count", { count: filteredTxns.length })}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex gap-1 p-1 bg-ex-card2 rounded-xl border border-ex-border">
                {(["all", "deposit", "withdrawal", "transfer", "other"] as const).map(f => (
                  <button key={f} onClick={() => { setHistoryFilter(f); setTxCurrentPage(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                      historyFilter === f ? "bg-ex-yellow text-black shadow-sm" : "text-gray-400 hover:text-white"
                    }`}>
                    {t(`filter_${f}` as "filter_all")}
                  </button>
                ))}
              </div>
              <button onClick={exportTxCSV}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-ex-card2 border border-ex-border text-xs font-semibold text-gray-400 hover:text-white hover:border-ex-yellow transition-all">
                <Download className="w-3.5 h-3.5" /> {t("export_csv")}
              </button>
            </div>
          </div>

          {filteredTxns.length === 0 ? (
            <div className="text-center py-16 text-gray-600">
              <Clock className="w-8 h-8 mx-auto mb-3 opacity-30" />
              <p className="text-sm">{t("no_transactions_found")}</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px]">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-gray-500 border-b border-ex-border bg-ex-card2/30">
                      <th className="text-left px-5 py-3 font-semibold">{t("th_date")}</th>
                      <th className="text-left px-5 py-3 font-semibold">{t("th_description")}</th>
                      <th className="text-right px-5 py-3 font-semibold">{t("th_amount")}</th>
                      <th className="text-right px-5 py-3 font-semibold hidden md:table-cell">{t("th_fee")}</th>
                      <th className="text-right px-5 py-3 font-semibold">{t("th_status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ex-border/30">
                    {paginatedTxns.map(tx => {
                      const isInc = ["deposit","loan_credit","refund","reward","unstake","transfer_in","staking_claim","staking_referral","staking_earning","convert_in"].includes(tx.type);
                      const isOut = ["withdrawal","fee","stake","transfer_out","convert_out"].includes(tx.type);
                      return (
                        <tr key={tx.id} className="hover:bg-ex-card2/25 transition-colors group">
                          <td className="px-5 py-4 text-xs text-gray-400 whitespace-nowrap font-mono">{tx.date}</td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <TxIcon type={tx.type} />
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-white/90 truncate max-w-[200px] leading-tight">{tx.desc}</div>
                                {tx.txHash && (
                                  <a href={tx.desc?.includes("BEP20") ? `${BSC_SCAN}/${tx.txHash}` : `${TRON_SCAN}/${tx.txHash}`}
                                    target="_blank" rel="noopener noreferrer"
                                    className="text-[11px] font-mono text-ex-blue hover:underline inline-flex items-center gap-0.5 mt-0.5"
                                    onClick={e => e.stopPropagation()}>
                                    {tx.txHash.slice(0, 12)}… <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className={`px-5 py-4 text-right font-semibold font-num text-sm whitespace-nowrap ${isInc ? "text-ex-green" : isOut ? "text-ex-red" : "text-gray-300"}`}>
                            {isInc ? "+" : "−"}{hideBalance ? "••••" : fmtCoin(tx.amount, tx.asset)}
                            <span className="text-xs font-normal text-gray-500 ml-1">{tx.asset}</span>
                          </td>
                          <td className="px-5 py-4 text-right text-xs text-gray-500 hidden md:table-cell whitespace-nowrap">
                            {(tx.fee ?? 0) > 0 ? <span>{fmtCoin(tx.fee ?? 0, tx.asset)} <span className="text-gray-600">{tx.asset}</span></span> : <span className="text-gray-700">-</span>}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <StatusChip status={tx.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-5 py-3.5 border-t border-ex-border flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-gray-500">
                  {t("pagination_info", { from: (txCurrentPage - 1) * TX_PER_PAGE + 1, to: Math.min(txCurrentPage * TX_PER_PAGE, filteredTxns.length), total: filteredTxns.length })}
                </span>
                <div className="flex items-center gap-1">
                  <button disabled={txCurrentPage === 1} onClick={() => setTxCurrentPage(p => p - 1)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg border border-ex-border text-gray-400 hover:text-white hover:border-gray-500 disabled:opacity-30 disabled:cursor-not-allowed transition-all">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {Array.from({ length: totalTxPages }, (_, i) => i + 1).filter(p =>
                    p === 1 || p === totalTxPages || Math.abs(p - txCurrentPage) <= 1
                  ).reduce<(number | "…")[]>((acc, p, idx, arr) => {
                    if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("…");
                    acc.push(p);
                    return acc;
                  }, []).map((p, i) =>
                    p === "…"
                      ? <span key={`e${i}`} className="w-8 h-8 flex items-center justify-center text-xs text-gray-600">…</span>
                      : <button key={p} onClick={() => setTxCurrentPage(p as number)}
                          className={`w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                            txCurrentPage === p ? "bg-ex-yellow text-black" : "text-gray-400 hover:text-white hover:bg-ex-card2 border border-transparent hover:border-ex-border"
                          }`}>{p}</button>
                  )}
                  <button disabled={txCurrentPage === totalTxPages} onClick={() => setTxCurrentPage(p => p + 1)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg border border-ex-border text-gray-400 hover:text-white hover:border-gray-500 disabled:opacity-30 disabled:cursor-not-allowed transition-all">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ═══════════════ TRANSFER CONFIRM MODAL ═══════════════ */}
      {txShowConfirm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-ex-card border border-ex-border rounded-2xl w-full max-w-sm shadow-2xl">
            {txSuccess ? (
              <div className="p-8 text-center">
                <div className="w-16 h-16 rounded-full bg-ex-green/15 border border-ex-green/30 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-9 h-9 text-ex-green" />
                </div>
                <h3 className="text-xl font-black mb-1">{t("transfer_complete_title")}</h3>
                <p className="text-gray-400 text-sm mb-6">
                  {t("transfer_sent_desc", { amount: txAmount, asset: txAsset, name: txRecipient?.name ?? "" })}
                </p>
                <button onClick={resetTransfer} className="btn-primary w-full py-3 font-black">{t("done_btn")}</button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between p-5 border-b border-ex-border">
                  <h3 className="text-lg font-black">{t("confirm_transfer_title")}</h3>
                  <button onClick={() => setTxShowConfirm(false)} className="text-gray-500 hover:text-white w-8 h-8 flex items-center justify-center rounded-lg hover:bg-ex-card2 transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  {/* Summary card */}
                  <div className="bg-ex-card2 border border-ex-border rounded-xl p-4 space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-500">{t("to_label")}</span>
                      <span className="font-bold">{txRecipient?.name} <span className="text-gray-600 text-xs font-normal">· {txRecipient?.uid}</span></span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-500">{t("transfer_amount_label")}</span>
                      <span className="text-xl font-black text-ex-yellow font-num">{txAmount} {txAsset}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-500">{t("th_fee")}</span>
                      <span className="text-ex-green font-bold">{t("free_label")}</span>
                    </div>
                  </div>

                  {/* OTP / TOTP */}
                  <div>
                    {/* Method badge */}
                    <div className={`flex items-center gap-2 text-xs rounded-xl px-3 py-2 mb-3 border ${
                      demoUser.totpEnabled
                        ? "bg-purple-500/10 border-purple-500/25 text-purple-300"
                        : "bg-ex-blue/10 border-ex-blue/25 text-ex-blue"
                    }`}>
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      {demoUser.totpEnabled
                        ? <span>{t("totp_code_badge")}</span>
                        : <span>{t("email_otp_badge")}</span>}
                    </div>

                    {demoUser.totpEnabled ? (
                      <div className="mb-3 text-xs text-gray-500 flex items-center gap-1.5">
                        <span>{t("totp_detail")}</span>
                      </div>
                    ) : (
                      <div className="mb-3">
                        {!txOtpSent ? (
                          <button onClick={requestOtp} disabled={txOtpSending}
                            className="w-full py-2.5 bg-ex-card2 border border-ex-border rounded-xl text-sm font-bold text-ex-blue hover:bg-ex-blue/10 hover:border-ex-blue/40 flex items-center justify-center gap-2 transition-all disabled:opacity-50">
                            {txOtpSending
                              ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> {t("sending_otp")}</>
                              : <><Send className="w-3.5 h-3.5" /> {t("send_otp_btn")}</>}
                          </button>
                        ) : (
                          <div className="flex items-center justify-between bg-ex-green/10 border border-ex-green/25 rounded-xl px-3 py-2.5">
                            <div className="text-xs text-ex-green flex items-center gap-1.5">
                              <CheckCircle className="w-3.5 h-3.5" /> {t("otp_sent_msg")}
                            </div>
                            <button onClick={requestOtp} disabled={txOtpSending}
                              className="text-xs text-gray-500 hover:text-white underline">
                              {t("resend_btn")}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
                      {demoUser.totpEnabled ? t("authenticator_code_label") : t("enter_otp_label")}
                    </label>
                    <input
                      className="ex-input font-mono text-center text-2xl tracking-[0.5em] w-full font-black"
                      type="text" inputMode="numeric" maxLength={6} placeholder="· · · · · ·"
                      autoComplete="one-time-code"
                      value={txOtp}
                      onChange={e => setTxOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      autoFocus
                    />
                    {txError && (
                      <p className="text-xs text-ex-red mt-2 flex items-center gap-1.5">
                        <AlertTriangle className="w-3 h-3 shrink-0" /> {txError}
                      </p>
                    )}
                  </div>

                  <button onClick={submitTransfer}
                    disabled={txSubmitting || txOtp.length !== 6 || (!demoUser.totpEnabled && !txOtpSent)}
                    className="btn-primary w-full py-4 font-black flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed">
                    {txSubmitting
                      ? <><Loader2 className="w-5 h-5 animate-spin" /> {t("sending_transfer")}</>
                      : <><Send className="w-5 h-5" /> {t("confirm_transfer_btn")}</>}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════ TAB: WHITELIST ═══════════════ */}
      {activeTab === "whitelist" && (
        <div className="space-y-4">
          {/* Header */}
          <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-ex-yellow" />
                <h3 className="font-black text-base">{t("whitelist_title")}</h3>
              </div>
              <button onClick={() => setWlAddOpen(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-ex-yellow/10 border border-ex-yellow/30 text-ex-yellow rounded-xl text-xs font-bold hover:bg-ex-yellow/20 transition-colors">
                <Plus className="w-3.5 h-3.5" /> {t("add_address_btn")}
              </button>
            </div>
            <div className={`flex items-center gap-2 text-xs rounded-xl px-3 py-2 ${wlEnforced ? "bg-ex-yellow/10 border border-ex-yellow/20 text-ex-yellow" : "bg-ex-blue/10 border border-ex-blue/20 text-ex-blue"}`}>
              <Shield className="w-3.5 h-3.5 shrink-0" />
              {wlEnforced ? t("whitelist_enforced_msg") : t("whitelist_not_enforced_msg")}
            </div>
          </div>

          {/* Entry list */}
          {wlLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-gray-500" /></div>
          ) : wlEntries.length === 0 ? (
            <div className="bg-ex-card border border-ex-border rounded-2xl p-8 text-center">
              <ShieldCheck className="w-10 h-10 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">{t("no_whitelist_entries")}</p>
              <p className="text-gray-600 text-xs mt-1">{t("whitelist_add_hint")}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {wlEntries.map(e => {
                const isActive     = e.status === "active";
                const isPendingOtp = e.status === "pending_otp";
                const isCooling    = e.status === "pending_activation";
                return (
                  <div key={e.id} className="bg-ex-card border border-ex-border rounded-2xl p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-sm truncate">{e.label}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            isActive     ? "bg-ex-green/15 text-ex-green" :
                            isCooling    ? "bg-ex-yellow/15 text-ex-yellow" :
                            isPendingOtp ? "bg-ex-blue/15 text-ex-blue" :
                                           "bg-gray-800 text-gray-500"
                          }`}>
                            {isActive ? t("active_badge") : isCooling ? `~${e.activationInHours}h left` : isPendingOtp ? t("wl_status_verify_otp") : e.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${e.network === "TRC20" ? "bg-red-900/40 text-red-400" : "bg-yellow-900/30 text-yellow-400"}`}>{e.network}</span>
                          <span className="font-mono text-xs text-gray-400 truncate">{e.address.slice(0,10)}…{e.address.slice(-8)}</span>
                          <button onClick={async () => { await navigator.clipboard.writeText(e.address).catch(() => {}); toast.success(t("copied_msg")); }}
                            className="text-gray-600 hover:text-gray-300 transition-colors shrink-0">
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                        {isCooling && (
                          <p className="text-[10px] text-gray-600">{t("cooling_active_msg", { time: e.activatedAt ? new Date(e.activatedAt).toLocaleString() : "soon" })}</p>
                        )}
                        {isPendingOtp && (
                          <div className="flex gap-2 mt-2">
                            <button onClick={() => { setWlOtpEntry({ id: e.id, network: e.network, address: e.address, label: e.label }); setWlOtp(""); }}
                              className="text-xs px-3 py-1.5 bg-ex-blue/15 border border-ex-blue/30 text-ex-blue rounded-lg font-bold hover:bg-ex-blue/25 transition-colors">
                              {t("enter_otp_label")}
                            </button>
                            <button onClick={async () => {
                              setWlOtpSending(true);
                              try {
                                const r = await fetch("/api/wallet/whitelist/request-otp", {
                                  method: "POST", headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ entryId: e.id, network: e.network, address: e.address, label: e.label }),
                                });
                                toast[r.ok ? "success" : "error"](r.ok ? t("wl_otp_resent") : t("wl_otp_resend_failed"));
                              } catch { toast.error(t("network_error")); }
                              finally { setWlOtpSending(false); }
                            }} disabled={wlOtpSending}
                              className="text-xs px-3 py-1.5 bg-ex-card2 border border-ex-border text-gray-400 rounded-lg font-bold hover:text-white transition-colors disabled:opacity-50">
                              {wlOtpSending ? <Loader2 className="w-3 h-3 animate-spin" /> : t("resend_btn")}
                            </button>
                          </div>
                        )}
                      </div>
                      <button onClick={async () => {
                        if (!confirm(t("wl_remove_confirm", { label: e.label }))) return;
                        const r = await fetch("/api/wallet/whitelist", {
                          method: "POST", headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "remove", entryId: e.id }),
                        });
                        if (r.ok) { toast.success(t("wl_addr_removed")); fetchWhitelist(); }
                        else toast.error(t("wl_remove_failed"));
                      }} className="text-gray-600 hover:text-ex-red transition-colors shrink-0 mt-0.5">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add address modal */}
          {wlAddOpen && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-ex-card border border-ex-border rounded-2xl w-full max-w-md shadow-2xl">
                <div className="flex items-center justify-between p-5 border-b border-ex-border">
                  <h3 className="font-black text-base">{t("add_withdrawal_title")}</h3>
                  <button onClick={() => { setWlAddOpen(false); setWlAddress(""); setWlLabel(""); }} className="text-gray-500 hover:text-white w-8 h-8 flex items-center justify-center rounded-lg hover:bg-ex-card2 transition-colors"><X className="w-5 h-5" /></button>
                </div>
                <div className="p-5 space-y-4">
                  <div className="flex items-start gap-2 bg-ex-yellow/8 border border-ex-yellow/20 rounded-xl p-3 text-xs text-ex-yellow">
                    <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{t("cooling_period_note")}</span>
                  </div>
                  <div className="flex p-1 bg-ex-bg border border-ex-border rounded-xl gap-1">
                    {(["TRC20", "BSC"] as const).map(n => (
                      <button key={n} type="button" onClick={() => { setWlNetwork(n); setWlAddress(""); }}
                        className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${wlNetwork === n ? (n === "TRC20" ? "bg-red-500/20 text-red-400" : "bg-yellow-500/20 text-yellow-400") : "text-gray-500 hover:text-white"}`}>
                        {n === "TRC20" ? "🔴 TRC20" : "🟡 BEP20"}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">{t("label_field")}</label>
                    <input className="ex-input w-full" placeholder={t("label_placeholder")} maxLength={50}
                      value={wlLabel} onChange={e => setWlLabel(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
                      {wlNetwork === "TRC20" ? t("tron_addr_label") : t("bsc_addr_label")}
                    </label>
                    <input className="ex-input font-mono text-sm w-full"
                      placeholder={wlNetwork === "TRC20" ? "T..." : "0x..."}
                      value={wlAddress} onChange={e => setWlAddress(e.target.value)} />
                  </div>
                  <button disabled={wlSubmitting || !wlAddress.trim() || !wlLabel.trim()}
                    onClick={async () => {
                      setWlSubmitting(true);
                      try {
                        const r = await fetch("/api/wallet/whitelist", {
                          method: "POST", headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "add", network: wlNetwork, address: wlAddress.trim(), label: wlLabel.trim() }),
                        });
                        const d = await r.json();
                        if (!r.ok) { toast.error(d.error ?? t("add_addr_failed")); return; }
                        toast.success(t("wl_addr_added"));
                        setWlAddOpen(false); setWlAddress(""); setWlLabel("");
                        await fetchWhitelist();
                      } catch { toast.error(t("network_error")); }
                      finally { setWlSubmitting(false); }
                    }}
                    className="btn-primary w-full py-3 font-black disabled:opacity-40">
                    {wlSubmitting ? <><Loader2 className="w-4 h-4 animate-spin inline mr-2" />{t("adding_btn")}</> : t("add_verify_btn")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* OTP verification modal */}
          {wlOtpEntry && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-ex-card border border-ex-border rounded-2xl w-full max-w-sm shadow-2xl">
                <div className="flex items-center justify-between p-5 border-b border-ex-border">
                  <h3 className="font-black text-base">{t("verify_address_title")}</h3>
                  <button onClick={() => { setWlOtpEntry(null); setWlOtp(""); }} className="text-gray-500 hover:text-white w-8 h-8 flex items-center justify-center rounded-lg hover:bg-ex-card2 transition-colors"><X className="w-5 h-5" /></button>
                </div>
                <div className="p-5 space-y-4">
                  <p className="text-sm text-gray-400">{t("verify_address_desc", { label: wlOtpEntry.label })}</p>
                  <div className="bg-ex-card2 border border-ex-border rounded-xl p-3 text-xs font-mono text-gray-500 truncate">{wlOtpEntry.address}</div>
                  <input type="text" inputMode="numeric" maxLength={6}
                    placeholder="000000" autoComplete="one-time-code"
                    value={wlOtp}
                    onChange={e => setWlOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="ex-input w-full text-center font-mono text-2xl tracking-[0.5em]" />
                  <button disabled={wlVerifying || wlOtp.length !== 6}
                    onClick={async () => {
                      setWlVerifying(true);
                      try {
                        const r = await fetch("/api/wallet/whitelist", {
                          method: "POST", headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "verify_otp", entryId: wlOtpEntry!.id, otp: wlOtp }),
                        });
                        const d = await r.json();
                        if (!r.ok) { toast.error(d.error ?? t("verification_failed")); return; }
                        toast.success(d.message ?? t("wl_addr_verified"));
                        setWlOtpEntry(null); setWlOtp("");
                        await fetchWhitelist();
                      } catch { toast.error(t("network_error")); }
                      finally { setWlVerifying(false); }
                    }}
                    className="btn-primary w-full py-3 font-black disabled:opacity-40">
                    {wlVerifying ? <><Loader2 className="w-4 h-4 animate-spin inline mr-2" />{t("verifying_btn")}</> : <><CheckCircle2 className="w-4 h-4 inline mr-2" />{t("confirm_address_btn")}</>}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════ WITHDRAW MODAL ═══════════════ */}
      {showWithdraw && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-ex-card border border-ex-border rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-ex-border">
              <div>
                <h3 className="text-lg font-black">{t("withdraw_title", { asset: selectedAsset })}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{t("withdraw_subtitle")}</p>
              </div>
              <button onClick={() => setShowWithdraw(false)} className="text-gray-500 hover:text-white w-8 h-8 flex items-center justify-center rounded-lg hover:bg-ex-card2 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5">
              {/* Asset selector */}
              <div className="flex gap-1.5 mb-5 flex-wrap">
                {ASSETS.filter(a => withdrawableSymbols.has(a) && (walletBalances[a]?.available ?? 0) > 0).map(a => (
                  <button key={a} onClick={() => setSelectedAsset(a)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${
                      selectedAsset === a ? "bg-ex-yellow text-black" : "bg-ex-card2 text-gray-400 hover:text-white border border-ex-border"
                    }`}>{a}</button>
                ))}
              </div>

              {selectedAsset === "USDT" && (
                <>
                  <div className="flex p-1 bg-ex-bg border border-ex-border rounded-xl gap-1 mb-4">
                    {(["TRC20", "BSC"] as const).map(n => (
                      <button key={n} type="button" onClick={() => { setWithdrawNetwork(n); setWithdrawAddress(""); }}
                        className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
                          withdrawNetwork === n
                            ? n === "TRC20" ? "bg-red-500/20 text-red-400" : "bg-yellow-500/20 text-yellow-400"
                            : "text-gray-500 hover:text-white"
                        }`}>
                        {n === "TRC20" ? "🔴 TRC20" : "🟡 BEP20"}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-start gap-2 bg-ex-red/8 border border-ex-red/20 rounded-xl p-3 text-xs text-ex-red mb-4">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{t("wd_irreversible_note")}</span>
                  </div>
                </>
              )}
              {selectedAsset !== "USDT" && (
                <div className="flex items-center gap-2 bg-ex-blue/10 border border-ex-blue/20 rounded-xl p-3 text-xs text-ex-blue mb-4">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{t("wd_non_usdt_note")}</span>
                </div>
              )}

              <form onSubmit={handleWithdraw} className="space-y-4">
                <div className="flex justify-between items-center bg-ex-card2 border border-ex-border rounded-xl px-4 py-3 text-sm">
                  <span className="text-gray-500">{t("th_available")}</span>
                  <span className="font-bold font-num">{fmtCoin(avail, selectedAsset)} {selectedAsset}</span>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
                    {selectedAsset === "USDT"
                      ? withdrawNetwork === "TRC20" ? t("tron_addr_label") : t("bsc_addr_label")
                      : `${selectedAsset} Address`}
                  </label>
                  {/* When whitelist is enforced for USDT, show dropdown of active addresses */}
                  {wlEnforced && selectedAsset === "USDT" ? (
                    (() => {
                      const activeEntries = wlEntries.filter(e => e.status === "active" && e.network === withdrawNetwork);
                      return activeEntries.length === 0 ? (
                        <div className="flex items-center gap-2 text-xs text-ex-yellow bg-ex-yellow/10 border border-ex-yellow/20 rounded-xl px-4 py-3">
                          <Shield className="w-3.5 h-3.5 shrink-0" />
                          {t("no_active_wl", { network: withdrawNetwork })}
                        </div>
                      ) : (
                        <select
                          required
                          className="ex-input font-mono text-sm w-full"
                          value={withdrawAddress}
                          onChange={e => setWithdrawAddress(e.target.value)}
                        >
                          <option value="">{t("select_wl_address")}</option>
                          {activeEntries.map(e => (
                            <option key={e.id} value={e.address}>
                              {e.label ? `${e.label} · ` : ""}{e.address}
                            </option>
                          ))}
                        </select>
                      );
                    })()
                  ) : (
                    <input className="ex-input font-mono text-sm w-full" type="text" required
                      placeholder={selectedAsset === "USDT"
                        ? withdrawNetwork === "TRC20" ? "T..." : "0x..."
                        : `Enter ${selectedAsset} address`}
                      value={withdrawAddress} onChange={e => setWithdrawAddress(e.target.value)} />
                  )}
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t("th_amount")}</label>
                    <button type="button" onClick={() => setWithdrawAmount(String(avail))}
                      className="text-xs text-ex-yellow hover:underline font-black">{t("max_btn")}</button>
                  </div>
                  <div className="relative">
                    <input className="ex-input font-num w-full text-lg pr-20" type="number" required step="any"
                      min={wdFee?.min} max={avail}
                      placeholder={`Min: ${wdFee?.min ?? 0}`}
                      value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value)} />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-black text-gray-500">{selectedAsset}</span>
                  </div>
                </div>

                {wdFee && withdrawAmount && (
                  <div className="bg-ex-card2 border border-ex-border rounded-xl p-3 text-xs space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-500">{t("network_fee_label")}</span>
                      <span className="font-bold">{fmtCoin(wdFee.fee, selectedAsset)} {selectedAsset}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span className="text-gray-400">{t("you_receive_label")}</span>
                      <span className="text-ex-green font-num">
                        {fmtCoin(Math.max(0, parseFloat(withdrawAmount || "0") - wdFee.fee), selectedAsset)} {selectedAsset}
                      </span>
                    </div>
                  </div>
                )}

                {/* ── 2FA verification ── */}
                <div className="border border-ex-border rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    {demoUser.totpEnabled
                      ? <><span className="w-5 h-5 rounded-full bg-ex-yellow/15 border border-ex-yellow/30 flex items-center justify-center shrink-0 text-ex-yellow text-xs">🔐</span> {t("enter_auth_code")}</>
                      : <><span className="w-5 h-5 rounded-full bg-ex-blue/15 border border-ex-blue/30 flex items-center justify-center shrink-0 text-ex-blue text-xs">✉</span> {t("email_verification_badge")}</>
                    }
                  </div>
                  {!demoUser.totpEnabled && (
                    <div>
                      {!wdOtpSent ? (
                        <button type="button" onClick={requestWdOtp} disabled={wdOtpSending}
                          className="text-xs flex items-center gap-1.5 text-ex-yellow hover:text-ex-yellow/80 disabled:text-gray-500 transition-colors">
                          {wdOtpSending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> {t("wd_sending_otp")}</> : t("wd_send_otp_btn")}
                        </button>
                      ) : (
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-ex-green">{t("wd_otp_sent")}</span>
                          <button type="button" onClick={() => { setWdOtp(""); requestWdOtp(); }} disabled={wdResendIn > 0 || wdOtpSending}
                            className="text-xs text-gray-400 hover:text-white disabled:text-gray-600 transition-colors">
                            {wdResendIn > 0 ? t("resend_in_seconds", { n: wdResendIn }) : t("resend_btn")}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  <input
                    type="text" inputMode="numeric" maxLength={6}
                    placeholder={demoUser.totpEnabled ? t("authenticator_code_label") : t("enter_otp_label")}
                    autoComplete="one-time-code"
                    value={wdOtp}
                    onChange={e => setWdOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="ex-input w-full text-center font-mono text-xl tracking-[0.4em]"
                  />
                </div>

                <button type="submit" className="btn-primary w-full py-4 font-black disabled:opacity-40"
                  disabled={withdrawLoading || wdOtp.length !== 6 || (!demoUser.totpEnabled && !wdOtpSent)}>
                  {withdrawLoading ? <><Loader2 className="w-4 h-4 animate-spin inline mr-2" />{t("withdraw_processing")}</> : t("withdraw_title", { asset: selectedAsset })}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
