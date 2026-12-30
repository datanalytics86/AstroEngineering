import { expect, test } from "@playwright/test";

const ID = "hechos_ficticio";
const planet = (name: string, longitude: number) => ({ name, longitude, sign: "Aries", degree_in_sign: 1, house: 1, retrograde: false });

test.beforeEach(({ page }) => page.route("**/api/health", (r) => r.fulfill({ json: { status: "ok" } })));

test("anota hechos, los compara sin enviarlos y los respalda", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  let sent = "";
  await page.route("**/api/history", async (r) => {
    sent = r.request().postData() ?? "";
    const { start_date, end_date } = JSON.parse(sent) as { start_date: string; end_date: string };
    const n = Math.round((Date.parse(end_date) - Date.parse(start_date)) / 864e5) + 1;
    const load = Array.from({ length: n }, (_, i) => 10 + 9 * Math.sin(i / 12));
    const series = { load, percentile: load.map((l) => (l > 15 ? 96 : 30)) };
    await r.fulfill({ json: { start_date, methods: { actual: series, personal: series } } });
  });
  await page.addInitScript(
    ({ id, chart, birth }) => {
      localStorage.setItem(`astro_chart_${id}`, JSON.stringify(chart));
      localStorage.setItem(`astro_birth_${id}`, JSON.stringify(birth));
    },
    {
      id: ID,
      chart: { name: "Ficticia", birth_date: "1990-01-01", birth_time: "12:00", planets: [planet("Sol", 10)], houses: [], aspects: [], ascendant: { longitude: 20, sign: "Aries" }, midheaven: { longitude: 290, sign: "Capricornio" } },
      birth: { name: "Ficticia", birth_date: "1990-01-01", birth_time: "12:00", latitude: 0, longitude: 0, timezone_offset: 0 },
    },
  );
  await page.goto(`/hechos/${ID}`);
  await expect(page.getByRole("button", { name: "Comparar ahora" })).toBeDisabled();

  await page.getByLabel("Fecha", { exact: true }).fill("2020-02-10");
  await page.getByLabel("Qué pasó").fill("Mudanza secreta");
  await page.getByRole("button", { name: "Agregar", exact: true }).click();
  await expect(page.getByText("Hechos agregados: 1.")).toBeVisible();

  await page.getByText("Pegar varios de una vez").click();
  await page.locator("textarea").fill("15-03-2021; trabajo; bueno; 3; ascenso\nsin fecha\n01-01-1980; antes de nacer");
  await page.getByRole("button", { name: "Agregar la lista" }).click();
  await expect(page.getByText("Hechos agregados: 1. Fuera de rango (antes de nacer o después de hoy): 1. Líneas sin fecha válida o sin texto: 2.")).toBeVisible();

  await page.getByRole("button", { name: "Comparar ahora" }).click();
  await expect(page.getByRole("cell", { name: /de 2$/ })).toHaveCount(2);
  expect(JSON.parse(sent)).toMatchObject({ start_date: "2020-01-01", end_date: "2021-12-31" });
  expect(sent).not.toMatch(/Mudanza|ascenso|2020-02-10|2021-03-15/);

  await page.reload();
  await expect(page.getByText("Anotados: 2")).toBeVisible();
  await page.getByRole("button", { name: "Eliminar: ascenso" }).click();
  await expect(page.getByText("Anotados: 1")).toBeVisible();

  await page.goto("/mis-mapas");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar respaldo" }).click()]);
  await page.evaluate((id) => localStorage.removeItem(`astro_facts_v1:${id}`), ID);
  await page.locator('input[type="file"]').setInputFiles(await file.path());
  await expect(page.getByText("Recuperado: 1. Ya estaba: 2.")).toBeVisible();
  await page.goto(`/hechos/${ID}`);
  await expect(page.getByText("Mudanza secreta")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("las fuentes se leen en los dos idiomas", async ({ page }) => {
  await page.goto("/fuentes");
  await expect(page.getByRole("heading", { level: 1, name: "Fuentes" })).toBeVisible();
  await expect(page.getByText("Ptolomeo, Tetrabiblos I.13")).toBeVisible();
  await page.goto("/en/fuentes");
  await expect(page.getByText("Ptolemy, Tetrabiblos I.13")).toBeVisible();
});
