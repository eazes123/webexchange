import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUser, getAllMarketers, promoteUserToMarketer, revokeMarketer, getUserById,
} from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export const dynamic = "force-dynamic";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL!;

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user || user.email !== ADMIN_EMAIL) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const marketers = await getAllMarketers();
  return NextResponse.json({ marketers });
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user  = await getSessionUser(token);
  if (!user || user.email !== ADMIN_EMAIL) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { userId, action } = await req.json();
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const target = await getUserById(userId);
  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (action === "promote") {
    const marketer = await promoteUserToMarketer(userId);
    return NextResponse.json({ success: true, marketer });
  }
  if (action === "revoke") {
    await revokeMarketer(userId);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
