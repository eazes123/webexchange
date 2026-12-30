import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, getUserWallet, getUserTransactions, getUserWithdrawalRequests, extendSessionIfNeeded } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  let user    = await getSessionUser(token);

  if (!user) {
    return NextResponse.json({ user: null });
  }

  const [wallets, transactions, withdrawals] = await Promise.all([
    getUserWallet(user.id),
    getUserTransactions(user.id, 500, ["staking_referral"]),
    getUserWithdrawalRequests(user.id),
  ]);

  // Auto-assign UID if missing (backfill for users created before this feature)
  if (!user.uid) {
    const { generateUniqueUid, setUserUid } = await import("@/lib/db");
    const newUid = await generateUniqueUid();
    await setUserUid(user.id, newUid);
    user = { ...user, uid: newUid };
  }

  const newExpiry = token ? await extendSessionIfNeeded(token) : null;

  const response = NextResponse.json({
    user: {
      id: user.id, uid: user.uid, fullName: user.fullName, email: user.email,
      phone: user.phone, country: user.country,
      queuePosition: user.queuePosition, kycStatus: user.kycStatus,
      loanStatus: user.loanStatus, loanAmount: user.loanAmount,
      activationFeePaid: user.activationFeePaid,
      activationFeeRefundRequested: user.activationFeeRefundRequested,
      loanWithdrawnToExternal: user.loanWithdrawnToExternal,
      depositAddress: user.depositAddress,
      bscDepositAddress: user.bscDepositAddress,
      stakeAmount: user.stakeAmount,
      stakeStatus: user.stakeStatus,
      stakedAt: user.stakedAt,
      rewardDistributed: user.rewardDistributed,
      totpEnabled: user.totpEnabled,
      isOauth: user.passwordHash === "GOOGLE_OAUTH" || user.passwordHash === "TWITTER_OAUTH",
    },
    wallets,
    transactions,
    withdrawals,
  });

  if (newExpiry && token) {
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });
  }

  return response;
}
