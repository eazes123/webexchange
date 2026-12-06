import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, getUserById, getUserWallet, updateWalletBalance, updateUser, createTransaction } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

const FEE_AMOUNT = 500;

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { action, address } = await request.json();
  const wallets = await getUserWallet(user.id);
  const usdt = wallets.find((w) => w.symbol === "USDT");

  if (action === "pay") {
    // Re-fetch from DB (session state may be stale on concurrent requests)
    const freshUser = await getUserById(user.id);
    if (freshUser?.activationFeePaid) {
      return NextResponse.json({ error: "Fee already paid" }, { status: 400 });
    }
    if (!usdt || usdt.available < FEE_AMOUNT) {
      return NextResponse.json({ error: "Insufficient USDT balance" }, { status: 400 });
    }

    // updateWalletBalance now throws INSUFFICIENT_BALANCE if a concurrent request drained funds
    try {
      await updateWalletBalance(user.id, "USDT", { available: -FEE_AMOUNT });
    } catch {
      return NextResponse.json({ error: "Insufficient USDT balance" }, { status: 400 });
    }
    await updateUser(user.id, { activationFeePaid: true });
    await createTransaction({
      userId: user.id, type: "fee", asset: "USDT", amount: FEE_AMOUNT,
      status: "completed", date: new Date().toISOString().split("T")[0],
      desc: "Loan Activation Fee: Platform Processing Charge",
      txHash: `0x${crypto.randomUUID().replace(/-/g, "")}`,
    });
    return NextResponse.json({ success: true });
  }

  if (action === "refund") {
    // Re-fetch from DB (session state may be stale)
    const freshUser = await getUserById(user.id);
    if (!freshUser?.activationFeePaid) {
      return NextResponse.json({ error: "No fee to refund" }, { status: 400 });
    }
    if (freshUser.activationFeeRefundRequested) {
      return NextResponse.json({ error: "Refund already processed" }, { status: 400 });
    }

    await updateWalletBalance(user.id, "USDT", { available: FEE_AMOUNT });
    await updateUser(user.id, { activationFeePaid: false, activationFeeRefundRequested: true });
    await createTransaction({
      userId: user.id, type: "refund", asset: "USDT", amount: FEE_AMOUNT,
      status: "completed", date: new Date().toISOString().split("T")[0],
      desc: "Activation Fee Refund: Pre-Campaign Cancellation",
    });
    return NextResponse.json({ success: true });
  }

  if (action === "withdraw") {
    // Re-fetch from DB (session state may be stale)
    const freshUser = await getUserById(user.id);
    if (!freshUser?.activationFeePaid) {
      return NextResponse.json({ error: "Activation fee not paid" }, { status: 400 });
    }
    if (freshUser.loanWithdrawnToExternal) {
      return NextResponse.json({ error: "Already withdrawn" }, { status: 400 });
    }
    const TRON_ADDR = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
    if (!address || !TRON_ADDR.test(address)) {
      return NextResponse.json({ error: "Invalid TRON wallet address" }, { status: 400 });
    }

    await updateUser(user.id, { loanWithdrawnToExternal: true });
    if (usdt) {
      // Use additive deltas (not absolute set) so other locked funds are preserved.
      // Deduct all current available, then add 50k to locked.
      await updateWalletBalance(user.id, "USDT", {
        available: -usdt.available,
        locked: 50_000,
      });
    }
    await createTransaction({
      userId: user.id, type: "withdrawal", asset: "USDT", amount: 50_000, fee: 1,
      status: "processing", date: new Date().toISOString().split("T")[0],
      desc: "Loan Withdrawal to External Wallet", address,
    });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
