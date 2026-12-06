import { NextRequest, NextResponse } from "next/server";
import { getAllTransactions } from "@/lib/db";
import { requireAdminSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminSession(request);
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(request.url);
  const limit  = Math.min(Number(searchParams.get("limit")  ?? 500), 1000);
  const offset = Math.max(Number(searchParams.get("offset") ?? 0), 0);
  const transactions = await getAllTransactions(limit, offset);
  return NextResponse.json({ transactions, limit, offset });
}
