"use client";
import useSWR from "swr";

const fetcher = (url: string) =>
  fetch(url, { cache: "no-store" }).then(r => {
    if (r.status === 401 || r.status === 403) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });

export interface ReferralMarketer {
  refCode: string;
  totalEarned: number;
  totalWithdrawn: number;
  pendingBalance: number;
  availableBalance: number;
  dailyReferralEarning: number;
  referralCount: number;
  activeReferrals: number;
}

export interface ReferredUser {
  id: string;
  namePreview: string;
  staked: boolean;
  stakeAmount: number | null;
  commissionRate: number;
  joinedAt: string;
  stakedAt: string | null;
}

export interface EarningEntry {
  id: string;
  amount: number;
  date: string;
  desc: string;
  status: string;
}

export interface ReferralWithdrawal {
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

export interface ReferralStatsData {
  marketer: ReferralMarketer | null;
  referredUsers: ReferredUser[];
  withdrawals: ReferralWithdrawal[];
  earningHistory: EarningEntry[];
}

export function useReferralStats() {
  const { data, isLoading, mutate } = useSWR<ReferralStatsData>(
    "/api/referral/my-stats",
    fetcher,
    {
      dedupingInterval: 60_000,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );
  return {
    referralStats: data ?? null,
    referralLoading: isLoading,
    mutateReferral: mutate,
  };
}
