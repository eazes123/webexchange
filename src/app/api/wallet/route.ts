import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, getUserWallet, createWithdrawalRequest,
  getUserWithdrawalRequests, getSetting, getActiveWhitelistEntry,
} from "@/lib/db";
import { toDecimal } from "@/lib/money";
import { SESSION_COOKIE, ASSETS, WITHDRAWAL_FEES_CONFIG } from "@/lib/auth-utils";
import { totpVerify } from "@/lib/totp";
import { verifyOtpDb, checkRateLimitDb, recordRateLimitDb, clearRateLimitDb } from "@/lib/db-otp";

const MAX_TOTP_ATTEMPTS = 5;
const TOTP_LOCKOUT_MS   = 15 * 60 * 1000;

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [wallets, withdrawals, withdrawalsEnabled, trc20Fee, bscFee, transferMin, transferMax, whitelistEnforced] = await Promise.all([
    getUserWallet(user.id),
    getUserWithdrawalRequests(user.id),
    getSetting("withdrawals_enabled").then(v => v !== "false"),
    getSetting("withdrawal_fee_trc20"),
    getSetting("withdrawal_fee_bsc"),
    getSetting("transfer_min"),
    getSetting("transfer_max"),
    getSetting("whitelist_enforcement").then(v => v !== "false"),
  ]);

  return NextResponse.json({
    wallets,
    depositAddress: user.depositAddress,
    withdrawals,
    withdrawalsEnabled,
    whitelistEnforced,
    withdrawalFees: {
      trc20: parseFloat(trc20Fee ?? "1"),
      bsc:   parseFloat(bscFee   ?? "1"),
    },
    transferLimits: {
      min: parseFloat(transferMin ?? "1"),
      max: parseFloat(transferMax ?? "50000"),
    },
  });
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { action, asset, amount, address, network: wdNetwork, otp } = await request.json();

  if (!ASSETS.includes(asset)) {
    return NextResponse.json({ error: "Invalid asset" }, { status: 400 });
  }

  if (action === "withdraw") {
    // 2FA verification
    if (!otp || !/^\d{6}$/.test(String(otp))) {
      return NextResponse.json({ error: "Enter a valid 6-digit verification code" }, { status: 400 });
    }
    if (user.totpEnabled && user.totpSecret) {
      const totpRateKey   = `totp:${user.id}`;
      const totpRateCheck = await checkRateLimitDb(totpRateKey, MAX_TOTP_ATTEMPTS, TOTP_LOCKOUT_MS);
      if (!totpRateCheck.allowed) {
        return NextResponse.json(
          { error: "Too many failed attempts. Please try again later." },
          { status: 429, headers: { "Retry-After": String(totpRateCheck.retryAfter) } }
        );
      }
      if (!totpVerify(user.totpSecret, String(otp))) {
        await recordRateLimitDb(totpRateKey, TOTP_LOCKOUT_MS);
        return NextResponse.json({ error: "Invalid authenticator code" }, { status: 400 });
      }
      await clearRateLimitDb(totpRateKey);
    } else {
      const result = await verifyOtpDb(`withdraw:${user.id}`, String(otp));
      if (result === "expired") return NextResponse.json({ error: "OTP expired. Request a new code." }, { status: 400 });
      if (result === "locked")  return NextResponse.json({ error: "Too many failed attempts. Request a new withdrawal code." }, { status: 429 });
      if (result === "invalid") return NextResponse.json({ error: "Invalid OTP. Please check and try again." }, { status: 400 });
    }
    const withdrawalsEnabled = (await getSetting("withdrawals_enabled")) !== "false";
    if (!withdrawalsEnabled) {
      return NextResponse.json({ error: "Withdrawals are temporarily paused by admin" }, { status: 400 });
    }

    let amtDecimal;
    try { amtDecimal = toDecimal(amount); } catch { return NextResponse.json({ error: "Invalid amount" }, { status: 400 }); }
    if (amtDecimal.lte(0)) return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    const amt = amtDecimal.toNumber();

    // For USDT, read admin-configured fee based on network; fall back to WITHDRAWAL_FEES_CONFIG for others
    let feeConfig: { fee: number; min: number };
    if (asset === "USDT") {
      const isBsc = wdNetwork === "BSC";
      const feeSetting = await getSetting(isBsc ? "withdrawal_fee_bsc" : "withdrawal_fee_trc20");
      feeConfig = { fee: parseFloat(feeSetting ?? "1"), min: 10 };

      // Validate address format
      const addr = address?.trim() ?? "";
      if (isBsc && !(addr.startsWith("0x") && addr.length === 42)) {
        return NextResponse.json({ error: "Invalid BSC address (must start with 0x, 42 chars)" }, { status: 400 });
      }
      if (!isBsc && !(addr.startsWith("T") && addr.length === 34)) {
        return NextResponse.json({ error: "Invalid TRC20 address (must start with T, 34 chars)" }, { status: 400 });
      }
    } else {
      feeConfig = WITHDRAWAL_FEES_CONFIG[asset] ?? { fee: 1, min: 10 };
    }

    if (amt < feeConfig.min) {
      return NextResponse.json({ error: `Minimum withdrawal: ${feeConfig.min} ${asset}` }, { status: 400 });
    }

    if (!address || address.trim().length < 10) {
      return NextResponse.json({ error: "Invalid destination address" }, { status: 400 });
    }

    // Whitelist enforcement: if enabled, destination must be an active whitelisted address
    const whitelistEnforced = (await getSetting("whitelist_enforcement")) !== "false";
    if (whitelistEnforced) {
      const networkKey = wdNetwork === "BSC" ? "BSC" : "TRC20";
      const whitelisted = await getActiveWhitelistEntry(user.id, networkKey, address.trim());
      if (!whitelisted) {
        return NextResponse.json(
          { error: "Destination address is not in your active whitelist. Add and activate it first." },
          { status: 403 },
        );
      }
    }

    const wallets = await getUserWallet(user.id);
    const wallet  = wallets.find((w) => w.symbol === asset);
    if (!wallet || wallet.available < amt) {
      return NextResponse.json({ error: "Insufficient balance" }, { status: 400 });
    }

    try {
      await createWithdrawalRequest({
        userId: user.id, asset, amount: amt,
        fee: feeConfig.fee, destinationAddress: address.trim(),
        network: wdNetwork,
      });
    } catch (e: any) {
      if (e?.message?.includes("INSUFFICIENT")) {
        return NextResponse.json({ error: "Insufficient balance" }, { status: 400 });
      }
      throw e;
    }

    return NextResponse.json({ success: true, message: "Withdrawal request submitted. Pending admin approval (24-48h)." });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
