import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "./locales/en";
import { es } from "./locales/es";

async function load(name: string, email: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_LEGAL_NAME", name);
  vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", email);
  return import("./legal");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("identidad legal", () => {
  it("completa todos los marcadores con nombre y correo", async () => {
    const { fillLegal, legalIdentityReady } = await load(" Titular $& Prueba ", "hola@example.test");
    expect(legalIdentityReady).toBe(true);
    expect(fillLegal(es["contact.p2"])).toBe("Responsable: Titular $& Prueba.");
    for (const text of [...Object.values(es), ...Object.values(en)]) {
      expect(fillLegal(text)).not.toContain("{{");
    }
  });

  it("no inventa datos si falta uno", async () => {
    const { fillLegal, legalIdentityReady } = await load("Titular", "");
    expect(legalIdentityReady).toBe(false);
    expect(fillLegal(es["contact.p1"])).toContain("{{SUPPORT_EMAIL}}");
  });
});
