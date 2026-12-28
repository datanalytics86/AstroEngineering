import { signPayload, verifySigned } from "@/lib/auth/sign";

export const SESSION_COOKIE = "ae_session";
export const SESSION_DAYS = 30;

interface SessionPayload {
  owner: true;
  exp: number;
}

export function createOwnerSession(now = Date.now()): Promise<string> {
  const exp = Math.floor(now / 1000) + SESSION_DAYS * 24 * 60 * 60;
  return signPayload({ owner: true, exp } satisfies SessionPayload);
}

export async function isOwnerSession(raw: string | undefined | null, now = Date.now()): Promise<boolean> {
  const s = await verifySigned<SessionPayload>(raw);
  return s?.owner === true && typeof s.exp === "number" && s.exp * 1000 > now;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}
