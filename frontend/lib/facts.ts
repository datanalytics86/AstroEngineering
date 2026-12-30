/**
 * Diario de hechos y prueba hacia atrás (Ronda 4). Puro: sin React, red ni localStorage.
 *
 * La prueba pregunta una sola cosa: ¿caen los hechos dentro de fechas clave más veces
 * que si el calendario se corriera al azar? Correr el calendario entero, en vez de sortear
 * días sueltos, respeta que los hechos y las fechas clave vienen en rachas.
 */
import { addDays, keyWindows, type AreaId } from "@/lib/semester";

export type FactTone = "bueno" | "malo" | "mixto";
export type FactArea = Exclude<AreaId, "ciclo">;

export interface Fact {
  id: string;
  date: string;
  note: string;
  area: FactArea | null;
  tone: FactTone | null;
  weight: 1 | 2 | 3;
  created: string;
}

export type FactDraft = Pick<Fact, "date" | "note" | "area" | "tone" | "weight">;

export const FACT_AREAS: FactArea[] = [
  "trabajo", "dinero", "vinculos", "hogar", "palabra", "energia", "identidad",
];
export const FACT_TONES: FactTone[] = ["bueno", "malo", "mixto"];
export const MAX_NOTE = 200;

const DAY = 86_400_000;
const toUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / DAY);

/** Acepta AAAA-MM-DD y DD-MM-AAAA (con - / o .). Devuelve null si el día no existe. */
export function parseFactDate(raw: string): string | null {
  const s = raw.trim();
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  const local = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : local ? [local[3], local[2], local[1]] : [];
  if (!y || !m || !d) return null;
  const out = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const t = toUtc(out);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === out ? out : null;
}

const plain = (s: string) =>
  s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const AREA_WORDS: Record<string, FactArea> = {
  trabajo: "trabajo", work: "trabajo", dinero: "dinero", money: "dinero",
  vinculos: "vinculos", vinculo: "vinculos", amor: "vinculos", relationships: "vinculos", bonds: "vinculos",
  hogar: "hogar", familia: "hogar", home: "hogar", family: "hogar",
  acuerdos: "palabra", acuerdo: "palabra", palabra: "palabra", agreements: "palabra",
  energia: "energia", salud: "energia", energy: "energia", health: "energia",
  identidad: "identidad", identity: "identidad",
};
const TONE_WORDS: Record<string, FactTone> = {
  bueno: "bueno", buena: "bueno", good: "bueno",
  malo: "malo", mala: "malo", bad: "malo",
  mixto: "mixto", mixta: "mixto", mixed: "mixto",
};

/** Una línea por hecho, campos separados por punto y coma o tabulación. El orden no importa. */
export function parseFacts(text: string): { drafts: FactDraft[]; badLines: number[] } {
  const drafts: FactDraft[] = [];
  const badLines: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const draft: FactDraft = { date: "", note: "", area: null, tone: null, weight: 2 };
    const notes: string[] = [];
    for (const field of line.split(/[;\t]/).map((f) => f.trim()).filter(Boolean)) {
      const date = parseFactDate(field);
      const word = plain(field);
      if (date && !draft.date) draft.date = date;
      else if (AREA_WORDS[word] && !draft.area) draft.area = AREA_WORDS[word];
      else if (TONE_WORDS[word] && !draft.tone) draft.tone = TONE_WORDS[word];
      else if (/^[123]$/.test(field)) draft.weight = Number(field) as 1 | 2 | 3;
      else notes.push(field);
    }
    draft.note = notes.join("; ").slice(0, MAX_NOTE);
    if (draft.date && draft.note) drafts.push(draft);
    else badLines.push(i + 1);
  });
  return { drafts, badLines };
}

/** Agrega sin repetir (misma fecha y mismo texto) y descarta fechas fuera de la vida hasta hoy. */
export function addFacts(
  current: Fact[],
  drafts: FactDraft[],
  opts: { birth: string; today: string; newId: () => string },
): { facts: Fact[]; added: number; outOfRange: number; repeated: number } {
  const seen = new Set(current.map((f) => `${f.date}|${plain(f.note)}`));
  const facts = [...current];
  let outOfRange = 0;
  let repeated = 0;
  for (const d of drafts) {
    const key = `${d.date}|${plain(d.note)}`;
    if (d.date < opts.birth || d.date > opts.today) outOfRange++;
    else if (seen.has(key)) repeated++;
    else {
      seen.add(key);
      facts.push({ ...d, id: opts.newId(), created: opts.today });
    }
  }
  facts.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { facts, added: facts.length - current.length, outOfRange, repeated };
}

export function isFact(value: unknown): value is Fact {
  if (typeof value !== "object" || value === null) return false;
  const f = value as Record<string, unknown>;
  return (
    typeof f.id === "string" &&
    typeof f.date === "string" &&
    parseFactDate(f.date) === f.date &&
    typeof f.note === "string" &&
    typeof f.created === "string" &&
    (f.area === null || FACT_AREAS.includes(f.area as FactArea)) &&
    (f.tone === null || FACT_TONES.includes(f.tone as FactTone)) &&
    (f.weight === 1 || f.weight === 2 || f.weight === 3)
  );
}

export function mergeFacts(a: Fact[], b: Fact[]): Fact[] {
  const byId = new Map([...b, ...a].map((f) => [f.id, f]));
  return [...byId.values()].sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id));
}

// ── Prueba hacia atrás ───────────────────────────────────────────────────────

export type MethodId = "actual" | "personal";
export interface History {
  start_date: string;
  methods: Record<MethodId, { load: number[]; percentile: number[] }>;
}

/** Años completos que cubren todos los hechos. */
export function historyRange(facts: Fact[]): { start_date: string; end_date: string } | null {
  if (facts.length === 0) return null;
  const dates = facts.map((f) => f.date).sort();
  return { start_date: `${dates[0].slice(0, 4)}-01-01`, end_date: `${dates[dates.length - 1].slice(0, 4)}-12-31` };
}

/** Días dentro de una fecha clave, con la misma regla de la pantalla, semestre por semestre. */
export function coveredDays(start: string, load: number[], percentile: number[]): boolean[] {
  const daily = load.map((l, i) => ({ date: addDays(start, i), load: l, percentile: percentile[i] }));
  const covered = new Array<boolean>(daily.length).fill(false);
  const halves = new Map<string, typeof daily>();
  for (const d of daily) {
    const key = `${d.date.slice(0, 4)}-${d.date.slice(5, 7) <= "06" ? 1 : 2}`;
    halves.set(key, [...(halves.get(key) ?? []), d]);
  }
  for (const half of halves.values()) {
    for (const w of keyWindows(half)) {
      for (let i = daysBetween(start, w.start); i <= daysBetween(start, w.end); i++) covered[i] = true;
    }
  }
  return covered;
}

export interface MethodResult {
  hits: number;
  total: number;
  /** Aciertos esperables por azar, en promedio. */
  expected: number;
  /** Parte de los calendarios corridos que igualan o superan los aciertos reales. */
  asGood: number;
  beatsChance: boolean;
}

/** Se prueban dos métodos: el umbral de 5 % se reparte entre ambos. */
export const THRESHOLD = 0.05 / 2;

export function testMethod(covered: boolean[], offsets: number[]): MethodResult {
  const n = covered.length;
  const count = (shift: number) => offsets.reduce((s, o) => s + (covered[(o + shift) % n] ? 1 : 0), 0);
  const hits = count(0);
  let sum = 0;
  let atLeast = 0;
  for (let s = 0; s < n; s++) {
    const h = s === 0 ? hits : count(s);
    sum += h;
    if (h >= hits) atLeast++;
  }
  const asGood = n > 0 ? atLeast / n : 1;
  return { hits, total: offsets.length, expected: n > 0 ? sum / n : 0, asGood, beatsChance: asGood <= THRESHOLD };
}

export function testFacts(facts: Fact[], history: History): Record<MethodId, MethodResult> {
  const run = (m: MethodId) => {
    const { load, percentile } = history.methods[m];
    const offsets = facts.map((f) => daysBetween(history.start_date, f.date)).filter((o) => o >= 0 && o < load.length);
    return testMethod(coveredDays(history.start_date, load, percentile), offsets);
  };
  return { actual: run("actual"), personal: run("personal") };
}

/** Cuántas veces mejor que el azar debe ser un método para notarlo con n hechos (docs/ronda4). */
export function detectable(n: number): number | null {
  if (n >= 238) return 1.5;
  if (n >= 71) return 2;
  if (n >= 34) return 2.5;
  if (n >= 23) return 3;
  return null;
}
