/** Ronda 2.1: correcciones de la revisión de la Ronda 2. */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BirthData, ChartResponse, TransitResponse } from "@/lib/types";
import { verifyOwnerKey } from "@/lib/auth/owner";
import { addDays, buildSemester, previewSemester } from "@/lib/semester";
import { loadChart, loadResidence, saveChart, saveResidence, saveSemester } from "@/lib/storage";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** localStorage con un tope de caracteres, como el del navegador. */
function limitedStorage(max: number) {
  const store: Record<string, string> = {};
  const has = (k: string) => Object.prototype.propertyIsEnumerable.call(store, k);
  const def = (k: string, value: unknown) => Object.defineProperty(store, k, { value, enumerable: false });
  def("getItem", (k: string) => (has(k) ? store[k] : null));
  def("removeItem", (k: string) => { delete store[k]; });
  def("setItem", (k: string, v: string) => {
    const used = Object.keys(store).reduce((s, x) => s + (x === k ? 0 : store[x].length), 0);
    if (used + v.length > max) throw new Error("QuotaExceededError");
    store[k] = v;
  });
  return store;
}

describe("memoria del navegador llena", () => {
  it("borra cachés, nunca cartas ni residencia", () => {
    vi.stubGlobal("localStorage", limitedStorage(100_000));
    const pad = "x".repeat(10_000);
    const ids = Array.from({ length: 6 }, (_, i) =>
      saveChart({ name: `c${i}`, pad } as unknown as ChartResponse, { name: `c${i}` } as BirthData));
    const home = { latitude: 1, longitude: 2, tz_name: "Asia/Tokyo", label: "Tokio" };
    saveResidence(ids[0], home);
    const data = { pad: "y".repeat(30_000) } as unknown as TransitResponse;
    const key = { start_date: "2027-01-01", end_date: "2027-07-01", tz_name: "Asia/Tokyo" };
    saveSemester(ids[0], key, data);
    saveSemester(ids[1], key, data);
    expect(ids.map((id) => loadChart(id) !== null)).toEqual(ids.map(() => true));
    expect(loadResidence(ids[0])).toEqual(home);
  });
});

describe("vista sin Pro", () => {
  it("no acorta el tema de fondo", () => {
    const d = (i: number) => addDays("2027-01-04", i);
    const data = {
      daily_load: Array.from({ length: 182 }, (_, i) => ({ date: d(i), load: 20, percentile: 20 })),
      current_transits: [{
        transit_planet: "Neptuno", aspect_name: "Cuadratura", natal_planet: "Sol", nature: "tenso", score: 9,
        enters_orb: d(5), leaves_orb: d(150), exact_passes: [{ utc: `${d(80)}T12:00:00Z`, local_date: d(80), retrograde: false }],
      }],
    } as unknown as TransitResponse;
    const preview = previewSemester(data).background;
    expect(preview?.end).toBe(buildSemester(data).background?.end);
    expect(preview?.exact).toEqual([]);
  });
});

describe("clave del dueño", () => {
  it("tolera espacios y saltos de línea al copiarla", () => {
    vi.stubEnv("SESSION_SECRET", "b".repeat(40));
    vi.stubEnv("OWNER_ACCESS_KEY", `${"a".repeat(40)}\n`);
    expect(verifyOwnerKey("a".repeat(40))).toBe(true);
    expect(verifyOwnerKey(` ${"a".repeat(40)} `)).toBe(true);
    expect(verifyOwnerKey("a".repeat(39))).toBe(false);
  });
});
