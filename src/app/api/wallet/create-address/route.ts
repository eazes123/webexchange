import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, updateUser } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { deriveAddress } from "@/lib/tron";
import { deriveEvmAddress } from "@/lib/bsc";
import { checkRateLimitDb, recordRateLimitDb } from "@/lib/db-otp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Idempotent: if addresses already exist, return them
  if (user.depositAddress && user.bscDepositAddress) {
    return NextResponse.json({
      depositAddress:    user.depositAddress,
      bscDepositAddress: user.bscDepositAddress,
      alreadyExisted:    true,
    });
  }

  // Rate-limit: at most 3 attempts per hour per user
  const rateKey = `create-address:${user.id}`;
  const rateCheck = await checkRateLimitDb(rateKey, 3, 60 * 60 * 1000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfter) } },
    );
  }
  await recordRateLimitDb(rateKey, 60 * 60 * 1000);

  const tronMnemonic = process.env.TRON_MASTER_MNEMONIC;
  const bscMnemonic  = process.env.BSC_MASTER_MNEMONIC ?? tronMnemonic;
  if (!tronMnemonic) {
    return NextResponse.json({ error: "Wallet service unavailable" }, { status: 503 });
  }

  // Cryptographically random 31-bit index (same approach as registration)
  const _buf = new Uint32Array(1);
  crypto.getRandomValues(_buf);
  const addressIndex = _buf[0] >>> 1;

  let depositAddress:    string | null = null;
  let bscDepositAddress: string | null = null;
  try { depositAddress    = deriveAddress(tronMnemonic, addressIndex); }    catch {}
  try { bscDepositAddress = deriveEvmAddress(bscMnemonic!, addressIndex); } catch {}

  if (!depositAddress && !bscDepositAddress) {
    return NextResponse.json({ error: "Failed to generate wallet address" }, { status: 500 });
  }

  await updateUser(user.id, {
    ...(depositAddress    && { depositAddress,    addressIndex }),
    ...(bscDepositAddress && { bscDepositAddress, bscWalletIndex: addressIndex }),
  });

  return NextResponse.json({
    depositAddress,
    bscDepositAddress,
    alreadyExisted: false,
  });
}
