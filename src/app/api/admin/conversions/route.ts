import { NextRequest, NextResponse } from "next/server";
import {
  getCoinConversionPairs, createConversionPair,
  updateConversionPair, deleteConversionPair,
} from "@/lib/db";
import { requireAdminSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (auth instanceof NextResponse) return auth;

  const pairs = await getCoinConversionPairs(false); // include inactive
  return NextResponse.json(pairs);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { action } = body;

  if (action === "create") {
    const { fromCoin, toCoin, feePercent } = body;
    if (!fromCoin || !toCoin) {
      return NextResponse.json({ error: "fromCoin and toCoin required" }, { status: 400 });
    }
    if (fromCoin === toCoin) {
      return NextResponse.json({ error: "fromCoin and toCoin must be different" }, { status: 400 });
    }
    try {
      const pair = await createConversionPair({
        fromCoin: String(fromCoin).toUpperCase(),
        toCoin:   String(toCoin).toUpperCase(),
        feePercent: Number(feePercent ?? 0),
      });
      return NextResponse.json({ success: true, pair });
    } catch (e: any) {
      return NextResponse.json({ error: e.message ?? "Failed to create pair" }, { status: 400 });
    }
  }

  if (action === "update") {
    const { id, feePercent, isActive } = body;
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    try {
      await updateConversionPair(id, {
        feePercent: feePercent !== undefined ? Number(feePercent) : undefined,
        isActive:   isActive   !== undefined ? Boolean(isActive)  : undefined,
      });
      return NextResponse.json({ success: true });
    } catch (e: any) {
      return NextResponse.json({ error: e.message ?? "Failed to update pair" }, { status: 400 });
    }
  }

  if (action === "delete") {
    const { id } = body;
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    await deleteConversionPair(id);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
