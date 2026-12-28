import { expect, test, type Page } from "@playwright/test";

const CHART_ID = "e2e_consejo_01";

const SYNTHETIC_BIRTH = {
  name: "Carta Sintética Consejo",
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
  name: "Carta Sintética Consejo",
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

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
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
  ];
  return {
    daily_load,
    current_transits,
    timeline: [],
    exact_aspects_calendar: [],
    retro_periods: [],
  };
}

function buildCouncilResponse(
  startDate: string,
  endDate: string,
  opts: { sex?: "F" | "M"; hourKnown?: boolean } = {},
) {
  const pYear = {
    stem: "乙",
    branch: "亥",
    element: "madera",
    polarity: "yin",
    animal: "cerdo",
    hidden: ["壬", "甲"],
    ten_god: "pian_cai",
  };
  const pMonth = {
    stem: "辛",
    branch: "巳",
    element: "metal",
    polarity: "yin",
    animal: "serpiente",
    hidden: ["丙", "庚", "戊"],
    ten_god: "bi_jian",
  };
  const pDay = {
    stem: "辛",
    branch: "丑",
    element: "metal",
    polarity: "yin",
    animal: "buey",
    hidden: ["己", "癸", "辛"],
    ten_god: null,
  };
  const pHour = {
    stem: "癸",
    branch: "巳",
    element: "agua",
    polarity: "yin",
    animal: "serpiente",
    hidden: ["丙", "庚", "戊"],
    ten_god: "shi_shen",
  };
  const pCycle = {
    stem: "甲",
    branch: "申",
    element: "madera",
    polarity: "yang",
    animal: "mono",
    hidden: ["庚", "壬", "戊"],
    ten_god: "zheng_cai",
  };

  const split1 = addDays(startDate, 45);
  const split2 = addDays(startDate, 46);
  const split3 = addDays(startDate, 120);
  const split4 = addDays(startDate, 121);

  return {
    bazi: {
      day_master: "辛",
      pillars: {
        year: pYear,
        month: pMonth,
        day: pDay,
        hour: opts.hourKnown === false ? null : pHour,
      },
      alternatives: [],
      warnings: [],
      true_solar_time: opts.hourKnown === false ? null : "09:50",
      luck: opts.sex
        ? {
            direction: opts.sex === "F" ? "forward" : "backward",
            start_years: 9,
            start_months: 0,
            approximate: opts.hourKnown === false,
            cycles: [
              { start: "2004-05-10", end: "2014-05-09", pillar: pMonth },
              { start: "2014-05-10", end: "2024-05-09", pillar: pYear },
              { start: "2024-05-10", end: "2034-05-09", pillar: pCycle },
            ],
          }
        : null,
      months: [
        {
          start: startDate,
          end: split1,
          pillar: { ...pMonth, ten_god: "pian_cai" },
          relations: [{ kind: "choque", pillar: "year" }],
          tone: "roce",
        },
        {
          start: split2,
          end: split3,
          pillar: { ...pYear, ten_god: "shi_shen" },
          relations: [{ kind: "armonia", pillar: "month" }],
          tone: "apoyo",
        },
        {
          start: split4,
          end: endDate,
          pillar: { ...pHour, ten_god: "zheng_guan" },
          relations: [],
          tone: "parejo",
        },
      ],
      years: [
        {
          start: startDate,
          end: endDate,
          pillar: pYear,
          relations: [],
          tone: "parejo",
        },
      ],
    },
    numerology: {
      school: "phillips",
      ruling_number: 3,
      digit_counts: { "1": 2, "5": 2, "9": 2 },
      arrows: [{ digits: [1, 5, 9], state: "complete" }],
      first_peak_age: 33,
    },
  };
}

async function seedChart(
  page: Page,
  opts: {
    birthOverrides?: Partial<typeof SYNTHETIC_BIRTH>;
    seedLog?: unknown[];
  } = {},
) {
  await page.route("**/api/health", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok" }),
    });
  });

  const birth = { ...SYNTHETIC_BIRTH, ...(opts.birthOverrides ?? {}) };

  await page.addInitScript(
    ({ id, chart, birthData, logEntries }) => {
      localStorage.setItem(`astro_chart_${id}`, JSON.stringify(chart));
      localStorage.setItem(`astro_birth_${id}`, JSON.stringify(birthData));
      localStorage.removeItem(`astro_residence_${id}`);
      localStorage.removeItem(`astro_semester_v1:${id}`);
      localStorage.removeItem(`astro_council_v1:${id}`);
      localStorage.removeItem(`astro_sex_${id}`);
      if (logEntries) {
        localStorage.setItem(`astro_log_v1:${id}`, JSON.stringify(logEntries));
      } else {
        localStorage.removeItem(`astro_log_v1:${id}`);
      }
    },
    {
      id: CHART_ID,
      chart: SYNTHETIC_CHART,
      birthData: birth,
      logEntries: opts.seedLog ?? null,
    },
  );
}

test.describe("El consejo en /semestre/[id]", () => {
  test("Con Pro: meses, pilares, numerología, línea BaZi en tarjeta abierta, privacidad de solicitud y sin desborde", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await seedChart(page);

    const councilPayloads: Array<Record<string, unknown>> = [];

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
        body: JSON.stringify(buildRichTransitResponse(body.start_date)),
      });
    });

    await page.route("**/api/council", async (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      councilPayloads.push(body);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          buildCouncilResponse(String(body.start_date), String(body.end_date)),
        ),
      });
    });

    await page.goto(`/semestre/${CHART_ID}`);

    // 1. Aparecen sección El consejo, meses, pilares, numerología y línea BaZi en tarjeta abierta
    await expect(page.getByRole("heading", { name: "El consejo" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "El tono de cada mes, según el BaZi" }),
    ).toBeVisible();
    await expect(page.getByText("Dinero y recursos")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Tus cuatro pilares" })).toBeVisible();
    await expect(page.getByText("Buey de metal yin")).toBeVisible();
    await expect(page.getByText("Hora solar de tu nacimiento: 09:50.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Numerología" })).toBeVisible();
    await expect(page.getByText("Razonamiento y memoria")).toBeVisible();
    await expect(page.getByText("Determinación: terminas lo que empiezas.")).toBeVisible();

    // Línea BaZi dentro de la tarjeta abierta (primera fecha de roce coincide con mes roce)
    const openCard = page.locator("li", {
      has: page.locator('button[aria-expanded="true"]'),
    });
    await expect(openCard.getByText("BaZi", { exact: true })).toBeVisible();
    await expect(openCard.getByText("El BaZi coincide.")).toBeVisible();
    await expect(openCard.getByText("Choca con tu entorno familiar.")).toBeVisible();

    // Línea nueva del pie presente con Pro
    await expect(
      page.getByText(
        "BaZi con términos solares reales y hora solar de tu lugar de nacimiento. Numerología de la escuela Phillips.",
      ),
    ).toBeVisible();

    // 2. La solicitud a /api/council NO contiene name, city ni latitude
    expect(councilPayloads).toHaveLength(1);
    expect(councilPayloads[0]).not.toHaveProperty("name");
    expect(councilPayloads[0]).not.toHaveProperty("city");
    expect(councilPayloads[0]).not.toHaveProperty("latitude");

    // 8. Sin desborde horizontal ni errores de consola
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(consoleErrors).toEqual([]);
  });

  test("Sin Pro: no pide /api/council y no muestra la sección ni línea BaZi", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await seedChart(page);

    let councilCalls = 0;

    await page.route("**/api/pro/entitlements", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ entitlements: [] }),
      });
    });

    await page.route("**/api/transits", async (route) => {
      const body = route.request().postDataJSON() as { start_date: string };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildRichTransitResponse(body.start_date)),
      });
    });

    await page.route("**/api/council", async (route) => {
      councilCalls += 1;
      await route.fulfill({ status: 500, body: "{}" });
    });

    await page.goto(`/semestre/${CHART_ID}`);

    await expect(page.locator("h1")).toContainText("Tu fecha clave del mes:");
    await expect(page.getByRole("heading", { name: "El consejo" })).toHaveCount(0);
    await expect(page.getByText("El BaZi coincide.")).toHaveCount(0);
    await expect(page.getByText("Numerología de la escuela Phillips.")).toHaveCount(0);
    expect(councilCalls).toBe(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(consoleErrors).toEqual([]);
  });

  test("Elegir Mujer envía sex F sin repetir /api/transits; Quitar este dato lo borra", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await seedChart(page);

    let transitCalls = 0;
    const councilPayloads: Array<Record<string, unknown>> = [];

    await page.route("**/api/pro/entitlements", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ entitlements: [{ sku: "owner", chart_id: null }] }),
      });
    });

    await page.route("**/api/transits", async (route) => {
      transitCalls += 1;
      const body = route.request().postDataJSON() as { start_date: string };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildRichTransitResponse(body.start_date)),
      });
    });

    await page.route("**/api/council", async (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      councilPayloads.push(body);
      const sex = body.sex === "F" || body.sex === "M" ? body.sex : undefined;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          buildCouncilResponse(String(body.start_date), String(body.end_date), { sex }),
        ),
      });
    });

    await page.goto(`/semestre/${CHART_ID}`);

    await expect(page.getByRole("button", { name: "Mujer" })).toBeVisible();
    expect(transitCalls).toBe(1);
    expect(councilPayloads).toHaveLength(1);
    expect(councilPayloads[0]).not.toHaveProperty("sex");

    // Elegir Mujer
    await page.getByRole("button", { name: "Mujer" }).click();
    await expect.poll(() => councilPayloads.length).toBe(2);
    expect(councilPayloads[1].sex).toBe("F");
    expect(transitCalls).toBe(1);

    await expect(page.getByText(/Mono de madera yang/)).toBeVisible();
    const removeBtn = page.getByRole("button", { name: "Quitar este dato" });
    await expect(removeBtn).toBeVisible();

    // Quitar este dato borra sex y vuelve a pedir solo /api/council sin sex
    await removeBtn.click();
    await expect.poll(() => councilPayloads.length).toBe(3);
    expect(councilPayloads[2]).not.toHaveProperty("sex");
    expect(transitCalls).toBe(1);
    await expect(page.getByRole("button", { name: "Mujer" })).toBeVisible();

    const storedSex = await page.evaluate((id) => localStorage.getItem(`astro_sex_${id}`), CHART_ID);
    expect(storedSex).toBeNull();
    expect(consoleErrors).toEqual([]);
  });

  test("Error 500 en /api/council: las fechas clave siguen visibles y Reintentar recupera", async ({
    page,
  }) => {
    await seedChart(page);

    let councilAttempts = 0;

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
        body: JSON.stringify(buildRichTransitResponse(body.start_date)),
      });
    });

    await page.route("**/api/council", async (route) => {
      councilAttempts += 1;
      if (councilAttempts === 1) {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Error interno" }),
        });
        return;
      }
      const body = route.request().postDataJSON() as { start_date: string; end_date: string };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildCouncilResponse(body.start_date, body.end_date)),
      });
    });

    await page.goto(`/semestre/${CHART_ID}`);

    // Fechas clave occidentales siguen visibles
    await expect(page.locator("main button[aria-expanded]")).toHaveCount(3);
    await expect(page.getByText("No pudimos calcular el BaZi.")).toBeVisible();
    const retryBtn = page.getByRole("button", { name: "Reintentar" });
    await expect(retryBtn).toBeVisible();

    // Al reintentar se recupera
    await retryBtn.click();
    await expect(page.getByRole("heading", { name: "Tus cuatro pilares" })).toBeVisible();
    await expect(page.getByText("Buey de metal yin")).toBeVisible();
  });

  test("Registro sembrado y vencido: ceguera estricta en HTML antes y después de responder, y avanza a la siguiente", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    const seededLog = [
      {
        id: "clave-2025-01-14",
        kind: "clave",
        start: "2025-01-14",
        end: "2025-01-18",
        tone: "roce",
        agreement: "coinciden",
        created: "2025-01-01",
        answer: null,
        answered: null,
      },
      {
        id: "control-2025-02-03",
        kind: "control",
        start: "2025-02-03",
        end: "2025-02-07",
        tone: null,
        agreement: null,
        created: "2025-01-01",
        answer: null,
        answered: null,
      },
    ];

    await seedChart(page, { seedLog: seededLog });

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
        body: JSON.stringify(buildRichTransitResponse(body.start_date)),
      });
    });

    await page.route("**/api/council", async (route) => {
      const body = route.request().postDataJSON() as { start_date: string; end_date: string };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildCouncilResponse(body.start_date, body.end_date)),
      });
    });

    await page.goto(`/semestre/${CHART_ID}`);

    const logBlock = page.getByTestId("hit-log");
    await expect(logBlock).toBeVisible();
    await expect(
      logBlock.getByText("¿Pasó algo fuera de lo común entre el 14 y el 18 de enero?"),
    ).toBeVisible();

    // Ceguera estricta ANTES de responder
    const htmlBefore = (await logBlock.innerHTML()).toLowerCase();
    expect(htmlBefore).not.toContain("control");
    expect(htmlBefore).not.toContain("clave-");

    // Responder avanza a la siguiente pregunta y habilita descarga
    await logBlock.getByRole("button", { name: "Sí" }).click();
    await expect(
      logBlock.getByText("¿Pasó algo fuera de lo común entre el 3 y el 7 de febrero?"),
    ).toBeVisible();
    await expect(logBlock.getByRole("button", { name: "Descargar el registro" })).toBeVisible();

    // Ceguera estricta DESPUÉS de responder
    const htmlAfter = (await logBlock.innerHTML()).toLowerCase();
    expect(htmlAfter).not.toContain("control");
    expect(htmlAfter).not.toContain("clave-");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(consoleErrors).toEqual([]);
  });

  test("Registro: un doble clic responde una sola pregunta y otra pestaña no pierde su respuesta", async ({ page }) => {
    const entry = (kind: string, start: string, end: string) => ({
      id: `${kind}-${start}`, kind, start, end, tone: kind === "clave" ? "roce" : null, agreement: null,
      created: "2025-01-01", answer: null, answered: null,
    });
    await seedChart(page, {
      seedLog: [
        entry("clave", "2025-01-14", "2025-01-18"),
        entry("control", "2025-02-03", "2025-02-07"),
        entry("clave", "2025-03-04", "2025-03-08"),
      ],
    });
    const json = (body: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
    await page.route("**/api/pro/entitlements", (route) => route.fulfill(json({ entitlements: [{ sku: "owner", chart_id: null }] })));
    await page.route("**/api/transits", (route) =>
      route.fulfill(json(buildRichTransitResponse(route.request().postDataJSON().start_date))));
    await page.route("**/api/council", (route) => {
      const { start_date, end_date } = route.request().postDataJSON();
      return route.fulfill(json(buildCouncilResponse(start_date, end_date)));
    });
    const answers = () =>
      page.evaluate(
        (key) => (JSON.parse(localStorage.getItem(key) ?? "[]") as { end: string; answer: string | null }[])
          .filter((e) => e.end < "2026").map((e) => e.answer),
        `astro_log_v1:${CHART_ID}`,
      );

    await page.goto(`/semestre/${CHART_ID}`);
    const logBlock = page.getByTestId("hit-log");
    await logBlock.getByRole("button", { name: "Sí" }).dblclick();
    await expect(logBlock.getByText("entre el 3 y el 7 de febrero")).toBeVisible();
    expect(await answers()).toEqual(["si", null, null]);

    // Otra pestaña responde la segunda pregunta; esta todavía la muestra.
    await page.evaluate((key) => {
      const log = JSON.parse(localStorage.getItem(key) ?? "[]");
      Object.assign(log[1], { answer: "no", answered: "2026-01-01" });
      localStorage.setItem(key, JSON.stringify(log));
    }, `astro_log_v1:${CHART_ID}`);
    await page.waitForTimeout(700);
    await logBlock.getByRole("button", { name: "Sí" }).click();
    await expect(logBlock.getByText("entre el 4 y el 8 de marzo")).toBeVisible();
    expect(await answers()).toEqual(["si", "no", null]);
  });

  test("Hora desconocida: muestra 'Sin hora' en el pilar de la hora", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await seedChart(page, { birthOverrides: { birth_time_known: false } });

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
        body: JSON.stringify(buildRichTransitResponse(body.start_date)),
      });
    });

    await page.route("**/api/council", async (route) => {
      const body = route.request().postDataJSON() as { start_date: string; end_date: string };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          buildCouncilResponse(body.start_date, body.end_date, { hourKnown: false }),
        ),
      });
    });

    await page.goto(`/semestre/${CHART_ID}`);

    await expect(page.getByRole("heading", { name: "Tus cuatro pilares" })).toBeVisible();
    await expect(page.getByText("Sin hora")).toBeVisible();
    await expect(page.getByText(/Hora solar de tu nacimiento/)).toHaveCount(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(consoleErrors).toEqual([]);
  });
});
