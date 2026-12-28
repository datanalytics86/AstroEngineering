import { NextRequest, NextResponse } from "next/server";
import { ownerAccessConfigured, verifyOwnerKey } from "@/lib/auth/owner";
import { createOwnerSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!ownerAccessConfigured()) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  let key: unknown;
  try {
    const body = (await req.json()) as { key?: unknown };
    key = body?.key;
  } catch {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (typeof key !== "string" || !(await verifyOwnerKey(key))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await createOwnerSession(), sessionCookieOptions());
  return res;
}
