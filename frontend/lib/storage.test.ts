import { beforeEach, describe, expect, it } from "vitest";
import type { BirthData, ChartResponse, TransitResponse } from "./types";
import {
  deleteChart,
  listCharts,
  loadSolarReturn,
  loadYearTransits,
  saveChart,
  saveSolarReturn,
  saveYearTransits,
} from "./storage";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  const storage: Record<string, unknown> = {
    get length() {
      return map.size;
    },
    clear() {
      for (const k of Array.from(map.keys())) {
        map.delete(k);
        delete storage[k];
      }
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
      delete storage[key];
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
      storage[key] = String(value);
    },
  };
  return storage as unknown as Storage;
}

const syntheticChart = {
  name: "Sintética",
  birth_date: "1990-05-15",
  birth_time: "14:30",
  latitude: -33.45,
  longitude: -70.67,
  timezone_offset: -4,
  planets: [],
  houses: [],
  ascendant: { longitude: 165.2, sign: "Virgo", degree_display: "15°12'" },
  midheaven: { longitude: 75.3, sign: "Géminis", degree_display: "15°18'" },
  aspects: [],
} as unknown as ChartResponse;

const syntheticBirth: BirthData = {
  name: "Sintética",
  birth_date: "1990-05-15",
  birth_time: "14:30",
  latitude: -33.45,
  longitude: -70.67,
  timezone_offset: -4,
  birth_time_known: true,
};

const syntheticTransits: TransitResponse = {
  current_transits: [],
  timeline: [],
  exact_aspects_calendar: [],
};

describe("storage · versionado y limpieza al borrar cartas", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it("guarda y lee tránsitos por año bajo v3 e invalida v2", () => {
    localStorage.setItem("astro_transit_v3:carta1_2027", JSON.stringify(syntheticTransits));
    expect(loadYearTransits("carta1", 2027)).toBeNull();

    saveYearTransits("carta1", 2027, syntheticTransits);
    expect(localStorage.getItem("astro_transit_v4:carta1_2027")).not.toBeNull();
    expect(loadYearTransits("carta1", 2027)).toEqual(syntheticTransits);
  });

  it("versiona el retorno solar e invalida claves sin versión", () => {
    localStorage.setItem("astro_sr_carta1", JSON.stringify(syntheticChart));
    expect(loadSolarReturn("carta1")).toBeNull();

    saveSolarReturn("carta1", syntheticChart);
    expect(localStorage.getItem("astro_sr_v2:carta1")).not.toBeNull();
    expect(loadSolarReturn("carta1")?.name).toBe("Sintética");
  });

  it("deleteChart elimina claves v2/v3 de tránsitos y versiones de retorno solar sin afectar otras cartas", () => {
    const id = saveChart(syntheticChart, syntheticBirth);
    const otherId = `${id}extra`;
    localStorage.setItem(`astro_chart_${otherId}`, JSON.stringify(syntheticChart));
    localStorage.setItem(`astro_birth_${otherId}`, JSON.stringify(syntheticBirth));
    localStorage.setItem(`astro_transit_${id}`, JSON.stringify(syntheticTransits));
    localStorage.setItem(`astro_transit_v3:${id}_2026`, JSON.stringify(syntheticTransits));
    saveYearTransits(id, 2027, syntheticTransits);
    saveYearTransits(otherId, 2027, syntheticTransits);
    localStorage.setItem(`astro_sr_${id}`, JSON.stringify(syntheticChart));
    saveSolarReturn(id, syntheticChart);
    saveSolarReturn(otherId, syntheticChart);

    expect(listCharts().find((c) => c.id === id)?.hasTransits).toBe(true);

    deleteChart(id);

    expect(localStorage.getItem(`astro_chart_${id}`)).toBeNull();
    expect(localStorage.getItem(`astro_birth_${id}`)).toBeNull();
    expect(localStorage.getItem(`astro_transit_${id}`)).toBeNull();
    expect(localStorage.getItem(`astro_transit_v3:${id}_2026`)).toBeNull();
    expect(localStorage.getItem(`astro_transit_v4:${id}_2027`)).toBeNull();
    expect(localStorage.getItem(`astro_sr_${id}`)).toBeNull();
    expect(localStorage.getItem(`astro_sr_v2:${id}`)).toBeNull();

    // La otra carta con prefijo compartido permanece intacta
    expect(localStorage.getItem(`astro_chart_${otherId}`)).not.toBeNull();
    expect(localStorage.getItem(`astro_transit_v4:${otherId}_2027`)).not.toBeNull();
    expect(localStorage.getItem(`astro_sr_v2:${otherId}`)).not.toBeNull();
  });
});
