"use client";
import useSWR from "swr";

const fetcher = (url: string) =>
  fetch(url, { cache: "no-store" }).then(r => {
    if (r.status === 401 || r.status === 403) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });

export interface StakingPlan {
  id: string;
  name: string;
  type: "fixed" | "flexible";
  apy: number;
  minStake: number;
  lockDays: number | null;
  status: "active" | "paused";
  stakeCoin: string;
  earnCoin: string;
  coins?: string[];
}

export interface StakingPosition {
  id: string;
  planId: string;
  amount: number;
  pendingEarnings: number;
  totalEarned: number;
  status: "active" | "unstaked";
  stakedAt: string;
  unlockAt: string | null;
  lastCreditedAt: string;
  plan?: StakingPlan;
}

export interface StakingData {
  positions: StakingPosition[];
  plans: StakingPlan[];
  refCode: string;
}

export function useStaking() {
  const { data, isLoading, mutate } = useSWR<StakingData>(
    "/api/staking",
    fetcher,
    {
      dedupingInterval: 60_000,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );
  return {
    staking: data ?? null,
    stakingLoading: isLoading,
    mutateStaking: mutate,
  };
}
