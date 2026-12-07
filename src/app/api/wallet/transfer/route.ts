import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, findUserByUid, executeInternalTransfer,
  getUserWallet, getSetting,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { totpVerify } from "@/lib/totp";
import { verifyOtpDb, checkRateLimitDb, recordRateLimitDb, clearRateLimitDb } from "@/lib/db-otp";

const MAX_TOTP_ATTEMPTS = 5;
const TOTP_LOCKOUT_MS   = 15 * 60 * 1000;
import { sendTransferReceivedEmail } from "@/lib/email";

const SUPPORTED_ASSETS = ["USDT", "BTC", "ETH", "BNB", "SOL", "XRP"];

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const me    = await getSessionUser(token);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { recipientUid, asset, amount, otp } = body as {
    recipientUid: number;
    asset: string;
    amount: number;
    otp: string;
  };

  // Validate inputs
  if (!recipientUid || !/^\d{9}$/.test(String(recipientUid))) {
    return NextResponse.json({ error: "Invalid recipient UID" }, { status: 400 });
  }
  if (!asset || !SUPPORTED_ASSETS.includes(asset)) {
    return NextResponse.json({ error: "Unsupported asset" }, { status: 400 });
  }
  if (!amount || amount <= 0 || !isFinite(amount)) {
    return NextResponse.json({ error: "Amount must be greater than 0" }, { status: 400 });
  }

  // Enforce admin-configured min/max limits
  const [minSetting, maxSetting] = await Promise.all([
    getSetting("transfer_min"),
    getSetting("transfer_max"),
  ]);
  const transferMin = parseFloat(minSetting ?? "1");
  const transferMax = parseFloat(maxSetting ?? "50000");
  if (amount < transferMin) {
    return NextResponse.json({ error: `Minimum transfer amount is ${transferMin} ${asset}` }, { status: 400 });
  }
  if (amount > transferMax) {
    return NextResponse.json({ error: `Maximum transfer amount is ${transferMax} ${asset}` }, { status: 400 });
  }
  if (!otp || !/^\d{6}$/.test(otp)) {
    return NextResponse.json({ error: "Enter a valid 6-digit code" }, { status: 400 });
  }

  // Cannot transfer to self
  if (me.uid === recipientUid) {
    return NextResponse.json({ error: "You cannot transfer to yourself" }, { status: 400 });
  }

  // Verify OTP / TOTP
  if (me.totpEnabled && me.totpSecret) {
    const totpRateKey   = `totp:${me.id}`;
    const totpRateCheck = await checkRateLimitDb(totpRateKey, MAX_TOTP_ATTEMPTS, TOTP_LOCKOUT_MS);
    if (!totpRateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many failed attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(totpRateCheck.retryAfter) } }
      );
    }
    if (!totpVerify(me.totpSecret, otp)) {
      await recordRateLimitDb(totpRateKey, TOTP_LOCKOUT_MS);
      return NextResponse.json({ error: "Invalid authenticator code" }, { status: 400 });
    }
    await clearRateLimitDb(totpRateKey);
  } else {
    const result = await verifyOtpDb(`transfer:${me.id}`, otp);
    if (result === "expired") {
      return NextResponse.json({ error: "OTP has expired. Please request a new code." }, { status: 400 });
    }
    if (result === "locked") {
      return NextResponse.json({ error: "Too many failed attempts. Request a new transfer code." }, { status: 429 });
    }
    if (result === "invalid") {
      return NextResponse.json({ error: "Invalid OTP. Please check and try again." }, { status: 400 });
    }
  }

  // Find recipient
  const recipient = await findUserByUid(recipientUid);
  if (!recipient) {
    return NextResponse.json({ error: "Recipient not found" }, { status: 404 });
  }

  // Check sender balance
  const senderWallets = await getUserWallet(me.id);
  const wallet = senderWallets.find(w => w.symbol === asset);
  if (!wallet || wallet.available < amount) {
    return NextResponse.json({ error: "Insufficient balance" }, { status: 400 });
  }

  // Execute transfer
  try {
    const transferId = await executeInternalTransfer({
      senderId: me.id,
      recipientId: recipient.id,
      asset,
      amount,
    });

    // Fire-and-forget notification to recipient
    sendTransferReceivedEmail(recipient.email, recipient.fullName, amount, asset, me.fullName).catch(() => {});

    return NextResponse.json({ ok: true, transferId });
  } catch (err: any) {
    if (err?.message === "INSUFFICIENT_BALANCE") {
      return NextResponse.json({ error: "Insufficient balance" }, { status: 400 });
    }
    console.error("[transfer] Error:", err);
    return NextResponse.json({ error: "Transfer failed. Please try again." }, { status: 500 });
  }
}
