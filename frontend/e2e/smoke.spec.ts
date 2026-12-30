import { expect, test } from "@playwright/test";

// Las pruebas no deben depender del servidor real ni cargarlo.
test.beforeEach(({ page }) => page.route("**/api/health", (route) => route.fulfill({ json: { status: "ok" } })));

test("home renders", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.ok()).toBeTruthy();
  await expect(page.locator("body")).toBeVisible();
});

test("legal pages render with placeholders, not invented identity", async ({ page }) => {
  for (const path of ["/privacidad", "/terminos", "/contacto"]) {
    const res = await page.goto(path);
    expect(res?.ok(), path).toBeTruthy();
    const text = await page.locator("body").innerText();
    expect(text).toContain("{{LEGAL_NAME}}");
    expect(text.toLowerCase()).not.toContain("nicolás andrade spa");
  }
});

test("no queda nada del producto de pago", async ({ page }) => {
  for (const path of ["/pro", "/regalo", "/reembolsos", "/api/pro/entitlements", "/api/billing/status"]) {
    expect((await page.request.get(path)).status(), path).toBe(404);
  }
  for (const path of ["/", "/nueva", "/mis-mapas", "/privacidad"]) {
    await page.goto(path);
    expect(await page.locator("body").innerText(), path).not.toMatch(/gratis|pago único|\bPro\b|suscripci/i);
  }
});

test("la política de contenido llega al navegador y no rompe ninguna página", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of ["/", "/en", "/nueva", "/en/nueva", "/mis-mapas", "/acceso", "/glosario", "/privacidad"]) {
    const res = await page.goto(path, { waitUntil: "networkidle" });
    expect(res?.headers()["content-security-policy"], path).toContain("frame-ancestors 'none'");
  }
  expect(errors).toEqual([]);
});

test("source code link is in the footer", async ({ page }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: /c[oó]digo fuente|source code/i });
  await expect(link).toHaveAttribute("href", /github.com\/datanalytics86\/AstroEngineering/);
});

test("/en sets html lang and hreflang", async ({ page }) => {
  const res = await page.goto("/en");
  expect(res?.ok()).toBeTruthy();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const hrefEn = page.locator('link[rel="alternate"][hreflang="en"]');
  await expect(hrefEn.first()).toHaveCount(1);
});

test("SEO guide and share card pages render", async ({ page }) => {
  for (const path of ["/guia", "/guia/mercurio-retrogrado-2027", "/s/areas"]) {
    const res = await page.goto(path);
    expect(res?.ok(), path).toBeTruthy();
    await expect(page.locator("h1")).toBeVisible();
  }
});
