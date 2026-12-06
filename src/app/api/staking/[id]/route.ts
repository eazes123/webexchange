import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, unstakePosition, claimPositionEarnings, restakePositionEarnings,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const positionId = params.id;
  const { action } = await req.json();

  try {
    if (action === "unstake") {
      await unstakePosition(positionId, user.id);
      return NextResponse.json({ success: true, message: "Position unstaked and funds returned" });
    }

    if (action === "claim") {
      const { amount, earnCoin } = await claimPositionEarnings(positionId, user.id);
      return NextResponse.json({ success: true, amount, message: `${amount.toFixed(4)} ${earnCoin} claimed to wallet` });
    }

    if (action === "restake") {
      const { newAmount, stakeCoin } = await restakePositionEarnings(positionId, user.id);
      return NextResponse.json({ success: true, newAmount, message: `Earnings restaked. New principal: ${newAmount.toFixed(4)} ${stakeCoin}` });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Action failed" }, { status: 400 });
  }
}
