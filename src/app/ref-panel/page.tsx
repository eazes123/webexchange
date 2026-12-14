"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Copy, CheckCircle, Users, TrendingUp, Wallet, Clock,
  ArrowUpRight, RefreshCw, ExternalLink, Share2, DollarSign,
  ChevronDown, ChevronUp, AlertCircle, Loader2,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtCoin } from "@/lib/utils";
import { toast } from "sonner";

interface EarningsPoint { month: string; earned: number; }
interface ReferredUser {
  id: string; namePreview: string; staked: boolean;
  stakeAmount: number | null; commissionEarned: number;
  commissionRate: number; joinedAt: string; stakedAt: string | null;
}
interface Withdrawal {
  id: string; amount: number; coin?: string; network: string; address: string;
  status: "pending" | "approved" | "rejected";
  adminNote: string | null; txHash: string | null;
  requestedAt: string; processedAt: string | null;
}
interface PlatformCoin {
  id: string; symbol: string; name: string; imageUrl?: string;
  priceUsdt: number; sortOrder: number; isActive: boolean;
}
interface Stats {
  marketer: {
    refCode: string; totalEarned: number; totalWithdrawn: number;
    pendingBalance: number; availableBalance: number;
    coinAvailableBalances?: Record<string, number>;
  };
  stats: { totalSignups: number; totalStaked: number; };
  earningsChart: EarningsPoint[];
  referredUsers: ReferredUser[];
  withdrawals: Withdrawal[];
  coins?: PlatformCoin[];
}

function fmt(n: number) {
  const v = Math.floor(n * 100) / 100;
  return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function shortDate(s: string) { return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }

function CoinBadge({ symbol, imageUrl }: { symbol: string; imageUrl?: string }) {
  return (
    <div className="w-7 h-7 rounded-full bg-ex-card2 border border-ex-border flex items-center justify-center overflow-hidden shrink-0">
      {imageUrl
        ? <img src={imageUrl} alt={symbol} className="w-5 h-5 object-contain" />
        : <span className="text-[9px] font-bold text-gray-300">{symbol.slice(0, 4)}</span>}
    </div>
  );
}

export default function RefPanelPage() {
  const router = useRouter();
  const { hydrate, isLoggedIn } = useStore();
  const [data, setData] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<"overview" | "users" | "withdrawals">("overview");
  const [withdrawForm, setWithdrawForm] = useState({ amount: "", network: "TRC20", address: "" });
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [showWithdrawForm, setShowWithdrawForm] = useState(false);
  const [minWithdrawal, setMinWithdrawal] = useState(200);
  const [transferLoadingCoin, setTransferLoadingCoin] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/referral/my-stats");
      if (res.status === 403) { router.replace("/"); return; }
      if (res.status === 401) { router.replace("/login"); return; }
      if (!res.ok) { toast.error("Failed to load stats"); return; }
      const json = await res.json();
      setData(json);
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    hydrate().then(() => {
      if (!useStore.getState().isLoggedIn) { router.replace("/login"); return; }
      load();
    });
    fetch("/api/referral/settings").then(r => r.json()).then(d => setMinWithdrawal(d.minWithdrawal ?? 200)).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const refLink = data ? `${typeof window !== "undefined" ? window.location.origin : ""}/register?ref=${data.marketer.refCode}` : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(refLink);
      setCopied(true);
      toast.success("Referral link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const handleTransferToWallet = async (coin: string, amount: number) => {
    setTransferLoadingCoin(coin);
    try {
      const res = await fetch("/api/referral/transfer-to-wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coin, amount }),
      });
      const json = await res.json();
      if (!res.ok) { toast.error(json.error ?? "Transfer failed"); return; }
      toast.success(`${coin} transferred to your wallet!`);
      load();
    } catch {
      toast.error("Network error");
    } finally {
      setTransferLoadingCoin(null);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(withdrawForm.amount);
    if (isNaN(amount) || amount <= 0) { toast.error("Enter a valid amount"); return; }
    if (amount < minWithdrawal) { toast.error(`Minimum withdrawal is ${minWithdrawal} USDT`); return; }
    if (!withdrawForm.address.trim()) { toast.error("Enter a wallet address"); return; }
    setWithdrawLoading(true);
    try {
      const res = await fetch("/api/referral/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, network: withdrawForm.network, address: withdrawForm.address.trim() }),
      });
      const json = await res.json();
      if (!res.ok) { toast.error(json.error ?? "Withdrawal failed"); return; }
      toast.success("Withdrawal request submitted!");
      setWithdrawForm({ amount: "", network: "TRC20", address: "" });
      setShowWithdrawForm(false);
      load();
    } catch {
      toast.error("Network error");
    } finally {
      setWithdrawLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <RefreshCw className="w-6 h-6 animate-spin" style={{ color: "var(--ex-fg-muted)" }} />
      </div>
    );
  }

  if (!data) return null;

  const { marketer, stats, earningsChart, referredUsers, withdrawals } = data;
  const platformCoins: PlatformCoin[] = data.coins ?? [];
  const coinImgMap: Record<string, string> = {};
  platformCoins.forEach(c => { if (c.imageUrl) coinImgMap[c.symbol] = c.imageUrl; });

  // Build per-coin balances from API or fall back to USDT legacy
  const coinBalances: { symbol: string; available: number; imageUrl?: string }[] = [];
  if (marketer.coinAvailableBalances && Object.keys(marketer.coinAvailableBalances).length > 0) {
    Object.entries(marketer.coinAvailableBalances).forEach(([sym, bal]) => {
      if (bal > 0) {
        const coin = platformCoins.find(c => c.symbol === sym);
        coinBalances.push({ symbol: sym, available: bal, imageUrl: coin?.imageUrl });
      }
    });
  } else if (marketer.availableBalance > 0) {
    coinBalances.push({ symbol: "USDT", available: marketer.availableBalance, imageUrl: coinImgMap["USDT"] });
  }

  const maxEarned = Math.max(...earningsChart.map(p => p.earned), 0.01);
  const monthLabels = earningsChart.map(p => p.month.slice(5));

  const statusColor: Record<string, string> = {
    pending: "var(--ex-fg-muted)",
    approved: "var(--ex-green, #22c55e)",
    rejected: "var(--ex-red, #ef4444)",
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black">Referral Panel</h1>
          <p style={{ color: "var(--ex-fg-muted)" }} className="text-sm mt-0.5">Track your referrals and earnings</p>
        </div>
        <button onClick={load} className="p-2 rounded-lg" style={{ background: "var(--ex-card2)" }}>
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Referral link card */}
      <div className="rounded-2xl p-5 border" style={{ background: "var(--ex-card)", borderColor: "var(--ex-border)" }}>
        <div className="flex items-center gap-2 mb-3">
          <Share2 className="w-4 h-4" style={{ color: "var(--ex-yellow, #f59e0b)" }} />
          <span className="text-sm font-semibold">Your Referral Link</span>
        </div>
        <div className="flex gap-2">
          <div className="flex-1 px-3 py-2.5 rounded-xl text-sm font-mono truncate"
            style={{ background: "var(--ex-card2)", color: "var(--ex-fg-muted)" }}>
            {refLink}
          </div>
          <button onClick={copyLink}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition-opacity hover:opacity-80"
            style={{ background: "var(--ex-yellow, #f59e0b)", color: "#000" }}>
            {copied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <p className="text-xs mt-2" style={{ color: "var(--ex-fg-dim, var(--ex-fg-muted))" }}>
          Code: <span className="font-mono font-bold">{marketer.refCode}</span>. Share this link to earn commissions when referred users stake.
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Signups", value: stats.totalSignups, icon: <Users className="w-4 h-4" />, color: "var(--ex-blue, #3b82f6)" },
          { label: "Staked Users", value: stats.totalStaked, icon: <TrendingUp className="w-4 h-4" />, color: "var(--ex-green, #22c55e)" },
          { label: "Total Earned", value: `$${fmt(marketer.totalEarned)}`, icon: <DollarSign className="w-4 h-4" />, color: "var(--ex-yellow, #f59e0b)" },
          { label: "Available", value: `$${fmt(marketer.availableBalance)}`, icon: <Wallet className="w-4 h-4" />, color: "var(--ex-green, #22c55e)" },
        ].map(c => (
          <div key={c.label} className="rounded-2xl p-4 border" style={{ background: "var(--ex-card)", borderColor: "var(--ex-border)" }}>
            <div className="flex items-center gap-2 mb-2" style={{ color: c.color }}>
              {c.icon}
              <span className="text-xs" style={{ color: "var(--ex-fg-muted)" }}>{c.label}</span>
            </div>
            <div className="text-xl font-black">{c.value}</div>
          </div>
        ))}
      </div>

      {marketer.pendingBalance > 0 && (
        <div className="flex items-center gap-3 p-3 rounded-xl border text-sm"
          style={{ background: "var(--ex-card)", borderColor: "var(--ex-border)" }}>
          <Clock className="w-4 h-4 shrink-0" style={{ color: "var(--ex-yellow, #f59e0b)" }} />
          <span>
            <span className="font-bold" style={{ color: "var(--ex-yellow, #f59e0b)" }}>${fmt(marketer.pendingBalance)}</span>
            <span style={{ color: "var(--ex-fg-muted)" }}> in clearance. Will be available after the clearance period set by admin.</span>
          </span>
        </div>
      )}

      {/* Per-coin balances */}
      {coinBalances.length > 0 && (
        <div className="rounded-2xl p-5 border space-y-3" style={{ background: "var(--ex-card)", borderColor: "var(--ex-border)" }}>
          <h3 className="font-semibold text-sm">Referral Balances</h3>
          <div className="space-y-2">
            {coinBalances.map(({ symbol, available, imageUrl }) => (
              <div key={symbol} className="flex items-center justify-between gap-4 p-3 rounded-xl"
                style={{ background: "var(--ex-card2)" }}>
                <div className="flex items-center gap-3">
                  <CoinBadge symbol={symbol} imageUrl={imageUrl} />
                  <div>
                    <div className="font-bold text-sm">{fmtCoin(available, symbol)} <span className="font-normal text-xs" style={{ color: "var(--ex-fg-muted)" }}>{symbol}</span></div>
                    <div className="text-xs" style={{ color: "var(--ex-fg-muted)" }}>Available to transfer</div>
                  </div>
                </div>
                <button
                  onClick={() => handleTransferToWallet(symbol, available)}
                  disabled={transferLoadingCoin === symbol}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{ background: "var(--ex-yellow, #f59e0b)", color: "#000" }}>
                  {transferLoadingCoin === symbol
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <ArrowUpRight className="w-3.5 h-3.5" />}
                  Transfer to Wallet
                </button>
              </div>
            ))}
          </div>
          <p className="text-xs" style={{ color: "var(--ex-fg-muted)" }}>
            Transferred coins go directly to your platform wallet. For external blockchain withdrawals, use the Withdraw option below.
          </p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--ex-card2)" }}>
        {(["overview", "users", "withdrawals"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className="flex-1 py-2 text-sm font-semibold rounded-lg transition-all capitalize"
            style={{
              background: tab === t ? "var(--ex-card)" : "transparent",
              color: tab === t ? "var(--ex-fg)" : "var(--ex-fg-muted)",
            }}>
            {t}
          </button>
        ))}
      </div>

      {/* Overview tab - earnings chart */}
      {tab === "overview" && (
        <div className="rounded-2xl p-5 border" style={{ background: "var(--ex-card)", borderColor: "var(--ex-border)" }}>
          <h3 className="font-semibold mb-4 text-sm">Earnings: Last 6 Months</h3>
          <div className="flex items-end gap-2" style={{ height: "7rem" }}>
            {earningsChart.map((p, i) => {
              const BAR_MAX_PX = 80;
              const barH = maxEarned > 0 ? Math.max(4, Math.round((p.earned / maxEarned) * BAR_MAX_PX)) : 4;
              return (
                <div key={p.month} className="flex flex-col items-center gap-1 flex-1">
                  <span className="text-xs" style={{ color: "var(--ex-fg-muted)", minHeight: "1rem" }}>
                    {p.earned > 0 ? `$${fmt(p.earned)}` : ""}
                  </span>
                  <div className="w-full rounded-t-md transition-all"
                    style={{
                      height: `${barH}px`,
                      background: p.earned > 0 ? "var(--ex-yellow, #f59e0b)" : "var(--ex-card2)",
                    }} />
                  <span className="text-xs" style={{ color: "var(--ex-fg-muted)" }}>{monthLabels[i]}</span>
                </div>
              );
            })}
          </div>

          {/* External USDT withdrawal */}
          <div className="mt-5 pt-4 border-t" style={{ borderColor: "var(--ex-border)" }}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-sm font-semibold">External Withdrawal (USDT)</p>
                <p className="text-xl font-black">${fmt(marketer.availableBalance)} <span className="text-sm font-normal" style={{ color: "var(--ex-fg-muted)" }}>USDT</span></p>
              </div>
              <button
                onClick={() => setShowWithdrawForm(v => !v)}
                className="px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-opacity hover:opacity-80"
                style={{ background: "var(--ex-yellow, #f59e0b)", color: "#000" }}
                disabled={marketer.availableBalance < minWithdrawal}>
                <ArrowUpRight className="w-4 h-4" />
                Withdraw
                {showWithdrawForm ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>

            {marketer.availableBalance < minWithdrawal && (
              <div className="flex items-center gap-2 text-xs p-3 rounded-xl mb-3"
                style={{ background: "var(--ex-card2)", color: "var(--ex-fg-muted)" }}>
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {marketer.pendingBalance > 0
                  ? `${fmt(marketer.pendingBalance)} USDT is pending clearance. Minimum withdrawal is $${minWithdrawal} USDT.`
                  : `Minimum withdrawal is $${minWithdrawal} USDT. Keep earning!`}
              </div>
            )}

            {showWithdrawForm && (
              <form onSubmit={handleWithdraw} className="space-y-3 mt-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: "var(--ex-fg-muted)" }}>Amount (USDT)</label>
                    <input className="ex-input" type="number" min={minWithdrawal} max={marketer.availableBalance} step="0.01"
                      placeholder={`Min ${minWithdrawal}`} value={withdrawForm.amount}
                      onChange={e => setWithdrawForm(f => ({ ...f, amount: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: "var(--ex-fg-muted)" }}>Network</label>
                    <select className="ex-input" value={withdrawForm.network}
                      onChange={e => setWithdrawForm(f => ({ ...f, network: e.target.value }))}>
                      <option value="TRC20">TRC20 (TRON)</option>
                      <option value="BSC">BSC (BEP-20)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs mb-1 block" style={{ color: "var(--ex-fg-muted)" }}>Wallet Address</label>
                  <input className="ex-input font-mono text-sm" type="text" placeholder="Enter your USDT address"
                    value={withdrawForm.address}
                    onChange={e => setWithdrawForm(f => ({ ...f, address: e.target.value }))} required />
                </div>
                <button type="submit" disabled={withdrawLoading}
                  className="btn-primary w-full py-2.5 flex items-center justify-center gap-2">
                  {withdrawLoading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Submitting...</> : "Submit Withdrawal Request"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Users tab */}
      {tab === "users" && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--ex-card)", borderColor: "var(--ex-border)" }}>
          <div className="px-5 py-4 border-b" style={{ borderColor: "var(--ex-border)" }}>
            <h3 className="font-semibold text-sm">Referred Users ({referredUsers.length})</h3>
          </div>
          {referredUsers.length === 0 ? (
            <div className="px-5 py-10 text-center" style={{ color: "var(--ex-fg-muted)" }}>
              <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No referrals yet. Share your link to get started.</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "var(--ex-border)" }}>
              {referredUsers.map(u => (
                <div key={u.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                      style={{ background: "var(--ex-card2)", color: "var(--ex-fg-secondary, var(--ex-fg-muted))" }}>
                      {u.namePreview[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{u.namePreview}</p>
                      <p className="text-xs" style={{ color: "var(--ex-fg-muted)" }}>Joined {shortDate(u.joinedAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      {u.staked ? (
                        <>
                          <p className="text-sm font-semibold" style={{ color: "var(--ex-green, #22c55e)" }}>
                            +${fmt(u.commissionEarned)}
                          </p>
                          <p className="text-xs" style={{ color: "var(--ex-fg-muted)" }}>
                            {u.commissionRate}% of ${u.stakeAmount}
                          </p>
                        </>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded-full"
                          style={{ background: "var(--ex-card2)", color: "var(--ex-fg-muted)" }}>
                          Not staked
                        </span>
                      )}
                    </div>
                    {u.staked && (
                      <CheckCircle className="w-4 h-4 shrink-0" style={{ color: "var(--ex-green, #22c55e)" }} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Withdrawals tab */}
      {tab === "withdrawals" && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--ex-card)", borderColor: "var(--ex-border)" }}>
          <div className="px-5 py-4 border-b" style={{ borderColor: "var(--ex-border)" }}>
            <h3 className="font-semibold text-sm">Withdrawal History ({withdrawals.length})</h3>
          </div>
          {withdrawals.length === 0 ? (
            <div className="px-5 py-10 text-center" style={{ color: "var(--ex-fg-muted)" }}>
              <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No withdrawals yet.</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "var(--ex-border)" }}>
              {withdrawals.map(w => (
                <div key={w.id} className="px-5 py-3">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      {(w.coin && w.coin !== "USDT") && (
                        <CoinBadge symbol={w.coin} imageUrl={coinImgMap[w.coin]} />
                      )}
                      <span className="font-semibold">{fmtCoin(w.amount, w.coin ?? "USDT")} {w.coin ?? "USDT"}</span>
                      {w.network && (
                        <span className="text-xs px-2 py-0.5 rounded-full"
                          style={{ background: "var(--ex-card2)", color: "var(--ex-fg-muted)" }}>
                          {w.network}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-semibold capitalize px-2 py-0.5 rounded-full"
                      style={{ color: statusColor[w.status], background: "var(--ex-card2)" }}>
                      {w.status}
                    </span>
                  </div>
                  {w.address && (
                    <p className="text-xs font-mono truncate" style={{ color: "var(--ex-fg-muted)" }}>{w.address}</p>
                  )}
                  <div className="flex items-center justify-between mt-1">
                    <p className="text-xs" style={{ color: "var(--ex-fg-muted)" }}>{shortDate(w.requestedAt)}</p>
                    {w.txHash && (
                      <a href={w.network === "BSC" ? `https://bscscan.com/tx/${w.txHash}` : `https://tronscan.org/#/transaction/${w.txHash}`}
                        target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs hover:underline"
                        style={{ color: "var(--ex-blue, #3b82f6)" }}>
                        <ExternalLink className="w-3 h-3" /> View TX
                      </a>
                    )}
                  </div>
                  {w.adminNote && (
                    <p className="text-xs mt-1 italic" style={{ color: "var(--ex-fg-muted)" }}>{w.adminNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
