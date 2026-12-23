import { describe, expect, it } from "vitest";
import type { BirthData, ChartResponse } from "@/lib/types";
import { decodeSharePayload, encodeSharePayload, shareChartUrl } from "@/lib/share";
import { natalPointsForTransits } from "@/lib/natal-points";

function toLegacyBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const baseBirth: BirthData = {
  name: "Carta Sintética",
  birth_date: "1990-05-15",
  birth_time: "14:30",
  latitude: -33.4489,
  longitude: -70.6693,
  timezone_offset: -4,
  city: "Santiago",
};

describe("share.ts · enlace compartido con birth_time_known (E4)", () => {
  it("preserva birth_time_known=false ida y vuelta", () => {
    const unknown: BirthData = {
      ...baseBirth,
      birth_time: "12:00",
      birth_time_known: false,
    };
    const token = encodeSharePayload(unknown);
    const decoded = decodeSharePayload(token);

    expect(decoded).not.toBeNull();
    expect(decoded?.name).toBe(unknown.name);
    expect(decoded?.birth_date).toBe(unknown.birth_date);
    expect(decoded?.birth_time).toBe("12:00");
    expect(decoded?.city).toBe("Santiago");
    expect(decoded?.birth_time_known).toBe(false);

    // Verifica que al pasar el resultado a natalPointsForTransits se omiten los ángulos
    const fakeChart = {
      planets: [{ name: "Sol", longitude: 54.6 }],
      ascendant: { longitude: 165.2 },
      midheaven: { longitude: 75.3 },
    } as unknown as ChartResponse;
    expect(natalPointsForTransits(fakeChart, decoded)).toEqual([{ name: "Sol", longitude: 54.6 }]);
  });

  it("preserva birth_time_known=true ida y vuelta y en shareChartUrl", () => {
    const known: BirthData = { ...baseBirth, birth_time_known: true };
    const url = new URL(shareChartUrl(known));
    const token = url.searchParams.get("share");
    expect(token).toBeTruthy();

    const decoded = decodeSharePayload(token!);
    expect(decoded?.birth_time_known).toBe(true);
    expect(decoded?.birth_time).toBe("14:30");
  });

  it("abre un enlace antiguo (7 campos sin bandera) y lo trata como hora conocida", () => {
    const legacyCompact = [
      baseBirth.name,
      baseBirth.birth_date,
      baseBirth.birth_time,
      String(baseBirth.latitude),
      String(baseBirth.longitude),
      String(baseBirth.timezone_offset),
      baseBirth.city ?? "",
    ].join("|");
    const legacyToken = toLegacyBase64Url(legacyCompact);
    const decoded = decodeSharePayload(legacyToken);

    expect(decoded).toEqual({
      name: "Carta Sintética",
      birth_date: "1990-05-15",
      birth_time: "14:30",
      latitude: -33.4489,
      longitude: -70.6693,
      timezone_offset: -4,
      city: "Santiago",
      birth_time_known: true,
    });
  });

  it("abre un enlace antiguo sin ciudad y lo trata como hora conocida", () => {
    const legacyCompact = "Sintética|1985-11-02|08:15|40.4168|-3.7038|1|";
    const decoded = decodeSharePayload(toLegacyBase64Url(legacyCompact));

    expect(decoded).not.toBeNull();
    expect(decoded?.city).toBeUndefined();
    expect(decoded?.birth_time_known).toBe(true);
  });
});
