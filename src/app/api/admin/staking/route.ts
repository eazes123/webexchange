import { NextRequest, NextResponse } from "next/server";
import {
  getStakingPlans, createStakingPlan, updateStakingPlan,
  getAllStakingPositions, getSetting, setSetting, getPlatformCoins,
} from "@/lib/db";
import { requireAdminSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (auth instanceof NextResponse) return auth;

  const [plans, positions, mirrorEnabled, platformCoins] = await Promise.all([
    getStakingPlans(),
    getAllStakingPositions(),
    getSetting("staking_referral_mirror"),
    getPlatformCoins(),
  ]);

  return NextResponse.json({
    plans,
    positions,
    platformCoins,
    referralMirrorEnabled: mirrorEnabled !== "false",
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { action } = body;

  // Load valid coins dynamically from DB
  const platformCoins = await getPlatformCoins();
  const VALID_COINS = platformCoins.map(c => c.symbol);

  if (action === "create_plan") {
    const { name, type, apy, minStake, lockDays, sortOrder, stakeCoin, earnCoin } = body;
    if (!name || String(name).trim().length === 0 || !type || apy === undefined) {
      return NextResponse.json({ error: "name, type, apy required" }, { status: 400 });
    }
    if (stakeCoin && !VALID_COINS.includes(stakeCoin)) {
      return NextResponse.json({ error: `Invalid stakeCoin` }, { status: 400 });
    }
    if (earnCoin && !VALID_COINS.includes(earnCoin)) {
      return NextResponse.json({ error: `Invalid earnCoin` }, { status: 400 });
    }
    const plan = await createStakingPlan({
      name: String(name).trim(), type, apy: Number(apy),
      minStake: Number(minStake ?? 10),
      lockDays: lockDays ? Number(lockDays) : null,
      sortOrder: Number(sortOrder ?? 0),
      stakeCoin: stakeCoin ?? "USDT",
      earnCoin:  earnCoin  ?? "USDT",
    });
    return NextResponse.json({ success: true, plan });
  }

  if (action === "update_plan") {
    const { planId, ...fields } = body;
    if (!planId) return NextResponse.json({ error: "planId required" }, { status: 400 });
    if (fields.stakeCoin && !VALID_COINS.includes(fields.stakeCoin)) {
      return NextResponse.json({ error: `Invalid stakeCoin` }, { status: 400 });
    }
    if (fields.earnCoin && !VALID_COINS.includes(fields.earnCoin)) {
      return NextResponse.json({ error: `Invalid earnCoin` }, { status: 400 });
    }
    const updateFields: Parameters<typeof updateStakingPlan>[1] = {
      name:      fields.name ? String(fields.name).trim() : fields.name,
      apy:       fields.apy       !== undefined ? Number(fields.apy)       : undefined,
      minStake:  fields.minStake  !== undefined ? Number(fields.minStake)  : undefined,
      status:    fields.status,
      sortOrder: fields.sortOrder !== undefined ? Number(fields.sortOrder) : undefined,
      stakeCoin: fields.stakeCoin,
      earnCoin:  fields.earnCoin,
    };
    if ("lockDays" in fields) updateFields.lockDays = fields.lockDays !== null ? Number(fields.lockDays) : null;
    await updateStakingPlan(planId, updateFields);
    return NextResponse.json({ success: true });
  }

  if (action === "set_mirror") {
    await setSetting("staking_referral_mirror", body.enabled ? "true" : "false");
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
