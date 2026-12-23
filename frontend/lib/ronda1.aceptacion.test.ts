/** Aceptación de la Ronda 1 (SPEC-003), frontend. Contrato: NO modificar este archivo. */
import { describe, expect, it } from "vitest";
import type { BirthData, ChartResponse, TransitEvent, TransitResponse } from "@/lib/types";
import { natalPointsForTransits } from "@/lib/natal-points";
import { buildYearMapV2 } from "@/lib/pro/build-year-map";

const chart = {
  planets: [{ name: "Sol", longitude: 54.6 }, { name: "Luna", longitude: 120.1 }],
  ascendant: { longitude: 165.2 },
  midheaven: { longitude: 75.3 },
} as unknown as ChartResponse;

const birth: BirthData = {
  name: "Sintética", birth_date: "1990-05-15", birth_time: "14:30",
  latitude: -33.45, longitude: -70.67, timezone_offset: -4,
};

describe("E4 · puntos natales que se envían a /api/transits", () => {
  it("incluye Ascendente y MC cuando la hora es conocida", () => {
    const pts = natalPointsForTransits(chart, birth);
    expect(pts.map((p) => p.name)).toEqual(["Sol", "Luna", "Ascendente", "MC"]);
    expect(pts[2]).toEqual({ name: "Ascendente", longitude: 165.2 });
  });
  it("trata las cartas guardadas antes de este cambio como hora conocida", () => {
    expect(natalPointsForTransits(chart)).toHaveLength(4);
  });
  it("omite los ángulos si la persona no sabe su hora de nacimiento", () => {
    const pts = natalPointsForTransits(chart, { ...birth, birth_time_known: false });
    expect(pts.map((p) => p.name)).toEqual(["Sol", "Luna"]);
  });
});

function ev(i: number): TransitEvent {
  const month = String((i % 12) + 1).padStart(2, "0");
  const utc = `2027-${month}-15T12:00:00Z`;
  return {
    transit_planet: "Saturno", transit_longitude: 0, transit_sign: "Aries", natal_planet: "Sol",
    natal_longitude: 0, aspect_name: "Cuadratura", orb: 0.1, applying: true, exact_date: utc,
    exact_passes: [{ utc, local_date: null, retrograde: false }],
    enters_orb: `2027-${month}-01`, leaves_orb: `2027-${month}-28`,
    nature: "tenso", importance: "alta", score: 50 - i,
  };
}

describe("E5 · fechas clave del mapa del año", () => {
  const months = Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, "0")}`);
  const triple: TransitEvent = {
    ...ev(0), transit_planet: "Marte", score: 99, exact_date: "2027-01-22T11:00:00Z",
    exact_passes: [
      { utc: "2027-01-22T11:00:00Z", local_date: "2027-01-22", retrograde: true },
      { utc: "2027-06-06T02:36:00Z", local_date: "2027-06-05", retrograde: false },
    ],
  };
  const transits: TransitResponse = {
    current_transits: [triple, ...Array.from({ length: 40 }, (_, i) => ev(i))],
    timeline: months.map((month) => ({
      month, transits_active: [], intensity_score: 5, dominant_theme: "", theme_summary: "", life_areas_affected: [],
    })),
    exact_aspects_calendar: [],
    raw_intensity: months.map((_, i) => i),
    key_events: [
      { date: "2027-02-06", kind: "eclipse_solar", natal: "Sol", orb: 0.2, visible: true, magnitude: 0.7 },
      { date: "2027-08-17", kind: "eclipse_lunar", natal: "Luna", orb: 1.2, visible: null, magnitude: null },
    ],
  };
  const map = buildYearMapV2({ transits, months, kind: "calendar", lang: "es", currentMonthKey: "2027-01" });

  it("respeta el tope de 24 y queda en orden cronológico", () => {
    const dates = map.keyDates.map((k) => k.date);
    expect(dates.length).toBeLessThanOrEqual(24);
    expect(dates).toEqual([...dates].sort());
  });
  it("nunca deja fuera un eclipse", () => {
    const kinds = map.keyDates.map((k) => k.technical?.transit);
    expect(kinds).toContain("eclipse_solar");
    expect(kinds).toContain("eclipse_lunar");
  });
  it("muestra cada pasada, con fecha local cuando existe", () => {
    const mars = map.keyDates.filter((k) => k.technical?.transit === "Marte").map((k) => k.date);
    expect(mars).toEqual(["2027-01-22", "2027-06-05"]);
  });
});
