import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, convertCoins, getCoinConversionPairs, getPlatformCoins } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [pairs, coins] = await Promise.all([
    getCoinConversionPairs(true),
    getPlatformCoins(),
  ]);

  return NextResponse.json({ pairs, coins });
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.kycStatus !== "approved") {
    return NextResponse.json({ error: "KYC must be approved to convert coins" }, { status: 400 });
  }

  const { fromCoin, toCoin, fromAmount } = await req.json();
  if (!fromCoin || !toCoin || !fromAmount) {
    return NextResponse.json({ error: "fromCoin, toCoin, fromAmount required" }, { status: 400 });
  }
  const amount = Number(fromAmount);
  if (isNaN(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }

  try {
    const result = await convertCoins({
      userId: user.id,
      fromCoin: String(fromCoin).toUpperCase(),
      toCoin:   String(toCoin).toUpperCase(),
      fromAmount: amount,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Conversion failed" }, { status: 400 });
  }
}
