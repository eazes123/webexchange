import { NextResponse } from "next/server";
import { getPlatformCoins } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const coins = await getPlatformCoins();
    return NextResponse.json(coins);
  } catch {
    return NextResponse.json([], { status: 200 }); // fail open — UI falls back to defaults
  }
}
