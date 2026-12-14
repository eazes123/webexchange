import { NextRequest, NextResponse } from "next/server";
import { getPlatformCoins, createPlatformCoin, updatePlatformCoin } from "@/lib/db";
import { requireAdminSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (auth instanceof NextResponse) return auth;

  const coins = await getPlatformCoins(true); // include inactive
  return NextResponse.json(coins);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { action } = body;

  if (action === "create") {
    const { symbol, name, imageUrl, priceUsdt, priceSource, coingeckoId, sortOrder, isWithdrawable } = body;
    if (!symbol || !name || priceUsdt === undefined) {
      return NextResponse.json({ error: "symbol, name, priceUsdt required" }, { status: 400 });
    }
    if (Number(priceUsdt) <= 0 || isNaN(Number(priceUsdt))) {
      return NextResponse.json({ error: "priceUsdt must be greater than 0" }, { status: 400 });
    }
    if (!["manual", "coingecko"].includes(priceSource ?? "manual")) {
      return NextResponse.json({ error: "priceSource must be manual or coingecko" }, { status: 400 });
    }
    if (imageUrl && !String(imageUrl).startsWith("https://")) {
      return NextResponse.json({ error: "imageUrl must start with https://" }, { status: 400 });
    }
    try {
      const coin = await createPlatformCoin({
        symbol: String(symbol).toUpperCase().trim(),
        name: String(name).trim(),
        imageUrl: imageUrl ?? "",
        priceUsdt: Number(priceUsdt),
        priceSource: (priceSource ?? "manual") as "manual" | "coingecko",
        coingeckoId: coingeckoId ?? null,
        sortOrder: Number(sortOrder ?? 0),
        isWithdrawable: Boolean(isWithdrawable ?? false),
      });
      return NextResponse.json({ success: true, coin });
    } catch (e: any) {
      return NextResponse.json({ error: e.message ?? "Failed to create coin" }, { status: 400 });
    }
  }

  if (action === "update") {
    const { id, ...fields } = body;
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    if (fields.priceUsdt !== undefined && (Number(fields.priceUsdt) <= 0 || isNaN(Number(fields.priceUsdt)))) {
      return NextResponse.json({ error: "priceUsdt must be greater than 0" }, { status: 400 });
    }
    if (fields.imageUrl && !String(fields.imageUrl).startsWith("https://")) {
      return NextResponse.json({ error: "imageUrl must start with https://" }, { status: 400 });
    }
    try {
      await updatePlatformCoin(id, {
        symbol:         fields.symbol         ? String(fields.symbol).toUpperCase().trim() : undefined,
        name:           fields.name           ? String(fields.name).trim()                 : undefined,
        imageUrl:       fields.imageUrl       !== undefined ? fields.imageUrl              : undefined,
        priceUsdt:      fields.priceUsdt      !== undefined ? Number(fields.priceUsdt)     : undefined,
        priceSource:    fields.priceSource,
        coingeckoId:    "coingeckoId" in fields ? (fields.coingeckoId ?? null)             : undefined,
        sortOrder:      fields.sortOrder      !== undefined ? Number(fields.sortOrder)     : undefined,
        isActive:       fields.isActive       !== undefined ? Boolean(fields.isActive)     : undefined,
        isWithdrawable: fields.isWithdrawable !== undefined ? Boolean(fields.isWithdrawable) : undefined,
      });
      return NextResponse.json({ success: true });
    } catch (e: any) {
      return NextResponse.json({ error: e.message ?? "Failed to update coin" }, { status: 400 });
    }
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
