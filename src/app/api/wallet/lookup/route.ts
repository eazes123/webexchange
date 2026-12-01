import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, findUserByUid } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const me    = await getSessionUser(token);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const uidParam = request.nextUrl.searchParams.get("uid");
  if (!uidParam || !/^\d{9}$/.test(uidParam)) {
    return NextResponse.json({ error: "Enter a valid 9-digit UID" }, { status: 400 });
  }

  const uid = parseInt(uidParam, 10);

  if (me.uid === uid) {
    return NextResponse.json({ error: "You cannot transfer to yourself" }, { status: 400 });
  }

  const recipient = await findUserByUid(uid);
  if (!recipient) {
    return NextResponse.json({ error: "No user found with this UID" }, { status: 404 });
  }

  return NextResponse.json({ uid: recipient.uid, name: recipient.fullName });
}
