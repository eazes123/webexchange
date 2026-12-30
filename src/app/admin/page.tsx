"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Users, Shield, Gift, Search, Check, X,
  TrendingUp, Clock, CheckCircle, XCircle,
  LayoutDashboard, ArrowUpRight, RefreshCw,
  Lock, Wallet, Power, Trophy, Settings, Zap,
  CreditCard, Activity, ChevronDown, ChevronUp,
  AlertCircle, Ban, Edit3, Save, Headset, Send, MessageSquare,
} from "lucide-react";
import { toast } from "sonner";
import SupportPanels from "@/components/SupportPanels";

type TabType = "overview" | "users" | "kyc" | "campaign" | "withdrawals" | "transactions" | "transfers" | "deposits" | "support" | "referral" | "staking" | "coins" | "conversions" | "audit";

interface AdminUser {
  id: string;
  uid: number | null;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  queuePosition: number;
  kycStatus: string;
  depositAddress: string | null;
  bscDepositAddress: string | null;
  bscWalletIndex: number | null;
  stakeStatus: string;
  stakeAmount: number;
  rewardDistributed: boolean;
  createdAt: string;
}

interface DepositTx {
  id: string;
  userId: string;
  userFullName: string;
  userEmail: string;
  asset: string;
  amount: number;
  status: string;
  date: string;
  desc?: string;
  txHash?: string;
  createdAt: string;
  chain: "TRC20" | "BSC" | "unknown";
}

interface DepositUser {
  id: string;
  fullName: string;
  email: string;
  addressIndex: number | null;
  trc20Address: string | null;
  bscAddress: string | null;
  kycStatus: string;
  createdAt: string;
}

interface DepositStats {
  totalDeposits: number;
  trc20Total: number;
  bscTotal: number;
  totalVolume: number;
  usersWithTrc: number;
  usersWithBsc: number;
  trc20Count: number;
  bscCount: number;
}

interface KycPendingUser {
  userId: string;
  fullName: string;
  email: string;
  country: string;
  kycStatus: string;
  createdAt: string;
  kycDetail: {
    fullName: string;
    dob: string;
    nationality: string;
    idType: string;
    address: string;
    submittedAt: string;
    selfieUrl: string | null;
    docFrontUrl: string | null;
    docBackUrl: string | null;
    addressDocUrl: string | null;
  } | null;
}

interface KycCompleted {
  userId: string;
  fullName: string;
  email: string;
  nationality: string;
  idType: string;
  status: string;
  submittedAt: string;
}

interface SupportChatItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  status: "pending" | "active" | "closed";
  lastMessage: string | null;
  agentName: string | null;
  createdAt: string;
  updatedAt: string;
}

interface SupportMsgItem {
  id: string;
  chatId: string;
  sender: "user" | "admin";
  content: string;
  createdAt: string;
}

interface WithdrawalRequest {
  id: string;
  userId: string;
  asset: string;
  amount: number;
  fee: number;
  destinationAddress: string;
  status: string;
  adminNote: string | null;
  createdAt: string;
  user?: { fullName: string; email: string };
}

interface AdminTransaction {
  id: string;
  userId: string;
  userFullName: string;
  userEmail: string;
  type: string;
  asset: string;
  amount: number;
  fee?: number;
  status: string;
  date: string;
  desc?: string;
  txHash?: string;
}

interface AdminTransfer {
  id: string;
  asset: string;
  amount: number;
  status: string;
  note: string | null;
  createdAt: string;
  sender: { id: string; fullName: string; email: string; uid: number | null };
  recipient: { id: string; fullName: string; email: string; uid: number | null };
}

interface TransferStats {
  count: number;
  totalVolume: number;
  uniqueSenders: number;
  assetBreakdown: Record<string, number>;
}

interface ReferralMarketer {
  id: string; userId: string; refCode: string;
  totalEarned: number; totalWithdrawn: number; createdAt: string;
  user?: { fullName: string; email: string };
}
interface ReferralSignupAdmin {
  id: string; refereeId: string; marketerId: string;
  staked: boolean; stakeAmount: number | null;
  commissionEarned: number; clearsAt: string | null; createdAt: string;
  referee?: { fullName: string; email: string };
}
interface ReferralWithdrawal {
  id: string; marketerId: string; amount: number; network: string; address: string;
  status: "pending" | "approved" | "rejected"; adminNote: string | null;
  txHash: string | null; requestedAt: string; processedAt: string | null;
  marketer?: { user?: { fullName: string; email: string } };
}
interface RefSettings { commissionRate: number; minWithdrawal: number; clearanceDays: number; }

interface AdminStats {
  totalUsers: number;
  kycApproved: number;
  kycPending: number;
  activeStakers: number;
  loansDisbursed: number;
  pendingWithdrawals: number;
  totalWithdrawals: number;
  totalStakedVolume: number;
  avgStake: number;
  totalLoanPool: number;
  campaignSpots: number;
  campaignMaxSpots: number;
  newStakingActiveCount: number;
  newStakingVolume: number;
}

interface CampaignData {
  settings: {
    deadline: string;
    maxSpots: number;
    loanAmount: number;
    minStake: number;
    maxStake: number;
    enabled: boolean;
    displayFilled: number;
    unstakeEnabled: boolean;
  };
  participants: {
    id: string;
    fullName: string;
    email: string;
    country: string;
    kycStatus: string;
    stakeStatus: string;
    stakeAmount: number;
    stakedAt: string | null;
    rewardDistributed: boolean;
    depositAddress: string | null;
  }[];
  stats: {
    totalParticipants: number;
    activeStakers: number;
    loansDisbursed: number;
    totalStaked: number;
  };
}

function Badge({ status }: { status: string }) {
  const map: Record<string, string> = {
    approved:    "text-ex-green  bg-ex-green/10  border-ex-green/30",
    pending:     "text-ex-yellow bg-ex-yellow/10 border-ex-yellow/30",
    under_review:"text-blue-400  bg-blue-400/10  border-blue-400/30",
    rejected:    "text-ex-red    bg-ex-red/10    border-ex-red/30",
    none:        "text-gray-400  bg-gray-800     border-gray-700",
    active:      "text-ex-green  bg-ex-green/10  border-ex-green/30",
    rewarded:    "text-ex-yellow bg-ex-yellow/10 border-ex-yellow/30",
    unstaked:    "text-gray-400  bg-gray-800     border-gray-700",
    processing:       "text-blue-400  bg-blue-400/10  border-blue-400/30",
    broadcast_error:  "text-orange-400 bg-orange-400/10 border-orange-400/30",
    completed:   "text-ex-green  bg-ex-green/10  border-ex-green/30",
    failed:      "text-ex-red    bg-ex-red/10    border-ex-red/30",
  };
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${map[status] || map.none}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, color, sub }: {
  icon: any; label: string; value: number | string; color: string; sub?: string;
}) {
  return (
    <div className="bg-ex-card border border-ex-border rounded-2xl p-4 flex flex-col gap-2">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center bg-current/10`} style={{ color: undefined }}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <div className={`text-2xl font-black ${color}`}>
        {typeof value === "number" ? value.toLocaleString() : value}
      </div>
      <div className="text-xs text-gray-500">{label}</div>
      {sub && <div className="text-xs text-gray-600">{sub}</div>}
    </div>
  );
}

function TxTypeBadge({ type }: { type: string }) {
  const map: Record<string, string> = {
    deposit:        "text-ex-green  bg-ex-green/10  border-ex-green/20",
    withdrawal:     "text-ex-red    bg-ex-red/10    border-ex-red/20",
    stake:          "text-blue-400  bg-blue-400/10  border-blue-400/20",
    unstake:        "text-orange-400 bg-orange-400/10 border-orange-400/20",
    reward:         "text-ex-yellow bg-ex-yellow/10 border-ex-yellow/20",
    loan_repayment: "text-purple-400 bg-purple-400/10 border-purple-400/20",
    transfer_out:   "text-orange-300 bg-orange-300/10 border-orange-300/20",
    transfer_in:    "text-teal-400  bg-teal-400/10  border-teal-400/20",
  };
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${map[type] || "text-gray-400 bg-gray-800 border-gray-700"}`}>
      {type.replace(/_/g, " ")}
    </span>
  );
}

export default function AdminPage() {
  const [tab, setTab]           = useState<TabType>("overview");
  const [search, setSearch]     = useState("");
  const [kycSearch, setKycSearch] = useState("");
  const [txSearch, setTxSearch] = useState("");
  const [txTypeFilter, setTxTypeFilter] = useState("all");
  const [userKycFilter, setUserKycFilter] = useState("all");
  const [userStakeFilter, setUserStakeFilter] = useState("all");
  const [userCountryFilter, setUserCountryFilter] = useState("all");
  const [userSortOrder, setUserSortOrder] = useState<"desc" | "asc">("desc");
  const [userDemoFilter, setUserDemoFilter] = useState<"all" | "demo" | "real">("all");
  const [manualDemoIds, setManualDemoIds] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem("admin_demo_ids") ?? "[]")); }
    catch { return new Set(); }
  });
  const [wdStatusFilter, setWdStatusFilter] = useState("all");
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [expandedKyc, setExpandedKyc]   = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Data state
  const [stats, setStats]           = useState<AdminStats | null>(null);
  const [users, setUsers]           = useState<AdminUser[]>([]);
  const [kycPendingList, setKycPendingList] = useState<KycPendingUser[]>([]);
  const [kycCompletedList, setKycCompletedList] = useState<KycCompleted[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [withdrawalsEnabled, setWithdrawalsEnabled] = useState(true);
  const [wdFees, setWdFees] = useState({ trc20: 1, bsc: 1 });
  const [editingWdFees, setEditingWdFees] = useState(false);
  const [wdFeesForm, setWdFeesForm] = useState({ trc20: "1", bsc: "1" });
  const [transactions, setTransactions] = useState<AdminTransaction[]>([]);
  const [transfers, setTransfers]       = useState<AdminTransfer[]>([]);
  const [transferStats, setTransferStats] = useState<TransferStats | null>(null);
  const [transferMigrationPending, setTransferMigrationPending] = useState(false);
  const [transferSearch, setTransferSearch] = useState("");
  const [transferAssetFilter, setTransferAssetFilter] = useState("all");
  const [loadingTransfers, setLoadingTransfers] = useState(false);
  const [transferLimits, setTransferLimits] = useState({ min: 1, max: 50000 });
  const [editingTransferLimits, setEditingTransferLimits] = useState(false);
  const [transferLimitsForm, setTransferLimitsForm] = useState({ min: "1", max: "50000" });
  const [campaign, setCampaign]     = useState<CampaignData | null>(null);
  const [exchangeWallet, setExchangeWallet] = useState<string | null>(null);

  // Campaign settings edit state
  const [editingSettings, setEditingSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    deadline: "2026-12-31", maxSpots: 1000, loanAmount: 50000,
    minStake: 500, maxStake: 50000, enabled: true, displayFilled: 0,
    chatModel: "gemini-3.5-flash-lite", unstakeEnabled: true,
  });

  // Deposits state
  const [depositStats, setDepositStats]     = useState<DepositStats | null>(null);
  const [depositTxns, setDepositTxns]       = useState<DepositTx[]>([]);
  const [depositUsers, setDepositUsers]     = useState<DepositUser[]>([]);
  const [depositChainFilter, setDepositChainFilter] = useState<"all" | "TRC20" | "BSC">("all");
  const [depositSearch, setDepositSearch]   = useState("");
  const [depositView, setDepositView]       = useState<"addresses" | "transactions">("addresses");

  // Support chat state
  const [supportPending, setSupportPending]   = useState<SupportChatItem[]>([]);
  const [supportActive, setSupportActive]     = useState<SupportChatItem[]>([]);
  const [supportClosed, setSupportClosed]     = useState<SupportChatItem[]>([]);
  const supportPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [historyModal, setHistoryModal] = useState<{
    chat: SupportChatItem; messages: SupportMsgItem[];
  } | null>(null);

  // Staking state
  const [stakingPlans, setStakingPlans]           = useState<any[]>([]);
  const [stakingPositions, setStakingPositions]   = useState<any[]>([]);
  const [stakingMirror, setStakingMirror]         = useState(true);
  const [loadingStaking, setLoadingStaking]       = useState(false);
  const [newPlanForm, setNewPlanForm]             = useState({ name: "", type: "fixed", apy: "120", minStake: "10", lockDays: "730", stakeCoin: "USDT", earnCoin: "USDT" });
  const [editPlanId, setEditPlanId]               = useState<string | null>(null);
  const [editPlanForm, setEditPlanForm]           = useState({ name: "", apy: "", minStake: "", lockDays: "", status: "active", stakeCoin: "USDT", earnCoin: "USDT" });

  // Referral state
  const [refMarketers, setRefMarketers]         = useState<ReferralMarketer[]>([]);
  const [refWithdrawals, setRefWithdrawals]     = useState<ReferralWithdrawal[]>([]);
  const [refSignups, setRefSignups]             = useState<ReferralSignupAdmin[]>([]);
  const [expandedMarketer, setExpandedMarketer] = useState<string | null>(null);
  const [refSettings, setRefSettings]           = useState<RefSettings>({ commissionRate: 5, minWithdrawal: 200, clearanceDays: 1 });
  const [refSettingsForm, setRefSettingsForm]   = useState({ commissionRate: "5", minWithdrawal: "200", clearanceDays: "1" });
  const [editingRefSettings, setEditingRefSettings] = useState(false);
  const [loadingRef, setLoadingRef]             = useState(false);
  const [refWdNote, setRefWdNote]               = useState<Record<string, string>>({});
  const [refWdTx, setRefWdTx]                   = useState<Record<string, string>>({});

  // Platform Coins state
  const [platformCoins, setPlatformCoins]       = useState<any[]>([]);
  const [loadingCoins, setLoadingCoins]         = useState(false);
  const [newCoinForm, setNewCoinForm]           = useState({ symbol: "", name: "", imageUrl: "", priceUsdt: "1", priceSource: "manual", coingeckoId: "", sortOrder: "0", isWithdrawable: false });
  const [editCoinId, setEditCoinId]             = useState<string | null>(null);
  const [editCoinForm, setEditCoinForm]         = useState({ symbol: "", name: "", imageUrl: "", priceUsdt: "", priceSource: "manual", coingeckoId: "", sortOrder: "", isActive: true, isWithdrawable: false });

  // Coin Conversions state
  const [conversionPairs, setConversionPairs]   = useState<any[]>([]);
  const [loadingConversions, setLoadingConversions] = useState(false);
  const [newPairForm, setNewPairForm]           = useState({ fromCoin: "USDT", toCoin: "GRXT", feePercent: "0" });
  const [editPairId, setEditPairId]             = useState<string | null>(null);
  const [editPairForm, setEditPairForm]         = useState({ feePercent: "", isActive: true });

  // Audit log state
  const [auditLogs, setAuditLogs]       = useState<any[]>([]);
  const [auditTotal, setAuditTotal]     = useState(0);
  const [auditPage, setAuditPage]       = useState(0);
  const [auditFilter, setAuditFilter]   = useState("");
  const [loadingAudit, setLoadingAudit] = useState(false);
  const AUDIT_PAGE_SIZE = 50;

  const fetchAuditLogs = async (page = 0, action = "") => {
    setLoadingAudit(true);
    try {
      const params = new URLSearchParams({
        limit: String(AUDIT_PAGE_SIZE),
        offset: String(page * AUDIT_PAGE_SIZE),
        ...(action ? { action } : {}),
      });
      const r = await fetch(`/api/admin/audit-log?${params}`);
      if (r.ok) {
        const d = await r.json();
        setAuditLogs(d.logs ?? []);
        setAuditTotal(d.total ?? 0);
        setAuditPage(page);
      }
    } finally {
      setLoadingAudit(false);
    }
  };

  // Admin wallet deposit state
  const [depositForm, setDepositForm] = useState<{ userId: string; symbol: string; amount: string; note: string } | null>(null);
  const [depositLoading, setDepositLoading] = useState(false);

  // Per-user detail cache (wallets + staking) fetched on row expand
  const [userDetails, setUserDetails] = useState<Record<string, {
    wallets: { symbol: string; available: number; locked: number }[];
    stakingPositions: any[];
    referralEarned: number | null;
    referralWithdrawn: number | null;
    loading: boolean;
  }>>({});

  // Loading state per section
  const [loadingStats, setLoadingStats]     = useState(false);
  const [loadingUsers, setLoadingUsers]     = useState(false);
  const [loadingKyc, setLoadingKyc]         = useState(false);
  const [loadingWd, setLoadingWd]           = useState(false);
  const [loadingTx, setLoadingTx]           = useState(false);
  const [loadingCampaign, setLoadingCampaign] = useState(false);
  const [loadingDeposits, setLoadingDeposits] = useState(false);

  // Sweep state: key = `${userId}-${chain}`
  const [sweepStatus, setSweepStatus] = useState<Record<string, {
    loading: boolean;
    txHash?: string;
    amount?: number;
    error?: string;
  }>>({});

  // Balances: userId → { trc20, bsc }
  const [addressBalances, setAddressBalances] = useState<Record<string, { trc20: number; bsc: number }>>({});
  const [loadingBalances, setLoadingBalances] = useState(false);

  // PIN modal
  const [pinModal, setPinModal] = useState<{
    show: boolean;
    mode: "single" | "bulk";
    userId?: string;
    userName?: string;
    chain: "TRC20" | "BSC" | "all";
    pin: string;
    loading: boolean;
    error?: string;
  }>({ show: false, mode: "single", chain: "TRC20", pin: "", loading: false });

  // ── Fetchers ───────────────────────────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const r = await fetch("/api/admin/stats");
      if (r.ok) {
        setStats(await r.json());
      } else if (r.status === 403) {
        const d = await r.json().catch(() => ({}));
        if (d.code === "2FA_REQUIRED") window.location.href = "/admin/verify";
      }
    } finally { setLoadingStats(false); }
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const r = await fetch("/api/admin/users");
      if (r.ok) { const d = await r.json(); setUsers(d.users ?? []); }
    } finally { setLoadingUsers(false); }
  }, []);

  const fetchKyc = useCallback(async () => {
    setLoadingKyc(true);
    try {
      const r = await fetch("/api/admin/kyc");
      if (r.ok) {
        const d = await r.json();
        setKycPendingList(d.pending ?? []);
        setKycCompletedList(d.completed ?? []);
      }
    } finally { setLoadingKyc(false); }
  }, []);

  const fetchWithdrawals = useCallback(async () => {
    setLoadingWd(true);
    try {
      const r = await fetch("/api/admin/withdrawals");
      if (r.ok) {
        const d = await r.json();
        setWithdrawals(d.withdrawals ?? []);
        setWithdrawalsEnabled(d.withdrawalsEnabled ?? true);
        if (d.trc20Fee !== undefined && d.bscFee !== undefined) {
          setWdFees({ trc20: d.trc20Fee, bsc: d.bscFee });
          setWdFeesForm({ trc20: String(d.trc20Fee), bsc: String(d.bscFee) });
        }
      }
    } finally { setLoadingWd(false); }
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoadingTx(true);
    try {
      const r = await fetch("/api/admin/transactions");
      if (r.ok) { const d = await r.json(); setTransactions(d.transactions ?? []); }
    } finally { setLoadingTx(false); }
  }, []);

  const fetchTransfers = useCallback(async () => {
    setLoadingTransfers(true);
    try {
      const r = await fetch("/api/admin/transfers");
      if (r.ok) {
        const d = await r.json();
        if (d.error === "migration_pending") { setTransferMigrationPending(true); return; }
        setTransfers(d.transfers ?? []);
        setTransferStats(d.stats ?? null);
        if (d.limits) {
          setTransferLimits(d.limits);
          setTransferLimitsForm({ min: String(d.limits.min), max: String(d.limits.max) });
        }
      }
    } finally { setLoadingTransfers(false); }
  }, []);

  const fetchDeposits = useCallback(async () => {
    setLoadingDeposits(true);
    try {
      const r = await fetch("/api/admin/deposits");
      if (r.ok) {
        const d = await r.json();
        setDepositStats(d.stats ?? null);
        setDepositTxns(d.deposits ?? []);
        setDepositUsers(d.addressList ?? []);
      }
    } finally { setLoadingDeposits(false); }
  }, []);

  const fetchBalances = useCallback(async () => {
    setLoadingBalances(true);
    try {
      const r = await fetch("/api/admin/balances");
      if (r.ok) {
        const { balances } = await r.json() as { balances: { userId: string; trc20: number; bsc: number }[] };
        const map: Record<string, { trc20: number; bsc: number }> = {};
        for (const b of balances) map[b.userId] = { trc20: b.trc20, bsc: b.bsc };
        setAddressBalances(map);
      }
    } finally { setLoadingBalances(false); }
  }, []);

  const fetchSupport = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/support");
      if (!r.ok) return;
      const d = await r.json();
      setSupportPending(d.pending ?? []);
      setSupportActive(d.active ?? []);
      setSupportClosed(d.closed ?? []);
    } catch {}
  }, []);

  const fetchReferral = useCallback(async () => {
    setLoadingRef(true);
    try {
      const [mRes, wRes, sRes, sigRes] = await Promise.all([
        fetch("/api/referral/marketers"),
        fetch("/api/referral/admin-withdrawals"),
        fetch("/api/referral/settings"),
        fetch("/api/referral/admin-signups"),
      ]);
      if (mRes.ok)  { const d = await mRes.json();  setRefMarketers(d.marketers ?? []); }
      if (wRes.ok)  { const d = await wRes.json();  setRefWithdrawals(d.withdrawals ?? []); }
      if (sigRes.ok){ const d = await sigRes.json(); setRefSignups(d.signups ?? []); }
      if (sRes.ok) {
        const d = await sRes.json();
        setRefSettings(d);
        setRefSettingsForm({ commissionRate: String(d.commissionRate), minWithdrawal: String(d.minWithdrawal), clearanceDays: String(d.clearanceDays ?? 1) });
      }
    } finally { setLoadingRef(false); }
  }, []);

  const fetchStaking = useCallback(async () => {
    setLoadingStaking(true);
    try {
      const r = await fetch("/api/admin/staking");
      if (r.ok) {
        const d = await r.json();
        setStakingPlans(d.plans ?? []);
        setStakingPositions(d.positions ?? []);
        setStakingMirror(d.referralMirrorEnabled ?? true);
        // Also update platformCoins from staking endpoint (it returns them too)
        if (d.platformCoins) setPlatformCoins(d.platformCoins);
      }
    } finally { setLoadingStaking(false); }
  }, []);

  const fetchCoins = useCallback(async () => {
    setLoadingCoins(true);
    try {
      const r = await fetch("/api/admin/coins");
      if (r.ok) setPlatformCoins(await r.json());
    } finally { setLoadingCoins(false); }
  }, []);

  const fetchConversions = useCallback(async () => {
    setLoadingConversions(true);
    try {
      const r = await fetch("/api/admin/conversions");
      if (r.ok) setConversionPairs(await r.json());
    } finally { setLoadingConversions(false); }
  }, []);

  const openHistoryModal = useCallback(async (chat: SupportChatItem) => {
    try {
      const r = await fetch(`/api/admin/support?chatId=${chat.id}`);
      if (!r.ok) return;
      const d = await r.json();
      setHistoryModal({ chat, messages: d.messages ?? [] });
    } catch {}
  }, []);

  const handleSweep = useCallback(async (userId: string, chain: "TRC20" | "BSC", pin: string) => {
    const key = `${userId}-${chain}`;
    setSweepStatus(prev => ({ ...prev, [key]: { loading: true } }));
    try {
      const r = await fetch("/api/admin/sweep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, chain, pin }),
      });
      const d = await r.json();
      if (r.ok && d.success) {
        setSweepStatus(prev => ({ ...prev, [key]: { loading: false, txHash: d.txHash, amount: d.amount } }));
        // Refresh balances after successful sweep
        fetchBalances();
      } else {
        setSweepStatus(prev => ({ ...prev, [key]: { loading: false, error: d.error ?? "Sweep failed" } }));
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Network error";
      setSweepStatus(prev => ({ ...prev, [key]: { loading: false, error: msg } }));
    }
  }, [fetchBalances]);

  const fetchCampaign = useCallback(async () => {
    setLoadingCampaign(true);
    try {
      const r = await fetch("/api/admin/campaign");
      if (r.ok) {
        const d = await r.json();
        setCampaign(d);
        setSettingsForm(d.settings);
      }
    } finally { setLoadingCampaign(false); }
  }, []);

  const fetchUserDetail = useCallback(async (userId: string) => {
    setUserDetails(prev => ({ ...prev, [userId]: { ...(prev[userId] ?? {}), wallets: prev[userId]?.wallets ?? [], stakingPositions: prev[userId]?.stakingPositions ?? [], referralEarned: prev[userId]?.referralEarned ?? null, referralWithdrawn: prev[userId]?.referralWithdrawn ?? null, loading: true } }));
    try {
      const r = await fetch(`/api/admin/user-detail?userId=${userId}`);
      if (r.ok) {
        const d = await r.json();
        setUserDetails(prev => ({ ...prev, [userId]: { ...d, loading: false } }));
      }
    } catch {
      setUserDetails(prev => ({ ...prev, [userId]: { ...prev[userId], loading: false } }));
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchStats();
    fetchUsers();
    fetchWithdrawals();
    fetchReferral();
    // Exchange wallet
    fetch("/api/admin/withdrawals", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get_exchange_wallet" }),
    }).then(r => r.json()).then(d => { if (d.exchangeWalletAddress) setExchangeWallet(d.exchangeWalletAddress); }).catch(() => {});
  }, [fetchStats, fetchUsers, fetchWithdrawals, fetchReferral]);

  // Lazy load per tab
  useEffect(() => {
    if (tab === "kyc" && kycPendingList.length === 0 && kycCompletedList.length === 0) fetchKyc();
    if (tab === "campaign" && !campaign)             fetchCampaign();
    if (tab === "transactions" && transactions.length === 0) fetchTransactions();
    if (tab === "transfers" && transfers.length === 0 && !transferMigrationPending) fetchTransfers();
    if (tab === "deposits" && !depositStats) { fetchDeposits(); fetchBalances(); }
    if (tab === "support") fetchSupport();
    if (tab === "referral" && refMarketers.length === 0 && !loadingRef) fetchReferral();
    if (tab === "staking" && stakingPlans.length === 0 && !loadingStaking) fetchStaking();
    if (tab === "coins" && platformCoins.length === 0 && !loadingCoins) fetchCoins();
    if (tab === "conversions" && conversionPairs.length === 0 && !loadingConversions) fetchConversions();
    if (tab === "audit" && auditLogs.length === 0 && !loadingAudit) fetchAuditLogs(0, auditFilter);
  }, [tab]);

  // Always poll support chats for tab badge
  useEffect(() => {
    supportPollRef.current = setInterval(fetchSupport, 8000);
    return () => {
      if (supportPollRef.current) { clearInterval(supportPollRef.current); supportPollRef.current = null; }
    };
  }, [fetchSupport]);

  const refreshAll = () => {
    fetchStats(); fetchUsers(); fetchWithdrawals();
    if (tab === "kyc")          fetchKyc();
    if (tab === "campaign")     fetchCampaign();
    if (tab === "transactions") fetchTransactions();
    if (tab === "transfers")    fetchTransfers();
    if (tab === "deposits")     fetchDeposits();
    if (tab === "support")      fetchSupport();
    if (tab === "staking")      fetchStaking();
    if (tab === "referral")     fetchReferral();
    if (tab === "coins")        fetchCoins();
    if (tab === "conversions")  fetchConversions();
    if (tab === "audit")        fetchAuditLogs(0, auditFilter);
  };

  // ── Actions ────────────────────────────────────────────────────────────────
  const kycAction = async (userId: string, action: "approve" | "reject") => {
    setActionLoading(userId + action);
    try {
      const res = await fetch("/api/admin/kyc", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      toast.success(data.message);
      await fetchKyc();
      await fetchStats();
      await fetchUsers();
    } catch { toast.error("Action failed"); }
    finally { setActionLoading(null); }
  };

  const withdrawalAction = async (id: string, action: "approve" | "reject", adminNote?: string) => {
    setActionLoading(id + action);
    try {
      const res = await fetch("/api/admin/withdrawals", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id, adminNote }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      toast.success(data.message);
      await fetchWithdrawals(); await fetchStats();
    } catch { toast.error("Action failed"); }
    finally { setActionLoading(null); }
  };

  const distributeReward = async (userId?: string) => {
    const key = userId ? `dist_${userId}` : "dist_all";
    setActionLoading(key);
    try {
      const res = await fetch("/api/admin/campaign", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: userId ? "distribute_reward" : "distribute_all_rewards", userId }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      toast.success(data.message);
      await fetchCampaign(); await fetchStats();
    } catch { toast.error("Action failed"); }
    finally { setActionLoading(null); }
  };

  const saveWdFees = async () => {
    setActionLoading("save_wd_fees");
    try {
      const res = await fetch("/api/admin/withdrawals", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_withdrawal_fees", trc20Fee: wdFeesForm.trc20, bscFee: wdFeesForm.bsc }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      setWdFees({ trc20: data.trc20Fee, bsc: data.bscFee });
      setEditingWdFees(false);
      toast.success(data.message);
    } catch { toast.error("Failed to save fees"); }
    finally { setActionLoading(null); }
  };

  const saveTransferLimits = async () => {
    setActionLoading("save_transfer_limits");
    try {
      const res = await fetch("/api/admin/transfers", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_transfer_limits", min: transferLimitsForm.min, max: transferLimitsForm.max }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      setTransferLimits({ min: data.min, max: data.max });
      setEditingTransferLimits(false);
      toast.success(data.message);
    } catch { toast.error("Failed to save transfer limits"); }
    finally { setActionLoading(null); }
  };

  const toggleWithdrawals = async () => {
    setActionLoading("toggle");
    try {
      const res = await fetch("/api/admin/withdrawals", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_withdrawals" }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      toast.success(data.message);
      setWithdrawalsEnabled(data.withdrawalsEnabled);
    } catch { toast.error("Action failed"); }
    finally { setActionLoading(null); }
  };

  const saveSettings = async () => {
    setActionLoading("save_settings");
    try {
      const res = await fetch("/api/admin/campaign", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_settings", ...settingsForm }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      toast.success(data.message);
      setEditingSettings(false);
      await fetchCampaign(); await fetchStats();
    } catch { toast.error("Failed to save"); }
    finally { setActionLoading(null); }
  };

  // ── Derived / Filtered ─────────────────────────────────────────────────────
  const filteredKyc = kycSearch
    ? kycPendingList.filter(k =>
        k.fullName.toLowerCase().includes(kycSearch.toLowerCase()) ||
        k.email.toLowerCase().includes(kycSearch.toLowerCase()))
    : kycPendingList;

  const userCountries = Array.from(new Set(users.map(u => u.country).filter(Boolean))).sort();

  const isDemoAccount = (u: AdminUser) =>
    manualDemoIds.has(u.id) ||
    u.email.endsWith("@groxchange.com") ||
    u.email.endsWith("@demo.webx.io") ||
    /\d{2}@example\.com$/.test(u.email);

  const toggleDemoMark = (userId: string) => {
    setManualDemoIds(prev => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId); else next.add(userId);
      try { localStorage.setItem("admin_demo_ids", JSON.stringify([...next])); } catch { /* noop */ }
      return next;
    });
  };

  const filteredUsers = users
    .filter(u => {
      const q = search.toLowerCase();
      const matchSearch = !search ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone && u.phone.includes(search));
      const matchKyc     = userKycFilter === "all" || u.kycStatus === userKycFilter;
      const matchStake   = userStakeFilter === "all" || u.stakeStatus === userStakeFilter;
      const matchCountry = userCountryFilter === "all" || u.country === userCountryFilter;
      const demo = isDemoAccount(u);
      const matchDemo    = userDemoFilter === "all" || (userDemoFilter === "demo" ? demo : !demo);
      return matchSearch && matchKyc && matchStake && matchCountry && matchDemo;
    })
    .sort((a, b) => {
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return userSortOrder === "desc" ? -diff : diff;
    });

  const filteredWithdrawals = withdrawals.filter(w =>
    wdStatusFilter === "all" || w.status === wdStatusFilter
  );

  const filteredTx = transactions.filter(tx => {
    const matchSearch = !txSearch ||
      tx.userFullName.toLowerCase().includes(txSearch.toLowerCase()) ||
      tx.userEmail.toLowerCase().includes(txSearch.toLowerCase());
    const matchType = txTypeFilter === "all" || tx.type === txTypeFilter;
    return matchSearch && matchType;
  });

  const pendingWdCount = withdrawals.filter(w => w.status === "pending").length;

  const TABS: { id: TabType; label: string; icon: any; badge?: number }[] = [
    { id: "overview",     label: "Overview",     icon: LayoutDashboard },
    { id: "users",        label: "Users",        icon: Users,         badge: users.length },
    { id: "kyc",          label: "KYC Review",   icon: Shield,        badge: kycPendingList.length },
    { id: "campaign",     label: "Campaign",     icon: Trophy,        badge: campaign?.stats.activeStakers },
    { id: "deposits",     label: "Deposits",     icon: CreditCard,    badge: depositStats?.totalDeposits },
    { id: "withdrawals",  label: "Withdrawals",  icon: ArrowUpRight,  badge: pendingWdCount },
    { id: "transactions", label: "Transactions", icon: Activity },
    { id: "transfers",    label: "Transfers",    icon: Send,          badge: transferStats?.count },
    { id: "support",      label: "Support",      icon: Headset,       badge: supportPending.length },
    { id: "referral",     label: "Referral",     icon: Gift,          badge: refWithdrawals.filter(w => w.status === "pending").length },
    { id: "staking",      label: "Staking",      icon: TrendingUp,    badge: stakingPositions.filter((p: any) => p.status === "active").length },
    { id: "coins",        label: "Coins",        icon: Zap },
    { id: "conversions",  label: "Conversions",  icon: ArrowUpRight },
    { id: "audit",        label: "Audit Log",    icon: Shield },
  ];

  return (
    <>
    <div className="min-h-screen bg-ex-bg">
      {/* Header */}
      <div className="bg-ex-card border-b border-ex-border px-4 py-2.5 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-ex-yellow" />
          <span className="font-black text-white">GROXchange Admin</span>
          <span className="text-xs text-gray-500 hidden md:block ml-2">v2 · Expert Panel</span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={refreshAll}
            className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors">
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? "animate-spin" : ""}`} /> Refresh
          </button>
          <div className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${
            withdrawalsEnabled
              ? "text-ex-green bg-ex-green/10 border-ex-green/30"
              : "text-ex-red bg-ex-red/10 border-ex-red/30"
          }`}>
            WD {withdrawalsEnabled ? "ON" : "OFF"}
          </div>
          <Link href="/" className="text-xs text-gray-400 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-white/5">
            ← Site
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-5">
        {/* Tab nav */}
        <div className="flex gap-0.5 mb-6 border-b border-ex-border overflow-x-auto">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                tab === t.id
                  ? "border-ex-yellow text-ex-yellow"
                  : "border-transparent text-gray-400 hover:text-white"
              }`}>
              <t.icon className="w-4 h-4" />
              {t.label}
              {t.badge !== undefined && t.badge > 0 && (
                <span className="bg-ex-yellow text-black text-xs font-black px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── OVERVIEW ─────────────────────────────────────────────────────── */}
        {tab === "overview" && (
          <div className="space-y-6">
            {/* Stats grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
              <StatCard icon={Users}      label="Total Users"        value={stats?.totalUsers ?? 0}         color="text-blue-400" />
              <StatCard icon={CheckCircle} label="KYC Approved"     value={stats?.kycApproved ?? 0}        color="text-ex-green" />
              <StatCard icon={Clock}      label="KYC Pending"        value={stats?.kycPending ?? 0}         color="text-ex-yellow" />
              <StatCard icon={Lock}       label="Campaign Stakers"   value={stats?.activeStakers ?? 0}      color="text-ex-green" />
              <StatCard icon={Trophy}     label="Loans Disbursed"    value={stats?.loansDisbursed ?? 0}     color="text-ex-yellow" />
              <StatCard icon={TrendingUp} label="Staking Positions"  value={stats?.newStakingActiveCount ?? 0} color="text-purple-400" sub={stats?.newStakingVolume ? `$${stats.newStakingVolume.toLocaleString()} staked` : undefined} />
              <StatCard icon={ArrowUpRight} label="Pending WDs"     value={stats?.pendingWithdrawals ?? 0} color={stats?.pendingWithdrawals ? "text-ex-red" : "text-gray-400"} />
              <StatCard icon={Wallet}     label="Total WD Requests"  value={stats?.totalWithdrawals ?? 0}   color="text-gray-400" />
            </div>

            {/* Campaign + Withdrawals row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Campaign card */}
              <div className="md:col-span-2 bg-ex-card border border-ex-border rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-ex-yellow" /> New Year Campaign
                  </h3>
                  <button onClick={() => setTab("campaign")} className="text-xs text-ex-yellow hover:underline">
                    Manage →
                  </button>
                </div>
                {/* Progress bar */}
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-gray-400 mb-1.5">
                    <span>Spots Filled</span>
                    <span className="font-semibold text-white">
                      {stats?.campaignSpots ?? 0} / {stats?.campaignMaxSpots ?? 1000}
                    </span>
                  </div>
                  <div className="h-3 bg-ex-card2 rounded-full overflow-hidden border border-ex-border">
                    <div
                      className="h-full bg-gradient-to-r from-ex-yellow to-yellow-400 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, ((stats?.campaignSpots ?? 0) / (stats?.campaignMaxSpots ?? 1000)) * 100)}%` }}
                    />
                  </div>
                  <div className="text-right text-xs text-gray-500 mt-1">
                    {((stats?.campaignSpots ?? 0) / (stats?.campaignMaxSpots ?? 1000) * 100).toFixed(1)}% full
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div className="bg-ex-card2 rounded-xl p-3 border border-ex-border">
                    <div className="text-gray-500 text-xs mb-1">Total Staked</div>
                    <div className="font-bold font-num text-ex-green">${(stats?.totalStakedVolume ?? 0).toLocaleString()}</div>
                  </div>
                  <div className="bg-ex-card2 rounded-xl p-3 border border-ex-border">
                    <div className="text-gray-500 text-xs mb-1">Avg Stake</div>
                    <div className="font-bold font-num">${(stats?.avgStake ?? 0).toLocaleString()}</div>
                  </div>
                  <div className="bg-ex-card2 rounded-xl p-3 border border-ex-border">
                    <div className="text-gray-500 text-xs mb-1">Loan Pool</div>
                    <div className="font-bold font-num text-ex-yellow">${(stats?.totalLoanPool ?? 0).toLocaleString()}</div>
                  </div>
                </div>
                <button
                  onClick={() => distributeReward()}
                  disabled={(campaign?.stats.activeStakers ?? 0) === 0 || !!actionLoading}
                  className="mt-4 btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-40">
                  {actionLoading === "dist_all" ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
                  Disburse All Loans ({campaign?.stats.activeStakers ?? stats?.activeStakers ?? 0} eligible)
                </button>
              </div>

              {/* Withdrawal + wallet card */}
              <div className="space-y-4">
                <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
                  <h3 className="font-bold mb-3 text-sm">Withdrawal Control</h3>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="text-sm font-semibold">Status</div>
                      <div className={`text-xs mt-0.5 ${withdrawalsEnabled ? "text-ex-green" : "text-ex-red"}`}>
                        {withdrawalsEnabled ? "Currently enabled" : "Currently disabled"}
                      </div>
                    </div>
                    <button
                      onClick={toggleWithdrawals}
                      disabled={actionLoading === "toggle"}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        withdrawalsEnabled
                          ? "bg-ex-red/10 text-ex-red border-ex-red/30 hover:bg-ex-red/20"
                          : "bg-ex-green/10 text-ex-green border-ex-green/30 hover:bg-ex-green/20"
                      } disabled:opacity-50`}>
                      <Power className="w-3.5 h-3.5" />
                      {withdrawalsEnabled ? "Disable" : "Enable"}
                    </button>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Pending</span>
                      <span className={pendingWdCount > 0 ? "text-ex-yellow font-semibold" : "text-gray-400"}>{pendingWdCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Total requests</span>
                      <span className="text-gray-300">{withdrawals.length}</span>
                    </div>
                  </div>
                </div>

                {exchangeWallet && (
                  <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
                    <h3 className="font-bold mb-2 text-sm flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-ex-green" /> Hot Wallet
                    </h3>
                    <p className="text-xs text-gray-500 mb-2">Fund with USDT + TRX for auto-send</p>
                    <div className="font-mono text-xs text-gray-200 break-all bg-ex-bg rounded-lg p-2 select-all border border-ex-border">
                      {exchangeWallet}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── USERS ────────────────────────────────────────────────────────── */}
        {tab === "users" && (
          <div>
            {/* Filters */}
            <div className="bg-ex-card border border-ex-border rounded-2xl p-3 mb-4 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input className="ex-input pl-9 h-9 text-sm w-full" placeholder="Search name, email or phone..."
                    value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <select className="ex-input h-9 text-sm" value={userKycFilter}
                  onChange={e => setUserKycFilter(e.target.value)}>
                  <option value="all">All KYC</option>
                  <option value="none">Not Submitted</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
                <select className="ex-input h-9 text-sm" value={userStakeFilter}
                  onChange={e => setUserStakeFilter(e.target.value)}>
                  <option value="all">All Stake</option>
                  <option value="none">Not Staked</option>
                  <option value="active">Active</option>
                  <option value="rewarded">Rewarded</option>
                  <option value="unstaked">Unstaked</option>
                </select>
                <select className="ex-input h-9 text-sm" value={userCountryFilter}
                  onChange={e => setUserCountryFilter(e.target.value)}>
                  <option value="all">All Countries</option>
                  {userCountries.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <select className="ex-input h-9 text-sm" value={userDemoFilter}
                  onChange={e => setUserDemoFilter(e.target.value as "all" | "demo" | "real")}>
                  <option value="all">All Accounts</option>
                  <option value="real">Real only</option>
                  <option value="demo">Demo only</option>
                </select>
                <button
                  onClick={() => setUserSortOrder(o => o === "desc" ? "asc" : "desc")}
                  className="h-9 px-3 rounded-xl bg-ex-card2 border border-ex-border text-xs font-semibold text-gray-300 hover:text-white hover:border-gray-500 transition-colors flex items-center gap-1.5 shrink-0"
                >
                  {userSortOrder === "desc" ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                  {userSortOrder === "desc" ? "Newest first" : "Oldest first"}
                </button>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs text-gray-500">
                  <span className="text-white font-semibold">{filteredUsers.length}</span> of {users.length} users
                </span>
                {(search || userKycFilter !== "all" || userStakeFilter !== "all" || userCountryFilter !== "all" || userDemoFilter !== "all") && (
                  <button
                    onClick={() => { setSearch(""); setUserKycFilter("all"); setUserStakeFilter("all"); setUserCountryFilter("all"); setUserDemoFilter("all"); }}
                    className="text-xs text-ex-red hover:underline"
                  >
                    Clear filters
                  </button>
                )}
                <div className="flex gap-2 ml-auto">
                  {[
                    { label: "KYC approved", count: users.filter(u => u.kycStatus === "approved").length, color: "text-ex-green" },
                    { label: "Under review", count: users.filter(u => u.kycStatus === "under_review").length, color: "text-blue-400" },
                    { label: "Active stakers", count: users.filter(u => u.stakeStatus === "active").length, color: "text-ex-yellow" },
                    { label: "Demo", count: users.filter(isDemoAccount).length, color: "text-purple-400" },
                  ].map(s => (
                    <span key={s.label} className="text-[11px] text-gray-500 hidden sm:inline">
                      <span className={`font-semibold ${s.color}`}>{s.count}</span> {s.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {loadingUsers ? (
              <div className="text-center py-12 text-gray-400"><RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" /> Loading...</div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-12 text-gray-500">No users match filters</div>
            ) : (
              <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
                <table className="w-full exchange-table">
                  <thead>
                    <tr>
                      <th className="text-left text-xs w-10">UID</th>
                      <th className="text-left">User</th>
                      <th className="text-left hidden md:table-cell">Country</th>
                      <th className="text-left">KYC</th>
                      <th className="text-left hidden sm:table-cell">Stake</th>
                      <th className="text-left hidden lg:table-cell">Staked</th>
                      <th className="text-left hidden xl:table-cell">Joined</th>
                      <th className="text-center w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(u => (
                      <React.Fragment key={u.id}>
                        <tr className="cursor-pointer hover:bg-white/[0.02] transition-colors" onClick={() => {
                          const next = expandedUser === u.id ? null : u.id;
                          setExpandedUser(next);
                          if (next && !userDetails[next]) fetchUserDetail(next);
                        }}>
                          <td className="text-gray-600 text-xs font-mono w-10">
                            {u.uid ? <span className="text-gray-400">#{u.uid}</span> : <span className="text-gray-600">-</span>}
                          </td>
                          <td>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-sm text-white leading-tight">{u.fullName}</span>
                              {isDemoAccount(u) && (
                                <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-400 border border-purple-500/30 leading-none">Demo</span>
                              )}
                            </div>
                            <div className="text-xs text-gray-500 leading-tight">{u.email}</div>
                            {u.phone && <div className="text-[11px] text-gray-600 leading-tight">{u.phone}</div>}
                          </td>
                          <td className="hidden md:table-cell">
                            <span className="text-xs text-gray-400">{u.country || <span className="text-gray-600">-</span>}</span>
                          </td>
                          <td><Badge status={u.kycStatus || "none"} /></td>
                          <td className="hidden sm:table-cell"><Badge status={u.stakeStatus || "none"} /></td>
                          <td className="font-num text-sm hidden lg:table-cell">
                            {u.stakeAmount > 0
                              ? <span className="text-ex-green font-semibold">${u.stakeAmount.toLocaleString()}</span>
                              : <span className="text-gray-600">-</span>}
                          </td>
                          <td className="text-gray-500 text-xs hidden xl:table-cell">
                            {new Date(u.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                          </td>
                          <td className="text-center text-gray-600">
                            {expandedUser === u.id ? <ChevronUp className="w-4 h-4 mx-auto text-ex-yellow" /> : <ChevronDown className="w-4 h-4 mx-auto" />}
                          </td>
                        </tr>
                        {expandedUser === u.id && (
                          <tr key={u.id + "_expanded"}>
                            <td colSpan={8} className="bg-ex-bg/50 px-4 py-4 border-t border-ex-border">
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  {isDemoAccount(u) && (
                                    <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/30">Demo Account</span>
                                  )}
                                </div>
                                <button
                                  onClick={e => { e.stopPropagation(); toggleDemoMark(u.id); }}
                                  className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                                    manualDemoIds.has(u.id)
                                      ? "bg-purple-500/10 text-purple-400 border-purple-500/30 hover:bg-purple-500/20"
                                      : "bg-ex-card2 text-gray-400 border-ex-border hover:text-purple-400 hover:border-purple-500/30"
                                  }`}
                                >
                                  {manualDemoIds.has(u.id) ? "Unmark Demo" : "Mark as Demo"}
                                </button>
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
                                {[
                                  { label: "Full ID",          value: u.id },
                                  { label: "UID",              value: u.uid ? `#${u.uid}` : "Pending" },
                                  { label: "Phone",            value: u.phone || "-" },
                                  { label: "Queue Position",   value: `#${u.queuePosition}` },
                                  { label: "TRC20 Address",    value: u.depositAddress ?? "Not assigned" },
                                  { label: "BSC Address",      value: u.bscDepositAddress ?? "Not assigned" },
                                  { label: "KYC Status",       value: u.kycStatus || "none" },
                                  { label: "Stake Status",     value: u.stakeStatus || "none" },
                                  { label: "Stake Amount",     value: u.stakeAmount > 0 ? `$${u.stakeAmount}` : "-" },
                                  { label: "Reward Sent",      value: u.rewardDistributed ? "Yes ✓" : "No" },
                                ].map(r => (
                                  <div key={r.label} className="bg-ex-card border border-ex-border rounded-xl p-2.5">
                                    <div className="text-gray-500 mb-0.5">{r.label}</div>
                                    <div className="font-semibold text-white truncate font-mono text-xs">{r.value}</div>
                                  </div>
                                ))}
                              </div>

                              {/* ── Wallet Balances ── */}
                              <div className="mt-3 border-t border-ex-border pt-3">
                                <div className="text-[11px] text-gray-500 font-semibold uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                  <Wallet className="w-3 h-3" /> Wallet Balances
                                  {userDetails[u.id]?.loading
                                    ? <RefreshCw className="w-3 h-3 animate-spin ml-1" />
                                    : <button onClick={e => { e.stopPropagation(); fetchUserDetail(u.id); }} className="ml-1 p-0.5 rounded hover:bg-white/10 transition-colors" title="Refresh"><RefreshCw className="w-3 h-3 text-gray-600 hover:text-white" /></button>
                                  }
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {["USDT","BTC","ETH","BNB","SOL","XRP"].map(sym => {
                                    const w = userDetails[u.id]?.wallets?.find(wb => wb.symbol === sym);
                                    const avail = w?.available ?? 0;
                                    const locked = w?.locked ?? 0;
                                    const total = avail + locked;
                                    const dec = sym === "USDT" ? 2 : 6;
                                    return (
                                      <div key={sym} className="bg-ex-card border border-ex-border rounded-xl px-3 py-2 text-xs min-w-[80px]">
                                        <div className="text-gray-500 mb-0.5">{sym}</div>
                                        <div className="font-mono font-semibold text-white">{total.toLocaleString("en-US", { maximumFractionDigits: dec })}</div>
                                        {locked > 0 && <div className="text-[10px] text-ex-yellow">{locked.toFixed(dec)} staked</div>}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* ── Active Staking Positions ── */}
                              {(() => {
                                const activePositions = userDetails[u.id]?.stakingPositions?.filter((p: any) => p.status === "active") ?? [];
                                if (activePositions.length === 0) return null;
                                return (
                                  <div className="mt-3 border-t border-ex-border pt-3">
                                    <div className="text-[11px] text-gray-500 font-semibold uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                      <TrendingUp className="w-3 h-3" /> Active Staking
                                    </div>
                                    <div className="space-y-2">
                                      {activePositions.map((pos: any) => {
                                        const apy = pos.plan?.apy ?? 0;
                                        const dailyEarn = Number(pos.amount) * apy / 365;
                                        const earnCoin = pos.plan?.earnCoin ?? "USDT";
                                        const stakeCoin = pos.plan?.stakeCoin ?? "USDT";
                                        return (
                                          <div key={pos.id} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                                            {[
                                              { label: "Plan",         value: pos.plan?.name ?? "-" },
                                              { label: "Principal",    value: `${Number(pos.amount).toFixed(2)} ${stakeCoin}`, color: "text-white" },
                                              { label: "APY",          value: `${(apy * 100).toFixed(0)}%`, color: "text-blue-400" },
                                              { label: "Daily Earn",   value: `+${dailyEarn.toFixed(4)} ${earnCoin}`, color: "text-ex-green" },
                                              { label: "Total Earned", value: `${Number(pos.totalEarned).toFixed(4)} ${earnCoin}`, color: "text-ex-yellow" },
                                              { label: "Pending",      value: `${Number(pos.pendingEarnings).toFixed(4)} ${earnCoin}`, color: "text-gray-300" },
                                            ].map(r => (
                                              <div key={r.label} className="bg-ex-card border border-ex-border rounded-xl p-2.5">
                                                <div className="text-gray-500 mb-0.5">{r.label}</div>
                                                <div className={`font-semibold font-mono text-xs ${r.color ?? "text-white"}`}>{r.value}</div>
                                              </div>
                                            ))}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })()}

                              {/* ── Referral Earnings (if marketer) ── */}
                              {userDetails[u.id]?.referralEarned !== null && userDetails[u.id]?.referralEarned !== undefined && (
                                <div className="mt-3 border-t border-ex-border pt-3">
                                  <div className="text-[11px] text-gray-500 font-semibold uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                    <Gift className="w-3 h-3" /> Referral Earnings
                                  </div>
                                  <div className="flex gap-2 text-xs">
                                    <div className="bg-ex-card border border-ex-border rounded-xl px-3 py-2 min-w-[100px]">
                                      <div className="text-gray-500 mb-0.5">Total Earned</div>
                                      <div className="font-mono font-semibold text-ex-yellow">${(userDetails[u.id].referralEarned ?? 0).toFixed(4)}</div>
                                    </div>
                                    <div className="bg-ex-card border border-ex-border rounded-xl px-3 py-2 min-w-[100px]">
                                      <div className="text-gray-500 mb-0.5">Withdrawn</div>
                                      <div className="font-mono font-semibold text-white">${(userDetails[u.id].referralWithdrawn ?? 0).toFixed(4)}</div>
                                    </div>
                                    <div className="bg-ex-card border border-ex-border rounded-xl px-3 py-2 min-w-[100px]">
                                      <div className="text-gray-500 mb-0.5">Available</div>
                                      <div className="font-mono font-semibold text-ex-green">${((userDetails[u.id].referralEarned ?? 0) - (userDetails[u.id].referralWithdrawn ?? 0)).toFixed(4)}</div>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Referred by */}
                              {(() => {
                                const signup = refSignups.find(s => s.refereeId === u.id);
                                if (!signup) return null;
                                const mktr = refMarketers.find(m => m.id === signup.marketerId);
                                return (
                                  <div className="mt-3 bg-ex-card border border-ex-yellow/20 rounded-xl px-3 py-2 flex items-center gap-2 flex-wrap">
                                    <Gift className="w-3.5 h-3.5 text-ex-yellow flex-shrink-0" />
                                    <span className="text-xs text-gray-500">Referred by:</span>
                                    <span className="text-xs font-semibold text-white">{mktr?.user?.fullName ?? "-"}</span>
                                    <span className="text-xs font-mono text-ex-yellow">({mktr?.refCode ?? "-"})</span>
                                    {signup.staked ? (
                                      <span className="text-xs text-ex-green ml-1">
                                        · Staked ${signup.stakeAmount?.toLocaleString()} · Commission ${signup.commissionEarned.toFixed(2)}
                                        {signup.clearsAt && new Date(signup.clearsAt) > new Date() && (
                                          <span className="text-ex-yellow ml-1">(pending until {new Date(signup.clearsAt).toLocaleDateString()})</span>
                                        )}
                                      </span>
                                    ) : (
                                      <span className="text-xs text-gray-500 ml-1">· Not staked yet</span>
                                    )}
                                  </div>
                                );
                              })()}
                              {/* Referral marketer promote/revoke */}
                              <div className="mt-3 flex items-center gap-2">
                                {refMarketers.some(m => m.userId === u.id) ? (
                                  <>
                                    <span className="text-xs text-ex-yellow font-semibold flex items-center gap-1">
                                      <Gift className="w-3 h-3" /> Referral Marketer · {refMarketers.find(m => m.userId === u.id)?.refCode}
                                    </span>
                                    <button disabled={!!actionLoading}
                                      onClick={async () => {
                                        setActionLoading(u.id + "revoke_ref");
                                        try {
                                          const r = await fetch("/api/referral/marketers", {
                                            method: "POST", headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ userId: u.id, action: "revoke" }),
                                          });
                                          const d = await r.json();
                                          if (!r.ok) { toast.error(d.error ?? "Failed"); return; }
                                          toast.success("Marketer revoked");
                                          fetchReferral();
                                        } catch { toast.error("Action failed"); }
                                        finally { setActionLoading(null); }
                                      }}
                                      className="text-xs px-2.5 py-1 rounded-lg bg-ex-red/10 text-ex-red border border-ex-red/30 hover:bg-ex-red/20 transition-colors disabled:opacity-50">
                                      {actionLoading === u.id + "revoke_ref" ? <RefreshCw className="w-3 h-3 animate-spin inline" /> : "Revoke Marketer"}
                                    </button>
                                  </>
                                ) : (
                                  <button disabled={!!actionLoading}
                                    onClick={async () => {
                                      setActionLoading(u.id + "promote_ref");
                                      try {
                                        const r = await fetch("/api/referral/marketers", {
                                          method: "POST", headers: { "Content-Type": "application/json" },
                                          body: JSON.stringify({ userId: u.id, action: "promote" }),
                                        });
                                        const d = await r.json();
                                        if (!r.ok) { toast.error(d.error ?? "Failed"); return; }
                                        toast.success(`Promoted! Ref code: ${d.marketer?.refCode}`);
                                        fetchReferral();
                                      } catch { toast.error("Action failed"); }
                                      finally { setActionLoading(null); }
                                    }}
                                    className="text-xs px-2.5 py-1 rounded-lg bg-ex-yellow/10 text-ex-yellow border border-ex-yellow/30 hover:bg-ex-yellow/20 transition-colors disabled:opacity-50 flex items-center gap-1">
                                    {actionLoading === u.id + "promote_ref" ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Gift className="w-3 h-3" />}
                                    Promote to Marketer
                                  </button>
                                )}
                              </div>

                              {/* ── Wallet Deposit ── */}
                              <div className="mt-3 border-t border-ex-border pt-3">
                                {depositForm?.userId === u.id ? (
                                  <div className="flex flex-wrap items-end gap-2">
                                    <div>
                                      <label className="text-[10px] text-gray-500 block mb-1">Coin</label>
                                      <select
                                        className="ex-input h-8 text-xs w-24"
                                        value={depositForm.symbol}
                                        onChange={e => setDepositForm(f => f && { ...f, symbol: e.target.value })}
                                      >
                                        {["USDT","BTC","ETH","BNB","SOL","XRP"].map(c => (
                                          <option key={c} value={c}>{c}</option>
                                        ))}
                                      </select>
                                    </div>
                                    <div>
                                      <label className="text-[10px] text-gray-500 block mb-1">Amount</label>
                                      <input
                                        type="number" min="0" step="any"
                                        placeholder="0.00"
                                        className="ex-input h-8 text-xs w-28"
                                        value={depositForm.amount}
                                        onChange={e => setDepositForm(f => f && { ...f, amount: e.target.value })}
                                      />
                                    </div>
                                    <div className="flex-1 min-w-[140px]">
                                      <label className="text-[10px] text-gray-500 block mb-1">Note (optional)</label>
                                      <input
                                        type="text"
                                        placeholder="Reason..."
                                        className="ex-input h-8 text-xs w-full"
                                        value={depositForm.note}
                                        onChange={e => setDepositForm(f => f && { ...f, note: e.target.value })}
                                      />
                                    </div>
                                    <button
                                      disabled={depositLoading || !depositForm.amount || Number(depositForm.amount) <= 0}
                                      onClick={async () => {
                                        setDepositLoading(true);
                                        try {
                                          const r = await fetch("/api/admin/wallet-deposit", {
                                            method: "POST",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({
                                              userId: depositForm.userId,
                                              symbol: depositForm.symbol,
                                              amount: Number(depositForm.amount),
                                              note: depositForm.note || undefined,
                                            }),
                                          });
                                          const d = await r.json();
                                          if (!r.ok) { toast.error(d.error ?? "Deposit failed"); return; }
                                          toast.success(d.message);
                                          setDepositForm(null);
                                        } catch { toast.error("Network error"); }
                                        finally { setDepositLoading(false); }
                                      }}
                                      className="h-8 px-3 rounded-lg bg-ex-green/10 border border-ex-green/30 text-ex-green text-xs font-semibold hover:bg-ex-green/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                                    >
                                      {depositLoading ? <RefreshCw className="w-3 h-3 animate-spin" /> : "Deposit"}
                                    </button>
                                    <button
                                      onClick={() => setDepositForm(null)}
                                      className="h-8 px-2 rounded-lg bg-ex-card2 border border-ex-border text-gray-400 text-xs hover:text-white transition-colors"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => setDepositForm({ userId: u.id, symbol: "USDT", amount: "", note: "" })}
                                    className="text-xs px-3 py-1.5 rounded-lg bg-ex-green/10 border border-ex-green/30 text-ex-green hover:bg-ex-green/20 transition-colors flex items-center gap-1.5"
                                  >
                                    <span>+ Deposit to Wallet</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── KYC REVIEW ───────────────────────────────────────────────────── */}
        {tab === "kyc" && (
          <div className="space-y-6">
            {/* Pending section */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-ex-yellow" />
                  Pending Review
                  {kycPendingList.length > 0 && (
                    <span className="bg-ex-yellow text-black text-xs font-black px-2 py-0.5 rounded-full">{kycPendingList.length}</span>
                  )}
                </h2>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                  <input className="ex-input pl-8 h-8 text-xs w-48" placeholder="Search..."
                    value={kycSearch} onChange={e => setKycSearch(e.target.value)} />
                </div>
              </div>

              {loadingKyc ? (
                <div className="text-center py-8 text-gray-400"><RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" /></div>
              ) : filteredKyc.length === 0 ? (
                <div className="bg-ex-card border border-ex-border rounded-2xl p-8 text-center text-gray-500">
                  <CheckCircle className="w-10 h-10 mx-auto mb-2 text-gray-700" />
                  No pending KYC submissions
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredKyc.map(k => (
                    <div key={k.userId} className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
                      {/* Summary row */}
                      <div className="flex items-center gap-3 p-4">
                        {/* Selfie thumbnail */}
                        {k.kycDetail?.selfieUrl ? (
                          <a href={k.kycDetail.selfieUrl} target="_blank" rel="noreferrer" className="shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={k.kycDetail.selfieUrl} alt="Selfie"
                              className="w-12 h-12 rounded-xl object-cover border border-ex-border hover:border-[#f0b90b]/50 transition-colors" />
                          </a>
                        ) : (
                          <div className="w-12 h-12 shrink-0 rounded-xl bg-ex-card2 border border-ex-border flex items-center justify-center">
                            <span className="text-[9px] text-gray-700 font-semibold text-center leading-tight">NO<br/>PHOTO</span>
                          </div>
                        )}
                        {/* User info */}
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-sm text-white">{k.fullName}</div>
                          <div className="text-xs text-gray-500">{k.email}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-gray-600">{k.kycDetail?.nationality || k.country}</span>
                            {k.kycDetail?.idType && <span className="text-xs text-gray-700">· {k.kycDetail.idType}</span>}
                            {k.kycDetail?.submittedAt && (
                              <span className="text-xs text-gray-700">· {new Date(k.kycDetail.submittedAt).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                        {/* Actions */}
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => setExpandedKyc(expandedKyc === k.userId ? null : k.userId)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-ex-border text-gray-300 text-xs rounded-lg hover:bg-[#2a2a2a] border border-[#2a2a2a] transition-colors">
                            {expandedKyc === k.userId ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            Details
                          </button>
                          <button
                            onClick={() => kycAction(k.userId, "approve")}
                            disabled={!!actionLoading}
                            className="flex items-center gap-1 px-3 py-1.5 bg-ex-green/10 text-ex-green text-xs rounded-lg hover:bg-ex-green/20 border border-ex-green/30 transition-colors disabled:opacity-50">
                            {actionLoading === k.userId + "approve" ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            Approve
                          </button>
                          <button
                            onClick={() => kycAction(k.userId, "reject")}
                            disabled={!!actionLoading}
                            className="flex items-center gap-1 px-2 py-1.5 bg-ex-red/10 text-ex-red text-xs rounded-lg hover:bg-ex-red/20 border border-ex-red/30 transition-colors disabled:opacity-50">
                            {actionLoading === k.userId + "reject" ? <RefreshCw className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
                            Reject
                          </button>
                        </div>
                      </div>

                      {/* Expanded detail panel */}
                      {expandedKyc === k.userId && k.kycDetail && (
                        <div className="border-t border-ex-border p-4 bg-ex-card">
                          {/* Documents row */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                            {[
                              { label: "Selfie",          url: k.kycDetail.selfieUrl },
                              { label: "ID Front",        url: k.kycDetail.docFrontUrl },
                              { label: "ID Back",         url: k.kycDetail.docBackUrl },
                              { label: "Address Proof",   url: k.kycDetail.addressDocUrl },
                            ].map(({ label, url }) => (
                              <div key={label}>
                                <p className="text-[10px] text-gray-600 mb-1 font-semibold uppercase tracking-wide">{label}</p>
                                {url ? (
                                  <a href={url} target="_blank" rel="noreferrer"
                                    className="block relative rounded-lg overflow-hidden border border-[#2a2a2a] hover:border-[#f0b90b]/40 transition-colors group">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={url} alt={label}
                                      className="w-full h-24 object-cover"
                                      onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                                    />
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                                      <span className="text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity font-semibold">View</span>
                                    </div>
                                  </a>
                                ) : (
                                  <div className="h-24 rounded-lg bg-ex-card2 border border-ex-border flex items-center justify-center">
                                    <span className="text-[10px] text-gray-700 font-semibold">Not uploaded</span>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                          {/* Text details */}
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2">
                            {[
                              { label: "Full Name",    value: k.kycDetail.fullName },
                              { label: "Date of Birth", value: k.kycDetail.dob },
                              { label: "Nationality",  value: k.kycDetail.nationality },
                              { label: "ID Type",      value: k.kycDetail.idType },
                              { label: "Address",      value: k.kycDetail.address },
                              { label: "Submitted",    value: k.kycDetail.submittedAt ? new Date(k.kycDetail.submittedAt).toLocaleString() : "-" },
                            ].map(({ label, value }) => (
                              <div key={label}>
                                <p className="text-[10px] text-gray-600 font-semibold uppercase tracking-wide">{label}</p>
                                <p className="text-xs text-gray-300 mt-0.5">{value || "-"}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Completed section */}
            {kycCompletedList.length > 0 && (
              <div>
                <h3 className="font-semibold text-gray-400 text-sm mb-3">
                  Completed ({kycCompletedList.length})
                </h3>
                <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
                  <table className="w-full exchange-table">
                    <thead>
                      <tr>
                        <th className="text-left">User</th>
                        <th className="text-left hidden sm:table-cell">Nationality</th>
                        <th className="text-left hidden md:table-cell">ID Type</th>
                        <th className="text-left">Status</th>
                        <th className="text-left hidden lg:table-cell">Updated</th>
                      </tr>
                    </thead>
                    <tbody>
                      {kycCompletedList.map(k => (
                        <tr key={k.userId}>
                          <td>
                            <div className="font-semibold text-sm">{k.fullName}</div>
                            <div className="text-xs text-gray-500">{k.email}</div>
                          </td>
                          <td className="text-gray-400 text-sm hidden sm:table-cell">{k.nationality || "-"}</td>
                          <td className="text-gray-400 text-xs hidden md:table-cell">{k.idType || "-"}</td>
                          <td><Badge status={k.status} /></td>
                          <td className="text-gray-400 text-xs hidden lg:table-cell">
                            {k.submittedAt ? new Date(k.submittedAt).toLocaleDateString() : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── CAMPAIGN ─────────────────────────────────────────────────────── */}
        {tab === "campaign" && (
          <div className="space-y-6">
            {loadingCampaign ? (
              <div className="text-center py-12 text-gray-400">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" /> Loading campaign data...
              </div>
            ) : (
              <>
                {/* Stats row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: "Total Participants", value: campaign?.stats.totalParticipants ?? 0, color: "text-blue-400" },
                    { label: "Active Stakers",     value: campaign?.stats.activeStakers ?? 0,     color: "text-ex-green" },
                    { label: "Loans Disbursed",    value: campaign?.stats.loansDisbursed ?? 0,    color: "text-ex-yellow" },
                    { label: "Total Staked",       value: `$${(campaign?.stats.totalStaked ?? 0).toLocaleString()}`, color: "text-ex-green" },
                  ].map((s, i) => (
                    <div key={i} className="bg-ex-card border border-ex-border rounded-2xl p-4">
                      <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
                      <div className="text-xs text-gray-500 mt-1">{s.label}</div>
                    </div>
                  ))}
                </div>

                {/* Campaign Settings */}
                <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold flex items-center gap-2">
                      <Settings className="w-4 h-4 text-ex-yellow" /> Campaign Settings
                    </h3>
                    {!editingSettings ? (
                      <button onClick={() => setEditingSettings(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-ex-yellow/10 text-ex-yellow text-xs rounded-lg border border-ex-yellow/30 hover:bg-ex-yellow/20 transition-colors">
                        <Edit3 className="w-3.5 h-3.5" /> Edit Settings
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button onClick={() => { setEditingSettings(false); setSettingsForm({ chatModel: "gemini-2.5-flash", ...campaign!.settings }); }}
                          className="flex items-center gap-1 px-3 py-1.5 bg-ex-red/10 text-ex-red text-xs rounded-lg border border-ex-red/30 hover:bg-ex-red/20 transition-colors">
                          <X className="w-3.5 h-3.5" /> Cancel
                        </button>
                        <button onClick={saveSettings} disabled={actionLoading === "save_settings"}
                          className="flex items-center gap-1 px-3 py-1.5 bg-ex-green text-black text-xs font-bold rounded-lg hover:bg-green-400 transition-colors disabled:opacity-50">
                          {actionLoading === "save_settings" ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                          Save
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {[
                      { label: "Campaign Deadline",    key: "deadline",      type: "date",   value: settingsForm.deadline },
                      { label: "Max Spots",            key: "maxSpots",      type: "number", value: settingsForm.maxSpots },
                      { label: "Loan Amount (USDT)",   key: "loanAmount",    type: "number", value: settingsForm.loanAmount },
                      { label: "Min Stake (USDT)",     key: "minStake",      type: "number", value: settingsForm.minStake },
                      { label: "Max Stake (USDT)",     key: "maxStake",      type: "number", value: settingsForm.maxStake },
                      { label: "Display Filled (base)", key: "displayFilled", type: "number", value: settingsForm.displayFilled },
                    ].map(f => (
                      <div key={f.key}>
                        <label className="text-xs text-gray-500 block mb-1">{f.label}</label>
                        {editingSettings ? (
                          <input
                            type={f.type} className="ex-input h-9 text-sm w-full"
                            value={f.value}
                            onChange={e => setSettingsForm(s => ({
                              ...s,
                              [f.key]: f.type === "number" ? Number(e.target.value) : e.target.value,
                            }))}
                          />
                        ) : (
                          <div className="bg-ex-bg border border-ex-border rounded-xl px-3 h-9 flex items-center text-sm font-semibold">
                            {f.type === "number" ? Number(f.value).toLocaleString() : f.value}
                          </div>
                        )}
                      </div>
                    ))}

                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Campaign Status</label>
                      {editingSettings ? (
                        <button
                          onClick={() => setSettingsForm(s => ({ ...s, enabled: !s.enabled }))}
                          className={`h-9 px-4 rounded-xl text-xs font-bold border transition-colors w-full ${
                            settingsForm.enabled
                              ? "bg-ex-green/10 text-ex-green border-ex-green/30"
                              : "bg-ex-red/10 text-ex-red border-ex-red/30"
                          }`}>
                          {settingsForm.enabled ? "ENABLED · Click to Disable" : "DISABLED · Click to Enable"}
                        </button>
                      ) : (
                        <div className={`bg-ex-bg border rounded-xl px-3 h-9 flex items-center text-xs font-bold ${
                          campaign?.settings.enabled
                            ? "border-ex-green/30 text-ex-green"
                            : "border-ex-red/30 text-ex-red"
                        }`}>
                          {campaign?.settings.enabled ? "✓ Campaign Active" : "✗ Campaign Disabled"}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Allow Unstaking</label>
                      {editingSettings ? (
                        <button
                          onClick={() => setSettingsForm(s => ({ ...s, unstakeEnabled: !s.unstakeEnabled }))}
                          className={`h-9 px-4 rounded-xl text-xs font-bold border transition-colors w-full ${
                            settingsForm.unstakeEnabled
                              ? "bg-ex-green/10 text-ex-green border-ex-green/30"
                              : "bg-ex-red/10 text-ex-red border-ex-red/30"
                          }`}>
                          {settingsForm.unstakeEnabled ? "ENABLED · Click to Disable" : "DISABLED · Click to Enable"}
                        </button>
                      ) : (
                        <div className={`bg-ex-bg border rounded-xl px-3 h-9 flex items-center text-xs font-bold ${
                          (campaign?.settings.unstakeEnabled ?? true)
                            ? "border-ex-green/30 text-ex-green"
                            : "border-ex-red/30 text-ex-red"
                        }`}>
                          {(campaign?.settings.unstakeEnabled ?? true) ? "✓ Unstaking Allowed" : "✗ Unstaking Blocked"}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 mt-2">
                    <span className="text-ex-yellow font-semibold">Display Filled</span> = base number you set + real stakers from DB. This controls what homepage &amp; campaign page show. Does not block staking.
                  </p>

                  {/* Chat Bot Model */}
                  <div className="mt-4 pt-4 border-t border-ex-border">
                    <label className="text-xs text-gray-500 block mb-1">Chat Bot Model (Gemini)</label>
                    {editingSettings ? (
                      <input
                        type="text"
                        className="ex-input h-9 text-sm w-full max-w-xs font-mono"
                        value={settingsForm.chatModel}
                        placeholder="e.g. gemini-2.5-flash"
                        onChange={e => setSettingsForm(s => ({ ...s, chatModel: e.target.value }))}
                      />
                    ) : (
                      <div className="bg-ex-bg border border-ex-border rounded-xl px-3 h-9 flex items-center text-sm font-mono text-ex-yellow w-fit min-w-[180px]">
                        {settingsForm.chatModel || "gemini-2.5-flash"}
                      </div>
                    )}
                    <p className="text-xs text-gray-600 mt-1">Gemini model ID used by the Groxi chat widget. Must match a valid model on <span className="text-gray-500">ai.google.dev</span>.</p>
                  </div>
                </div>

                {/* Distribute all */}
                {(campaign?.stats.activeStakers ?? 0) > 0 && (
                  <div className="bg-ex-yellow/5 border border-ex-yellow/20 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-ex-yellow">{campaign?.stats.activeStakers} users ready for loan disbursement</div>
                      <div className="text-xs text-gray-400 mt-0.5">
                        Total: {((campaign?.stats.activeStakers ?? 0) * (campaign?.settings.loanAmount ?? 50000)).toLocaleString()} USDT
                      </div>
                    </div>
                    <button
                      onClick={() => distributeReward()}
                      disabled={!!actionLoading}
                      className="btn-primary px-5 py-2.5 text-sm flex items-center gap-2 disabled:opacity-40">
                      {actionLoading === "dist_all" ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
                      Disburse All
                    </button>
                  </div>
                )}

                {/* Participants table */}
                {(campaign?.participants.length ?? 0) === 0 ? (
                  <div className="text-center py-10 text-gray-500 bg-ex-card border border-ex-border rounded-2xl">
                    <Lock className="w-10 h-10 mx-auto mb-2 text-gray-700" />
                    No participants yet
                  </div>
                ) : (
                  <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-ex-border">
                      <h3 className="font-bold text-sm">All Participants ({campaign?.participants.length})</h3>
                    </div>
                    <table className="w-full exchange-table">
                      <thead>
                        <tr>
                          <th className="text-left">User</th>
                          <th className="text-left hidden sm:table-cell">KYC</th>
                          <th className="text-left">Staked</th>
                          <th className="text-left">Status</th>
                          <th className="text-left hidden md:table-cell">Deposit Address</th>
                          <th className="text-left hidden lg:table-cell">Staked On</th>
                          <th className="text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {campaign?.participants.map(p => (
                          <tr key={p.id}>
                            <td>
                              <div className="font-semibold text-sm">{p.fullName}</div>
                              <div className="text-xs text-gray-500">{p.email}</div>
                            </td>
                            <td className="hidden sm:table-cell"><Badge status={p.kycStatus || "none"} /></td>
                            <td className="font-num font-semibold text-sm">${(p.stakeAmount ?? 0).toLocaleString()}</td>
                            <td><Badge status={p.stakeStatus} /></td>
                            <td className="text-xs font-mono text-gray-400 max-w-[130px] truncate hidden md:table-cell">
                              {p.depositAddress ?? "-"}
                            </td>
                            <td className="text-gray-400 text-xs hidden lg:table-cell">
                              {p.stakedAt ? new Date(p.stakedAt).toLocaleDateString() : "-"}
                            </td>
                            <td className="text-center">
                              {p.stakeStatus === "active" && (
                                <button
                                  onClick={() => distributeReward(p.id)}
                                  disabled={!!actionLoading}
                                  className="flex items-center gap-1 px-3 py-1.5 bg-ex-yellow/10 text-ex-yellow text-xs rounded-lg hover:bg-ex-yellow/20 border border-ex-yellow/30 disabled:opacity-50 mx-auto transition-colors">
                                  {actionLoading === `dist_${p.id}` ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Gift className="w-3 h-3" />}
                                  Disburse
                                </button>
                              )}
                              {p.stakeStatus === "rewarded" && (
                                <span className="text-xs text-ex-green flex items-center gap-1 justify-center">
                                  <CheckCircle className="w-3 h-3" /> Done
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ── DEPOSITS ─────────────────────────────────────────────────────── */}
        {tab === "deposits" && (
          <div className="space-y-5">
            {loadingDeposits ? (
              <div className="text-center py-16 text-gray-400">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" /> Loading deposit data...
              </div>
            ) : (
              <>
                {/* Stats row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-ex-green/10 flex items-center justify-center">
                        <TrendingUp className="w-4 h-4 text-ex-green" />
                      </div>
                      <span className="text-xs text-gray-500">Total Volume</span>
                    </div>
                    <div className="text-2xl font-black text-ex-green font-num">
                      ${(depositStats?.totalVolume ?? 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-600 mt-1">USDT all chains</div>
                  </div>
                  <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-red-500/10 flex items-center justify-center">
                        <span className="text-[10px] font-black text-red-400">TRX</span>
                      </div>
                      <span className="text-xs text-gray-500">TRC20 Total</span>
                    </div>
                    <div className="text-2xl font-black text-white font-num">
                      ${(depositStats?.trc20Total ?? 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-600 mt-1">{depositStats?.trc20Count ?? 0} deposits</div>
                  </div>
                  <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-ex-yellow/10 flex items-center justify-center">
                        <span className="text-[10px] font-black text-ex-yellow">BSC</span>
                      </div>
                      <span className="text-xs text-gray-500">BEP20 Total</span>
                    </div>
                    <div className="text-2xl font-black text-ex-yellow font-num">
                      ${(depositStats?.bscTotal ?? 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-600 mt-1">{depositStats?.bscCount ?? 0} deposits</div>
                  </div>
                  <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-lg bg-blue-400/10 flex items-center justify-center">
                        <Users className="w-4 h-4 text-blue-400" />
                      </div>
                      <span className="text-xs text-gray-500">Addresses Assigned</span>
                    </div>
                    <div className="flex gap-3">
                      <div>
                        <div className="text-xl font-black text-red-400 font-num">{depositStats?.usersWithTrc ?? 0}</div>
                        <div className="text-[10px] text-gray-600">TRC20</div>
                      </div>
                      <div className="w-px bg-ex-border" />
                      <div>
                        <div className="text-xl font-black text-ex-yellow font-num">{depositStats?.usersWithBsc ?? 0}</div>
                        <div className="text-[10px] text-gray-600">BSC</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Exchange wallets info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {exchangeWallet && (
                    <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-6 h-6 rounded-lg bg-red-500/10 flex items-center justify-center">
                          <span className="text-[9px] font-black text-red-400">TRX</span>
                        </div>
                        <span className="text-sm font-bold">TRC20 Exchange Wallet</span>
                        <span className="text-xs text-gray-500 ml-auto">Fund with USDT + TRX</span>
                      </div>
                      <div className="font-mono text-xs text-gray-200 break-all bg-ex-bg rounded-lg p-2.5 select-all border border-ex-border">
                        {exchangeWallet}
                      </div>
                    </div>
                  )}
                  <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-6 h-6 rounded-lg bg-ex-yellow/10 flex items-center justify-center">
                        <span className="text-[9px] font-black text-ex-yellow">BSC</span>
                      </div>
                      <span className="text-sm font-bold">BSC Exchange Wallet</span>
                      <span className="text-xs text-gray-500 ml-auto">Fund with USDT + BNB</span>
                    </div>
                    <div className="font-mono text-xs text-gray-200 break-all bg-ex-bg rounded-lg p-2.5 select-all border border-ex-border">
                      0xDD1480D39466c4457693fE3408A052bbfAA68C18
                    </div>
                  </div>
                </div>

                {/* View toggle + search + chain filter */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex bg-ex-card border border-ex-border rounded-xl overflow-hidden">
                    {(["addresses", "transactions"] as const).map(v => (
                      <button key={v} onClick={() => setDepositView(v)}
                        className={`px-4 py-2 text-xs font-semibold transition-colors capitalize ${
                          depositView === v
                            ? "bg-ex-yellow text-black"
                            : "text-gray-400 hover:text-white"
                        }`}>
                        {v === "addresses" ? `User Addresses (${depositUsers.length})` : `Deposit History (${depositTxns.length})`}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    {(["all", "TRC20", "BSC"] as const).map(c => (
                      <button key={c} onClick={() => setDepositChainFilter(c)}
                        className={`px-3 py-1.5 text-xs rounded-lg border font-semibold transition-colors ${
                          depositChainFilter === c
                            ? c === "TRC20" ? "bg-red-500/20 text-red-400 border-red-500/30"
                            : c === "BSC"   ? "bg-ex-yellow/20 text-ex-yellow border-ex-yellow/30"
                            :                 "bg-white/10 text-white border-white/20"
                            : "text-gray-500 border-ex-border hover:text-gray-300"
                        }`}>
                        {c}
                      </button>
                    ))}
                  </div>
                  <div className="relative flex-1 min-w-[180px] max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                    <input className="ex-input pl-8 h-8 text-xs w-full"
                      placeholder={depositView === "addresses" ? "Search user..." : "Search user or hash..."}
                      value={depositSearch} onChange={e => setDepositSearch(e.target.value)} />
                  </div>
                  <button onClick={() => { fetchDeposits(); fetchBalances(); }} disabled={loadingDeposits}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-gray-400 hover:text-white border border-ex-border rounded-lg transition-colors disabled:opacity-50">
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingDeposits ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                  {depositView === "addresses" && (
                    <button
                      onClick={() => setPinModal({ show: true, mode: "bulk", chain: depositChainFilter === "all" ? "all" : depositChainFilter, pin: "", loading: false })}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-black bg-ex-yellow hover:bg-ex-yellow/80 rounded-lg transition-colors">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      Sweep All
                    </button>
                  )}
                </div>

                {/* USER ADDRESSES TABLE */}
                {depositView === "addresses" && (() => {
                  const filtered = depositUsers
                    .filter(u => {
                      const matchSearch = !depositSearch ||
                        u.fullName.toLowerCase().includes(depositSearch.toLowerCase()) ||
                        u.email.toLowerCase().includes(depositSearch.toLowerCase());
                      const matchChain = depositChainFilter === "all"
                        || (depositChainFilter === "TRC20" && !!u.trc20Address)
                        || (depositChainFilter === "BSC"   && !!u.bscAddress);
                      return matchSearch && matchChain;
                    })
                    // Sort: addresses with balance first
                    .sort((a, b) => {
                      const balA = (addressBalances[a.id]?.trc20 ?? 0) + (addressBalances[a.id]?.bsc ?? 0);
                      const balB = (addressBalances[b.id]?.trc20 ?? 0) + (addressBalances[b.id]?.bsc ?? 0);
                      return balB - balA;
                    });
                  return filtered.length === 0 ? (
                    <div className="text-center py-10 text-gray-500 bg-ex-card border border-ex-border rounded-2xl">
                      <Wallet className="w-10 h-10 mx-auto mb-2 text-gray-700" />
                      No users match filters
                    </div>
                  ) : (
                    <div className="bg-ex-card border border-ex-border rounded-2xl overflow-x-auto">
                      <table className="w-full exchange-table">
                        <thead>
                          <tr>
                            <th className="text-left text-xs">#</th>
                            <th className="text-left">User</th>
                            <th className="text-left">KYC</th>
                            <th className="text-left">
                              <span className="flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full bg-red-400 inline-block" />
                                TRC20 Address (TRON)
                              </span>
                            </th>
                            <th className="text-left">
                              <span className="flex items-center gap-1">
                                <span className="w-2 h-2 rounded-full bg-ex-yellow inline-block" />
                                BSC Address (BEP20)
                              </span>
                            </th>
                            <th className="text-left text-xs">Sweep to Hot Wallet</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.map(u => {
                            const trcKey  = `${u.id}-TRC20`;
                            const bscKey  = `${u.id}-BSC`;
                            const trcSt   = sweepStatus[trcKey];
                            const bscSt   = sweepStatus[bscKey];
                            const bal     = addressBalances[u.id];
                            const trcBal  = bal?.trc20 ?? null;
                            const bscBal  = bal?.bsc  ?? null;
                            return (
                            <tr key={u.id}>
                              <td className="text-gray-500 text-xs font-mono">{u.addressIndex ?? "-"}</td>
                              <td>
                                <div className="font-semibold text-sm">{u.fullName}</div>
                                <div className="text-xs text-gray-500">{u.email}</div>
                              </td>
                              <td><Badge status={u.kycStatus || "none"} /></td>
                              <td>
                                {u.trc20Address ? (
                                  <div className="flex flex-col gap-0.5">
                                    <span className="font-mono text-xs text-red-300 bg-red-500/5 border border-red-500/20 rounded-lg px-2 py-1 select-all">
                                      {u.trc20Address}
                                    </span>
                                    {trcBal !== null && (
                                      <span className={`text-[11px] font-semibold px-1 ${trcBal > 0 ? "text-green-400" : "text-gray-600"}`}>
                                        {loadingBalances ? "…" : `${trcBal.toFixed(2)} USDT`}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-xs text-gray-700">-</span>
                                )}
                              </td>
                              <td>
                                {u.bscAddress ? (
                                  <div className="flex flex-col gap-0.5">
                                    <span className="font-mono text-xs text-ex-yellow bg-ex-yellow/5 border border-ex-yellow/20 rounded-lg px-2 py-1 select-all">
                                      {u.bscAddress}
                                    </span>
                                    {bscBal !== null && (
                                      <span className={`text-[11px] font-semibold px-1 ${bscBal > 0 ? "text-green-400" : "text-gray-600"}`}>
                                        {loadingBalances ? "…" : `${bscBal.toFixed(2)} USDT`}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-xs text-gray-700">-</span>
                                )}
                              </td>
                              <td>
                                <div className="flex flex-col gap-1.5 min-w-[160px]">
                                  {/* TRC20 sweep */}
                                  {u.trc20Address && (
                                    <div className="flex flex-col gap-0.5">
                                      <button
                                        disabled={trcSt?.loading}
                                        onClick={() => setPinModal({ show: true, mode: "single", userId: u.id, userName: u.fullName, chain: "TRC20", pin: "", loading: false })}
                                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                      >
                                        {trcSt?.loading ? (
                                          <span className="w-3 h-3 border border-red-400 border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                          <ArrowUpRight className="w-3 h-3" />
                                        )}
                                        Sweep TRC20
                                      </button>
                                      {trcSt?.txHash && (
                                        <a href={`https://tronscan.org/#/transaction/${trcSt.txHash}`} target="_blank" rel="noreferrer"
                                          className="text-[10px] text-green-400 hover:underline truncate max-w-[160px]">
                                          ✓ {trcSt.amount?.toFixed(2)} USDT swept
                                        </a>
                                      )}
                                      {trcSt?.error && (
                                        <span className="text-[10px] text-red-400 leading-tight">{trcSt.error}</span>
                                      )}
                                    </div>
                                  )}
                                  {/* BSC sweep */}
                                  {u.bscAddress && (
                                    <div className="flex flex-col gap-0.5">
                                      <button
                                        disabled={bscSt?.loading}
                                        onClick={() => setPinModal({ show: true, mode: "single", userId: u.id, userName: u.fullName, chain: "BSC", pin: "", loading: false })}
                                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-ex-yellow/10 border border-ex-yellow/30 text-ex-yellow hover:bg-ex-yellow/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                      >
                                        {bscSt?.loading ? (
                                          <span className="w-3 h-3 border border-ex-yellow border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                          <ArrowUpRight className="w-3 h-3" />
                                        )}
                                        Sweep BSC
                                      </button>
                                      {bscSt?.txHash && (
                                        <a href={`https://bscscan.com/tx/${bscSt.txHash}`} target="_blank" rel="noreferrer"
                                          className="text-[10px] text-green-400 hover:underline truncate max-w-[160px]">
                                          ✓ {bscSt.amount?.toFixed(2)} USDT swept
                                        </a>
                                      )}
                                      {bscSt?.error && (
                                        <span className="text-[10px] text-yellow-400 leading-tight">{bscSt.error}</span>
                                      )}
                                    </div>
                                  )}
                                  {!u.trc20Address && !u.bscAddress && (
                                    <span className="text-xs text-gray-700">-</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}

                {/* DEPOSIT TRANSACTIONS TABLE */}
                {depositView === "transactions" && (() => {
                  const filtered = depositTxns.filter(tx => {
                    const matchSearch = !depositSearch ||
                      tx.userFullName.toLowerCase().includes(depositSearch.toLowerCase()) ||
                      tx.userEmail.toLowerCase().includes(depositSearch.toLowerCase()) ||
                      (tx.txHash ?? "").toLowerCase().includes(depositSearch.toLowerCase());
                    const matchChain = depositChainFilter === "all" || tx.chain === depositChainFilter;
                    return matchSearch && matchChain;
                  });
                  return filtered.length === 0 ? (
                    <div className="text-center py-10 text-gray-500 bg-ex-card border border-ex-border rounded-2xl">
                      <Activity className="w-10 h-10 mx-auto mb-2 text-gray-700" />
                      No deposits found
                    </div>
                  ) : (
                    <div className="bg-ex-card border border-ex-border rounded-2xl overflow-x-auto">
                      <table className="w-full exchange-table">
                        <thead>
                          <tr>
                            <th className="text-left">User</th>
                            <th className="text-left">Chain</th>
                            <th className="text-left">Amount</th>
                            <th className="text-left">Status</th>
                            <th className="text-left hidden md:table-cell">Description</th>
                            <th className="text-left hidden lg:table-cell">TX Hash</th>
                            <th className="text-left hidden md:table-cell">Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.map(tx => (
                            <tr key={tx.id}>
                              <td>
                                <div className="font-semibold text-sm">{tx.userFullName}</div>
                                <div className="text-xs text-gray-500">{tx.userEmail}</div>
                              </td>
                              <td>
                                <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                                  tx.chain === "TRC20"
                                    ? "text-red-400 bg-red-500/10 border-red-500/20"
                                    : tx.chain === "BSC"
                                    ? "text-ex-yellow bg-ex-yellow/10 border-ex-yellow/20"
                                    : "text-gray-400 bg-gray-800 border-gray-700"
                                }`}>
                                  {tx.chain}
                                </span>
                              </td>
                              <td>
                                <div className="font-semibold font-num text-ex-green text-sm">
                                  +{tx.amount.toLocaleString()} {tx.asset}
                                </div>
                              </td>
                              <td><Badge status={tx.status} /></td>
                              <td className="text-gray-500 text-xs hidden md:table-cell max-w-[160px] truncate">
                                {tx.desc ?? "-"}
                              </td>
                              <td className="hidden lg:table-cell">
                                {tx.txHash ? (
                                  <a
                                    href={
                                      tx.chain === "BSC"
                                        ? `https://bscscan.com/tx/${tx.txHash}`
                                        : `https://tronscan.org/#/transaction/${tx.txHash}`
                                    }
                                    target="_blank" rel="noreferrer"
                                    className="font-mono text-xs text-blue-400 hover:text-blue-300 underline max-w-[120px] truncate block">
                                    {tx.txHash.slice(0, 12)}…
                                  </a>
                                ) : (
                                  <span className="text-xs text-gray-700">-</span>
                                )}
                              </td>
                              <td className="text-gray-400 text-xs hidden md:table-cell">
                                {tx.date || (tx.createdAt ? new Date(tx.createdAt).toLocaleDateString() : "-")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        )}

        {/* ── WITHDRAWALS ──────────────────────────────────────────────────── */}
        {tab === "withdrawals" && (
          <div>
            <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <h2 className="font-bold">Withdrawal Requests</h2>
                <span className={`text-xs px-3 py-1 rounded-full border font-semibold ${
                  withdrawalsEnabled
                    ? "text-ex-green bg-ex-green/10 border-ex-green/30"
                    : "text-ex-red bg-ex-red/10 border-ex-red/30"
                }`}>
                  WD {withdrawalsEnabled ? "ON" : "OFF"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {/* Status filter tabs */}
                {["all", "pending", "approved", "rejected"].map(s => (
                  <button key={s} onClick={() => setWdStatusFilter(s)}
                    className={`px-3 py-1 text-xs rounded-lg border font-semibold transition-colors ${
                      wdStatusFilter === s
                        ? "bg-ex-yellow text-black border-ex-yellow"
                        : "text-gray-400 border-ex-border hover:text-white"
                    }`}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                    {s !== "all" && (
                      <span className="ml-1 text-xs opacity-70">
                        ({withdrawals.filter(w => w.status === s).length})
                      </span>
                    )}
                  </button>
                ))}
                <button onClick={toggleWithdrawals} disabled={actionLoading === "toggle"}
                  className={`flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                    withdrawalsEnabled
                      ? "bg-ex-red/10 text-ex-red border-ex-red/30 hover:bg-ex-red/20"
                      : "bg-ex-green/10 text-ex-green border-ex-green/30 hover:bg-ex-green/20"
                  } disabled:opacity-50`}>
                  <Power className="w-3 h-3" />
                  {withdrawalsEnabled ? "Disable" : "Enable"}
                </button>
              </div>
            </div>

            {/* ── USDT Withdrawal Fee Settings ──────────────────────────────── */}
            <div className="bg-ex-card border border-ex-border rounded-2xl p-4 mb-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4 text-ex-blue" />
                  <h3 className="font-semibold text-sm">USDT Withdrawal Fees</h3>
                </div>
                {!editingWdFees ? (
                  <button onClick={() => { setWdFeesForm({ trc20: String(wdFees.trc20), bsc: String(wdFees.bsc) }); setEditingWdFees(true); }}
                    className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg border text-gray-400 border-ex-border hover:text-white transition-colors">
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button onClick={saveWdFees} disabled={actionLoading === "save_wd_fees"}
                      className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg bg-ex-green/10 text-ex-green border border-ex-green/30 hover:bg-ex-green/20 disabled:opacity-50 transition-colors">
                      <Save className="w-3 h-3" /> Save
                    </button>
                    <button onClick={() => setEditingWdFees(false)}
                      className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg bg-ex-card2 text-gray-400 border border-ex-border hover:text-white transition-colors">
                      <X className="w-3 h-3" /> Cancel
                    </button>
                  </div>
                )}
              </div>
              {editingWdFees ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">🔴 TRC20 (TRON) Fee (USDT)</label>
                    <input type="number" step="any" min="0"
                      value={wdFeesForm.trc20}
                      onChange={e => setWdFeesForm(f => ({ ...f, trc20: e.target.value }))}
                      className="w-full bg-ex-bg border border-ex-border rounded-lg px-3 py-1.5 text-sm font-num text-white" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">🟡 BSC (BEP20) Fee (USDT)</label>
                    <input type="number" step="any" min="0"
                      value={wdFeesForm.bsc}
                      onChange={e => setWdFeesForm(f => ({ ...f, bsc: e.target.value }))}
                      className="w-full bg-ex-bg border border-ex-border rounded-lg px-3 py-1.5 text-sm font-num text-white" />
                  </div>
                </div>
              ) : (
                <div className="flex gap-6">
                  <div className="text-sm">
                    <span className="text-gray-500 text-xs block">🔴 TRC20 (TRON)</span>
                    <span className="font-num font-bold">{wdFees.trc20} USDT</span>
                  </div>
                  <div className="text-sm">
                    <span className="text-gray-500 text-xs block">🟡 BSC (BEP20)</span>
                    <span className="font-num font-bold">{wdFees.bsc} USDT</span>
                  </div>
                </div>
              )}
            </div>

            {loadingWd ? (
              <div className="text-center py-12 text-gray-400"><RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" /></div>
            ) : filteredWithdrawals.length === 0 ? (
              <div className="text-center py-12 text-gray-500 bg-ex-card border border-ex-border rounded-2xl">
                <ArrowUpRight className="w-10 h-10 mx-auto mb-2 text-gray-700" />
                No {wdStatusFilter === "all" ? "" : wdStatusFilter} withdrawal requests
              </div>
            ) : (
              <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
                <table className="w-full exchange-table">
                  <thead>
                    <tr>
                      <th className="text-left">User</th>
                      <th className="text-left">Amount</th>
                      <th className="text-left hidden md:table-cell">Destination</th>
                      <th className="text-left">Status</th>
                      <th className="text-left hidden lg:table-cell">Note</th>
                      <th className="text-left hidden md:table-cell">Date</th>
                      <th className="text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWithdrawals.map(w => (
                      <tr key={w.id}>
                        <td>
                          <div className="font-semibold text-sm">{w.user?.fullName ?? "-"}</div>
                          <div className="text-xs text-gray-500">{w.user?.email ?? w.userId.slice(0, 8)}</div>
                        </td>
                        <td>
                          <div className="font-semibold font-num text-sm">{w.amount} {w.asset}</div>
                          <div className="text-xs text-gray-500">fee: {w.fee} {w.asset}</div>
                          <div className="text-xs text-ex-green">net: {w.amount - w.fee} {w.asset}</div>
                          {w.asset === "USDT" && (
                            <div className="mt-0.5">
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                                w.destinationAddress?.startsWith("0x")
                                  ? "bg-yellow-500/20 text-yellow-400"
                                  : "bg-red-500/20 text-red-400"
                              }`}>
                                {w.destinationAddress?.startsWith("0x") ? "BEP20" : "TRC20"}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="hidden md:table-cell text-xs font-mono text-gray-400 max-w-[140px] truncate">
                          {w.destinationAddress}
                        </td>
                        <td><Badge status={w.status} /></td>
                        <td className="hidden lg:table-cell text-xs text-gray-500 max-w-[120px] truncate">
                          {w.adminNote ?? "-"}
                        </td>
                        <td className="text-gray-400 text-xs hidden md:table-cell">
                          {new Date(w.createdAt).toLocaleDateString()}
                        </td>
                        <td>
                          {w.status === "pending" && (
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => withdrawalAction(w.id, "approve")}
                                disabled={!!actionLoading}
                                className="flex items-center gap-1 px-3 py-1.5 bg-ex-green/10 text-ex-green text-xs rounded-lg hover:bg-ex-green/20 border border-ex-green/30 disabled:opacity-50 transition-colors">
                                {actionLoading === w.id + "approve"
                                  ? <RefreshCw className="w-3 h-3 animate-spin" />
                                  : <Check className="w-3 h-3" />}
                                Approve
                              </button>
                              <button
                                onClick={() => withdrawalAction(w.id, "reject")}
                                disabled={!!actionLoading}
                                className="flex items-center gap-1 px-2 py-1.5 bg-ex-red/10 text-ex-red text-xs rounded-lg hover:bg-ex-red/20 border border-ex-red/30 disabled:opacity-50 transition-colors">
                                {actionLoading === w.id + "reject"
                                  ? <RefreshCw className="w-3 h-3 animate-spin" />
                                  : <X className="w-3 h-3" />}
                                Reject
                              </button>
                            </div>
                          )}
                          {w.status !== "pending" && (
                            <span className="text-xs text-gray-600 text-center block">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TRANSACTIONS ─────────────────────────────────────────────────── */}
        {tab === "transactions" && (
          <div>
            <div className="flex flex-wrap gap-3 mb-4">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input className="ex-input pl-9 h-9 text-sm w-full" placeholder="Search user..."
                  value={txSearch} onChange={e => setTxSearch(e.target.value)} />
              </div>
              <select className="ex-input h-9 text-sm w-auto" value={txTypeFilter}
                onChange={e => setTxTypeFilter(e.target.value)}>
                <option value="all">All Types</option>
                <option value="deposit">Deposit</option>
                <option value="withdrawal">Withdrawal</option>
                <option value="stake">Stake</option>
                <option value="unstake">Unstake</option>
                <option value="reward">Reward / Loan</option>
                <option value="loan_repayment">Loan Repayment</option>
                <option value="transfer_in">Transfer In</option>
                <option value="transfer_out">Transfer Out</option>
              </select>
              <div className="text-xs text-gray-500 flex items-center">
                {filteredTx.length} of {transactions.length} transactions
              </div>
            </div>

            {loadingTx ? (
              <div className="text-center py-12 text-gray-400"><RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" /></div>
            ) : filteredTx.length === 0 ? (
              <div className="text-center py-12 text-gray-500 bg-ex-card border border-ex-border rounded-2xl">
                <Activity className="w-10 h-10 mx-auto mb-2 text-gray-700" />
                No transactions found
              </div>
            ) : (
              <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
                <table className="w-full exchange-table">
                  <thead>
                    <tr>
                      <th className="text-left">User</th>
                      <th className="text-left">Type</th>
                      <th className="text-left">Amount</th>
                      <th className="text-left hidden sm:table-cell">Asset</th>
                      <th className="text-left">Status</th>
                      <th className="text-left hidden md:table-cell">Description</th>
                      <th className="text-left hidden lg:table-cell">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTx.map(tx => (
                      <tr key={tx.id}>
                        <td>
                          <div className="font-semibold text-sm">{tx.userFullName || "-"}</div>
                          <div className="text-xs text-gray-500">{tx.userEmail}</div>
                        </td>
                        <td><TxTypeBadge type={tx.type} /></td>
                        <td className="font-num font-semibold text-sm">{tx.amount.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 6 })}</td>
                        <td className="text-gray-400 text-xs hidden sm:table-cell">{tx.asset}</td>
                        <td><Badge status={tx.status} /></td>
                        <td className="text-gray-500 text-xs hidden md:table-cell max-w-[160px] truncate">
                          {tx.desc ?? "-"}
                        </td>
                        <td className="text-gray-400 text-xs hidden lg:table-cell">
                          {tx.date || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TRANSFERS ────────────────────────────────────────────────────── */}
        {tab === "transfers" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-teal-400" />
                <h2 className="text-lg font-black">Internal Transfers</h2>
              </div>
              <button onClick={fetchTransfers} className="ex-btn-ghost flex items-center gap-2 text-sm h-8 px-3">
                <RefreshCw className={`w-3.5 h-3.5 ${loadingTransfers ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>

            {transferMigrationPending ? (
              <div className="bg-ex-card border border-ex-yellow/30 rounded-2xl p-6 text-center space-y-2">
                <AlertCircle className="w-8 h-8 mx-auto text-ex-yellow" />
                <p className="font-bold text-ex-yellow">Migration Pending</p>
                <p className="text-sm text-gray-400">The <code className="bg-black/40 px-1 rounded">internal_transfers</code> table does not exist yet. Run the SQL migration in Supabase to enable this feature.</p>
              </div>
            ) : (
              <>
                {/* Stats cards */}
                {transferStats && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      { label: "Total Transfers", value: transferStats.count, color: "text-teal-400" },
                      { label: "Total Volume",    value: `$${transferStats.totalVolume.toLocaleString(undefined, { maximumFractionDigits: 2 })}`, color: "text-ex-green" },
                      { label: "Unique Senders",  value: transferStats.uniqueSenders, color: "text-blue-400" },
                      { label: "Top Asset",       value: Object.entries(transferStats.assetBreakdown).sort((a,b) => b[1]-a[1])[0]?.[0] ?? "-", color: "text-ex-yellow" },
                    ].map(s => (
                      <div key={s.label} className="bg-ex-card border border-ex-border rounded-2xl p-4">
                        <div className="text-xs text-gray-500 mb-1">{s.label}</div>
                        <div className={`text-xl font-black ${s.color}`}>{s.value}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Transfer limits settings card */}
                <div className="bg-ex-card border border-ex-border rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-teal-400" />
                      <span className="font-bold text-sm">Transfer Limits</span>
                    </div>
                    {!editingTransferLimits ? (
                      <button onClick={() => setEditingTransferLimits(true)}
                        className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg border text-gray-400 border-ex-border hover:text-white transition-colors">
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button onClick={saveTransferLimits} disabled={actionLoading === "save_transfer_limits"}
                          className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg bg-ex-green/10 text-ex-green border border-ex-green/30 hover:bg-ex-green/20 disabled:opacity-50 transition-colors">
                          <Save className="w-3 h-3" /> Save
                        </button>
                        <button onClick={() => { setEditingTransferLimits(false); setTransferLimitsForm({ min: String(transferLimits.min), max: String(transferLimits.max) }); }}
                          className="flex items-center gap-1 px-3 py-1 text-xs rounded-lg bg-ex-card2 text-gray-400 border border-ex-border hover:text-white transition-colors">
                          <X className="w-3 h-3" /> Cancel
                        </button>
                      </div>
                    )}
                  </div>
                  {!editingTransferLimits ? (
                    <div className="flex gap-6">
                      <div>
                        <div className="text-xs text-gray-500 mb-0.5">Minimum</div>
                        <div className="font-mono font-bold text-teal-400">{transferLimits.min.toLocaleString()} USDT</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-500 mb-0.5">Maximum</div>
                        <div className="font-mono font-bold text-teal-400">{transferLimits.max.toLocaleString()} USDT</div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Minimum Amount (USDT)</label>
                        <input type="number" step="any" min="0"
                          value={transferLimitsForm.min}
                          onChange={e => setTransferLimitsForm(f => ({ ...f, min: e.target.value }))}
                          className="w-full bg-ex-bg border border-ex-border rounded-lg px-3 py-1.5 text-sm font-num text-white" />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Maximum Amount (USDT)</label>
                        <input type="number" step="any" min="0"
                          value={transferLimitsForm.max}
                          onChange={e => setTransferLimitsForm(f => ({ ...f, max: e.target.value }))}
                          className="w-full bg-ex-bg border border-ex-border rounded-lg px-3 py-1.5 text-sm font-num text-white" />
                      </div>
                    </div>
                  )}
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-3 items-center">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                    <input className="ex-input pl-9 h-9 text-sm w-full" placeholder="Search user, email..."
                      value={transferSearch} onChange={e => setTransferSearch(e.target.value)} />
                  </div>
                  <select className="ex-input h-9 text-sm w-auto" value={transferAssetFilter}
                    onChange={e => setTransferAssetFilter(e.target.value)}>
                    <option value="all">All Assets</option>
                    {Array.from(new Set(transfers.map(t => t.asset))).map(a => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                  <div className="text-xs text-gray-500">
                    {transfers.filter(t => {
                      const q = transferSearch.toLowerCase();
                      const matchSearch = !q || t.sender.fullName.toLowerCase().includes(q) || t.sender.email.toLowerCase().includes(q) || t.recipient.fullName.toLowerCase().includes(q) || t.recipient.email.toLowerCase().includes(q);
                      const matchAsset = transferAssetFilter === "all" || t.asset === transferAssetFilter;
                      return matchSearch && matchAsset;
                    }).length} of {transfers.length} transfers
                  </div>
                </div>

                {/* Table */}
                {loadingTransfers ? (
                  <div className="text-center py-12 text-gray-400"><RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" /></div>
                ) : transfers.length === 0 ? (
                  <div className="text-center py-12 text-gray-500 bg-ex-card border border-ex-border rounded-2xl">
                    <Send className="w-10 h-10 mx-auto mb-2 text-gray-700" />
                    No internal transfers yet
                  </div>
                ) : (
                  <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
                    <table className="w-full exchange-table">
                      <thead>
                        <tr>
                          <th className="text-left">Sender</th>
                          <th className="text-left">Recipient</th>
                          <th className="text-left">Asset</th>
                          <th className="text-right">Amount</th>
                          <th className="text-left">Status</th>
                          <th className="text-left">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transfers.filter(t => {
                          const q = transferSearch.toLowerCase();
                          const matchSearch = !q || t.sender.fullName.toLowerCase().includes(q) || t.sender.email.toLowerCase().includes(q) || t.recipient.fullName.toLowerCase().includes(q) || t.recipient.email.toLowerCase().includes(q);
                          const matchAsset = transferAssetFilter === "all" || t.asset === transferAssetFilter;
                          return matchSearch && matchAsset;
                        }).map(t => (
                          <tr key={t.id}>
                            <td>
                              <div className="font-semibold text-sm">{t.sender.fullName}</div>
                              <div className="text-xs text-gray-500">{t.sender.email}</div>
                              {t.sender.uid && <div className="text-xs text-gray-600 font-mono">UID #{t.sender.uid}</div>}
                            </td>
                            <td>
                              <div className="font-semibold text-sm">{t.recipient.fullName}</div>
                              <div className="text-xs text-gray-500">{t.recipient.email}</div>
                              {t.recipient.uid && <div className="text-xs text-gray-600 font-mono">UID #{t.recipient.uid}</div>}
                            </td>
                            <td>
                              <span className="text-xs font-bold bg-ex-bg px-2 py-0.5 rounded-full border border-ex-border">{t.asset}</span>
                            </td>
                            <td className="text-right font-mono font-bold text-teal-400">
                              {t.amount.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                            </td>
                            <td>
                              <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                                t.status === "completed" ? "text-ex-green bg-ex-green/10 border-ex-green/20" :
                                t.status === "failed"    ? "text-ex-red bg-ex-red/10 border-ex-red/20" :
                                "text-ex-yellow bg-ex-yellow/10 border-ex-yellow/20"
                              }`}>{t.status}</span>
                            </td>
                            <td className="text-xs text-gray-400">
                              {new Date(t.createdAt).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ── SUPPORT ──────────────────────────────────────────────────────── */}
        {tab === "support" && (
          <div className="space-y-6">
            {/* Header row */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Headset className="w-5 h-5 text-blue-400" />
                <h2 className="text-lg font-black">Customer Support</h2>
              </div>
              <div className="flex items-center gap-3">
                {supportPending.length > 0 && (
                  <span className="text-xs font-bold text-ex-yellow bg-ex-yellow/10 border border-ex-yellow/30 px-2.5 py-1 rounded-full">
                    {supportPending.length} pending
                  </span>
                )}
                <button
                  onClick={fetchSupport}
                  className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-ex-card border border-ex-yellow/20 rounded-2xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-ex-yellow/10 flex items-center justify-center flex-shrink-0">
                  <Clock className="w-5 h-5 text-ex-yellow" />
                </div>
                <div>
                  <div className="text-2xl font-black text-ex-yellow">{supportPending.length}</div>
                  <div className="text-xs text-gray-500">Pending</div>
                </div>
              </div>
              <div className="bg-ex-card border border-ex-green/20 rounded-2xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-ex-green/10 flex items-center justify-center flex-shrink-0">
                  <Headset className="w-5 h-5 text-ex-green" />
                </div>
                <div>
                  <div className="text-2xl font-black text-ex-green">{supportActive.length}</div>
                  <div className="text-xs text-gray-500">Active</div>
                </div>
              </div>
              <div className="bg-ex-card border border-ex-border rounded-2xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gray-700/30 flex items-center justify-center flex-shrink-0">
                  <MessageSquare className="w-5 h-5 text-gray-400" />
                </div>
                <div>
                  <div className="text-2xl font-black text-gray-300">{supportClosed.length}</div>
                  <div className="text-xs text-gray-500">Closed</div>
                </div>
              </div>
            </div>

            {/* Info banner */}
            <div className="bg-blue-500/5 border border-blue-500/20 rounded-2xl p-4 flex items-start gap-3">
              <Headset className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-blue-300/80">
                <span className="font-semibold text-blue-300">Chats open automatically as floating panels</span> at the bottom of your screen, no need to stay on this tab.
                Accept a pending chat directly from the panel.
              </div>
            </div>

            {/* Pending queue */}
            {supportPending.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-ex-yellow mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-ex-yellow animate-pulse inline-block" />
                  Pending ({supportPending.length})
                </h3>
                <div className="space-y-2">
                  {supportPending.map(chat => (
                    <div key={chat.id} className="bg-ex-card border border-ex-yellow/20 rounded-2xl p-3 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-ex-yellow/10 border border-ex-yellow/30 flex items-center justify-center flex-shrink-0 font-bold text-ex-yellow text-sm">
                        {chat.userName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm text-white truncate">{chat.userName}</div>
                        <div className="text-xs text-gray-500 truncate">{chat.userEmail}</div>
                      </div>
                      <div className="text-xs text-gray-600 flex-shrink-0">
                        {new Date(chat.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                      <span className="text-[10px] text-[#f0b90b] bg-[#f0b90b]/10 border border-[#f0b90b]/20 px-2 py-1 rounded-lg flex-shrink-0">
                        Accept via panel ↓
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active chats */}
            {supportActive.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-ex-green mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-ex-green inline-block" />
                  Active ({supportActive.length})
                </h3>
                <div className="space-y-2">
                  {supportActive.map(chat => (
                    <div key={chat.id} className="bg-ex-card border border-ex-green/20 rounded-2xl p-3 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-ex-green/10 border border-ex-green/30 flex items-center justify-center flex-shrink-0 font-bold text-ex-green text-sm">
                        {chat.userName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm text-white truncate">{chat.userName}</div>
                        <div className="text-xs text-gray-500 truncate">{chat.userEmail}</div>
                        {chat.agentName && <div className="text-[10px] text-blue-400/70 mt-0.5">Agent: {chat.agentName}</div>}
                      </div>
                      <span className="text-[10px] text-ex-green bg-ex-green/10 border border-ex-green/20 px-2 py-1 rounded-lg flex-shrink-0">Live</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Chat history */}
            {supportClosed.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-gray-500 mb-3">
                  History ({Math.min(supportClosed.length, 50)})
                </h3>
                <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-ex-border text-xs text-gray-500">
                        <th className="text-left p-3 font-semibold">User</th>
                        <th className="text-left p-3 font-semibold hidden sm:table-cell">Agent</th>
                        <th className="text-left p-3 font-semibold hidden lg:table-cell">Last message</th>
                        <th className="text-left p-3 font-semibold">Date</th>
                        <th className="p-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {supportClosed.slice(0, 50).map(chat => (
                        <tr key={chat.id} className="border-b border-ex-border/40 hover:bg-white/[0.02]">
                          <td className="p-3">
                            <div className="text-sm font-medium text-white">{chat.userName}</div>
                            <div className="text-xs text-gray-500">{chat.userEmail}</div>
                          </td>
                          <td className="p-3 text-xs text-blue-400/70 hidden sm:table-cell">{chat.agentName ?? "-"}</td>
                          <td className="p-3 text-xs text-gray-500 hidden lg:table-cell max-w-xs truncate">{chat.lastMessage ?? "-"}</td>
                          <td className="p-3 text-xs text-gray-500 whitespace-nowrap">
                            {new Date(chat.updatedAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                          </td>
                          <td className="p-3">
                            <button
                              onClick={() => openHistoryModal(chat)}
                              className="text-xs text-gray-400 hover:text-white px-2.5 py-1 border border-ex-border rounded-lg hover:border-gray-500 transition-colors"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Empty state */}
            {supportPending.length === 0 && supportActive.length === 0 && supportClosed.length === 0 && (
              <div className="text-center py-16 text-gray-500">
                <Headset className="w-12 h-12 mx-auto mb-3 text-gray-700" />
                <p className="font-semibold">No support requests yet</p>
                <p className="text-xs mt-1">When users request a human agent, they appear here</p>
              </div>
            )}
          </div>
        )}

        {/* ── REFERRAL ─────────────────────────────────────────────────────── */}
        {tab === "referral" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-ex-yellow" />
                <h2 className="text-lg font-black">Referral System</h2>
              </div>
              <button onClick={fetchReferral} className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors">
                <RefreshCw className={`w-3.5 h-3.5 ${loadingRef ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>

            {/* Settings */}
            <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-sm">Global Settings</h3>
                {!editingRefSettings ? (
                  <button onClick={() => setEditingRefSettings(true)}
                    className="text-xs px-3 py-1.5 rounded-lg border border-ex-border hover:bg-ex-card2 transition-colors">
                    Edit
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button onClick={async () => {
                      const cr = parseFloat(refSettingsForm.commissionRate);
                      const mw = parseFloat(refSettingsForm.minWithdrawal);
                      const cd = parseInt(refSettingsForm.clearanceDays, 10);
                      if (isNaN(cr) || isNaN(mw) || isNaN(cd)) { toast.error("Invalid values"); return; }
                      const r = await fetch("/api/referral/settings", {
                        method: "POST", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ commissionRate: cr, minWithdrawal: mw, clearanceDays: cd }),
                      });
                      const d = await r.json();
                      if (!r.ok) { toast.error(d.error ?? "Failed"); return; }
                      toast.success("Settings saved");
                      setRefSettings({ commissionRate: cr, minWithdrawal: mw, clearanceDays: cd });
                      setEditingRefSettings(false);
                    }}
                      className="text-xs px-3 py-1.5 rounded-lg bg-ex-green/10 text-ex-green border border-ex-green/30 hover:bg-ex-green/20 transition-colors flex items-center gap-1">
                      <Save className="w-3 h-3" /> Save
                    </button>
                    <button onClick={() => { setEditingRefSettings(false); setRefSettingsForm({ commissionRate: String(refSettings.commissionRate), minWithdrawal: String(refSettings.minWithdrawal), clearanceDays: String(refSettings.clearanceDays) }); }}
                      className="text-xs px-3 py-1.5 rounded-lg border border-ex-border hover:bg-ex-card2 transition-colors">
                      Cancel
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Commission Rate (%)</label>
                  {editingRefSettings ? (
                    <input className="ex-input text-sm" type="number" min="0" max="100" step="0.01"
                      value={refSettingsForm.commissionRate}
                      onChange={e => setRefSettingsForm(f => ({ ...f, commissionRate: e.target.value }))} />
                  ) : (
                    <p className="text-xl font-black">{refSettings.commissionRate}%</p>
                  )}
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Min Withdrawal (USDT)</label>
                  {editingRefSettings ? (
                    <input className="ex-input text-sm" type="number" min="1" step="1"
                      value={refSettingsForm.minWithdrawal}
                      onChange={e => setRefSettingsForm(f => ({ ...f, minWithdrawal: e.target.value }))} />
                  ) : (
                    <p className="text-xl font-black">${refSettings.minWithdrawal}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Clearance Period (days)</label>
                  {editingRefSettings ? (
                    <input className="ex-input text-sm" type="number" min="0" step="1"
                      value={refSettingsForm.clearanceDays}
                      onChange={e => setRefSettingsForm(f => ({ ...f, clearanceDays: e.target.value }))} />
                  ) : (
                    <p className="text-xl font-black">{refSettings.clearanceDays} day{refSettings.clearanceDays !== 1 ? "s" : ""}</p>
                  )}
                  <p className="text-xs text-gray-600 mt-1">Set 0 to credit instantly</p>
                </div>
              </div>
            </div>

            {/* Marketers list */}
            <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-ex-border flex items-center justify-between">
                <h3 className="font-semibold text-sm">Marketers ({refMarketers.length})</h3>
                <span className="text-xs text-gray-500">Promote users from the Users tab</span>
              </div>
              {loadingRef ? (
                <div className="p-8 text-center text-gray-400"><RefreshCw className="w-5 h-5 animate-spin mx-auto" /></div>
              ) : refMarketers.length === 0 ? (
                <div className="p-8 text-center text-gray-500">No marketers yet. Promote a user from the Users tab.</div>
              ) : (
                <table className="w-full exchange-table">
                  <thead>
                    <tr>
                      <th className="text-left">User</th>
                      <th className="text-left hidden sm:table-cell">Ref Code</th>
                      <th className="text-right hidden lg:table-cell">Referrals</th>
                      <th className="text-right">Earned</th>
                      <th className="text-right hidden md:table-cell">Withdrawn</th>
                      <th className="text-right hidden md:table-cell">Available</th>
                      <th className="text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {refMarketers.map(m => {
                      const mSignups = refSignups.filter(s => s.marketerId === m.id);
                      const stakedCount = mSignups.filter(s => s.staked).length;
                      const pendingBal = mSignups
                        .filter(s => s.staked && s.clearsAt && new Date(s.clearsAt) > new Date())
                        .reduce((sum, s) => sum + s.commissionEarned, 0);
                      const availBal = Math.max(0, m.totalEarned - m.totalWithdrawn - pendingBal);
                      return (
                        <React.Fragment key={m.id}>
                          <tr className="cursor-pointer hover:bg-white/[0.015]"
                            onClick={() => setExpandedMarketer(expandedMarketer === m.id ? null : m.id)}>
                            <td>
                              <div className="font-semibold text-sm">{m.user?.fullName ?? "-"}</div>
                              <div className="text-xs text-gray-500">{m.user?.email ?? "-"}</div>
                            </td>
                            <td className="font-mono text-xs hidden sm:table-cell text-ex-yellow">{m.refCode}</td>
                            <td className="text-right hidden lg:table-cell">
                              <div className="text-sm font-semibold">
                                <span className="text-ex-green">{stakedCount}</span>
                                <span className="text-gray-600">/{mSignups.length}</span>
                              </div>
                              <div className="text-[10px] text-gray-600">staked/total</div>
                            </td>
                            <td className="text-right font-num text-sm">${m.totalEarned.toFixed(2)}</td>
                            <td className="text-right font-num text-sm hidden md:table-cell">${m.totalWithdrawn.toFixed(2)}</td>
                            <td className="text-right font-num text-sm hidden md:table-cell">
                              <div className="text-ex-green">${availBal.toFixed(2)}</div>
                              {pendingBal > 0 && (
                                <div className="text-[10px] text-ex-yellow">${pendingBal.toFixed(2)} pending</div>
                              )}
                            </td>
                            <td className="text-center" onClick={e => e.stopPropagation()}>
                              <button
                                disabled={!!actionLoading}
                                onClick={async () => {
                                  setActionLoading(m.id + "revoke");
                                  try {
                                    const r = await fetch("/api/referral/marketers", {
                                      method: "POST", headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ userId: m.userId, action: "revoke" }),
                                    });
                                    const d = await r.json();
                                    if (!r.ok) { toast.error(d.error ?? "Failed"); return; }
                                    toast.success("Marketer revoked");
                                    fetchReferral();
                                  } catch { toast.error("Action failed"); }
                                  finally { setActionLoading(null); }
                                }}
                                className="text-xs px-2.5 py-1 rounded-lg bg-ex-red/10 text-ex-red border border-ex-red/30 hover:bg-ex-red/20 transition-colors disabled:opacity-50">
                                {actionLoading === m.id + "revoke" ? <RefreshCw className="w-3 h-3 animate-spin" /> : "Revoke"}
                              </button>
                            </td>
                          </tr>
                          {expandedMarketer === m.id && (
                            <tr>
                              <td colSpan={7} className="bg-ex-bg/60 px-4 py-3 border-t border-ex-border">
                                {mSignups.length === 0 ? (
                                  <p className="text-xs text-gray-600 text-center py-2">No referrals yet</p>
                                ) : (
                                  <div className="space-y-1.5">
                                    <div className="text-xs text-gray-500 font-semibold mb-2">
                                      Referrals by {m.user?.fullName ?? m.refCode} ({mSignups.length} total, {stakedCount} staked)
                                    </div>
                                    {mSignups.map(s => (
                                      <div key={s.id} className="flex items-center gap-3 bg-ex-card border border-ex-border rounded-xl px-3 py-2 text-xs flex-wrap">
                                        <div className="min-w-0 flex-1">
                                          <span className="font-semibold text-white">{s.referee?.fullName ?? "-"}</span>
                                          <span className="text-gray-500 ml-2">{s.referee?.email ?? "-"}</span>
                                        </div>
                                        {s.staked ? (
                                          <>
                                            <span className="text-ex-green font-semibold">✓ Staked ${s.stakeAmount?.toLocaleString()}</span>
                                            <span className="text-gray-400">Commission: ${s.commissionEarned.toFixed(2)}</span>
                                            {s.clearsAt && new Date(s.clearsAt) > new Date() ? (
                                              <span className="text-ex-yellow bg-ex-yellow/10 border border-ex-yellow/20 px-2 py-0.5 rounded-full">
                                                Pending until {new Date(s.clearsAt).toLocaleDateString()}
                                              </span>
                                            ) : (
                                              <span className="text-ex-green bg-ex-green/10 border border-ex-green/20 px-2 py-0.5 rounded-full">Cleared</span>
                                            )}
                                          </>
                                        ) : (
                                          <span className="text-gray-600">Signed up · Not staked yet</span>
                                        )}
                                        <span className="text-gray-700">{new Date(s.createdAt).toLocaleDateString()}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Withdrawal requests */}
            <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-ex-border">
                <h3 className="font-semibold text-sm">
                  Withdrawal Requests
                  {refWithdrawals.filter(w => w.status === "pending").length > 0 && (
                    <span className="ml-2 bg-ex-yellow text-black text-xs font-black px-1.5 py-0.5 rounded-full">
                      {refWithdrawals.filter(w => w.status === "pending").length} pending
                    </span>
                  )}
                </h3>
              </div>
              {refWithdrawals.length === 0 ? (
                <div className="p-8 text-center text-gray-500">No withdrawal requests</div>
              ) : (
                <div className="divide-y divide-ex-border">
                  {refWithdrawals.map(w => (
                    <div key={w.id} className="px-5 py-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-semibold">${w.amount.toFixed(2)}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-ex-card2 text-gray-400">{w.network}</span>
                            <Badge status={w.status} />
                          </div>
                          <p className="text-xs text-gray-500 mb-0.5">{w.marketer?.user?.fullName ?? "-"} · {w.marketer?.user?.email ?? "-"}</p>
                          <p className="text-xs font-mono text-gray-500 truncate">{w.address}</p>
                          <p className="text-xs text-gray-600 mt-0.5">{new Date(w.requestedAt).toLocaleString()}</p>
                          {w.adminNote && <p className="text-xs italic text-gray-500 mt-1">{w.adminNote}</p>}
                        </div>
                        {w.status === "pending" && (
                          <div className="flex flex-col gap-2 shrink-0 min-w-[180px]">
                            <input className="ex-input text-xs h-7" placeholder="TX hash (optional)"
                              value={refWdTx[w.id] ?? ""} onChange={e => setRefWdTx(p => ({ ...p, [w.id]: e.target.value }))} />
                            <input className="ex-input text-xs h-7" placeholder="Admin note (optional)"
                              value={refWdNote[w.id] ?? ""} onChange={e => setRefWdNote(p => ({ ...p, [w.id]: e.target.value }))} />
                            <div className="flex gap-1.5">
                              <button disabled={!!actionLoading}
                                onClick={async () => {
                                  setActionLoading(w.id + "approved");
                                  try {
                                    const r = await fetch("/api/referral/admin-withdrawals", {
                                      method: "POST", headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ id: w.id, action: "approved", txHash: refWdTx[w.id] || undefined, adminNote: refWdNote[w.id] || undefined }),
                                    });
                                    const d = await r.json();
                                    if (!r.ok) { toast.error(d.error ?? "Failed"); return; }
                                    toast.success("Withdrawal approved");
                                    fetchReferral();
                                  } catch { toast.error("Action failed"); }
                                  finally { setActionLoading(null); }
                                }}
                                className="flex-1 text-xs px-2.5 py-1.5 rounded-lg bg-ex-green/10 text-ex-green border border-ex-green/30 hover:bg-ex-green/20 transition-colors disabled:opacity-50 flex items-center justify-center gap-1">
                                {actionLoading === w.id + "approved" ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} Approve
                              </button>
                              <button disabled={!!actionLoading}
                                onClick={async () => {
                                  setActionLoading(w.id + "rejected");
                                  try {
                                    const r = await fetch("/api/referral/admin-withdrawals", {
                                      method: "POST", headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ id: w.id, action: "rejected", adminNote: refWdNote[w.id] || undefined }),
                                    });
                                    const d = await r.json();
                                    if (!r.ok) { toast.error(d.error ?? "Failed"); return; }
                                    toast.success("Withdrawal rejected");
                                    fetchReferral();
                                  } catch { toast.error("Action failed"); }
                                  finally { setActionLoading(null); }
                                }}
                                className="flex-1 text-xs px-2.5 py-1.5 rounded-lg bg-ex-red/10 text-ex-red border border-ex-red/30 hover:bg-ex-red/20 transition-colors disabled:opacity-50 flex items-center justify-center gap-1">
                                {actionLoading === w.id + "rejected" ? <RefreshCw className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />} Reject
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        {/* ── STAKING ──────────────────────────────────────────────────────── */}
        {tab === "staking" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-lg flex items-center gap-2"><TrendingUp className="w-5 h-5 text-ex-yellow" /> Staking Management</h2>
              <button onClick={fetchStaking} className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-white/5">
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStaking ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>

            {/* Referral mirror toggle */}
            <div className="bg-ex-card border border-ex-border rounded-2xl p-5 flex items-center justify-between">
              <div>
                <div className="font-semibold">Referral Mirror Earnings</div>
                <div className="text-xs text-gray-500 mt-0.5">When a user earns daily staking rewards, their referrer also gets commissionRate% of that earning credited</div>
              </div>
              <button
                onClick={async () => {
                  const next = !stakingMirror;
                  const r = await fetch("/api/admin/staking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "set_mirror", enabled: next }) });
                  if (r.ok) { setStakingMirror(next); toast.success(next ? "Mirror earnings enabled" : "Mirror earnings disabled"); }
                }}
                className={`relative w-11 h-6 rounded-full transition-colors ${stakingMirror ? "bg-ex-green" : "bg-gray-600"}`}>
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${stakingMirror ? "translate-x-5" : ""}`} />
              </button>
            </div>

            {/* Create new plan */}
            <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
              <h3 className="font-bold mb-4 text-sm text-gray-400 uppercase tracking-wide">Create New Plan</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Plan Name</label>
                  <input value={newPlanForm.name} onChange={e => setNewPlanForm(p => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Fixed Deposit 2026"
                    className="ex-input w-full text-sm" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Type</label>
                  <select value={newPlanForm.type} onChange={e => setNewPlanForm(p => ({ ...p, type: e.target.value }))}
                    className="ex-input w-full text-sm">
                    <option value="fixed">Fixed (Locked)</option>
                    <option value="flexible">Flexible (Anytime)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">APY (%)</label>
                  <input type="number" value={newPlanForm.apy} onChange={e => setNewPlanForm(p => ({ ...p, apy: e.target.value }))}
                    className="ex-input w-full text-sm" placeholder="120" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Min Stake (USDT)</label>
                  <input type="number" value={newPlanForm.minStake} onChange={e => setNewPlanForm(p => ({ ...p, minStake: e.target.value }))}
                    className="ex-input w-full text-sm" placeholder="10" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Lock Days (0 = flexible)</label>
                  <input type="number" value={newPlanForm.lockDays} onChange={e => setNewPlanForm(p => ({ ...p, lockDays: e.target.value }))}
                    className="ex-input w-full text-sm" placeholder="730" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Stake Coin</label>
                  <select value={newPlanForm.stakeCoin} onChange={e => setNewPlanForm(p => ({ ...p, stakeCoin: e.target.value }))}
                    className="ex-input w-full text-sm">
                    {(platformCoins.length > 0 ? platformCoins : [{symbol:"USDT"},{symbol:"BTC"},{symbol:"ETH"},{symbol:"BNB"},{symbol:"SOL"}]).map((c: any) => <option key={c.symbol} value={c.symbol}>{c.symbol}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Earn Coin</label>
                  <select value={newPlanForm.earnCoin} onChange={e => setNewPlanForm(p => ({ ...p, earnCoin: e.target.value }))}
                    className="ex-input w-full text-sm">
                    {(platformCoins.length > 0 ? platformCoins : [{symbol:"USDT"},{symbol:"BTC"},{symbol:"ETH"},{symbol:"BNB"},{symbol:"SOL"}]).map((c: any) => <option key={c.symbol} value={c.symbol}>{c.symbol}</option>)}
                  </select>
                </div>
              </div>
              <button
                onClick={async () => {
                  const trimmedName = newPlanForm.name.trim();
                  if (!trimmedName) { toast.error("Plan name required"); return; }
                  const apy = Number(newPlanForm.apy) / 100;
                  const lockDays = Number(newPlanForm.lockDays) > 0 ? Number(newPlanForm.lockDays) : null;
                  const r = await fetch("/api/admin/staking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create_plan", name: trimmedName, type: newPlanForm.type, apy, minStake: Number(newPlanForm.minStake), lockDays, stakeCoin: newPlanForm.stakeCoin, earnCoin: newPlanForm.earnCoin }) });
                  const d = await r.json();
                  if (!r.ok) { toast.error(d.error ?? "Failed"); return; }
                  toast.success("Plan created!");
                  setNewPlanForm({ name: "", type: "fixed", apy: "120", minStake: "10", lockDays: "730", stakeCoin: "USDT", earnCoin: "USDT" });
                  fetchStaking();
                }}
                className="px-5 py-2 bg-ex-yellow text-black font-bold text-sm rounded-xl hover:bg-ex-yellow/90 transition-colors">
                Create Plan
              </button>
            </div>

            {/* Existing plans */}
            {stakingPlans.length > 0 && (
              <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
                <h3 className="font-bold mb-4 text-sm text-gray-400 uppercase tracking-wide">Plans ({stakingPlans.length})</h3>
                <div className="space-y-3">
                  {stakingPlans.map((plan: any) => (
                    <div key={plan.id} className="bg-ex-card2 rounded-xl p-4 border border-ex-border">
                      {editPlanId === plan.id ? (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <input value={editPlanForm.name} onChange={e => setEditPlanForm(p => ({ ...p, name: e.target.value }))} className="ex-input text-sm" placeholder="Name" />
                          <input type="number" value={editPlanForm.apy} onChange={e => setEditPlanForm(p => ({ ...p, apy: e.target.value }))} className="ex-input text-sm" placeholder="APY %" />
                          <input type="number" value={editPlanForm.minStake} onChange={e => setEditPlanForm(p => ({ ...p, minStake: e.target.value }))} className="ex-input text-sm" placeholder="Min Stake" />
                          <input type="number" value={editPlanForm.lockDays} onChange={e => setEditPlanForm(p => ({ ...p, lockDays: e.target.value }))} className="ex-input text-sm" placeholder="Lock Days (blank=flexible)" />
                          <select value={editPlanForm.status} onChange={e => setEditPlanForm(p => ({ ...p, status: e.target.value }))} className="ex-input text-sm">
                            <option value="active">Active</option>
                            <option value="paused">Paused</option>
                          </select>
                          <div>
                            <label className="text-xs text-gray-500 mb-1 block">Stake Coin</label>
                            <select value={editPlanForm.stakeCoin} onChange={e => setEditPlanForm(p => ({ ...p, stakeCoin: e.target.value }))} className="ex-input w-full text-sm">
                              {(platformCoins.length > 0 ? platformCoins : [{symbol:"USDT"},{symbol:"BTC"},{symbol:"ETH"},{symbol:"BNB"},{symbol:"SOL"}]).map((c: any) => <option key={c.symbol} value={c.symbol}>{c.symbol}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="text-xs text-gray-500 mb-1 block">Earn Coin</label>
                            <select value={editPlanForm.earnCoin} onChange={e => setEditPlanForm(p => ({ ...p, earnCoin: e.target.value }))} className="ex-input w-full text-sm">
                              {(platformCoins.length > 0 ? platformCoins : [{symbol:"USDT"},{symbol:"BTC"},{symbol:"ETH"},{symbol:"BNB"},{symbol:"SOL"}]).map((c: any) => <option key={c.symbol} value={c.symbol}>{c.symbol}</option>)}
                            </select>
                          </div>
                          <div className="col-span-2 md:col-span-4 flex gap-2">
                            <button onClick={async () => {
                              const r = await fetch("/api/admin/staking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "update_plan", planId: plan.id, name: editPlanForm.name.trim(), apy: Number(editPlanForm.apy) / 100, minStake: Number(editPlanForm.minStake), lockDays: editPlanForm.lockDays !== "" ? Number(editPlanForm.lockDays) : null, status: editPlanForm.status, stakeCoin: editPlanForm.stakeCoin, earnCoin: editPlanForm.earnCoin }) });
                              if (r.ok) { toast.success("Plan updated"); setEditPlanId(null); fetchStaking(); }
                              else { const d = await r.json(); toast.error(d.error ?? "Failed"); }
                            }} className="px-3 py-1.5 bg-ex-green/10 text-ex-green border border-ex-green/30 text-xs font-bold rounded-lg hover:bg-ex-green/20 transition-colors">Save</button>
                            <button onClick={() => setEditPlanId(null)} className="px-3 py-1.5 border border-ex-border text-gray-400 text-xs rounded-lg hover:text-white transition-colors">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            {plan.type === "fixed" ? <Lock className="w-4 h-4 text-ex-yellow shrink-0" /> : <Zap className="w-4 h-4 text-ex-green shrink-0" />}
                            <div className="min-w-0">
                              <div className="font-semibold text-sm truncate">{plan.name}</div>
                              <div className="text-xs text-gray-500">
                                {(plan.apy * 100).toFixed(0)}% APY · Min {plan.minStake} {plan.stakeCoin ?? "USDT"}
                                {plan.lockDays ? ` · ${plan.lockDays}d lock` : " · Flexible"}
                                {" · "}
                                <span className="text-ex-yellow">Stake {plan.stakeCoin ?? "USDT"}</span>
                                {" → "}
                                <span className="text-ex-green">Earn {plan.earnCoin ?? "USDT"}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${plan.status === "active" ? "bg-ex-green/10 text-ex-green" : "bg-gray-500/10 text-gray-400"}`}>{plan.status}</span>
                            <button onClick={() => { setEditPlanId(plan.id); setEditPlanForm({ name: plan.name, apy: String((plan.apy * 100).toFixed(0)), minStake: String(plan.minStake), lockDays: plan.lockDays !== null && plan.lockDays !== undefined ? String(plan.lockDays) : "", status: plan.status, stakeCoin: plan.stakeCoin ?? "USDT", earnCoin: plan.earnCoin ?? "USDT" }); }}
                              className="p-1.5 hover:bg-ex-card rounded-lg transition-colors">
                              <Edit3 className="w-3.5 h-3.5 text-gray-400" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active positions */}
            {stakingPositions.length > 0 && (
              <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
                <h3 className="font-bold mb-4 text-sm text-gray-400 uppercase tracking-wide">
                  All Positions ({stakingPositions.filter((p: any) => p.status === "active").length} active)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-gray-500 border-b border-ex-border">
                        <th className="pb-2 pr-4">User</th>
                        <th className="pb-2 pr-4">Plan</th>
                        <th className="pb-2 pr-4">Principal</th>
                        <th className="pb-2 pr-4">Daily Earn</th>
                        <th className="pb-2 pr-4">Pending</th>
                        <th className="pb-2 pr-4">Total Earned</th>
                        <th className="pb-2 pr-4">Status</th>
                        <th className="pb-2">Staked At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ex-border/50">
                      {stakingPositions.map((pos: any) => (
                        <tr key={pos.id} className="hover:bg-ex-card2/30">
                          <td className="py-2 pr-4">
                            <div className="font-medium text-xs">{pos.userFullName}</div>
                            <div className="text-[11px] text-gray-500">{pos.userEmail}</div>
                          </td>
                          <td className="py-2 pr-4 text-xs">{pos.plan?.name ?? "-"}</td>
                          <td className="py-2 pr-4 font-mono text-xs">{Number(pos.amount).toFixed(2)} <span className="text-gray-600">{pos.plan?.stakeCoin ?? "USDT"}</span></td>
                          <td className="py-2 pr-4 font-mono text-xs text-ex-yellow">
                            {pos.status === "active"
                              ? <>{`+${(Number(pos.amount) * (pos.plan?.apy ?? 0) / 365).toFixed(4)}`} <span className="text-gray-600">{pos.plan?.earnCoin ?? "USDT"}</span></>
                              : <span className="text-gray-600">-</span>}
                          </td>
                          <td className="py-2 pr-4 font-mono text-xs text-ex-green">+{Number(pos.pendingEarnings).toFixed(4)}</td>
                          <td className="py-2 pr-4 font-mono text-xs">{Number(pos.totalEarned).toFixed(4)}</td>
                          <td className="py-2 pr-4">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${pos.status === "active" ? "bg-ex-green/10 text-ex-green" : "bg-gray-500/10 text-gray-400"}`}>{pos.status}</span>
                          </td>
                          <td className="py-2 text-xs text-gray-500">{new Date(pos.stakedAt).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {stakingPlans.length === 0 && !loadingStaking && (
              <div className="text-center py-16 text-gray-500">
                <TrendingUp className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No staking plans yet. Create one above to get started.</p>
              </div>
            )}
          </div>
        )}

        {/* ── PLATFORM COINS ───────────────────────────────────────────────── */}
        {tab === "coins" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-black text-lg">Platform Coins</h2>
                <p className="text-xs text-gray-500 mt-0.5">Manage coins available for staking and conversions</p>
              </div>
              <button onClick={fetchCoins} className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors">
                <RefreshCw className={`w-3.5 h-3.5 ${loadingCoins ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>

            {/* Add new coin */}
            <div className="bg-ex-card border border-ex-border rounded-2xl p-5 space-y-4">
              <h3 className="font-bold text-sm text-gray-400 uppercase tracking-wide">Add New Coin</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Symbol *</label>
                  <input value={newCoinForm.symbol} onChange={e => setNewCoinForm(p => ({ ...p, symbol: e.target.value.toUpperCase() }))}
                    className="ex-input w-full text-sm" placeholder="GRXT" maxLength={10} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Name *</label>
                  <input value={newCoinForm.name} onChange={e => setNewCoinForm(p => ({ ...p, name: e.target.value }))}
                    className="ex-input w-full text-sm" placeholder="GROXchange Token" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Price (USDT) *</label>
                  <input type="number" value={newCoinForm.priceUsdt} onChange={e => setNewCoinForm(p => ({ ...p, priceUsdt: e.target.value }))}
                    className="ex-input w-full text-sm" placeholder="0.10" step="0.000001" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Price Source</label>
                  <select value={newCoinForm.priceSource} onChange={e => setNewCoinForm(p => ({ ...p, priceSource: e.target.value }))}
                    className="ex-input w-full text-sm">
                    <option value="manual">Manual</option>
                    <option value="coingecko">CoinGecko (auto)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">CoinGecko ID</label>
                  <input value={newCoinForm.coingeckoId} onChange={e => setNewCoinForm(p => ({ ...p, coingeckoId: e.target.value }))}
                    className="ex-input w-full text-sm" placeholder="bitcoin (optional)" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Sort Order</label>
                  <input type="number" value={newCoinForm.sortOrder} onChange={e => setNewCoinForm(p => ({ ...p, sortOrder: e.target.value }))}
                    className="ex-input w-full text-sm" placeholder="0" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-gray-500 mb-1 block">Image URL</label>
                  <input value={newCoinForm.imageUrl} onChange={e => setNewCoinForm(p => ({ ...p, imageUrl: e.target.value }))}
                    className="ex-input w-full text-sm" placeholder="https://..." />
                </div>
                <div className="col-span-2 flex items-center gap-3">
                  <label className="text-xs text-gray-500">Withdrawable</label>
                  <button type="button" onClick={() => setNewCoinForm(p => ({ ...p, isWithdrawable: !p.isWithdrawable }))}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${newCoinForm.isWithdrawable ? "bg-ex-green" : "bg-ex-card2 border border-ex-border"}`}>
                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${newCoinForm.isWithdrawable ? "translate-x-4" : "translate-x-1"}`} />
                  </button>
                  <span className={`text-xs font-semibold ${newCoinForm.isWithdrawable ? "text-ex-green" : "text-gray-500"}`}>
                    {newCoinForm.isWithdrawable ? "On" : "Off"}
                  </span>
                </div>
              </div>
              <button onClick={async () => {
                if (!newCoinForm.symbol || !newCoinForm.name) { toast.error("Symbol and name required"); return; }
                const r = await fetch("/api/admin/coins", { method: "POST", headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "create", symbol: newCoinForm.symbol, name: newCoinForm.name,
                    imageUrl: newCoinForm.imageUrl, priceUsdt: Number(newCoinForm.priceUsdt),
                    priceSource: newCoinForm.priceSource, coingeckoId: newCoinForm.coingeckoId || null,
                    sortOrder: Number(newCoinForm.sortOrder), isWithdrawable: newCoinForm.isWithdrawable }) });
                const d = await r.json();
                if (!r.ok) { toast.error(d.error ?? "Failed"); return; }
                toast.success("Coin created!");
                setNewCoinForm({ symbol: "", name: "", imageUrl: "", priceUsdt: "1", priceSource: "manual", coingeckoId: "", sortOrder: "0", isWithdrawable: false });
                fetchCoins();
              }} className="px-5 py-2 bg-ex-yellow text-black font-bold text-sm rounded-xl hover:bg-ex-yellow/90 transition-colors">
                Add Coin
              </button>
            </div>

            {/* Existing coins */}
            {platformCoins.length > 0 && (
              <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
                <h3 className="font-bold mb-4 text-sm text-gray-400 uppercase tracking-wide">All Coins ({platformCoins.length})</h3>
                <div className="space-y-2">
                  {platformCoins.map((coin: any) => (
                    <div key={coin.id} className="bg-ex-card2 rounded-xl p-4 border border-ex-border">
                      {editCoinId === coin.id ? (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <input value={editCoinForm.name} onChange={e => setEditCoinForm(p => ({ ...p, name: e.target.value }))} className="ex-input text-sm" placeholder="Name" />
                          <input type="number" value={editCoinForm.priceUsdt} onChange={e => setEditCoinForm(p => ({ ...p, priceUsdt: e.target.value }))} className="ex-input text-sm" placeholder="Price USDT" step="0.000001" />
                          <select value={editCoinForm.priceSource} onChange={e => setEditCoinForm(p => ({ ...p, priceSource: e.target.value }))} className="ex-input text-sm">
                            <option value="manual">Manual</option>
                            <option value="coingecko">CoinGecko</option>
                          </select>
                          <input type="number" value={editCoinForm.sortOrder} onChange={e => setEditCoinForm(p => ({ ...p, sortOrder: e.target.value }))} className="ex-input text-sm" placeholder="Sort Order" />
                          <input value={editCoinForm.coingeckoId} onChange={e => setEditCoinForm(p => ({ ...p, coingeckoId: e.target.value }))} className="ex-input text-sm" placeholder="CoinGecko ID" />
                          <div className="col-span-2">
                            <input value={editCoinForm.imageUrl} onChange={e => setEditCoinForm(p => ({ ...p, imageUrl: e.target.value }))} className="ex-input w-full text-sm" placeholder="Image URL" />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500 whitespace-nowrap">Withdrawable</span>
                            <button type="button" onClick={() => setEditCoinForm(p => ({ ...p, isWithdrawable: !p.isWithdrawable }))}
                              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${editCoinForm.isWithdrawable ? "bg-ex-green" : "bg-ex-card2 border border-ex-border"}`}>
                              <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${editCoinForm.isWithdrawable ? "translate-x-4" : "translate-x-1"}`} />
                            </button>
                          </div>
                          <select value={editCoinForm.isActive ? "true" : "false"} onChange={e => setEditCoinForm(p => ({ ...p, isActive: e.target.value === "true" }))} className="ex-input text-sm">
                            <option value="true">Active</option>
                            <option value="false">Inactive</option>
                          </select>
                          <div className="flex gap-2 items-center">
                            <button onClick={async () => {
                              const r = await fetch("/api/admin/coins", { method: "POST", headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "update", id: coin.id, name: editCoinForm.name,
                                  imageUrl: editCoinForm.imageUrl, priceUsdt: Number(editCoinForm.priceUsdt),
                                  priceSource: editCoinForm.priceSource, coingeckoId: editCoinForm.coingeckoId || null,
                                  sortOrder: Number(editCoinForm.sortOrder), isActive: editCoinForm.isActive,
                                  isWithdrawable: editCoinForm.isWithdrawable }) });
                              if (r.ok) { toast.success("Coin updated"); setEditCoinId(null); fetchCoins(); }
                              else { const d = await r.json(); toast.error(d.error ?? "Failed"); }
                            }} className="px-3 py-1.5 bg-ex-green/10 text-ex-green border border-ex-green/30 text-xs font-bold rounded-lg hover:bg-ex-green/20">Save</button>
                            <button onClick={() => setEditCoinId(null)} className="px-3 py-1.5 border border-ex-border text-gray-400 text-xs rounded-lg hover:text-white">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            {coin.imageUrl ? (
                              <img src={coin.imageUrl} alt={coin.symbol} className="w-8 h-8 rounded-full object-contain bg-ex-card border border-ex-border shrink-0" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-ex-card2 border border-ex-border flex items-center justify-center shrink-0">
                                <span className="text-[9px] font-black text-gray-300">{coin.symbol.slice(0,4)}</span>
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-sm flex items-center gap-2">
                                {coin.name}
                                <span className="text-xs font-mono text-ex-yellow">{coin.symbol}</span>
                                {!coin.isActive && <span className="text-xs text-red-400 bg-red-900/20 px-1.5 py-0.5 rounded">Inactive</span>}
                              </div>
                              <div className="text-xs text-gray-500 flex gap-3 mt-0.5">
                                <span className="text-ex-green font-mono">${Number(coin.priceUsdt).toFixed(6)}</span>
                                <span>{coin.priceSource === "coingecko" ? "CoinGecko auto" : "Manual"}</span>
                                <span>Order: {coin.sortOrder}</span>
                              </div>
                            </div>
                          </div>
                          <button onClick={() => { setEditCoinId(coin.id); setEditCoinForm({ name: coin.name, imageUrl: coin.imageUrl ?? "", priceUsdt: String(coin.priceUsdt), priceSource: coin.priceSource, coingeckoId: coin.coingeckoId ?? "", sortOrder: String(coin.sortOrder), isActive: coin.isActive, isWithdrawable: coin.isWithdrawable ?? false, symbol: coin.symbol }); }}
                            className="px-3 py-1.5 border border-ex-border text-gray-400 text-xs rounded-lg hover:text-white hover:border-white/30 transition-colors flex items-center gap-1 shrink-0">
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── COIN CONVERSIONS ──────────────────────────────────────────────── */}
        {tab === "conversions" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-black text-lg">Coin Conversions</h2>
                <p className="text-xs text-gray-500 mt-0.5">Define which coin pairs users can convert between</p>
              </div>
              <button onClick={fetchConversions} className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors">
                <RefreshCw className={`w-3.5 h-3.5 ${loadingConversions ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>

            {/* Add new pair */}
            <div className="bg-ex-card border border-ex-border rounded-2xl p-5 space-y-4">
              <h3 className="font-bold text-sm text-gray-400 uppercase tracking-wide">Add Conversion Pair</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">From Coin</label>
                  <select value={newPairForm.fromCoin} onChange={e => setNewPairForm(p => ({ ...p, fromCoin: e.target.value }))}
                    className="ex-input w-full text-sm">
                    {(platformCoins.length > 0 ? platformCoins : [{symbol:"USDT"},{symbol:"GRXT"}]).map((c: any) => <option key={c.symbol} value={c.symbol}>{c.symbol}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">To Coin</label>
                  <select value={newPairForm.toCoin} onChange={e => setNewPairForm(p => ({ ...p, toCoin: e.target.value }))}
                    className="ex-input w-full text-sm">
                    {(platformCoins.length > 0 ? platformCoins : [{symbol:"USDT"},{symbol:"GRXT"}]).map((c: any) => <option key={c.symbol} value={c.symbol}>{c.symbol}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Fee %</label>
                  <input type="number" value={newPairForm.feePercent} onChange={e => setNewPairForm(p => ({ ...p, feePercent: e.target.value }))}
                    className="ex-input w-full text-sm" placeholder="0" step="0.01" min="0" max="100" />
                </div>
                <button onClick={async () => {
                  if (newPairForm.fromCoin === newPairForm.toCoin) { toast.error("From and To must differ"); return; }
                  const r = await fetch("/api/admin/conversions", { method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "create", fromCoin: newPairForm.fromCoin, toCoin: newPairForm.toCoin, feePercent: Number(newPairForm.feePercent) }) });
                  const d = await r.json();
                  if (!r.ok) { toast.error(d.error ?? "Failed"); return; }
                  toast.success("Conversion pair added!");
                  fetchConversions();
                  if (platformCoins.length === 0) fetchCoins();
                }} className="px-5 py-2 bg-ex-yellow text-black font-bold text-sm rounded-xl hover:bg-ex-yellow/90 transition-colors h-10">
                  Add Pair
                </button>
              </div>
            </div>

            {/* Existing pairs */}
            {conversionPairs.length > 0 && (
              <div className="bg-ex-card border border-ex-border rounded-2xl p-5">
                <h3 className="font-bold mb-4 text-sm text-gray-400 uppercase tracking-wide">Active Pairs ({conversionPairs.length})</h3>
                <div className="space-y-2">
                  {conversionPairs.map((pair: any) => (
                    <div key={pair.id} className="bg-ex-card2 rounded-xl p-4 border border-ex-border">
                      {editPairId === pair.id ? (
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="font-mono text-sm text-white">{pair.fromCoin} → {pair.toCoin}</span>
                          <div className="flex items-center gap-1.5">
                            <label className="text-xs text-gray-500">Fee %</label>
                            <input type="number" value={editPairForm.feePercent} onChange={e => setEditPairForm(p => ({ ...p, feePercent: e.target.value }))}
                              className="ex-input text-sm w-24" step="0.01" min="0" max="100" />
                          </div>
                          <select value={editPairForm.isActive ? "true" : "false"} onChange={e => setEditPairForm(p => ({ ...p, isActive: e.target.value === "true" }))} className="ex-input text-sm">
                            <option value="true">Active</option>
                            <option value="false">Inactive</option>
                          </select>
                          <button onClick={async () => {
                            const r = await fetch("/api/admin/conversions", { method: "POST", headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ action: "update", id: pair.id, feePercent: Number(editPairForm.feePercent), isActive: editPairForm.isActive }) });
                            if (r.ok) { toast.success("Updated"); setEditPairId(null); fetchConversions(); }
                            else { const d = await r.json(); toast.error(d.error ?? "Failed"); }
                          }} className="px-3 py-1.5 bg-ex-green/10 text-ex-green border border-ex-green/30 text-xs font-bold rounded-lg hover:bg-ex-green/20">Save</button>
                          <button onClick={() => setEditPairId(null)} className="px-3 py-1.5 border border-ex-border text-gray-400 text-xs rounded-lg hover:text-white">Cancel</button>
                          <button onClick={async () => {
                            const r = await fetch("/api/admin/conversions", { method: "POST", headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ action: "delete", id: pair.id }) });
                            if (r.ok) { toast.success("Deleted"); setEditPairId(null); fetchConversions(); }
                          }} className="px-3 py-1.5 bg-red-900/20 text-red-400 border border-red-800/30 text-xs font-bold rounded-lg hover:bg-red-900/40 ml-auto">Delete</button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="font-mono text-sm font-semibold">
                              <span className="text-ex-yellow">{pair.fromCoin}</span>
                              <span className="text-gray-500 mx-2">→</span>
                              <span className="text-ex-green">{pair.toCoin}</span>
                            </div>
                            <span className="text-xs text-gray-500">Fee: {pair.feePercent}%</span>
                            {!pair.isActive && <span className="text-xs text-red-400 bg-red-900/20 px-1.5 py-0.5 rounded">Inactive</span>}
                          </div>
                          <button onClick={() => { setEditPairId(pair.id); setEditPairForm({ feePercent: String(pair.feePercent), isActive: pair.isActive }); }}
                            className="px-3 py-1.5 border border-ex-border text-gray-400 text-xs rounded-lg hover:text-white hover:border-white/30 transition-colors flex items-center gap-1 shrink-0">
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {conversionPairs.length === 0 && !loadingConversions && (
              <div className="text-center py-16 text-gray-500">
                <ArrowUpRight className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No conversion pairs yet. Add one above.</p>
              </div>
            )}
          </div>
        )}

        {/* ── AUDIT LOG ─────────────────────────────────────────────────────── */}
        {tab === "audit" && (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-black text-lg flex items-center gap-2">
                <Shield className="w-5 h-5 text-ex-yellow" /> Admin Audit Log
              </h2>
              <button
                onClick={() => fetchAuditLogs(0, auditFilter)}
                className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-white/5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingAudit ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>

            {/* Filter bar */}
            <div className="bg-ex-card border border-ex-border rounded-2xl p-4 flex flex-wrap items-center gap-3">
              <select
                value={auditFilter}
                onChange={e => { setAuditFilter(e.target.value); fetchAuditLogs(0, e.target.value); }}
                className="ex-input text-xs py-1.5 min-w-[180px]"
              >
                <option value="">All actions</option>
                <option value="withdrawal.approve">Withdrawal Approve</option>
                <option value="withdrawal.reject">Withdrawal Reject</option>
                <option value="withdrawal.reset_to_pending">Withdrawal Reset</option>
                <option value="kyc.approve">KYC Approve</option>
                <option value="kyc.reject">KYC Reject</option>
                <option value="reward.distribute">Reward Distribute</option>
                <option value="reward.distribute_all">Reward Distribute All</option>
                <option value="settings.update">Settings Update</option>
                <option value="settings.toggle_withdrawals">Toggle Withdrawals</option>
                <option value="settings.update_fees">Update Fees</option>
                <option value="sweep.execute">Sweep Execute</option>
              </select>
              <span className="text-xs text-gray-500 ml-auto">
                {auditTotal} total entries
              </span>
            </div>

            {/* Log table */}
            <div className="bg-ex-card border border-ex-border rounded-2xl overflow-hidden">
              {loadingAudit ? (
                <div className="text-center py-16 text-gray-500">
                  <div className="w-6 h-6 border-2 border-ex-yellow border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  <p className="text-xs">Loading audit log…</p>
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="text-center py-16 text-gray-500">
                  <Shield className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No audit entries found</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="border-b border-ex-border text-gray-400">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Time</th>
                        <th className="px-4 py-3 font-semibold">Admin</th>
                        <th className="px-4 py-3 font-semibold">Action</th>
                        <th className="px-4 py-3 font-semibold">Target</th>
                        <th className="px-4 py-3 font-semibold">IP</th>
                        <th className="px-4 py-3 font-semibold">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ex-border/40">
                      {auditLogs.map((entry: any) => (
                        <tr key={entry.id} className="hover:bg-ex-card2/30 transition-colors">
                          <td className="px-4 py-2.5 text-gray-400 whitespace-nowrap font-mono text-[11px]">
                            {new Date(entry.created_at).toLocaleString([], {
                              month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
                            })}
                          </td>
                          <td className="px-4 py-2.5 text-gray-300 max-w-[160px] truncate">{entry.admin_email}</td>
                          <td className="px-4 py-2.5">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-semibold text-[11px] border ${
                              entry.action.startsWith("withdrawal.approve") ? "bg-ex-green/10 text-ex-green border-ex-green/20" :
                              entry.action.startsWith("withdrawal.reject")  ? "bg-red-500/10 text-red-400 border-red-500/20" :
                              entry.action.startsWith("kyc")               ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
                              entry.action.startsWith("sweep")             ? "bg-purple-500/10 text-purple-400 border-purple-500/20" :
                              entry.action.startsWith("reward")            ? "bg-ex-yellow/10 text-ex-yellow border-ex-yellow/20" :
                              entry.action.startsWith("settings")          ? "bg-orange-500/10 text-orange-400 border-orange-500/20" :
                                                                             "bg-gray-500/10 text-gray-400 border-gray-500/20"
                            }`}>{entry.action}</span>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-gray-500 max-w-[120px] truncate">
                            {entry.target_type && <span className="text-gray-600 mr-1">{entry.target_type}:</span>}
                            {entry.target_id ? entry.target_id.slice(0, 12) + "…" : "-"}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-gray-600">{entry.ip_address ?? "-"}</td>
                          <td className="px-4 py-2.5 max-w-[200px]">
                            {entry.details ? (
                              <details className="cursor-pointer">
                                <summary className="text-gray-500 hover:text-gray-300 text-[11px] select-none">
                                  View details
                                </summary>
                                <pre className="mt-1 text-[10px] text-gray-400 bg-black/30 rounded p-2 max-h-32 overflow-auto whitespace-pre-wrap">
                                  {JSON.stringify(entry.details, null, 2)}
                                </pre>
                              </details>
                            ) : <span className="text-gray-700">-</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Pagination */}
            {auditTotal > AUDIT_PAGE_SIZE && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-gray-500">
                  Showing {auditPage * AUDIT_PAGE_SIZE + 1}–{Math.min((auditPage + 1) * AUDIT_PAGE_SIZE, auditTotal)} of {auditTotal}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={auditPage === 0 || loadingAudit}
                    onClick={() => fetchAuditLogs(auditPage - 1, auditFilter)}
                    className="px-3 py-1.5 text-xs border border-ex-border rounded-lg disabled:opacity-30 hover:bg-white/5 transition-colors"
                  >
                    ← Prev
                  </button>
                  <span className="text-xs text-gray-500">Page {auditPage + 1} / {Math.ceil(auditTotal / AUDIT_PAGE_SIZE)}</span>
                  <button
                    disabled={(auditPage + 1) * AUDIT_PAGE_SIZE >= auditTotal || loadingAudit}
                    onClick={() => fetchAuditLogs(auditPage + 1, auditFilter)}
                    className="px-3 py-1.5 text-xs border border-ex-border rounded-lg disabled:opacity-30 hover:bg-white/5 transition-colors"
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </div>

    {/* ── Floating Support Panels ───────────────────────────────────────────── */}
    <SupportPanels />

    {/* ── Chat History Modal ────────────────────────────────────────────────── */}
    {historyModal && (
      <div
        className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        onClick={() => setHistoryModal(null)}
      >
        <div
          className="bg-ex-card border border-ex-border rounded-2xl w-full max-w-lg max-h-[80vh] flex flex-col shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-ex-border flex-shrink-0">
            <div>
              <div className="font-bold text-white">{historyModal.chat.userName}</div>
              <div className="text-xs text-gray-500">{historyModal.chat.userEmail}</div>
              {historyModal.chat.agentName && (
                <div className="text-[11px] text-blue-400/70 mt-0.5">Agent: {historyModal.chat.agentName}</div>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-500">
                {new Date(historyModal.chat.updatedAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
              </span>
              <button
                onClick={() => setHistoryModal(null)}
                className="text-gray-400 hover:text-white transition-colors p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 min-h-0">
            {historyModal.messages.length === 0 && (
              <div className="text-center py-8 text-xs text-gray-600">No messages in this conversation</div>
            )}
            {historyModal.messages.map(msg => (
              <div key={msg.id} className={`flex gap-2.5 ${msg.sender === "admin" ? "flex-row-reverse" : ""}`}>
                <div className={`w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold mt-0.5 ${
                  msg.sender === "admin"
                    ? "bg-blue-500/20 text-blue-300"
                    : "bg-ex-yellow/20 text-ex-yellow"
                }`}>
                  {msg.sender === "admin" ? "A" : "U"}
                </div>
                <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                  msg.sender === "admin"
                    ? "bg-blue-600/10 border border-blue-500/15 text-blue-100 rounded-tr-sm"
                    : "bg-ex-card2 border border-ex-border text-gray-200 rounded-tl-sm"
                }`}>
                  {msg.sender === "admin" && (
                    <div className="text-[10px] text-blue-400/60 mb-0.5">{historyModal.chat.agentName ?? "Agent"}</div>
                  )}
                  {msg.content}
                  <div className="text-[10px] opacity-40 mt-0.5">
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-ex-border px-5 py-3 flex items-center justify-between flex-shrink-0">
            <span className="text-xs text-gray-600">{historyModal.messages.length} messages</span>
            <button
              onClick={() => setHistoryModal(null)}
              className="text-xs text-gray-400 hover:text-white px-3 py-1.5 border border-ex-border rounded-lg hover:border-gray-500 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ── PIN Modal ──────────────────────────────────────────────────────────── */}
    {pinModal.show && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px]"
        onClick={() => !pinModal.loading && setPinModal({ show: false, mode: "single", chain: "TRC20", pin: "", loading: false })}
        onKeyDown={e => e.key === "Escape" && !pinModal.loading && setPinModal({ show: false, mode: "single", chain: "TRC20", pin: "", loading: false })}
      >
        <div className="bg-ex-card border border-ex-border rounded-2xl p-6 w-full max-w-sm shadow-2xl" onClick={e => e.stopPropagation()}>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-ex-yellow/10 border border-ex-yellow/30 flex items-center justify-center">
              <ArrowUpRight className="w-5 h-5 text-ex-yellow" />
            </div>
            <div>
              <div className="font-semibold text-sm text-white">
                {pinModal.mode === "bulk"
                  ? `Sweep All: ${pinModal.chain === "all" ? "TRC20 + BSC" : pinModal.chain}`
                  : `Sweep ${pinModal.chain}: ${pinModal.userName ?? ""}`}
              </div>
              <div className="text-xs text-gray-500 mt-0.5">Enter your sweep PIN to continue</div>
            </div>
          </div>

          <input
            type="password"
            autoFocus
            placeholder="PIN"
            value={pinModal.pin}
            onChange={e => setPinModal(prev => ({ ...prev, pin: e.target.value, error: undefined }))}
            onKeyDown={async e => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (!pinModal.pin) return;
                if (pinModal.mode === "single" && pinModal.userId) {
                  setPinModal(prev => ({ ...prev, loading: true, error: undefined }));
                  await handleSweep(pinModal.userId!, pinModal.chain as "TRC20" | "BSC", pinModal.pin);
                  setPinModal({ show: false, mode: "single", chain: "TRC20", pin: "", loading: false });
                } else if (pinModal.mode === "bulk") {
                  setPinModal(prev => ({ ...prev, loading: true, error: undefined }));
                  const pin = pinModal.pin;
                  const chains: ("TRC20" | "BSC")[] = pinModal.chain === "all" ? ["TRC20", "BSC"] : [pinModal.chain as "TRC20" | "BSC"];
                  const targets = depositUsers.filter(u =>
                    (chains.includes("TRC20") && !!u.trc20Address) ||
                    (chains.includes("BSC")   && !!u.bscAddress)
                  );
                  setPinModal({ show: false, mode: "single", chain: "TRC20", pin: "", loading: false });
                  for (const u of targets) {
                    for (const chain of chains) {
                      if (chain === "TRC20" && !u.trc20Address) continue;
                      if (chain === "BSC"   && !u.bscAddress)   continue;
                      await handleSweep(u.id, chain, pin);
                    }
                  }
                }
              }
            }}
            className="ex-input w-full text-center tracking-widest text-lg mb-3"
          />
          {pinModal.error && (
            <div className="text-xs text-red-400 mb-3 text-center">{pinModal.error}</div>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => setPinModal({ show: false, mode: "single", chain: "TRC20", pin: "", loading: false })}
              className="flex-1 px-4 py-2 text-xs text-gray-400 border border-ex-border rounded-lg hover:text-white transition-colors">
              Cancel
            </button>
            <button
              disabled={!pinModal.pin || pinModal.loading}
              onClick={async () => {
                if (!pinModal.pin) return;
                if (pinModal.mode === "single" && pinModal.userId) {
                  setPinModal(prev => ({ ...prev, loading: true, error: undefined }));
                  await handleSweep(pinModal.userId!, pinModal.chain as "TRC20" | "BSC", pinModal.pin);
                  setPinModal({ show: false, mode: "single", chain: "TRC20", pin: "", loading: false });
                } else if (pinModal.mode === "bulk") {
                  setPinModal(prev => ({ ...prev, loading: true, error: undefined }));
                  const pin = pinModal.pin;
                  const chains: ("TRC20" | "BSC")[] = pinModal.chain === "all" ? ["TRC20", "BSC"] : [pinModal.chain as "TRC20" | "BSC"];
                  const targets = depositUsers.filter(u =>
                    (chains.includes("TRC20") && !!u.trc20Address) ||
                    (chains.includes("BSC")   && !!u.bscAddress)
                  );
                  setPinModal({ show: false, mode: "single", chain: "TRC20", pin: "", loading: false });
                  for (const u of targets) {
                    for (const chain of chains) {
                      if (chain === "TRC20" && !u.trc20Address) continue;
                      if (chain === "BSC"   && !u.bscAddress)   continue;
                      await handleSweep(u.id, chain, pin);
                    }
                  }
                }
              }}
              className="flex-1 px-4 py-2 text-xs font-semibold bg-ex-yellow text-black rounded-lg hover:bg-ex-yellow/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1.5">
              {pinModal.loading ? <span className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
              {pinModal.mode === "bulk" ? "Sweep All" : "Confirm Sweep"}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
