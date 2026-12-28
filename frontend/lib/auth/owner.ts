/**
 * Sitio de una sola persona. Con las dos claves puestas, todo pide entrar por /acceso.
 * Sin claves queda abierto (uso local), salvo en producción, donde queda cerrado.
 */

const MIN_KEY_LENGTH = 32;

function hasMinLength(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length >= MIN_KEY_LENGTH;
}

export function ownerAccessConfigured(): boolean {
  return hasMinLength(process.env.OWNER_ACCESS_KEY) && hasMinLength(process.env.SESSION_SECRET);
}

/** ¿Hay que pedir la clave? En producción, siempre: si faltan las claves nadie entra. */
export function siteIsLocked(): boolean {
  return ownerAccessConfigured() || process.env.VERCEL_ENV === "production";
}

async function sha256(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

export async function verifyOwnerKey(input: string | null | undefined): Promise<boolean> {
  if (!ownerAccessConfigured()) return false;
  if (typeof input !== "string" || input.length === 0) return false;
  const [a, b] = await Promise.all([
    sha256(input.trim()),
    sha256((process.env.OWNER_ACCESS_KEY as string).trim()),
  ]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

const OPEN_PATHS = new Set(["/acceso", "/api/auth/owner", "/api/health", "/robots.txt"]);

export function isOpenPath(pathname: string): boolean {
  return OPEN_PATHS.has(pathname);
}

/** Destino después de entrar: solo rutas internas del sitio. */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || /[\\\s]/.test(raw)) return "/";
  if (raw.startsWith("/api/") || raw.startsWith("/acceso")) return "/";
  return raw;
}
