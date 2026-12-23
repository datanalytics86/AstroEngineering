import type { BirthData, ChartResponse } from "@/lib/types";

export interface NatalPoint {
  name: string;
  longitude: number;
}

/**
 * Construye los puntos natales que se envían a POST /api/transits.
 * Incluye Ascendente y MC cuando la hora de nacimiento es conocida
 * (o si el campo falta, por compatibilidad con cartas guardadas antes).
 */
export function natalPointsForTransits(
  chart: ChartResponse,
  birth?: Pick<BirthData, "birth_time_known"> | null,
): NatalPoint[] {
  const points: NatalPoint[] = (chart.planets || []).map((p) => ({
    name: p.name,
    longitude: p.longitude,
  }));

  if (birth?.birth_time_known !== false) {
    if (chart.ascendant && Number.isFinite(chart.ascendant.longitude)) {
      points.push({ name: "Ascendente", longitude: chart.ascendant.longitude });
    }
    if (chart.midheaven && Number.isFinite(chart.midheaven.longitude)) {
      points.push({ name: "MC", longitude: chart.midheaven.longitude });
    }
  }

  return points;
}
