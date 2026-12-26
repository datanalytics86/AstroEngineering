/**
 * Acceso privado del dueño mediante clave en servidor (SPEC-004 §4.3 / §5.6).
 */
import { createHash, timingSafeEqual } from "node:crypto";

const MIN_KEY_LENGTH = 32;

function hasMinLength(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length >= MIN_KEY_LENGTH;
}

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function ownerAccessConfigured(): boolean {
  return (
    hasMinLength(process.env.OWNER_ACCESS_KEY) &&
    hasMinLength(process.env.SESSION_SECRET)
  );
}

export function verifyOwnerKey(input: string | null | undefined): boolean {
  if (!ownerAccessConfigured()) return false;
  if (typeof input !== "string" || input.length === 0) return false;
  const expected = process.env.OWNER_ACCESS_KEY as string;
  return timingSafeEqual(sha256(input.trim()), sha256(expected.trim()));
}

export function isOwnerSession(
  session: { customerId?: string | null } | null | undefined,
): boolean {
  if (!ownerAccessConfigured()) return false;
  return session?.customerId === "owner";
}
