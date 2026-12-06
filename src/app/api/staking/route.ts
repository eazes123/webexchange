import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, getStakingPlans, getUserStakingPositions,
  createStakingPosition, ensureUserMarketer,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [plans, positions, marketer] = await Promise.all([
    getStakingPlans("active"),
    getUserStakingPositions(user.id),
    ensureUserMarketer(user.id),
  ]);

  return NextResponse.json({ plans, positions, refCode: marketer.refCode });
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.kycStatus !== "approved") {
    return NextResponse.json({ error: "KYC must be approved before staking" }, { status: 400 });
  }

  const { planId, amount } = await req.json();
  if (!planId || !amount) return NextResponse.json({ error: "planId and amount required" }, { status: 400 });

  const plans = await getStakingPlans("active");
  const plan  = plans.find(p => p.id === planId);
  if (!plan) return NextResponse.json({ error: "Plan not found or inactive" }, { status: 404 });

  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount < plan.minStake) {
    return NextResponse.json({ error: `Minimum stake is ${plan.minStake} ${plan.stakeCoin ?? "USDT"}` }, { status: 400 });
  }

  try {
    const position = await createStakingPosition({
      userId: user.id, planId, amount: numAmount, lockDays: plan.lockDays,
      stakeCoin: plan.stakeCoin,
    });
    return NextResponse.json({ success: true, position });
  } catch (e: any) {
    if (e?.message?.includes("insufficient") || e?.message?.includes("INSUFFICIENT")) {
      return NextResponse.json({ error: `Insufficient ${plan.stakeCoin ?? "USDT"} balance` }, { status: 400 });
    }
    return NextResponse.json({ error: e?.message ?? "Staking failed" }, { status: 500 });
  }
}
