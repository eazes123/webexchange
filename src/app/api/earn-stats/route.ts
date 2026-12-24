import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getStakingPlans, getSetting } from "@/lib/db";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Demo base offsets - added to real DB values so displayed numbers look impressive.
// Admin can override via settings: earn_base_staked, earn_base_stakers, earn_base_earned.
const DEFAULT_BASE_STAKED   = 48_000_000;   // $48M
const DEFAULT_BASE_STAKERS  = 12_000;       // 12,000 stakers
const DEFAULT_BASE_EARNED   = 3_200_000;    // $3.2M

export async function GET() {
  try {
    const [positionsRes, plans, baseStakedSetting, baseStakersSetting, baseEarnedSetting] =
      await Promise.all([
        supabaseAdmin.from("staking_positions").select("amount, total_earned, status"),
        getStakingPlans("active"),
        getSetting("earn_base_staked"),
        getSetting("earn_base_stakers"),
        getSetting("earn_base_earned"),
      ]);

    const positions = positionsRes.data ?? [];

    const activePositions = positions.filter(p => p.status === "active");
    const realStaked      = activePositions.reduce((s, p) => s + Number(p.amount ?? 0), 0);
    const realStakers     = activePositions.length;
    const realEarned      = positions.reduce((s, p) => s + Number(p.total_earned ?? 0), 0);

    const baseStaked  = Number(baseStakedSetting  ?? DEFAULT_BASE_STAKED);
    const baseStakers = Number(baseStakersSetting ?? DEFAULT_BASE_STAKERS);
    const baseEarned  = Number(baseEarnedSetting  ?? DEFAULT_BASE_EARNED);

    const minStake = plans.length > 0
      ? Math.min(...plans.map(p => p.minStake))
      : 10;

    return NextResponse.json(
      {
        totalStaked:   baseStaked  + realStaked,
        activeStakers: baseStakers + realStakers,
        totalEarned:   baseEarned  + realEarned,
        minStake,
        plans: plans.map(p => ({
          id: p.id, name: p.name, type: p.type,
          apy: p.apy, lockDays: p.lockDays, minStake: p.minStake,
          sortOrder: p.sortOrder,
        })),
      },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } }
    );
  } catch {
    return NextResponse.json(
      {
        totalStaked:   DEFAULT_BASE_STAKED,
        activeStakers: DEFAULT_BASE_STAKERS,
        totalEarned:   DEFAULT_BASE_EARNED,
        minStake:      10,
      },
      { status: 200 }
    );
  }
}
