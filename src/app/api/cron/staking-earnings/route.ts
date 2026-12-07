import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { creditDailyStakingEarnings } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function verifyCronSecret(authHeader: string | null): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || !authHeader) return false;
  const expected = `Bearer ${cronSecret}`;
  if (authHeader.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
  } catch { return false; }
}

export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request.headers.get("authorization"))) {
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
