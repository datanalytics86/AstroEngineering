/** SPEC-005 · Pruebas de aceptación del consejo en el sitio. No modificar. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  agreementOf, arrowCopy, councilNotes, councilRequest, monthCopy, pillarName, rulingCopy, segmentFor, tally, warningCopy,
  type BaziPillar, type BaziSegment, type BaziTone, type CouncilResponse, type PillarKey, type RelationKind,
} from "@/lib/council";
import { answerLog, dueQuestions, logCsv, logSummary, syncLog, type LogEntry } from "@/lib/hitlog";
import { addDays, type KeyDate, type Semester, type Tone } from "@/lib/semester";
import { deleteChart, loadCouncil, loadLog, loadSex, saveChart, saveCouncil, saveLog, saveSemester, saveSex } from "@/lib/storage";
import type { BirthData, ChartResponse, TransitResponse } from "@/lib/types";

const START = "2027-01-04";
const TODAY = "2027-01-04";
const day = (i: number) => addDays(START, i);

const pillar = (extra: Partial<BaziPillar> = {}): BaziPillar => ({
  stem: "辛", branch: "丑", element: "metal", polarity: "yin", animal: "buey", hidden: ["己", "癸", "辛"], ten_god: "pian_cai", ...extra,
});
const segment = (a: number, b: number, tone: BaziTone, relations: [RelationKind, PillarKey][] = [], extra: Partial<BaziPillar> = {}): BaziSegment => ({
  start: day(a), end: day(b), tone, relations: relations.map(([kind, p]) => ({ kind, pillar: p })), pillar: pillar(extra),
});
const council = (months: BaziSegment[], bazi: Partial<CouncilResponse["bazi"]> = {}): CouncilResponse => ({
  bazi: {
    day_master: "丁", pillars: { year: pillar(), month: pillar(), day: pillar({ ten_god: null }), hour: null }, alternatives: [], warnings: [],
    true_solar_time: null, luck: null, months, years: [], ...bazi,
  },
  numerology: { school: "phillips", ruling_number: 10, digit_counts: {}, arrows: [], first_peak_age: 26 },
});
const keyDate = (at: number, tone: Tone, half = 2): KeyDate => ({
  date: day(at), percentile: 90, start: day(at - half), end: day(at + half), tone, lead: null, contacts: [],
});
const semester = (...dates: KeyDate[]) => ({ dates }) as unknown as Semester;
const loads = (value: (i: number) => number, n = 182) => Array.from({ length: n }, (_, i) => ({ date: day(i), load: value(i), percentile: 50 }));

describe("síntesis", () => {
  it("compara sin promediar: coincide, difiere o no dice nada", () => {
    const table: [Tone, BaziTone, string][] = [
      ["roce", "roce", "coinciden"], ["apoyo", "apoyo", "coinciden"], ["roce", "apoyo", "difieren"], ["apoyo", "roce", "difieren"],
      ["roce", "mixto", "sin_senal"], ["apoyo", "parejo", "sin_senal"], ["foco", "roce", "sin_senal"], ["foco", "apoyo", "sin_senal"],
    ];
    for (const [tone, month, want] of table) expect(agreementOf(tone, month), `${tone}/${month}`).toBe(want);
  });
  it("busca el mes chino por fecha, con ambos extremos incluidos", () => {
    const months = [segment(0, 29, "roce"), segment(30, 60, "apoyo")];
    expect(segmentFor(months, day(29))).toBe(months[0]);
    expect(segmentFor(months, day(30))).toBe(months[1]);
    expect(segmentFor(months, day(61))).toBeNull();
  });
  it("anota cada fecha clave y cuenta los acuerdos, sin tocar las fechas", () => {
    const s = semester(keyDate(10, "roce"), keyDate(40, "roce"), keyDate(50, "foco"));
    const before = JSON.stringify(s);
    const notes = councilNotes(s, council([segment(0, 29, "roce"), segment(30, 60, "apoyo")]));
    expect(notes.map((n) => [n.date, n.agreement])).toEqual([[day(10), "coinciden"], [day(40), "difieren"], [day(50), "sin_senal"]]);
    expect(tally(notes)).toEqual({ coinciden: 1, difieren: 1, sin_senal: 1 });
    expect(JSON.stringify(s)).toBe(before);
  });
  it("omite una fecha fuera de los meses calculados", () => {
    expect(councilNotes(semester(keyDate(100, "roce")), council([segment(0, 29, "roce")]))).toEqual([]);
  });
});

describe("solicitud", () => {
  const birth: BirthData = { name: "Prueba", birth_date: "1995-05-10", birth_time: "10:30", latitude: -33.4, longitude: -70.7, timezone_offset: -4, tz_name: "America/Santiago", city: "Santiago" };
  const window = { start_date: "2027-01-04", end_date: "2027-07-04" };
  it("no envía nombre, ciudad ni latitud", () => {
    expect(councilRequest(birth, null, null, window)).toEqual({
      birth_date: "1995-05-10", birth_time: "10:30", birth_time_known: true, longitude: -70.7, timezone_offset: -4, tz_name: "America/Santiago", ...window,
    });
  });
  it("agrega sexo y residencia solo si existen", () => {
    const r = councilRequest({ ...birth, birth_time_known: false }, { latitude: 1, longitude: 2, tz_name: "Asia/Tokyo", label: "Tokio" }, "F", window);
    expect(r).toMatchObject({ sex: "F", residence_tz: "Asia/Tokyo", birth_time_known: false });
  });
});

describe("textos", () => {
  it("explica el mes por sus choques y armonías", () => {
    const s = segment(0, 29, "mixto", [["choque", "month"], ["choque", "day"], ["armonia", "year"], ["dano", "hour"]]);
    expect(monthCopy(s, "es")).toEqual({
      tema: "Dinero y recursos", consejo: "Ordena cobros, pagos y gastos",
      motivo: "Choca con tu trabajo y tu vida de pareja. Armoniza con tu entorno familiar.", ademas: "Desgaste con tus proyectos.",
    });
    expect(monthCopy(s, "en").motivo).toBe("Clashes with your work and your relationship. Harmonizes with your family circle.");
    expect(monthCopy(segment(0, 1, "parejo"), "es").motivo).toBe("Sin choques ni armonías con tu carta.");
  });
  it("nombra un pilar en palabras", () => {
    expect(pillarName(pillar(), "es")).toBe("Buey de metal yin");
    expect(pillarName(pillar(), "en")).toBe("Yin Metal Ox");
  });
  it("traduce los avisos y la segunda versión del día", () => {
    const c = council([], { warnings: ["hour_boundary", "algo_nuevo"], alternatives: [{ reason: "day_change_23", day: pillar() }] });
    const text = warningCopy(c, "es");
    expect(text).toHaveLength(2);
    expect(text[1]).toContain("辛丑, Buey de metal yin");
  });
  it("hay texto para todo lo que el motor puede entregar", () => {
    const gods = ["bi_jian", "jie_cai", "shi_shen", "shang_guan", "pian_cai", "zheng_cai", "qi_sha", "zheng_guan", "pian_yin", "zheng_yin"];
    for (const lang of ["es", "en"] as const) {
      for (const ten_god of gods) expect(monthCopy(segment(0, 1, "parejo", [], { ten_god }), lang).consejo).toBeTruthy();
      for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 22]) expect(rulingCopy(n, lang).tema).toBeTruthy();
      for (const digits of [[1, 2, 3], [4, 5, 6], [7, 8, 9], [1, 4, 7], [2, 5, 8], [3, 6, 9], [1, 5, 9], [3, 5, 7]]) {
        expect(arrowCopy({ digits, state: "complete" }, lang)).toBeTruthy();
        if (digits.join("") !== "123") expect(arrowCopy({ digits, state: "empty" }, lang)).toBeTruthy();
      }
    }
  });
});

describe("registro de aciertos", () => {
  const load = loads((i) => (i >= 70 && i <= 74 ? 5 : 40));
  const first = () => syncLog([], semester(keyDate(60, "roce")), [{ date: day(60), agreement: "coinciden", month: segment(30, 90, "roce") }], load, TODAY);

  it("guarda la fecha antes de que ocurra, junto a un tramo de control tranquilo y del mismo largo", () => {
    expect(first()).toEqual([
      { id: `clave-${day(58)}`, kind: "clave", start: day(58), end: day(62), tone: "roce", agreement: "coinciden", created: TODAY, answer: null, answered: null },
      { id: `control-${day(70)}`, kind: "control", start: day(70), end: day(74), tone: null, agreement: null, created: TODAY, answer: null, answered: null },
    ]);
  });
  it("no agrega fechas que ya empezaron", () => {
    expect(syncLog([], semester(keyDate(2, "roce")), [], load, TODAY)).toEqual([]);
    expect(syncLog([], semester(keyDate(3, "roce")), [], load, TODAY).map((e) => e.kind)).toEqual(["clave", "control"]);
  });
  it("no reescribe lo guardado aunque el cálculo se mueva unos días", () => {
    const log = first();
    expect(syncLog(log, semester(keyDate(61, "apoyo")), [], load, day(5))).toBe(log);
  });
  it("el control no pisa ninguna fecha clave ni otro control", () => {
    const s = semester(keyDate(60, "roce"), keyDate(72, "apoyo"), keyDate(110, "roce"));
    const log = syncLog([], s, [], load, TODAY);
    expect(log.filter((e) => e.kind === "clave")).toHaveLength(3);
    for (const a of log) for (const b of log) if (a !== b) expect(a.end < b.start || b.end < a.start, `${a.id} ${b.id}`).toBe(true);
  });
  it("pregunta solo cuando el tramo terminó, por orden de fecha", () => {
    const log = first();
    expect(dueQuestions(log, day(62))).toEqual([]);
    expect(dueQuestions(log, day(63)).map((e) => e.kind)).toEqual(["clave"]);
    expect(dueQuestions([...log].reverse(), day(90)).map((e) => e.kind)).toEqual(["clave", "control"]);
  });
  it("acepta una sola respuesta por tramo, y nunca antes de tiempo", () => {
    const log = first(), id = log[0].id;
    expect(answerLog(log, id, "si", day(60))[0].answer).toBeNull();
    const done = answerLog(log, id, "si", day(63));
    expect(done[0]).toMatchObject({ answer: "si", answered: day(63) });
    expect(answerLog(done, id, "no", day(64))[0].answer).toBe("si");
    expect(log[0].answer).toBeNull();
  });
  it("no muestra resultado hasta tener cinco respuestas de cada tipo", () => {
    const entry = (kind: LogEntry["kind"], i: number, answer: LogEntry["answer"]): LogEntry =>
      ({ id: `${kind}-${i}`, kind, start: day(i), end: day(i), tone: null, agreement: null, created: TODAY, answer, answered: null });
    const claves = (["si", "si", "si", "parte", "no"] as const).map((a, i) => entry("clave", i, a));
    const controles = (["si", "no", "no", "no"] as const).map((a, i) => entry("control", i + 10, a));
    expect(logSummary([...claves, ...controles, entry("control", 20, null)])).toMatchObject({ ready: false, missing: 1 });
    expect(logSummary([...claves, ...controles, entry("control", 20, "no")])).toEqual({
      clave: { total: 5, si: 3, parte: 1, no: 1 }, control: { total: 5, si: 1, parte: 0, no: 4 }, ready: true, missing: 0,
    });
  });
  it("se exporta como CSV", () => {
    const [head, row] = logCsv(first()).split("\n");
    expect(head).toBe("kind,start,end,tone,agreement,created,answer,answered");
    expect(row).toBe(`clave,${day(58)},${day(62)},roce,coinciden,${TODAY},,`);
  });
});

describe("memoria del navegador", () => {
  let store: Record<string, string>;
  let max: number;
  beforeEach(() => {
    store = {};
    max = Infinity;
    const has = (k: string) => Object.prototype.propertyIsEnumerable.call(store, k);
    const def = (k: string, value: unknown) => Object.defineProperty(store, k, { value, enumerable: false });
    def("getItem", (k: string) => (has(k) ? store[k] : null));
    def("removeItem", (k: string) => { delete store[k]; });
    def("setItem", (k: string, v: string) => {
      if (Object.keys(store).reduce((s, x) => s + (x === k ? 0 : store[x].length), v.length) > max) throw new Error("QuotaExceededError");
      store[k] = v;
    });
    vi.stubGlobal("localStorage", store);
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  const key = { start_date: "2027-01-04", end_date: "2027-07-04", tz_name: "America/Santiago", sex: null };
  const entry = { id: "clave-x", kind: "clave", start: day(1), end: day(2), tone: "roce", agreement: null, created: TODAY, answer: null, answered: null } as LogEntry;

  it("el consejo guardado vale solo para la misma ventana, zona y sexo", () => {
    const data = council([]);
    saveCouncil("a", key, data);
    expect(loadCouncil("a", key)).toEqual(data);
    for (const other of [{ sex: "F" as const }, { tz_name: "Asia/Tokyo" }, { start_date: "2027-01-05" }]) expect(loadCouncil("a", { ...key, ...other })).toBeNull();
    expect(loadCouncil("b", key)).toBeNull();
  });
  it("guarda y borra el sexo; descarta datos rotos", () => {
    saveSex("a", "F");
    expect(loadSex("a")).toBe("F");
    saveSex("a", null);
    expect(loadSex("a")).toBeNull();
    for (const k of ["astro_sex_a", "astro_log_v1:a", "astro_council_v1:a"]) store[k] = "{roto";
    expect([loadSex("a"), loadLog("a"), loadCouncil("a", key)]).toEqual([null, [], null]);
  });
  it("borrar la carta borra también su consejo, sexo y registro, sin tocar otra carta", () => {
    for (const id of ["a", "b"]) { saveSex(id, "M"); saveLog(id, [entry]); saveCouncil(id, key, council([])); }
    deleteChart("a");
    expect([loadSex("a"), loadLog("a"), loadCouncil("a", key)]).toEqual([null, [], null]);
    expect(loadLog("b")).toEqual([entry]);
  });
  it("con la memoria llena se borran cachés, nunca el registro, y avisa si no cupo", () => {
    max = 60_000;
    const id = saveChart({ name: "x" } as unknown as ChartResponse, { name: "x" } as BirthData);
    saveSex(id, "F");
    expect(saveLog(id, [entry])).toBe(true);
    saveSemester(id, { start_date: "a", end_date: "b", tz_name: null }, { pad: "y".repeat(58_000) } as unknown as TransitResponse);
    const many = Array.from({ length: 50 }, (_, i) => ({ ...entry, id: `clave-${i}` }));
    expect(saveLog(id, many)).toBe(true);
    expect(loadLog(id)).toHaveLength(50);
    expect(loadSex(id)).toBe("F");
    max = 10;
    expect(saveLog(id, many)).toBe(false);
  });
});
