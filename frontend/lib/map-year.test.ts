import { describe, expect, it } from "vitest";
import { mapYear, solarReturnYear } from "./map-year";

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);

describe("año que muestra la carta", () => {
  it("en diciembre pasa al año siguiente, para no dibujar once meses vacíos", () => {
    expect(mapYear(d(2026, 11, 30))).toBe(2026);
    expect(mapYear(d(2026, 12, 1))).toBe(2027);
    expect(mapYear(d(2027, 1, 1))).toBe(2027);
  });
  it("el retorno solar cambia el día del cumpleaños, no el 1 de enero", () => {
    expect(solarReturnYear("1990-06-15", d(2027, 6, 14))).toBe(2026);
    expect(solarReturnYear("1990-06-15", d(2027, 6, 15))).toBe(2027);
    expect(solarReturnYear("1990-12-31", d(2027, 1, 1))).toBe(2026);
  });
});
