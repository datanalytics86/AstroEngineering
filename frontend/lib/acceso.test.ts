/** Sitio privado: quién entra, a qué rutas y qué cabeceras de seguridad salen. */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ownerAccessConfigured, safeNext, siteIsLocked, verifyOwnerKey } from "@/lib/auth/owner";
import { createOwnerSession, isOwnerSession, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth/session";
import { signPayload } from "@/lib/auth/sign";
import { middleware } from "@/middleware";

const CLAVE = "a".repeat(40);

function llaves(owner: string | undefined, secret: string | undefined, vercel = "") {
  vi.stubEnv("OWNER_ACCESS_KEY", owner ?? "");
  vi.stubEnv("SESSION_SECRET", secret ?? "");
  vi.stubEnv("VERCEL_ENV", vercel);
}
const pedir = (path: string, cookie?: string) =>
  middleware(new NextRequest(`http://localhost:3000${path}`, cookie ? { headers: { cookie: `${SESSION_COOKIE}=${cookie}` } } : {}));

beforeEach(() => llaves(CLAVE, "s".repeat(40)));
afterEach(() => vi.unstubAllEnvs());

describe("clave", () => {
  it("queda apagada si falta una clave o es corta", async () => {
    for (const [o, s] of [[undefined, "s".repeat(40)], [CLAVE, undefined], ["corta", "s".repeat(40)], [CLAVE, "corta"]] as const) {
      llaves(o, s);
      expect(ownerAccessConfigured()).toBe(false);
      expect(await verifyOwnerKey(o ?? "")).toBe(false);
    }
  });
  it("acepta solo la clave exacta", async () => {
    expect(await verifyOwnerKey(CLAVE)).toBe(true);
    for (const x of [`${CLAVE}x`, CLAVE.slice(1), "", null, undefined]) expect(await verifyOwnerKey(x)).toBe(false);
  });
});

describe("sesión", () => {
  it("vale 30 días y después vence", async () => {
    const now = Date.UTC(2027, 0, 1);
    const raw = await createOwnerSession(now);
    expect(await isOwnerSession(raw, now)).toBe(true);
    expect(await isOwnerSession(raw, now + (SESSION_DAYS * 24 - 1) * 3_600_000)).toBe(true);
    expect(await isOwnerSession(raw, now + (SESSION_DAYS * 24 + 1) * 3_600_000)).toBe(false);
  });
  it("rechaza sesiones alteradas, ajenas o firmadas con otro secreto", async () => {
    const raw = await createOwnerSession();
    const [payload, sig] = raw.split(".");
    const otra = btoa(JSON.stringify({ owner: true, exp: 9_999_999_999 })).replace(/=+$/, "");
    for (const x of [`${otra}.${sig}`, `${payload}.`, payload, `${raw}.x`, "", "%%%.%%%", null]) expect(await isOwnerSession(x)).toBe(false);
    expect(await isOwnerSession(await signPayload({ owner: false, exp: 9_999_999_999 }))).toBe(false);
    expect(await isOwnerSession(await signPayload({ owner: true }))).toBe(false);
    vi.stubEnv("SESSION_SECRET", "z".repeat(40));
    expect(await isOwnerSession(raw)).toBe(false);
  });
});

describe("puerta del sitio", () => {
  it("con claves, sin sesión: las páginas van a /acceso y las rutas de cálculo responden 401", async () => {
    const page = await pedir("/semestre/abc?x=1");
    expect(page.status).toBe(307);
    const to = new URL(page.headers.get("location")!);
    expect([to.pathname, to.searchParams.get("next")]).toEqual(["/acceso", "/semestre/abc"]);
    expect(new URL((await pedir("/en/nueva")).headers.get("location")!).pathname).toBe("/en/acceso");
    for (const api of ["/api/chart", "/api/transits", "/api/council", "/api/places", "/api/solar-return"]) expect((await pedir(api)).status, api).toBe(401);
  });
  it("deja abiertas solo la entrada y la salud", async () => {
    for (const p of ["/acceso", "/en/acceso", "/api/auth/owner", "/api/health"]) expect((await pedir(p)).status, p).toBe(200);
  });
  it("con sesión, deja pasar", async () => {
    const s = await createOwnerSession();
    for (const p of ["/", "/semestre/abc", "/api/chart"]) expect((await pedir(p, s)).status, p).toBe(200);
  });
  it("sin claves queda abierto en local y cerrado en producción", async () => {
    llaves(undefined, undefined);
    expect(siteIsLocked()).toBe(false);
    expect((await pedir("/nueva")).status).toBe(200);
    llaves(undefined, undefined, "production");
    expect(siteIsLocked()).toBe(true);
    expect((await pedir("/nueva")).status).toBe(307);
    expect((await pedir("/api/chart", "x.y")).status).toBe(401);
  });
  it("después de entrar solo vuelve a rutas propias", () => {
    expect(safeNext("/semestre/abc")).toBe("/semestre/abc");
    for (const x of ["//malo.com", "https://malo.com", "/\\malo.com", "/api/chart", "/acceso", "/ x", "", null]) expect(safeNext(x)).toBe("/");
  });
});

describe("política de contenido", () => {
  it("sale en la respuesta con el mismo número único que usa la página", async () => {
    const res = await pedir("/acceso");
    const csp = res.headers.get("content-security-policy")!;
    const nonce = res.headers.get("x-middleware-request-x-nonce")!;
    expect(nonce.length).toBeGreaterThan(20);
    expect(csp).toContain(`'nonce-${nonce}'`);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("upgrade-insecure-requests");
    expect(csp).not.toMatch(/stripe|posthog/);
    llaves(CLAVE, "s".repeat(40), "production");
    expect((await pedir("/acceso")).headers.get("content-security-policy")).toContain("upgrade-insecure-requests");
  });
});
