import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, getKyc, upsertKyc, updateUser } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth-utils";
import { sendKycSubmittedEmail } from "@/lib/email";

/** Extract the storage path from a Supabase signed URL, or return the value unchanged if it is already a plain path. */
function extractPath(urlOrPath: string | null): string | null {
  if (!urlOrPath) return null;
  if (!urlOrPath.startsWith("http")) return urlOrPath;
  try {
    const pathname = new URL(urlOrPath).pathname;
    const match = pathname.match(/^\/storage\/v1\/object\/sign\/[^/]+\/(.+)$/);
    return match ? decodeURIComponent(match[1]) : urlOrPath;
  } catch { return urlOrPath; }
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const kyc = await getKyc(user.id);
  return NextResponse.json({ kyc, kycStatus: user.kycStatus });
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = await getSessionUser(token);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (user.kycStatus === "approved") {
    return NextResponse.json({ error: "KYC already approved" }, { status: 400 });
  }

  const body = await request.json();

  if (!body.selfieUrl || !body.docFrontUrl || !body.addressDocUrl) {
    return NextResponse.json({ error: "Some documents failed to upload. Please try again." }, { status: 400 });
  }

  await upsertKyc({
    userId: user.id,
    step: body.step ?? 5,
    fullName: body.fullName ?? user.fullName,
    dob: body.dob ?? "",
    address: body.address ?? "",
    idType: body.idType ?? "",
    idNumber: body.idNumber ?? "",
    nationality: body.nationality ?? user.country,
    selfieUrl:    extractPath(body.selfieUrl    ?? null),
    docFrontUrl:  extractPath(body.docFrontUrl  ?? null),
    docBackUrl:   extractPath(body.docBackUrl   ?? null),
    addressDocUrl:extractPath(body.addressDocUrl ?? null),
    status: "under_review",
  });

  await updateUser(user.id, { kycStatus: "under_review" });

  sendKycSubmittedEmail(user.email, user.fullName).catch(() => {});

  return NextResponse.json({ success: true, kycStatus: "under_review" });
}
