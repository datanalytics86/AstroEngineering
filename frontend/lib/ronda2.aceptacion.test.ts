/** SPEC-004 · Pruebas de aceptación de la Ronda 2. No modificar. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BirthData, ChartResponse, TransitEvent, TransitResponse } from "@/lib/types";
import {
  addDays, adviceFor, backgroundCopy, buildSemester, contactSentence, previewSemester, resolveResidence,
  semesterRequest, semesterWindow, todayIn,
} from "@/lib/semester";
import { deleteChart, loadResidence, loadSemester, saveResidence, saveSemester } from "@/lib/storage";
import { isOwnerSession, ownerAccessConfigured, verifyOwnerKey } from "@/lib/auth/owner";

const START = "2027-01-04";
const POINTS = ["Sol", "Luna", "Mercurio", "Venus", "Marte", "Júpiter", "Saturno", "Urano", "Neptuno", "Plutón", "Ascendente", "MC"];
const TONES = ["roce", "apoyo", "foco"] as const;

/** Carga sintética: base + campanas triangulares {centro, alto, ancho}. */
function loads(bumps: { at: number; h: number; w: number }[], base = 20, n = 182) {
  return Array.from({ length: n }, (_, i) => {
    const load = base + bumps.reduce((s, b) => s + Math.max(0, b.h * (1 - Math.abs(i - b.at) / b.w)), 0);
    return { date: addDays(START, i), load: Number(load.toFixed(4)), percentile: Number(Math.min(99.9, load).toFixed(1)) };
  });
}
function ev(tp: string, asp: string, np: string, day: number | number[], score: number, extra: Partial<TransitEvent> = {}): TransitEvent {
  const list = Array.isArray(day) ? day : [day];
  const nature = ["Cuadratura", "Oposición"].includes(asp) ? "tenso" : ["Trígono", "Sextil"].includes(asp) ? "armonioso" : "neutro";
  return {
    transit_planet: tp, transit_longitude: 0, transit_sign: "Aries", natal_planet: np, natal_longitude: 0, aspect_name: asp, orb: 0, applying: true,
    exact_date: list.length ? `${addDays(START, list[0])}T12:00:00Z` : null,
    exact_passes: list.map((d) => ({ utc: `${addDays(START, d)}T12:00:00Z`, local_date: addDays(START, d), retrograde: false })),
    enters_orb: addDays(START, Math.max(0, (list[0] ?? 20) - 6)), leaves_orb: addDays(START, (list.at(-1) ?? 20) + 6),
    nature, importance: "alta", score, ...extra,
  };
}
const build = (daily_load: ReturnType<typeof loads>, current_transits: TransitEvent[] = []) =>
  buildSemester({ daily_load, current_transits } as unknown as TransitResponse);
const day = (i: number) => addDays(START, i);

describe("ventana", () => {
  it("usa el día de la residencia, no el de UTC", () => {
    const now = new Date("2026-12-24T02:30:00Z");
    expect(todayIn("America/Santiago", now)).toBe("2026-12-23");
    expect(todayIn("Asia/Tokyo", now)).toBe("2026-12-24");
  });
  it("cubre 26 semanas exactas", () => {
    expect(semesterWindow("2026-12-23")).toEqual({ start_date: "2026-12-23", end_date: "2027-06-22" });
    const s = build(loads([]));
    expect(s.weeks).toHaveLength(26);
    expect(s.weeks[1].start).toBe(day(7));
  });
});

describe("fechas clave", () => {
  it("elige cumbres reales, en orden, y descarta ondas menores y bordes", () => {
    const s = build(loads([{ at: 47, h: 45, w: 12 }, { at: 90, h: 3, w: 6 }, { at: 120, h: 70, w: 12 }, { at: 150, h: 60, w: 10 }, { at: 181, h: 75, w: 9 }]));
    expect(s.dates.map((d) => d.date)).toEqual([day(47), day(120), day(150)]);
    expect(s.topDates).toEqual([day(120), day(150)]);
    expect(s.weeks.filter((w) => w.keyDate).map((w) => w.keyDate)).toEqual([day(47), day(120), day(150)]);
  });
  it("descarta una onda menor aunque ocurra en una zona alta", () => {
    const s = build(loads([{ at: 60, h: 25, w: 12 }, { at: 120, h: 4, w: 6 }], 65));
    expect(s.dates.map((d) => d.date)).toEqual([day(60)]);
  });
  it("entrega como máximo cuatro", () => {
    const s = build(loads([15, 45, 75, 105, 135, 165].map((at, i) => ({ at, h: 45 + i * 5, w: 10 }))));
    expect(s.dates.map((d) => d.date)).toEqual([75, 105, 135, 165].map(day));
  });
  it("no pone dos fechas a menos de 10 días", () => {
    const s = build(loads([{ at: 60, h: 70, w: 5 }, { at: 68, h: 60, w: 4 }]));
    expect(s.dates.map((d) => d.date)).toEqual([day(60)]);
  });
  it("ignora cumbres que no llegan al percentil 60", () => {
    expect(build(loads([{ at: 60, h: 35, w: 10 }])).dates).toEqual([]);
  });
  it("delimita la ventana al 90 % de la cumbre, con tope de 7 días por lado", () => {
    const sharp = build(loads([{ at: 60, h: 80, w: 20 }])).dates[0];
    expect([sharp.start, sharp.end]).toEqual([day(58), day(62)]);
    const wide = build(loads([{ at: 90, h: 60, w: 85 }])).dates[0];
    expect([wide.start, wide.end]).toEqual([day(83), day(97)]);
  });
  it("semestre parejo o respuesta vacía: sin fechas y sin fallar", () => {
    expect(build(loads([])).dates).toEqual([]);
    const s = build([]);
    expect(s).toMatchObject({ dates: [], topDates: [], background: null, rows: [], weeks: [], calmUntil: null, hiddenRows: 0 });
  });
  it("informa la calma inicial solo si dura 14 días o más", () => {
    expect(build(loads([{ at: 60, h: 60, w: 20 }])).calmUntil).toBe(day(41));
    expect(build(loads([{ at: 20, h: 60, w: 12 }])).calmUntil).toBeNull();
  });
});

describe("contactos y consejo", () => {
  const peak = [{ at: 60, h: 70, w: 30 }];
  it("el consejo sale del contacto más fuerte y cercano al día", () => {
    const d = build(loads(peak), [ev("Marte", "Oposición", "Júpiter", 63, 8.7), ev("Marte", "Cuadratura", "Sol", 60, 7.2), ev("Marte", "Sextil", "Venus", 61, 3)]).dates[0];
    expect(d.tone).toBe("roce");
    expect(d.lead?.natal).toBe("Sol");
    expect(d.contacts.map((c) => c.natal)).toEqual(["Sol", "Venus", "Júpiter"]);
  });
  it("cuenta todas las pasadas exactas, no solo la primera", () => {
    const d = build(loads(peak), [ev("Marte", "Trígono", "Luna", [20, 60, 100], 5)]).dates[0];
    expect(d.contacts.map((c) => c.date)).toEqual([day(60)]);
  });
  it("sin contacto exacto en la ventana usa el activo más fuerte, sin inventar fecha", () => {
    const d = build(loads(peak), [ev("Saturno", "Cuadratura", "Luna", [], 9, { enters_orb: day(10), leaves_orb: day(120) })]).dates[0];
    expect(d.contacts).toEqual([]);
    expect(d.lead).toMatchObject({ natal: "Luna", tone: "roce", date: null });
  });
  it("no repite consejo entre fechas si hay alternativa", () => {
    const s = build(loads([{ at: 50, h: 60, w: 15 }, { at: 120, h: 70, w: 15 }]), [
      ev("Marte", "Trígono", "Ascendente", [50, 120], 9), ev("Marte", "Trígono", "Neptuno", 51, 6),
    ]);
    expect(s.dates.map((d) => d.lead?.natal)).toEqual(["Neptuno", "Ascendente"]);
  });
  it("ignora aspectos menores, Nodo Norte y Quirón", () => {
    const s = build(loads(peak), [ev("Marte", "Quincuncio", "Sol", 60, 20), ev("Marte", "Cuadratura", "Nodo Norte", 60, 20), ev("Marte", "Cuadratura", "Quirón", 60, 20)]);
    expect(s.dates[0].contacts).toEqual([]);
    expect(s.rows).toEqual([]);
  });
});

describe("tema de fondo y cronograma", () => {
  it("prefiere un planeta lento exacto sobre un punto personal", () => {
    const s = build(loads([]), [
      ev("Neptuno", "Cuadratura", "Neptuno", 80, 14), ev("Plutón", "Cuadratura", "Sol", [], 13), ev("Neptuno", "Cuadratura", "Ascendente", 90, 12), ev("Júpiter", "Trígono", "Sol", 90, 15),
    ]);
    expect(s.background).toMatchObject({ transit: "Neptuno", natal: "Ascendente", tone: "roce", exact: [day(90)] });
  });
  it("una fila por par, con todas sus barras", () => {
    const s = build(loads([]), [ev("Marte", "Cuadratura", "Sol", 100, 5), ev("Marte", "Trígono", "Sol", 30, 7)]);
    expect(s.rows).toHaveLength(1);
    expect(s.rows[0]).toMatchObject({ area: "identidad", score: 7 });
    expect(s.rows[0].bars.map((b) => b.tone)).toEqual(["apoyo", "roce"]);
  });
  it("muestra 14 filas, nunca oculta las de una fecha clave y cuenta el resto", () => {
    const many = POINTS.flatMap((n) => [ev("Saturno", "Trígono", n, 150, 10), ev("Plutón", "Trígono", n, 150, 11)]);
    const s = build(loads([{ at: 60, h: 70, w: 15 }]), [...many, ev("Marte", "Cuadratura", "Mercurio", 60, 1)]);
    expect(s.rows).toHaveLength(14);
    expect(s.hiddenRows).toBe(11);
    expect(s.rows.some((r) => r.transit === "Marte" && r.natal === "Mercurio")).toBe(true);
    const order = ["trabajo", "dinero", "vinculos", "hogar", "palabra", "energia", "identidad", "ciclo"];
    const idx = s.rows.map((r) => order.indexOf(r.area));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
  });
});

describe("vista sin Pro", () => {
  const input = (daily_load: ReturnType<typeof loads>, current_transits: TransitEvent[] = []) => ({ daily_load, current_transits }) as unknown as TransitResponse;

  it("muestra las fechas de los próximos 30 días y cuenta las demás", () => {
    const data = input(loads([{ at: 15, h: 60, w: 9 }, { at: 100, h: 70, w: 12 }, { at: 150, h: 65, w: 12 }]));
    const p = previewSemester(data);
    expect(p.dates).toEqual(buildSemester(data).dates.slice(0, 1));
    expect(p.dates.map((d) => d.date)).toEqual([day(15)]);
    expect(p.topDates).toEqual([day(15)]);
    expect(p.hiddenDates).toBe(2);
    expect(p.weeks).toHaveLength(5);
  });
  it("no inventa una fecha que desaparecería al ver los 6 meses", () => {
    const daily = loads([{ at: 15, h: 9, w: 6 }, { at: 100, h: 60, w: 12 }], 62);
    expect(build(daily.slice(0, 30)).dates.map((d) => d.date)).toEqual([day(15)]);
    const p = previewSemester(input(daily));
    expect(p.dates).toEqual([]);
    expect(p.hiddenDates).toBe(1);
  });
  it("recorta el cronograma y el fondo al día 30", () => {
    const p = previewSemester(input(loads([]), [
      ev("Marte", "Cuadratura", "Sol", [10, 60], 5, { enters_orb: day(4), leaves_orb: day(70) }), ev("Marte", "Trígono", "Luna", 90, 9),
      ev("Neptuno", "Cuadratura", "MC", 120, 12, { enters_orb: day(80), leaves_orb: day(160) }),
    ]));
    expect(p.rows).toEqual([{ area: "identidad", transit: "Marte", natal: "Sol", score: 5, bars: [{ start: day(4), end: day(29), tone: "roce", exact: [day(10)] }] }]);
    expect(p.background).toBeNull();
    expect(p.hiddenRows).toBe(0);
  });
});

describe("textos", () => {
  it.each(["es", "en"] as const)("%s: 48 consejos completos, distintos y cortos", (lang) => {
    const a = POINTS.flatMap((p) => TONES.map((t) => adviceFor(p, t, lang)?.consejo));
    const b = ["Saturno", "Urano", "Neptuno", "Plutón"].flatMap((p) => TONES.map((t) => backgroundCopy(p, t, lang)?.consejo));
    const all = [...a, ...b];
    expect(all.every((x) => typeof x === "string" && x.length > 5 && x.length <= 42)).toBe(true);
    expect(new Set(all).size).toBe(48);
  });
  it("arma la frase del contacto en ambos idiomas", () => {
    const c = { transit: "Marte", aspect: "Cuadratura", natal: "MC" };
    expect(contactSentence(c, "es")).toBe("Marte en cuadratura a tu Medio Cielo");
    expect(contactSentence(c, "en")).toBe("Mars square your Midheaven");
  });
});

describe("residencia", () => {
  const birth = { name: "Prueba", birth_date: "2000-01-01", birth_time: "12:00", latitude: 10, longitude: 20, timezone_offset: 1, tz_name: "Europe/Madrid", city: "Ciudad natal", birth_time_known: true } as BirthData;
  const chart = { planets: [{ name: "Sol", longitude: 280 }], ascendant: { longitude: 15 }, midheaven: { longitude: 285 } } as unknown as ChartResponse;
  const home = { latitude: 35.68, longitude: 139.69, tz_name: "Asia/Tokyo", label: "Tokio, Japón" };
  const now = new Date("2026-12-23T20:00:00Z");

  beforeEach(() => {
    const store: Record<string, string> = {};
    const def = (k: string, value: unknown) => Object.defineProperty(store, k, { value, enumerable: false });
    def("getItem", (k: string) => (Object.prototype.propertyIsEnumerable.call(store, k) ? store[k] : null));
    def("setItem", (k: string, v: string) => { store[k] = String(v); });
    def("removeItem", (k: string) => { delete store[k]; });
    (globalThis as Record<string, unknown>).localStorage = store;
  });
  afterEach(() => { delete (globalThis as Record<string, unknown>).localStorage; });

  it("viaja al motor junto con los ángulos y fija la fecha de hoy", () => {
    const body = semesterRequest(chart, birth, home, now);
    expect(body.residence).toEqual({ latitude: 35.68, longitude: 139.69, tz_name: "Asia/Tokyo" });
    expect([body.start_date, body.end_date]).toEqual(["2026-12-24", "2027-06-23"]);
    expect(body.natal_planets.map((p) => p.name)).toEqual(["Sol", "Ascendente", "MC"]);
  });
  it("si falta, supone la ciudad natal y lo declara", () => {
    expect(resolveResidence(birth, null)).toMatchObject({ assumed: true, residence: { tz_name: "Europe/Madrid", label: "Ciudad natal" } });
    expect(resolveResidence(birth, home)).toEqual({ assumed: false, residence: home });
    expect(resolveResidence({ ...birth, tz_name: undefined }, null)).toEqual({ assumed: true, residence: null });
  });
  it("se guarda por carta, tolera datos rotos y se borra con la carta", () => {
    const key = { start_date: "2026-12-23", end_date: "2027-06-22", tz_name: "Asia/Tokyo" };
    const data = { daily_load: [], current_transits: [], timeline: [], exact_aspects_calendar: [] } as unknown as TransitResponse;
    saveResidence("a", home); saveResidence("b", { ...home, label: "Otra" }); saveSemester("a", key, data);
    expect(loadResidence("a")).toEqual(home);
    expect(loadSemester("a", key)).toEqual(data);
    expect(loadSemester("a", { ...key, tz_name: "America/Santiago" })).toBeNull();
    expect(loadSemester("a", { ...key, start_date: "2026-12-24" })).toBeNull();
    deleteChart("a");
    expect(loadResidence("a")).toBeNull();
    expect(loadSemester("a", key)).toBeNull();
    expect(loadResidence("b")?.label).toBe("Otra");
    localStorage.setItem("astro_residence_c", "{roto");
    expect(loadResidence("c")).toBeNull();
  });
});

describe("acceso del dueño", () => {
  const CLAVE = "a".repeat(40);
  beforeEach(() => { process.env.SESSION_SECRET = "b".repeat(40); });
  afterEach(() => { delete process.env.OWNER_ACCESS_KEY; delete process.env.SESSION_SECRET; });
  it("está apagado sin clave o con una clave corta", () => {
    expect(ownerAccessConfigured()).toBe(false);
    expect(verifyOwnerKey("")).toBe(false);
    process.env.OWNER_ACCESS_KEY = "corta";
    expect(ownerAccessConfigured()).toBe(false);
    expect(verifyOwnerKey("corta")).toBe(false);
  });
  it("está apagado si falta SESSION_SECRET, para que nadie falsifique la sesión", () => {
    process.env.OWNER_ACCESS_KEY = CLAVE;
    delete process.env.SESSION_SECRET;
    expect(ownerAccessConfigured()).toBe(false);
    expect(verifyOwnerKey(CLAVE)).toBe(false);
    expect(isOwnerSession({ customerId: "owner" })).toBe(false);
  });
  it("acepta solo la clave exacta y se revoca al quitarla", () => {
    process.env.OWNER_ACCESS_KEY = CLAVE;
    expect(verifyOwnerKey(CLAVE)).toBe(true);
    expect(verifyOwnerKey(CLAVE + "x")).toBe(false);
    expect(verifyOwnerKey(undefined)).toBe(false);
    expect(isOwnerSession({ customerId: "owner" })).toBe(true);
    expect(isOwnerSession({ customerId: "cus_1" })).toBe(false);
    expect(isOwnerSession(null)).toBe(false);
    delete process.env.OWNER_ACCESS_KEY;
    expect(isOwnerSession({ customerId: "owner" })).toBe(false);
  });
});
