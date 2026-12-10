import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSetting } from "@/lib/db";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Actual trading pairs in the platform (coins minus USDC stablecoin)
const ACTUAL_PAIRS = 24;

// Demo base offsets — tuned to look proportional for a growing exchange
const DEFAULT_BASE_USERS  = 120_000;    // 120K base users → shows as 120K+
const DEFAULT_BASE_VOLUME = 148_000_000; // $148M 24h volume → shows as $148M+

export async function GET() {
  try {
    const [{ count }, baseUsersSetting, baseVolumeSetting] = await Promise.all([
      supabaseAdmin.from("users").select("*", { count: "exact", head: true }),
      getSetting("platform_base_users"),
      getSetting("platform_base_volume"),
    ]);

    const realUsers  = count ?? 0;
    const baseUsers  = Number(baseUsersSetting  ?? DEFAULT_BASE_USERS);
    const baseVolume = Number(baseVolumeSetting ?? DEFAULT_BASE_VOLUME);

    const totalUsers = baseUsers + realUsers;
    const volume     = baseVolume;

    return NextResponse.json(
      { totalUsers, volume, pairs: ACTUAL_PAIRS, fee: 0.1 },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } }
    );
  } catch {
    return NextResponse.json(
      { totalUsers: DEFAULT_BASE_USERS, volume: DEFAULT_BASE_VOLUME, pairs: ACTUAL_PAIRS, fee: 0.1 },
      { status: 200 }
    );
  }
}
