import { NextRequest, NextResponse } from "next/server";
import { getAllUsers } from "@/lib/db";
import { requireAdminSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  const limit  = Math.min(parseInt(request.nextUrl.searchParams.get("limit")  ?? "1000"), 5000);
  const offset = Math.max(parseInt(request.nextUrl.searchParams.get("offset") ?? "0"), 0);
  const all = await getAllUsers({ limit, offset });
  const users = all.map((u) => ({
    id: u.id,
    uid: u.uid,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    country: u.country,
    queuePosition: u.queuePosition,
    kycStatus: u.kycStatus,
    depositAddress: u.depositAddress,
    bscDepositAddress: u.bscDepositAddress,
    bscWalletIndex: u.bscWalletIndex,
    stakeStatus: u.stakeStatus,
    stakeAmount: u.stakeAmount,
    rewardDistributed: u.rewardDistributed,
    createdAt: u.createdAt,
  }));
  return NextResponse.json({ users });
}
