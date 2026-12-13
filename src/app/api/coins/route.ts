import { NextResponse } from "next/server";
import { getPlatformCoins } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const coins = await getPlatformCoins();
  return NextResponse.json(coins);
}
