/**
 * Lógica pura para la vista "Tus próximos 6 meses" (SPEC-004).
 * Sin React, sin localStorage, sin red y sin dependencias externas.
 */
import corpus from "./semester-corpus.json";
import { natalPointsForTransits } from "./natal-points";
import type {
  BirthData,
  ChartResponse,
  DailyLoad,
  ExactPass,
  Residence,
  TransitEvent,
  TransitRequest,
  TransitResponse,
} from "./types";

export type Tone = "roce" | "apoyo" | "foco";

export type AreaId =
  | "trabajo"
  | "dinero"
  | "vinculos"
  | "hogar"
  | "palabra"
  | "energia"
  | "identidad"
  | "ciclo";

export interface Contact {
  date: string | null;
  transit: string;
  aspect: string;
  natal: string;
  tone: Tone;
  retrograde: boolean;
  score: number;
}

export interface KeyDate {
  date: string;
  percentile: number;
  start: string;
  end: string;
  tone: Tone;
  lead: Contact | null;
  contacts: Contact[];
}

export interface Background {
  transit: string;
  aspect: string;
  natal: string;
  tone: Tone;
  start: string;
  end: string;
  exact: string[];
}

export interface RowBar {
  start: string;
  end: string;
  tone: Tone;
  exact: string[];
}

export interface SemesterRow {
  area: AreaId;
  transit: string;
  natal: string;
  score: number;
  bars: RowBar[];
}

export interface Week {
  start: string;
  percentile: number;
  keyDate: string | null;
}

export interface Semester {
  calmUntil: string | null;
  dates: KeyDate[];
  topDates: string[];
  background: Background | null;
  rows: SemesterRow[];
  hiddenRows: number;
  weeks: Week[];
}

export interface SavedResidence extends Residence {
  label: string;
}

export const PREVIEW_DAYS = 30;

const SEMESTER_DAYS = 182;
const MAX_KEY_DATES = 4;
const MIN_KEY_DATE_GAP = 10;
const MIN_PROMINENCE_RATIO = 0.1;
const MIN_PEAK_PERCENTILE = 60;
const WINDOW_LOAD_RATIO = 0.9;
const MAX_WINDOW_SIDE_DAYS = 7;
const CALM_PERCENTILE_LIMIT = 25;
const MIN_CALM_DAYS = 14;
const MS_PER_DAY = 86_400_000;

const MAJOR_ASPECTS = new Set([
  "Conjunción",
  "Sextil",
  "Cuadratura",
  "Trígono",
  "Oposición",
]);

const VALID_NATAL_POINTS = new Set([
  "Sol",
  "Luna",
  "Mercurio",
  "Venus",
  "Marte",
  "Júpiter",
  "Saturno",
  "Urano",
  "Neptuno",
  "Plutón",
  "Ascendente",
  "MC",
]);

const SLOW_PLANETS = new Set(["Saturno", "Urano", "Neptuno", "Plutón"]);

const PERSONAL_POINTS = new Set([
  "Sol",
  "Luna",
  "Mercurio",
  "Venus",
  "Marte",
  "Ascendente",
  "MC",
]);

const AREA_BY_NATAL: Record<string, AreaId> = {
  Saturno: "trabajo",
  MC: "trabajo",
  Júpiter: "dinero",
  Venus: "vinculos",
  Luna: "hogar",
  Mercurio: "palabra",
  Marte: "energia",
  Sol: "identidad",
  Ascendente: "identidad",
  Urano: "ciclo",
  Neptuno: "ciclo",
  Plutón: "ciclo",
};

const AREA_ORDER: AreaId[] = [
  "trabajo",
  "dinero",
  "vinculos",
  "hogar",
  "palabra",
  "energia",
  "identidad",
  "ciclo",
];

const TONE_TIE_ORDER: Tone[] = ["roce", "foco", "apoyo"];

const POINT_LABELS_ES: Record<string, string> = {
  Sol: "Sol",
  Luna: "Luna",
  Mercurio: "Mercurio",
  Venus: "Venus",
  Marte: "Marte",
  Júpiter: "Júpiter",
  Saturno: "Saturno",
  Urano: "Urano",
  Neptuno: "Neptuno",
  Plutón: "Plutón",
  Ascendente: "Ascendente",
  MC: "Medio Cielo",
};

const POINT_LABELS_EN: Record<string, string> = {
  Sol: "Sun",
  Luna: "Moon",
  Mercurio: "Mercury",
  Venus: "Venus",
  Marte: "Mars",
  Júpiter: "Jupiter",
  Saturno: "Saturn",
  Urano: "Uranus",
  Neptuno: "Neptune",
  Plutón: "Pluto",
  Ascendente: "Ascendant",
  MC: "Midheaven",
};

const ASPECT_PHRASES_ES: Record<string, string> = {
  Conjunción: "en conjunción con tu",
  Sextil: "en sextil a tu",
  Cuadratura: "en cuadratura a tu",
  Trígono: "en trígono a tu",
  Oposición: "en oposición a tu",
};

const ASPECT_PHRASES_EN: Record<string, string> = {
  Conjunción: "conjunct your",
  Sextil: "sextile your",
  Cuadratura: "square your",
  Trígono: "trine your",
  Oposición: "opposite your",
};

type AdviceEntry = { efecto: string; consejo: string };
type BackgroundEntry = { titulo: string; consejo: string };
type CorpusShape = {
  contactos: Record<string, Record<Tone, Record<"es" | "en", AdviceEntry>>>;
  fondo: Record<string, Record<Tone, Record<"es" | "en", BackgroundEntry>>>;
};

const CORPUS = corpus as unknown as CorpusShape;

function parseIsoUtcMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function diffDays(a: string, b: string): number {
  return Math.round((parseIsoUtcMs(a) - parseIsoUtcMs(b)) / MS_PER_DAY);
}

/** Suma días calendario en UTC sobre una fecha YYYY-MM-DD. */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  const year = String(dt.getUTCFullYear()).padStart(4, "0");
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Devuelve la fecha YYYY-MM-DD en la zona horaria IANA dada (o UTC si falta o es inválida). */
export function todayIn(tz: string | null | undefined, now: Date = new Date()): string {
  const zone = tz?.trim() || "UTC";
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) {
      return `${y}-${m}-${d}`;
    }
  } catch {
    // Zona IANA inválida: cae a UTC.
  }
  return now.toISOString().slice(0, 10);
}

/** Ventana inclusiva de `days` días (por defecto 182 = 26 semanas exactas). */
export function semesterWindow(
  today: string,
  days = SEMESTER_DAYS,
): { start_date: string; end_date: string } {
  const span = Math.max(1, days);
  return {
    start_date: today,
    end_date: addDays(today, span - 1),
  };
}

function isValidEvent(ev: TransitEvent): boolean {
  return MAJOR_ASPECTS.has(ev.aspect_name) && VALID_NATAL_POINTS.has(ev.natal_planet);
}

function toneFromEvent(ev: Pick<TransitEvent, "nature" | "aspect_name">): Tone {
  if (ev.nature === "tenso") return "roce";
  if (ev.nature === "armonioso") return "apoyo";
  if (ev.nature === "neutro") return "foco";
  if (ev.aspect_name === "Cuadratura" || ev.aspect_name === "Oposición") return "roce";
  if (ev.aspect_name === "Trígono" || ev.aspect_name === "Sextil") return "apoyo";
  return "foco";
}

function eventExactPasses(ev: TransitEvent): ExactPass[] {
  if (Array.isArray(ev.exact_passes)) {
    return ev.exact_passes;
  }
  if (ev.exact_date) {
    return [
      {
        utc: ev.exact_date,
        local_date: null,
        retrograde: Boolean(ev.transit_retrograde),
      },
    ];
  }
  return [];
}

function passDate(pass: ExactPass): string {
  return pass.local_date ?? pass.utc.slice(0, 10);
}

interface PeakCandidate {
  idx: number;
  prominence: number;
  load: number;
  percentile: number;
  date: string;
  start: string;
  end: string;
}

function findPeakCandidates(daily: DailyLoad[]): PeakCandidate[] {
  const n = daily.length;
  if (n < 3) return [];

  let maxLoad = 0;
  for (const d of daily) {
    if (d.load > maxLoad) maxLoad = d.load;
  }
  if (maxLoad <= 0) return [];

  const minProminence = MIN_PROMINENCE_RATIO * maxLoad;
  const candidates: PeakCandidate[] = [];

  let i = 0;
  while (i < n) {
    const h = daily[i].load;
    let r = i;
    while (r + 1 < n && daily[r + 1].load === h) {
      r++;
    }
    const l = i;
    i = r + 1;

    // El primer y el último día nunca son candidatos.
    if (l === 0 || r === n - 1) continue;
    if (daily[l - 1].load >= h || daily[r + 1].load >= h) continue;

    const idx = Math.floor((l + r) / 2);
    if (daily[idx].percentile < MIN_PEAK_PERCENTILE) continue;

    let leftMin = h;
    for (let j = idx - 1; j >= 0 && daily[j].load <= h; j--) {
      if (daily[j].load < leftMin) leftMin = daily[j].load;
    }

    let rightMin = h;
    for (let j = idx + 1; j < n && daily[j].load <= h; j++) {
      if (daily[j].load < rightMin) rightMin = daily[j].load;
    }

    const prominence = h - Math.max(leftMin, rightMin);
    if (prominence < minProminence) continue;

    const threshold = WINDOW_LOAD_RATIO * h;
    let left = idx;
    while (left > 0 && idx - left < MAX_WINDOW_SIDE_DAYS && daily[left - 1].load >= threshold) {
      left--;
    }
    let right = idx;
    while (
      right < n - 1 &&
      right - idx < MAX_WINDOW_SIDE_DAYS &&
      daily[right + 1].load >= threshold
    ) {
      right++;
    }

    candidates.push({
      idx,
      prominence,
      load: h,
      percentile: daily[idx].percentile,
      date: daily[idx].date,
      start: daily[left].date,
      end: daily[right].date,
    });
  }

  // Mayor a menor prominencia para selección codiciosa con separación >= 10 días.
  candidates.sort((a, b) => b.prominence - a.prominence || b.load - a.load || a.idx - b.idx);

  const selected: PeakCandidate[] = [];
  for (const cand of candidates) {
    if (selected.length >= MAX_KEY_DATES) break;
    if (selected.every((chosen) => Math.abs(cand.idx - chosen.idx) >= MIN_KEY_DATE_GAP)) {
      selected.push(cand);
    }
  }
  return selected;
}

interface WeightedContact {
  contact: Contact;
  weight: number;
}

function buildKeyDates(peaksByProminence: PeakCandidate[], validEvents: TransitEvent[]): KeyDate[] {
  const usedPairs = new Set<string>();
  const built: { idx: number; keyDate: KeyDate }[] = [];

  for (const peak of peaksByProminence) {
    const exactWeighted: WeightedContact[] = [];

    for (const ev of validEvents) {
      const tone = toneFromEvent(ev);
      for (const pass of eventExactPasses(ev)) {
        const d = passDate(pass);
        if (d < peak.start || d > peak.end) continue;
        const dist = Math.abs(diffDays(d, peak.date));
        const weight = ev.score * (1 - dist / 10);
        exactWeighted.push({
          contact: {
            date: d,
            transit: ev.transit_planet,
            aspect: ev.aspect_name,
            natal: ev.natal_planet,
            tone,
            retrograde: pass.retrograde,
            score: ev.score,
          },
          weight,
        });
      }
    }

    let pool: WeightedContact[];
    let contacts: Contact[];

    if (exactWeighted.length > 0) {
      pool = exactWeighted;
      contacts = [...exactWeighted]
        .sort(
          (a, b) =>
            (a.contact.date ?? "").localeCompare(b.contact.date ?? "") ||
            b.weight - a.weight ||
            b.contact.score - a.contact.score,
        )
        .map((w) => w.contact);
    } else {
      contacts = [];
      pool = [];
      for (const ev of validEvents) {
        if (ev.enters_orb <= peak.date && peak.date <= ev.leaves_orb) {
          pool.push({
            contact: {
              date: null,
              transit: ev.transit_planet,
              aspect: ev.aspect_name,
              natal: ev.natal_planet,
              tone: toneFromEvent(ev),
              retrograde: Boolean(ev.transit_retrograde),
              score: ev.score,
            },
            weight: ev.score,
          });
        }
      }
    }

    let tone: Tone = "foco";
    let lead: Contact | null = null;

    if (pool.length > 0) {
      const sums: Record<Tone, number> = { roce: 0, apoyo: 0, foco: 0 };
      for (const item of pool) {
        sums[item.contact.tone] += item.weight;
      }

      tone = TONE_TIE_ORDER[0];
      for (const candidateTone of TONE_TIE_ORDER.slice(1)) {
        if (sums[candidateTone] > sums[tone]) {
          tone = candidateTone;
        }
      }

      const byWeight = [...pool].sort(
        (a, b) => b.weight - a.weight || b.contact.score - a.contact.score,
      );

      const pairKey = (c: Contact) => `${c.natal}|${c.tone}`;

      const preferred = byWeight.find(
        (w) => w.contact.tone === tone && !usedPairs.has(pairKey(w.contact)),
      );
      if (preferred) {
        lead = preferred.contact;
      } else {
        const alternative = byWeight.find((w) => !usedPairs.has(pairKey(w.contact)));
        if (alternative) {
          lead = alternative.contact;
          tone = alternative.contact.tone;
        } else {
          const fallbackSameTone = byWeight.find((w) => w.contact.tone === tone);
          lead = (fallbackSameTone ?? byWeight[0]).contact;
        }
      }

      if (lead) {
        usedPairs.add(pairKey(lead));
      }
    }

    built.push({
      idx: peak.idx,
      keyDate: {
        date: peak.date,
        percentile: peak.percentile,
        start: peak.start,
        end: peak.end,
        tone,
        lead,
        contacts,
      },
    });
  }

  built.sort((a, b) => a.idx - b.idx);
  return built.map((b) => b.keyDate);
}

function selectTopDates(dates: KeyDate[]): string[] {
  return [...dates]
    .sort((a, b) => b.percentile - a.percentile || a.date.localeCompare(b.date))
    .slice(0, 2)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => d.date);
}

function buildWeeks(daily: DailyLoad[], dates: KeyDate[]): Week[] {
  const weeks: Week[] = [];
  for (let i = 0; i < daily.length; i += 7) {
    const slice = daily.slice(i, i + 7);
    const start = slice[0].date;
    const end = slice[slice.length - 1].date;
    let maxPct = slice[0].percentile;
    for (const d of slice) {
      if (d.percentile > maxPct) maxPct = d.percentile;
    }
    const found = dates.find((kd) => kd.date >= start && kd.date <= end);
    weeks.push({
      start,
      percentile: maxPct,
      keyDate: found ? found.date : null,
    });
  }
  return weeks;
}

function findCalmUntil(daily: DailyLoad[]): string | null {
  let count = 0;
  while (count < daily.length && daily[count].percentile < CALM_PERCENTILE_LIMIT) {
    count++;
  }
  return count >= MIN_CALM_DAYS ? daily[count - 1].date : null;
}

function selectBackground(validEvents: TransitEvent[]): Background | null {
  const candidates: { ev: TransitEvent; exact: string[]; personal: boolean }[] = [];

  for (const ev of validEvents) {
    if (!SLOW_PLANETS.has(ev.transit_planet)) continue;
    const exact = eventExactPasses(ev).map(passDate).sort();
    if (exact.length === 0) continue;
    candidates.push({
      ev,
      exact,
      personal: PERSONAL_POINTS.has(ev.natal_planet),
    });
  }

  if (candidates.length === 0) return null;

  candidates.sort(
    (a, b) => Number(b.personal) - Number(a.personal) || b.ev.score - a.ev.score,
  );

  const winner = candidates[0];
  return {
    transit: winner.ev.transit_planet,
    aspect: winner.ev.aspect_name,
    natal: winner.ev.natal_planet,
    tone: toneFromEvent(winner.ev),
    start: winner.ev.enters_orb,
    end: winner.ev.leaves_orb,
    exact: winner.exact,
  };
}

function buildAllRows(validEvents: TransitEvent[]): SemesterRow[] {
  const byPair = new Map<string, { transit: string; natal: string; events: TransitEvent[] }>();

  for (const ev of validEvents) {
    const key = `${ev.transit_planet}|${ev.natal_planet}`;
    const existing = byPair.get(key);
    if (existing) {
      existing.events.push(ev);
    } else {
      byPair.set(key, {
        transit: ev.transit_planet,
        natal: ev.natal_planet,
        events: [ev],
      });
    }
  }

  const rows: SemesterRow[] = [];
  for (const group of byPair.values()) {
    const bars: RowBar[] = group.events
      .map((ev) => ({
        start: ev.enters_orb,
        end: ev.leaves_orb,
        tone: toneFromEvent(ev),
        exact: eventExactPasses(ev).map(passDate).sort(),
      }))
      .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));

    let score = -Infinity;
    for (const ev of group.events) {
      if (ev.score > score) score = ev.score;
    }

    rows.push({
      area: AREA_BY_NATAL[group.natal] ?? "ciclo",
      transit: group.transit,
      natal: group.natal,
      score,
      bars,
    });
  }

  return rows;
}

function prioritizeAndSortRows(
  allRows: SemesterRow[],
  dates: KeyDate[],
  background: Background | null,
  maxRows: number,
): { rows: SemesterRow[]; hiddenRows: number } {
  const pinned = new Set<string>();
  for (const kd of dates) {
    if (kd.lead) {
      pinned.add(`${kd.lead.transit}|${kd.lead.natal}`);
    }
    for (const c of kd.contacts) {
      pinned.add(`${c.transit}|${c.natal}`);
    }
  }
  if (background) {
    pinned.add(`${background.transit}|${background.natal}`);
  }

  let selected = allRows;
  if (allRows.length > maxRows) {
    const prioritized = [...allRows].sort((a, b) => {
      const aPinned = pinned.has(`${a.transit}|${a.natal}`) ? 1 : 0;
      const bPinned = pinned.has(`${b.transit}|${b.natal}`) ? 1 : 0;
      if (bPinned !== aPinned) return bPinned - aPinned;

      const aNonCycle = a.area !== "ciclo" ? 1 : 0;
      const bNonCycle = b.area !== "ciclo" ? 1 : 0;
      if (bNonCycle !== aNonCycle) return bNonCycle - aNonCycle;

      return b.score - a.score;
    });
    selected = prioritized.slice(0, maxRows);
  }

  const hiddenRows = allRows.length - selected.length;
  const rows = [...selected].sort(
    (a, b) =>
      AREA_ORDER.indexOf(a.area) - AREA_ORDER.indexOf(b.area) ||
      b.score - a.score ||
      a.transit.localeCompare(b.transit) ||
      a.natal.localeCompare(b.natal),
  );

  return { rows, hiddenRows };
}

/** Construye el resumen del semestre a partir de la respuesta de /api/transits. */
export function buildSemester(data: TransitResponse, maxRows = 14): Semester {
  const daily = data.daily_load ?? [];
  if (daily.length === 0) {
    return {
      calmUntil: null,
      dates: [],
      topDates: [],
      background: null,
      rows: [],
      hiddenRows: 0,
      weeks: [],
    };
  }

  const validEvents = (data.current_transits ?? []).filter(isValidEvent);
  const peaks = findPeakCandidates(daily);
  const dates = buildKeyDates(peaks, validEvents);
  const topDates = selectTopDates(dates);
  const weeks = buildWeeks(daily, dates);
  const calmUntil = findCalmUntil(daily);
  const background = selectBackground(validEvents);
  const allRows = buildAllRows(validEvents);
  const { rows, hiddenRows } = prioritizeAndSortRows(allRows, dates, background, maxRows);

  return {
    calmUntil,
    dates,
    topDates,
    background,
    rows,
    hiddenRows,
    weeks,
  };
}

/**
 * Vista sin Pro: calcula el semestre completo y recorta al día `days` (por defecto 30),
 * garantizando que ninguna fecha clave cambie al pasar a Pro.
 */
export function previewSemester(
  data: TransitResponse,
  days = PREVIEW_DAYS,
  maxRows = 14,
): Semester & { hiddenDates: number } {
  const daily = data.daily_load ?? [];
  const full = buildSemester(data, Infinity);

  if (daily.length === 0) {
    return { ...full, hiddenDates: 0 };
  }

  const count = Math.min(Math.max(1, days), daily.length);
  const previewDaily = daily.slice(0, count);
  const start = previewDaily[0].date;
  const end = previewDaily[count - 1].date;

  const dates = full.dates.filter((d) => d.date <= end);
  const hiddenDates = full.dates.length - dates.length;
  const topDates = selectTopDates(dates);
  const weeks = buildWeeks(previewDaily, dates);

  let background: Background | null = null;
  if (full.background && full.background.start <= end && full.background.end >= start) {
    background = {
      ...full.background,
      end: full.background.end > end ? end : full.background.end,
      exact: full.background.exact.filter((d) => d >= start && d <= end),
    };
  }

  const clippedRows: SemesterRow[] = [];
  for (const row of full.rows) {
    const bars: RowBar[] = [];
    for (const bar of row.bars) {
      if (bar.start > end || bar.end < start) continue;
      bars.push({
        ...bar,
        start: bar.start < start ? start : bar.start,
        end: bar.end > end ? end : bar.end,
        exact: bar.exact.filter((d) => d >= start && d <= end),
      });
    }
    if (bars.length > 0) {
      clippedRows.push({ ...row, bars });
    }
  }

  const { rows, hiddenRows } = prioritizeAndSortRows(clippedRows, dates, background, maxRows);

  return {
    calmUntil: full.calmUntil,
    dates,
    topDates,
    background,
    rows,
    hiddenRows,
    weeks,
    hiddenDates,
  };
}

/** Consejo y efecto para un punto natal y tono desde el corpus oficial. */
export function adviceFor(
  natal: string,
  tone: Tone,
  lang: "es" | "en",
): { efecto: string; consejo: string } | null {
  return CORPUS.contactos[natal]?.[tone]?.[lang] ?? null;
}

/** Título y consejo para el tema de fondo (planeta lento + tono) desde el corpus oficial. */
export function backgroundCopy(
  transit: string,
  tone: Tone,
  lang: "es" | "en",
): { titulo: string; consejo: string } | null {
  return CORPUS.fondo[transit]?.[tone]?.[lang] ?? null;
}

/** Frase legible del contacto en español o inglés. */
export function contactSentence(
  contact: { transit: string; aspect: string; natal: string },
  lang: "es" | "en",
): string {
  if (lang === "en") {
    const transit = POINT_LABELS_EN[contact.transit] ?? contact.transit;
    const aspect = ASPECT_PHRASES_EN[contact.aspect] ?? contact.aspect.toLowerCase();
    const natal = POINT_LABELS_EN[contact.natal] ?? contact.natal;
    return `${transit} ${aspect} ${natal}`;
  }
  const transit = POINT_LABELS_ES[contact.transit] ?? contact.transit;
  const aspect = ASPECT_PHRASES_ES[contact.aspect] ?? `en ${contact.aspect.toLowerCase()} a tu`;
  const natal = POINT_LABELS_ES[contact.natal] ?? contact.natal;
  return `${transit} ${aspect} ${natal}`;
}

/** Resuelve la residencia efectiva: usa la guardada o supone la ciudad natal si tiene zona IANA. */
export function resolveResidence(
  birth: BirthData,
  saved: SavedResidence | null,
): { residence: SavedResidence | null; assumed: boolean } {
  if (saved) {
    return { residence: saved, assumed: false };
  }
  const tz = birth.tz_name?.trim();
  if (!tz) {
    return { residence: null, assumed: true };
  }
  return {
    assumed: true,
    residence: {
      latitude: birth.latitude,
      longitude: birth.longitude,
      tz_name: tz,
      label: birth.city?.trim() || tz,
    },
  };
}

/** Arma la solicitud de 182 días para POST /api/transits con ángulos natales y residencia. */
export function semesterRequest(
  chart: ChartResponse,
  birth: BirthData,
  residence: SavedResidence | null,
  now?: Date,
): TransitRequest {
  const today = todayIn(residence?.tz_name ?? birth.tz_name, now);
  const { start_date, end_date } = semesterWindow(today, SEMESTER_DAYS);
  const req: TransitRequest = {
    natal_planets: natalPointsForTransits(chart, birth),
    start_date,
    end_date,
    latitude: birth.latitude,
    longitude: birth.longitude,
  };
  if (residence) {
    req.residence = {
      latitude: residence.latitude,
      longitude: residence.longitude,
      tz_name: residence.tz_name,
    };
  }
  return req;
}
