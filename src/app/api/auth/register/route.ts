import { NextRequest, NextResponse } from "next/server";
import {
  findUserByEmail, createUser, createInitialWallets, countUsers, generateUniqueUid,
  recordReferralSignup, ensureUserMarketer,
} from "@/lib/db";
import { hashPassword, ASSETS } from "@/lib/auth-utils";
import { deriveAddress } from "@/lib/tron";
import { deriveEvmAddress } from "@/lib/bsc";
import { sendWelcomeEmail, sendOtpEmail } from "@/lib/email";
import { createOtp } from "@/lib/otp-store";

declare global { var __registerRateMap: Map<string, { count: number; resetAt: number }> | undefined; }
function regMap() {
  if (!globalThis.__registerRateMap) globalThis.__registerRateMap = new Map();
  return globalThis.__registerRateMap;
}
const REG_MAX = 5;
const REG_WINDOW_MS = 60 * 60 * 1000; // 1 hour

function checkRegRate(email: string): { allowed: boolean; retryAfter?: number } {
  const key = email.toLowerCase().trim();
  const now = Date.now();
  const entry = regMap().get(key);
  if (!entry || now > entry.resetAt) return { allowed: true };
  if (entry.count >= REG_MAX) return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  return { allowed: true };
}

function recordRegAttempt(email: string) {
  const key = email.toLowerCase().trim();
  const now = Date.now();
  const entry = regMap().get(key);
  if (!entry || now > entry.resetAt) {
    regMap().set(key, { count: 1, resetAt: now + REG_WINDOW_MS });
  } else {
    entry.count++;
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { fullName, email, phone, country, password, refCode } = body;

  if (!fullName || !email || !phone || !country || !password) {
    return NextResponse.json({ error: "All fields required" }, { status: 400 });
  }

  const normalizedEmail = email.toLowerCase().trim();

  const rateCheck = checkRegRate(normalizedEmail);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfter) } }
    );
  }
  recordRegAttempt(normalizedEmail);
  const existing = await findUserByEmail(normalizedEmail);

  if (existing) {
    if (existing.emailVerified) {
      return NextResponse.json(
        { error: "Email already registered. Please login." },
        { status: 400 }
      );
    }
    // Existing but unverified — resend OTP so they can complete verification
    const otpCode = createOtp(normalizedEmail);
    try {
      await sendOtpEmail(normalizedEmail, otpCode, "verify");
    } catch {
      return NextResponse.json({ error: "Could not send verification email. Check server logs." }, { status: 500 });
    }
    return NextResponse.json({ needsVerification: true });
  }

  const count = await countUsers();
  const queuePosition  = count + 1;
  const addressIndex   = count;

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
  const otpCode = createOtp(user.email);
  try {
    await sendOtpEmail(user.email, otpCode, "verify");
  } catch {
    return NextResponse.json({ error: "Could not send verification email. Check server logs." }, { status: 500 });
  }

  // Session is NOT created here — only after email OTP is verified
  return NextResponse.json({ needsVerification: true });
}
