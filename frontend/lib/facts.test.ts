import { beforeEach, describe, expect, it, vi } from "vitest";
import { addFacts, coveredDays, detectable, historyRange, isFact, parseFactDate, parseFacts, testFacts, testMethod, type Fact } from "./facts";
import { addDays, buildSemester } from "./semester";
import { deleteChart, exportBackup, importBackup, loadFacts, saveFacts } from "./storage";
import type { TransitResponse } from "./types";

const fact = (date: string, note = "x", id = date + note): Fact => ({ id, date, note, area: null, tone: null, weight: 2, created: "2026-12-29" });
const opts = { birth: "1990-01-01", today: "2026-12-29", newId: (() => { let n = 0; return () => `id${n++}`; })() };

describe("anotar", () => {
  it("lee fechas chilenas e ISO, y rechaza días que no existen", () => {
    expect(parseFactDate("5-3-2019")).toBe("2019-03-05");
    expect(parseFactDate("2019/03/05")).toBe("2019-03-05");
    for (const x of ["31-02-2020", "2020-13-01", "03-05-19", "ayer", ""]) expect(parseFactDate(x)).toBeNull();
  });
  it("entiende la lista en cualquier orden y avisa las líneas malas", () => {
    const { drafts, badLines } = parseFacts("15-03-2019; trabajo; bueno; 3; empecé\n\nsin fecha; algo\n2020-01-02\tSalud\tme operé; bien\n2021-05-05");
    expect(drafts).toEqual([
      { date: "2019-03-15", area: "trabajo", tone: "bueno", weight: 3, note: "empecé" },
      { date: "2020-01-02", area: "energia", tone: null, weight: 2, note: "me operé; bien" },
    ]);
    expect(badLines).toEqual([3, 5]);
  });
  it("no repite, no acepta fechas fuera de la vida y ordena", () => {
    const d = (date: string, note: string) => ({ date, note, area: null, tone: null, weight: 2 as const });
    const r = addFacts([fact("2020-01-01", "Boda")], [d("2020-01-01", "boda"), d("1989-12-31", "a"), d("2026-12-30", "b"), d("2010-06-01", "c")], opts);
    expect([r.added, r.repeated, r.outOfRange]).toEqual([1, 1, 2]);
    expect(r.facts.map((f) => f.date)).toEqual(["2010-06-01", "2020-01-01"]);
    expect(r.facts.every(isFact)).toBe(true);
  });
});

describe("prueba hacia atrás", () => {
  it("usa los mismos tramos que la pantalla de 6 meses", () => {
    const load = Array.from({ length: 181 }, (_, i) => 10 + 8 * Math.sin(i / 9) + (i % 7) / 10);
    const pct = load.map((l) => (l > 15 ? 95 : 40));
    const daily = load.map((l, i) => ({ date: addDays("2027-01-01", i), load: l, percentile: pct[i] }));
    const screen = buildSemester({ daily_load: daily, current_transits: [] } as unknown as TransitResponse).dates;
    const covered = coveredDays("2027-01-01", load, pct);
    expect(screen.length).toBeGreaterThan(0);
    daily.forEach((d, i) => expect(covered[i]).toBe(screen.some((k) => d.date >= k.start && d.date <= k.end)));
  });
  it("cuenta aciertos, lo esperable y los calendarios corridos, a mano", () => {
    // 10 días, 2 cubiertos; un hecho en un día cubierto: 2 de 10 corrimientos lo igualan.
    const covered = [true, true, false, false, false, false, false, false, false, false];
    expect(testMethod(covered, [0])).toEqual({ hits: 1, total: 1, expected: 0.2, asGood: 0.2, beatsChance: false });
    // Dos hechos a 5 días: nunca caen ambos, y al menos uno cae en 4 de 10 corrimientos.
    expect(testMethod(covered, [0, 5])).toMatchObject({ hits: 1, expected: 0.4, asGood: 0.4 });
  });
  it("con hechos al azar da falsas alarmas cerca de lo prometido; con hechos plantados, los detecta", () => {
    let seed = 1;
    const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    const n = 3650;
    const covered = Array.from({ length: n }, () => false);
    for (let i = 0; i < 80; i++) { const s = Math.floor(rnd() * (n - 7)); for (let j = 0; j < 7; j++) covered[s + j] = true; }
    let alarms = 0;
    for (let k = 0; k < 400; k++) if (testMethod(covered, Array.from({ length: 30 }, () => Math.floor(rnd() * n))).beatsChance) alarms++;
    expect(alarms / 400).toBeLessThan(0.05);
    const inside = covered.flatMap((c, i) => (c ? [i] : []));
    const planted = Array.from({ length: 30 }, (_, i) => (i % 2 ? inside[Math.floor(rnd() * inside.length)] : Math.floor(rnd() * n)));
    expect(testMethod(covered, planted).beatsChance).toBe(true);
  });
  it("arma el rango en años completos y prueba los dos métodos", () => {
    const facts = [fact("2024-05-02"), fact("2023-11-30")];
    expect(historyRange(facts)).toEqual({ start_date: "2023-01-01", end_date: "2024-12-31" });
    expect(historyRange([])).toBeNull();
    const flat = { load: Array(731).fill(1), percentile: Array(731).fill(50) };
    const r = testFacts(facts, { start_date: "2023-01-01", methods: { actual: flat, personal: flat } });
    expect(r.actual).toEqual({ hits: 0, total: 2, expected: 0, asGood: 1, beatsChance: false });
    expect([22, 23, 34, 71, 238].map(detectable)).toEqual([null, 3, 2.5, 2, 1.5]);
  });
});

describe("guardar y respaldar", () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    const store = new Proxy({} as Record<string, unknown>, {
      get: (_, k) => ({ getItem: (x: string) => m.get(x) ?? null, setItem: (x: string, v: string) => void m.set(x, v), removeItem: (x: string) => void m.delete(x) })[k as string],
      ownKeys: () => [...m.keys()],
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    });
    vi.stubGlobal("localStorage", store);
  });
  it("va y vuelve completo, sin cálculos guardados", () => {
    localStorage.setItem("astro_chart_a", '{"name":"A"}');
    localStorage.setItem("astro_birth_a", "{}");
    localStorage.setItem("astro_transit_v4:a_2027", "{}");
    localStorage.setItem("otra_cosa", "1");
    saveFacts("a", [fact("2020-01-01")]);
    const text = exportBackup();
    expect(Object.keys(JSON.parse(text).items)).toEqual(["astro_birth_a", "astro_chart_a", "astro_facts_v1:a"]);
    expect(importBackup(text)).toEqual({ restored: 0, kept: 3 });
    deleteChart("a");
    expect(loadFacts("a")).toEqual([]);
    expect(importBackup(text)).toEqual({ restored: 3, kept: 0 });
    expect(loadFacts("a")).toHaveLength(1);
  });
  it("no pisa la carta existente, une los hechos y rechaza archivos ajenos", () => {
    localStorage.setItem("astro_chart_a", '{"name":"nuevo"}');
    saveFacts("a", [fact("2021-01-01")]);
    const file = JSON.stringify({ app: "astroengine", version: 1, items: { astro_chart_a: '{"name":"viejo"}', "astro_facts_v1:a": JSON.stringify([fact("2020-01-01"), { roto: 1 }]), malo: "x", astro_sex_a: 5 } });
    expect(importBackup(file)).toEqual({ restored: 1, kept: 1 });
    expect(localStorage.getItem("astro_chart_a")).toContain("nuevo");
    expect(loadFacts("a").map((f) => f.date)).toEqual(["2020-01-01", "2021-01-01"]);
    expect(localStorage.getItem("malo")).toBeNull();
    for (const x of ["", "{}", "[]", '{"app":"otra","version":1,"items":{}}', '{"app":"astroengine","version":1,"items":[]}']) expect(importBackup(x)).toBeNull();
  });
});
