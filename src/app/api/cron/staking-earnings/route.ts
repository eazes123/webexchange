import { NextRequest, NextResponse } from "next/server";
import { creditDailyStakingEarnings } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await creditDailyStakingEarnings();
    return NextResponse.json({
      success: true,
      date: new Date().toISOString().split("T")[0],
      ...result,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Cron failed" }, { status: 500 });
  }
}
