/** Lee la salida de medir.py. Uso, desde frontend/:
 *  npx tsx --tsconfig tsconfig.json ../docs/ronda4/anexos/fechas.ts /tmp/series.json */
import { readFileSync } from "node:fs";
import { addDays, buildSemester } from "../../../frontend/lib/semester";
import type { TransitResponse } from "../../../frontend/lib/types";

const DIA = 86_400_000;
const INICIO = "2026-12-28";
const fechas = (s: number[]) =>
  buildSemester({
    daily_load: s.map((load, i) => ({ date: addDays(INICIO, i), load, percentile: 100 })),
    current_transits: [],
  } as unknown as TransitResponse).dates;
const n = (d: string) => (Date.parse(d) - Date.parse(INICIO)) / DIA;
const datos = JSON.parse(readFileSync(process.argv[2], "utf8")) as Record<string, Record<"a" | "b" | "c", number[]>[]>;

for (const [variante, personas] of Object.entries(datos)) {
  let total = 0, generacion = 0, desconocido = 0, dias = 0;
  for (const p of personas) {
    const a = fechas(p.a);
    const cerca = (s: number[], d: string) => fechas(s).some((x) => Math.abs(n(x.date) - n(d)) <= 3);
    for (const d of a) {
      total++;
      dias += n(d.end) - n(d.start) + 1;
      if (cerca(p.b, d.date)) generacion++;
      if (cerca(p.c, d.date)) desconocido++;
    }
  }
  const pct = (x: number, y: number) => `${((100 * x) / y).toFixed(1)} %`;
  console.log(variante, {
    fechas: total,
    "coincide con alguien de su generación": pct(generacion, total),
    "coincide con un desconocido": pct(desconocido, total),
    "días cubiertos": pct(dias, personas.length * 182),
  });
}
