import { expect, test, type Page } from "@playwright/test";

const CHART_ID = "e2e_sintetica_01";

const SYNTHETIC_BIRTH = {
  name: "Carta Sintética",
  birth_date: "1995-05-10",
  birth_time: "10:30",
  latitude: -33.4489,
  longitude: -70.6693,
  timezone_offset: -4,
  tz_name: "America/Santiago",
  city: "Santiago, Chile",
  birth_time_known: true,
};

const SYNTHETIC_CHART = {
  name: "Carta Sintética",
  birth_date: "1995-05-10",
  birth_time: "10:30",
  latitude: -33.4489,
  longitude: -70.6693,
  timezone_offset: -4,
  tz_name: "America/Santiago",
  planets: [
    { name: "Sol", symbol: "☉", longitude: 49.5, sign: "Tauro", sign_symbol: "♉", degree_in_sign: 19.5, degree_display: "19°30'00\"", house: 11, retrograde: false, speed: 0.96 },
    { name: "Luna", symbol: "☽", longitude: 185.2, sign: "Libra", sign_symbol: "♎", degree_in_sign: 5.2, degree_display: "05°12'00\"", house: 4, retrograde: false, speed: 12.1 },
    { name: "Mercurio", symbol: "☿", longitude: 68.0, sign: "Géminis", sign_symbol: "♊", degree_in_sign: 8.0, degree_display: "08°00'00\"", house: 12, retrograde: false, speed: 1.4 },
    { name: "Venus", symbol: "♀", longitude: 24.3, sign: "Aries", sign_symbol: "♈", degree_in_sign: 24.3, degree_display: "24°18'00\"", house: 10, retrograde: false, speed: 1.2 },
    { name: "Marte", symbol: "♂", longitude: 141.7, sign: "Leo", sign_symbol: "♌", degree_in_sign: 21.7, degree_display: "21°42'00\"", house: 2, retrograde: false, speed: 0.5 },
    { name: "Júpiter", symbol: "♃", longitude: 253.1, sign: "Sagitario", sign_symbol: "♐", degree_in_sign: 13.1, degree_display: "13°06'00\"", house: 6, retrograde: true, speed: -0.1 },
    { name: "Saturno", symbol: "♄", longitude: 351.4, sign: "Piscis", sign_symbol: "♓", degree_in_sign: 21.4, degree_display: "21°24'00\"", house: 9, retrograde: false, speed: 0.08 },
    { name: "Urano", symbol: "♅", longitude: 300.2, sign: "Acuario", sign_symbol: "♒", degree_in_sign: 0.2, degree_display: "00°12'00\"", house: 7, retrograde: false, speed: 0.02 },
    { name: "Neptuno", symbol: "♆", longitude: 295.6, sign: "Capricornio", sign_symbol: "♑", degree_in_sign: 25.6, degree_display: "25°36'00\"", house: 7, retrograde: true, speed: -0.01 },
    { name: "Plutón", symbol: "♇", longitude: 239.4, sign: "Escorpio", sign_symbol: "♏", degree_in_sign: 29.4, degree_display: "29°24'00\"", house: 5, retrograde: true, speed: -0.02 },
  ],
  houses: Array.from({ length: 12 }, (_, i) => ({
    number: i + 1,
    cusp_longitude: (i * 30 + 95) % 360,
    sign: "Cáncer",
    degree_display: "05°00'00\"",
  })),
  ascendant: { longitude: 95.0, sign: "Cáncer", degree_display: "05°00'00\"" },
  midheaven: { longitude: 5.0, sign: "Aries", degree_display: "05°00'00\"" },
  aspects: [],
};

const MESES_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86_400_000);
}

function formatDayMonthEs(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES_ES[m - 1]}`;
}

function buildDailyLoad(
  startDate: string,
  bumps: { at: number; h: number; w: number }[],
  base = 20,
  n = 182,
) {
  return Array.from({ length: n }, (_, i) => {
    const load =
      base +
      bumps.reduce((s, b) => s + Math.max(0, b.h * (1 - Math.abs(i - b.at) / b.w)), 0);
    return {
      date: addDays(startDate, i),
      load: Number(load.toFixed(4)),
      percentile: Number(Math.min(99.5, load).toFixed(1)),
    };
  });
}

function buildEvent(
  startDate: string,
  tp: string,
  asp: string,
  np: string,
  dayOffset: number,
  score: number,
  span = 8,
) {
  const nature =
    asp === "Cuadratura" || asp === "Oposición"
      ? "tenso"
      : asp === "Trígono" || asp === "Sextil"
        ? "armonioso"
        : "neutro";
  const exactDay = addDays(startDate, dayOffset);
  return {
    transit_planet: tp,
    transit_longitude: 0,
    transit_sign: "Aries",
    natal_planet: np,
    natal_longitude: 0,
    aspect_name: asp,
    orb: 0,
    applying: true,
    exact_date: `${exactDay}T12:00:00Z`,
    exact_passes: [{ utc: `${exactDay}T12:00:00Z`, local_date: exactDay, retrograde: false }],
    enters_orb: addDays(startDate, Math.max(0, dayOffset - span)),
    leaves_orb: addDays(startDate, Math.min(181, dayOffset + span)),
    nature,
    importance: "alta",
    score,
  };
}

function buildRichTransitResponse(startDate: string) {
  const daily_load = buildDailyLoad(startDate, [
    { at: 15, h: 60, w: 9 },
    { at: 95, h: 72, w: 12 },
    { at: 145, h: 66, w: 12 },
  ]);
  const current_transits = [
    buildEvent(startDate, "Marte", "Cuadratura", "Sol", 15, 9.2, 5),
    buildEvent(startDate, "Júpiter", "Trígono", "Venus", 95, 8.8, 10),
    buildEvent(startDate, "Marte", "Oposición", "Júpiter", 145, 9.5, 6),
    buildEvent(startDate, "Saturno", "Trígono", "MC", 80, 11.0, 40),
  ];
  return {
    daily_load,
    current_transits,
    timeline: [],
    exact_aspects_calendar: [],
    retro_periods: [],
  };
}

async function seedChart(page: Page) {
  await page.route("**/api/health", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok" }),
    });
  });
  await page.addInitScript(
    ({ id, chart, birth }) => {
      localStorage.setItem(`astro_chart_${id}`, JSON.stringify(chart));
      localStorage.setItem(`astro_birth_${id}`, JSON.stringify(birth));
      localStorage.removeItem(`astro_residence_${id}`);
      localStorage.removeItem(`astro_semester_v1:${id}`);
    },
    { id: CHART_ID, chart: SYNTHETIC_CHART, birth: SYNTHETIC_BIRTH },
  );
}

async function mockCouncilRoute(page: Page) {
  await page.route("**/api/council", async (route) => {
    const body = route.request().postDataJSON() as { start_date: string; end_date: string };
    const pillar = {
      stem: "辛",
      branch: "丑",
      element: "metal",
      polarity: "yin",
      animal: "buey",
      hidden: ["己", "癸", "辛"],
      ten_god: "pian_cai",
    };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        bazi: {
          day_master: "辛",
          pillars: { year: pillar, month: pillar, day: { ...pillar, ten_god: null }, hour: pillar },
          alternatives: [],
          warnings: [],
          true_solar_time: "10:15",
          luck: null,
          months: [{ start: body.start_date, end: body.end_date, pillar, relations: [], tone: "parejo" }],
          years: [{ start: body.start_date, end: body.end_date, pillar, relations: [], tone: "parejo" }],
        },
        numerology: {
          school: "phillips",
          ruling_number: 3,
          digit_counts: { "1": 2, "5": 2, "9": 2 },
          arrows: [],
          first_peak_age: 33,
        },
      }),
    });
  });
}

test.describe("Pantalla /semestre/[id]", () => {
  test("Pro: titular, fechas, solicitud 182 días con residencia, cambio de residencia y contactos", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await seedChart(page);

    const transitBodies: Array<{
      start_date: string;
      end_date: string;
      residence?: { latitude: number; longitude: number; tz_name: string };
    }> = [];

    await page.route("**/api/pro/entitlements", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ entitlements: [{ sku: "owner", chart_id: null }] }),
      });
    });

    await page.route("**/api/transits", async (route) => {
      const body = route.request().postDataJSON() as (typeof transitBodies)[number];
      transitBodies.push(body);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildRichTransitResponse(body.start_date)),
      });
    });

    await mockCouncilRoute(page);

    await page.route("**/api/places**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            id: "tokyo-jp",
            name: "Tokio",
            admin1: "Tokio",
            country_code: "JP",
            country_name: "Japón",
            lat: 35.6762,
            lon: 139.6503,
            tz: "Asia/Tokyo",
            population: 13960000,
          },
        ]),
      });
    });

    await page.goto(`/semestre/${CHART_ID}`);

    const h1 = page.locator("h1");
    await expect(h1).toContainText("Tus días más intensos:");

    // 1. Primera solicitud lleva residence y 182 días exactos (181 días de diferencia inclusiva)
    expect(transitBodies).toHaveLength(1);
    expect(transitBodies[0].residence?.tz_name).toBe("America/Santiago");
    expect(diffDays(transitBodies[0].end_date, transitBodies[0].start_date)).toBe(181);

    // Verifica que las fechas clave aparecen y la primera de roce está abierta
    const cardButtons = page.locator("main button[aria-expanded]");
    await expect(cardButtons).toHaveCount(3);
    await expect(cardButtons.nth(0)).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("Marte en cuadratura a tu Sol")).toBeVisible();

    // 3. Tocar otra fecha abre sus contactos
    await cardButtons.nth(1).click();
    await expect(cardButtons.nth(1)).toHaveAttribute("aria-expanded", "true");
    await expect(cardButtons.nth(0)).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByText("Júpiter en trígono a tu Venus")).toBeVisible();

    // 2. Cambiar la residencia envía segunda solicitud con la zona nueva
    await page.getByRole("button", { name: "¿Vives en otro lugar?" }).click();
    const combobox = page.getByRole("combobox");
    await combobox.fill("Tokio");
    const option = page.getByRole("option", { name: /Tokio/i });
    await expect(option).toBeVisible();
    await option.click();

    await expect.poll(() => transitBodies.length).toBe(2);
    expect(transitBodies[1].residence?.tz_name).toBe("Asia/Tokyo");
    expect(diffDays(transitBodies[1].end_date, transitBodies[1].start_date)).toBe(181);
    await expect(page.getByText("Tokio, Japón")).toBeVisible();

    // 7. Sin desborde horizontal ni errores de consola
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(consoleErrors).toEqual([]);
  });

  test("Sin Pro: pide 182 días, muestra solo 30 días, conteo de ocultas y enlace a /pro sin revelarlas", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await seedChart(page);

    let capturedBody: { start_date: string; end_date: string } | null = null;

    await page.route("**/api/pro/entitlements", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ entitlements: [] }),
      });
    });

    await page.route("**/api/transits", async (route) => {
      const body = route.request().postDataJSON() as { start_date: string; end_date: string };
      capturedBody = body;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildRichTransitResponse(body.start_date)),
      });
    });

    await page.goto(`/semestre/${CHART_ID}`);

    const h1 = page.locator("h1");
    await expect(h1).toContainText("Tu fecha clave del mes:");

    // Solicitud también pide 182 días
    expect(capturedBody).not.toBeNull();
    expect(diffDays(capturedBody!.end_date, capturedBody!.start_date)).toBe(181);

    // Solo se ve 1 fecha clave (la de los primeros 30 días)
    await expect(page.locator("main button[aria-expanded]")).toHaveCount(1);

    // Conteo de fechas ocultas y enlace a /pro
    await expect(
      page.getByText("Hay 2 fechas clave más en los próximos 6 meses."),
    ).toBeVisible();
    const proLink = page.getByRole("link", { name: "Ver Mapa del Año" });
    await expect(proLink).toHaveAttribute("href", "/pro");

    // Ninguna fecha oculta (day+95 ni day+145) aparece en el texto de la página
    const hiddenDate1 = formatDayMonthEs(addDays(capturedBody!.start_date, 95));
    const hiddenDate2 = formatDayMonthEs(addDays(capturedBody!.start_date, 145));
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toContain(hiddenDate1);
    expect(bodyText).not.toContain(hiddenDate2);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(consoleErrors).toEqual([]);
  });

  test("Pro sin fechas clave: muestra 'Un semestre parejo'", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await seedChart(page);

    await page.route("**/api/pro/entitlements", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ entitlements: [{ sku: "owner", chart_id: null }] }),
      });
    });

    await page.route("**/api/transits", async (route) => {
      const body = route.request().postDataJSON() as { start_date: string };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          daily_load: buildDailyLoad(body.start_date, [], 22),
          current_transits: [],
          timeline: [],
          exact_aspects_calendar: [],
          retro_periods: [],
        }),
      });
    });

    await mockCouncilRoute(page);

    await page.goto(`/semestre/${CHART_ID}`);

    await expect(page.locator("h1")).toHaveText("Un semestre parejo");
    await expect(page.locator("main button[aria-expanded]")).toHaveCount(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(consoleErrors).toEqual([]);
  });

  test("Error 500: muestra 'Reintentar' y permite recuperar", async ({ page }) => {
    await seedChart(page);

    let attempts = 0;

    await page.route("**/api/pro/entitlements", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ entitlements: [{ sku: "owner", chart_id: null }] }),
      });
    });

    await page.route("**/api/transits", async (route) => {
      attempts++;
      if (attempts === 1) {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Internal error" }),
        });
        return;
      }
      const body = route.request().postDataJSON() as { start_date: string };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          daily_load: buildDailyLoad(body.start_date, [], 22),
          current_transits: [],
          timeline: [],
          exact_aspects_calendar: [],
          retro_periods: [],
        }),
      });
    });

    await mockCouncilRoute(page);

    await page.goto(`/semestre/${CHART_ID}`);

    const retryBtn = page.getByRole("button", { name: "Reintentar" });
    await expect(retryBtn).toBeVisible();

    await retryBtn.click();
    await expect(page.locator("h1")).toHaveText("Un semestre parejo");
  });
});
