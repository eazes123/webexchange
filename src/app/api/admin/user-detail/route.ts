import { NextRequest, NextResponse } from "next/server";
import { getUserWallet, getUserStakingPositions } from "@/lib/db";
import { supabaseAdmin } from "@/lib/supabase";
import { requireAdminSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (auth instanceof NextResponse) return auth;

  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const [wallets, positions] = await Promise.all([
    getUserWallet(userId),
    getUserStakingPositions(userId),
  ]);

  const { data: marketer } = await supabaseAdmin
    .from("referral_marketers")
    .select("total_earned, total_withdrawn")
    .eq("user_id", userId)
    .maybeSingle();

  return NextResponse.json({
    wallets,
    stakingPositions: positions,
    referralEarned: marketer ? Number(marketer.total_earned ?? 0) : null,
    referralWithdrawn: marketer ? Number(marketer.total_withdrawn ?? 0) : null,
  });
}
