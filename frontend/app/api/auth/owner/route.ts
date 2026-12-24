import { NextRequest, NextResponse } from "next/server";
import { ownerAccessConfigured, verifyOwnerKey } from "@/lib/auth/owner";
import { encodeSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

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

  if (typeof key !== "string" || !verifyOwnerKey(key)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(
    SESSION_COOKIE,
    encodeSession({
      customerId: "owner",
      email: "owner@local",
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    }),
    sessionCookieOptions(),
  );
  return res;
}
