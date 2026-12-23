import { describe, expect, it } from "vitest";
import type { MonthlyForecast, TransitResponse } from "@/lib/types";
import { buildYearMapV2, noRepeatedHeadlines } from "./build-year-map";
import { rollingWindow } from "./window";

function fakeTransits(months: string[]): TransitResponse {
  const timeline: MonthlyForecast[] = months.map((month, i) => ({
    month,
    transits_active: [
      {
        transit_planet: "Saturno",
        transit_longitude: 0,
        transit_sign: "Piscis",
        natal_planet: "Sol",
        natal_longitude: 0,
        aspect_name: "cuadratura",
        orb: 1,
        applying: true,
        exact_date: `${month}-${String(10 + (i % 10)).padStart(2, "0")}`,
        enters_orb: `${month}-03`,
        leaves_orb: `${month}-18`,
        nature: i % 3 === 0 ? "tenso" : "armonioso",
        importance: "alta",
        score: 5 + i,
      },
    ],
    intensity_score: 3 + i,
    dominant_theme: "trabajo",
    theme_summary: "",
    life_areas_affected: ["trabajo"],
  }));
  return {
    current_transits: timeline.flatMap((m) => m.transits_active),
    timeline,
    exact_aspects_calendar: [],
    raw_intensity: timeline.map((m) => 4 + Number(m.month.slice(5)) * 0.8),
    key_events: [],
  };
}

describe("YearMapContent v2", () => {
  it("builds 12 months with relative climate and unique headlines", () => {
    const w = rollingWindow(new Date(Date.UTC(2026, 9, 5)));
    const map = buildYearMapV2({
      transits: fakeTransits(w.months),
      months: w.months,
      kind: "rolling12",
      lang: "es",
      currentMonthKey: w.start,
    });
    expect(map.months).toHaveLength(12);
    expect(map.window.start).toBe("2026-10");
    expect(noRepeatedHeadlines(map)).toBe(true);
    expect(map.climateMode).toBe("relative");
    expect(map.months.some((m) => m.climate === "apretado")).toBe(true);
  });

  it("omite eventos con exact_passes vacío y respalda local_date nulo con la fecha UTC", () => {
    const months = Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, "0")}`);
    const transits: TransitResponse = {
      current_transits: [
        {
          transit_planet: "Saturno",
          transit_longitude: 0,
          transit_sign: "Aries",
          natal_planet: "Sol",
          natal_longitude: 0,
          aspect_name: "Cuadratura",
          orb: 0.5,
          applying: true,
          exact_date: null,
          exact_passes: [],
          enters_orb: "2027-01-01",
          leaves_orb: "2027-02-01",
          nature: "tenso",
          importance: "alta",
          score: 80,
        },
        {
          transit_planet: "Júpiter",
          transit_longitude: 0,
          transit_sign: "Leo",
          natal_planet: "Luna",
          natal_longitude: 0,
          aspect_name: "Trígono",
          orb: 0.2,
          applying: true,
          exact_date: "2027-03-10T01:30:00Z",
          exact_passes: [{ utc: "2027-03-10T01:30:00Z", local_date: null, retrograde: false }],
          enters_orb: "2027-03-01",
          leaves_orb: "2027-03-20",
          nature: "armonioso",
          importance: "media",
          score: 40,
        },
        {
          // Evento legado sin exact_passes: debe respaldarse con exact_date
          transit_planet: "Urano",
          transit_longitude: 0,
          transit_sign: "Géminis",
          natal_planet: "Venus",
          natal_longitude: 0,
          aspect_name: "Sextil",
          orb: 0.1,
          applying: true,
          exact_date: "2027-05-04T12:00:00Z",
          enters_orb: "2027-04-20",
          leaves_orb: "2027-05-20",
          nature: "armonioso",
          importance: "alta",
          score: 60,
        },
      ],
      timeline: months.map((month) => ({
        month,
        transits_active: [],
        intensity_score: 5,
        dominant_theme: "",
        theme_summary: "",
        life_areas_affected: [],
      })),
      exact_aspects_calendar: [],
      raw_intensity: months.map((_, i) => i),
      key_events: [
        { date: "2027-04-06", kind: "lunation", natal: "Sol", orb: 0.4, visible: null, magnitude: null },
      ],
    };

    const map = buildYearMapV2({ transits, months, kind: "calendar", lang: "es", currentMonthKey: "2027-01" });
    expect(map.keyDates.map((k) => [k.date, k.technical?.transit])).toEqual([
      ["2027-03-10", "Júpiter"],
      ["2027-04-06", "lunation"],
      ["2027-05-04", "Urano"],
    ]);
  });
});
