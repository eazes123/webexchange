import { NextRequest, NextResponse } from "next/server";
import {
  findUserByEmail, createUser, createInitialWallets, countUsers, generateUniqueUid,
  recordReferralSignup, ensureUserMarketer,
} from "@/lib/db";
import { hashPassword, ASSETS } from "@/lib/auth-utils";
import { deriveAddress } from "@/lib/tron";
import { deriveEvmAddress } from "@/lib/bsc";
import { sendWelcomeEmail, sendOtpEmail } from "@/lib/email";
import { createOtpDb } from "@/lib/db-otp";
import { checkRateLimitDb, recordRateLimitDb } from "@/lib/db-otp";

const REG_MAX       = 5;
const REG_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { fullName, email, phone, country, password, refCode } = body;

  if (!fullName || !email || !phone || !country || !password) {
    return NextResponse.json({ error: "All fields required" }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  }

  const normalizedEmail = email.toLowerCase().trim();

  const rateKey   = `register:${normalizedEmail}`;
  const rateCheck = await checkRateLimitDb(rateKey, REG_MAX, REG_WINDOW_MS);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfter) } }
    );
  }
  await recordRateLimitDb(rateKey, REG_WINDOW_MS);
  const existing = await findUserByEmail(normalizedEmail);

  if (existing) {
    if (existing.emailVerified) {
      return NextResponse.json(
        { error: "Email already registered. Please login." },
        { status: 400 }
      );
    }
    // Existing but unverified — resend OTP so they can complete verification
    const otpCode = await createOtpDb(normalizedEmail);
    try {
      await sendOtpEmail(normalizedEmail, otpCode, "verify");
    } catch {
      return NextResponse.json({ error: "Could not send verification email. Check server logs." }, { status: 500 });
    }
    return NextResponse.json({ needsVerification: true });
  }

  const count = await countUsers();
  const queuePosition = count + 1;
  // Use a cryptographically random 31-bit index to eliminate the sequential-registration
  // race (two concurrent requests reading the same maxIdx would derive the same address).
  const _randBuf = new Uint32Array(1);
  crypto.getRandomValues(_randBuf);
  const addressIndex = _randBuf[0] >>> 1; // 31-bit positive int — safe for BIP32 unhardened path

  const tronMnemonic = process.env.TRON_MASTER_MNEMONIC!;
  const bscMnemonic  = process.env.BSC_MASTER_MNEMONIC ?? tronMnemonic;
  let depositAddress: string | null = null;
  let bscDepositAddress: string | null = null;
  try { depositAddress = deriveAddress(tronMnemonic, addressIndex); } catch {}
  try { bscDepositAddress = deriveEvmAddress(bscMnemonic, addressIndex); } catch {}

  const userPayload = {
    fullName,
    email: normalizedEmail,
    phone,
    country,
    passwordHash: hashPassword(password),
    queuePosition,
    kycStatus: "none" as const,
    loanStatus: "none" as const,
    loanAmount: 50_000,
    activationFeePaid: false,
    activationFeeRefundRequested: false,
    loanWithdrawnToExternal: false,
    depositAddress,
    addressIndex,
    bscDepositAddress,
    bscWalletIndex: addressIndex,
    stakeAmount: 0,
    stakeStatus: "none" as const,
    stakedAt: null,
    rewardDistributed: false,
    totpEnabled: false,
    totpSecret: null,
    emailVerified: false,
  };

  // generateUniqueUid does a pre-check; the DB unique index is the true guard.
  // Retry up to 3 times in case a concurrent registration took the same UID.
  let user: Awaited<ReturnType<typeof createUser>> | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const uid = await generateUniqueUid();
    try {
      user = await createUser({ uid, ...userPayload });
      break;
    } catch (e: any) {
      const isUidConflict = String(e?.message ?? "").toLowerCase().includes("unique")
        || String(e?.code ?? "") === "23505";
      if (attempt < 2 && isUidConflict) continue;
      throw e;
    }
  }
  if (!user) return NextResponse.json({ error: "Registration failed. Please try again." }, { status: 500 });

  await createInitialWallets(user.id, ASSETS);
  ensureUserMarketer(user.id).catch(() => {});

  if (refCode) {
    recordReferralSignup(user.id, refCode).catch(() => {});
  }

  sendWelcomeEmail(user.email, user.fullName).catch(() => {});
  const otpCode = await createOtpDb(user.email);
  try {
    await sendOtpEmail(user.email, otpCode, "verify");
  } catch {
    return NextResponse.json({ error: "Could not send verification email. Check server logs." }, { status: 500 });
  }

  // Session is NOT created here — only after email OTP is verified
  return NextResponse.json({ needsVerification: true });
}
