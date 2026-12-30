import type { ChartResponse, BirthData, TransitResponse } from "./types";
import type { SavedResidence } from "./semester";
import type { BaziSex, CouncilResponse } from "./council";
import { mergeLog, type LogEntry } from "./hitlog";
import { isFact, mergeFacts, type Fact } from "./facts";

const PREFIX_CHART   = "astro_chart_";
const PREFIX_TRANSIT = "astro_transit_";
const PREFIX_BIRTH   = "astro_birth_";
const PREFIX_RESIDENCE = "astro_residence_";
const PREFIX_SEMESTER_BASE = "astro_semester_";
const PREFIX_SEMESTER = `${PREFIX_SEMESTER_BASE}v1:`;
const PREFIX_COUNCIL_BASE = "astro_council_";
const PREFIX_COUNCIL = `${PREFIX_COUNCIL_BASE}v1:`;
const PREFIX_SEX = "astro_sex_";
const PREFIX_FACTS = "astro_facts_v1:";
const PREFIX_LOG_BASE = "astro_log_";
const PREFIX_LOG = `${PREFIX_LOG_BASE}v1:`;

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// ── Chart ─────────────────────────────────────────────────────────────────────

export function saveChart(chart: ChartResponse, birthData: BirthData): string {
  const id = uid();
  try {
    localStorage.setItem(PREFIX_CHART + id, JSON.stringify(chart));
    localStorage.setItem(PREFIX_BIRTH + id, JSON.stringify(birthData));
  } catch {
    // localStorage lleno — limpiar entradas viejas
    pruneStorage();
    localStorage.setItem(PREFIX_CHART + id, JSON.stringify(chart));
    localStorage.setItem(PREFIX_BIRTH + id, JSON.stringify(birthData));
  }
  return id;
}

export function loadChart(id: string): { chart: ChartResponse; birthData: BirthData } | null {
  try {
    const chartStr = localStorage.getItem(PREFIX_CHART + id);
    const birthStr = localStorage.getItem(PREFIX_BIRTH + id);
    if (!chartStr || !birthStr) return null;
    return { chart: JSON.parse(chartStr), birthData: JSON.parse(birthStr) };
  } catch {
    return null;
  }
}

// ── Transits ──────────────────────────────────────────────────────────────────

export function saveTransits(id: string, transits: TransitResponse): void {
  try {
    localStorage.setItem(PREFIX_TRANSIT + id, JSON.stringify(transits));
  } catch {
    pruneStorage();
    localStorage.setItem(PREFIX_TRANSIT + id, JSON.stringify(transits));
  }
}

export function loadTransits(id: string): TransitResponse | null {
  try {
    const str = localStorage.getItem(PREFIX_TRANSIT + id);
    return str ? JSON.parse(str) : null;
  } catch {
    return null;
  }
}

// Tránsitos cacheados por año calendario — clave: astro_transit_v3:{id}_{year}
// Caché v3: invalida respuestas anteriores al incluir ángulos, pasadas múltiples y percentiles calibrados.
// v4: el año guardado va de enero a diciembre. v3 guardaba 12 meses móviles desde la carta.
const TRANSIT_YEAR_VERSION = "v4:";

export function saveYearTransits(id: string, year: number, transits: TransitResponse): void {
  const key = `${PREFIX_TRANSIT}${TRANSIT_YEAR_VERSION}${id}_${year}`;
  try {
    localStorage.setItem(key, JSON.stringify(transits));
  } catch {
    pruneStorage();
    try { localStorage.setItem(key, JSON.stringify(transits)); } catch { /* sin espacio: se usará solo en memoria */ }
  }
}

export function loadYearTransits(id: string, year: number): TransitResponse | null {
  try {
    const str = localStorage.getItem(`${PREFIX_TRANSIT}${TRANSIT_YEAR_VERSION}${id}_${year}`);
    return str ? JSON.parse(str) : null;
  } catch {
    return null;
  }
}

// ── Solar Return ──────────────────────────────────────────────────────────────
// Caché v2: invalida retornos solares antiguos calculados antes de corregir E1.

const PREFIX_SR_BASE = "astro_sr_";
const PREFIX_SR = `${PREFIX_SR_BASE}v2:`;

export function saveSolarReturn(id: string, chart: ChartResponse): void {
  try {
    localStorage.setItem(PREFIX_SR + id, JSON.stringify(chart));
  } catch {
    pruneStorage();
    localStorage.setItem(PREFIX_SR + id, JSON.stringify(chart));
  }
}

export function loadSolarReturn(id: string): ChartResponse | null {
  try {
    const s = localStorage.getItem(PREFIX_SR + id);
    return s ? JSON.parse(s) : null;
  } catch { return null; }
}

// ── Saved-chart list ─────────────────────────────────────────────────────────

export interface SavedChartMeta {
  id: string;
  name: string;
  birth_date: string;
  birth_time: string;
  ascendant: string;
  hasTransits: boolean;
}

function isTransitKeyForChart(key: string, id: string): boolean {
  if (!key.startsWith(PREFIX_TRANSIT)) return false;
  const rest = key.slice(PREFIX_TRANSIT.length);
  // Cubre claves sin versión ("astro_transit_{id}") y versionadas ("astro_transit_v2:{id}_{año}", "v3:", etc.)
  const unversioned = rest.replace(/^v\d+:/, "");
  return unversioned === id || unversioned.startsWith(`${id}_`);
}

function isSolarReturnKeyForChart(key: string, id: string): boolean {
  if (!key.startsWith(PREFIX_SR_BASE)) return false;
  const rest = key.slice(PREFIX_SR_BASE.length);
  // Cubre claves antiguas ("astro_sr_{id}") y versionadas ("astro_sr_v2:{id}" o "astro_sr_v2_{id}")
  const unversioned = rest.replace(/^v\d+[:_]/, "");
  return unversioned === id || unversioned.startsWith(`${id}_`);
}

function isSemesterKeyForChart(key: string, id: string): boolean {
  if (!key.startsWith(PREFIX_SEMESTER_BASE)) return false;
  const rest = key.slice(PREFIX_SEMESTER_BASE.length);
  // Cubre claves versionadas ("astro_semester_v1:{id}", "v2:", etc.) y sin versión ("astro_semester_{id}")
  const unversioned = rest.replace(/^v\d+:/, "");
  return unversioned === id;
}

function isCouncilKeyForChart(key: string, id: string): boolean {
  if (!key.startsWith(PREFIX_COUNCIL_BASE)) return false;
  const rest = key.slice(PREFIX_COUNCIL_BASE.length);
  const unversioned = rest.replace(/^v\d+:/, "");
  return unversioned === id;
}

function isLogKeyForChart(key: string, id: string): boolean {
  if (!key.startsWith(PREFIX_LOG_BASE)) return false;
  const rest = key.slice(PREFIX_LOG_BASE.length);
  const unversioned = rest.replace(/^v\d+:/, "");
  return unversioned === id;
}

export function listCharts(): SavedChartMeta[] {
  try {
    const keys = Object.keys(localStorage);
    const ids = keys
      .filter((k) => k.startsWith(PREFIX_CHART))
      .map((k) => k.slice(PREFIX_CHART.length));

    return ids
      .map((id): SavedChartMeta | null => {
        try {
          const chartStr = localStorage.getItem(PREFIX_CHART + id);
          if (!chartStr) return null;
          const chart = JSON.parse(chartStr) as ChartResponse;
          return {
            id,
            name: chart.name,
            birth_date: chart.birth_date,
            birth_time: chart.birth_time,
            ascendant: chart.ascendant.sign,
            hasTransits: keys.some(
              (k) =>
                k === PREFIX_TRANSIT + id ||
                k.startsWith(`${PREFIX_TRANSIT}${TRANSIT_YEAR_VERSION}${id}_`),
            ),
          };
        } catch {
          return null;
        }
      })
      .filter((x): x is SavedChartMeta => x !== null);
  } catch {
    return [];
  }
}

export function deleteChart(id: string): void {
  localStorage.removeItem(PREFIX_CHART + id);
  localStorage.removeItem(PREFIX_BIRTH + id);
  localStorage.removeItem(PREFIX_RESIDENCE + id);
  localStorage.removeItem(PREFIX_SEMESTER + id);
  localStorage.removeItem(PREFIX_COUNCIL + id);
  localStorage.removeItem(PREFIX_SEX + id);
  localStorage.removeItem(PREFIX_LOG + id);
  localStorage.removeItem(PREFIX_FACTS + id);
  Object.keys(localStorage)
    .filter(
      (k) =>
        isTransitKeyForChart(k, id) ||
        isSolarReturnKeyForChart(k, id) ||
        isSemesterKeyForChart(k, id) ||
        isCouncilKeyForChart(k, id) ||
        isLogKeyForChart(k, id),
    )
    .forEach((k) => localStorage.removeItem(k));
}

// ── Housekeeping ──────────────────────────────────────────────────────────────

function pruneStorage(): void {
  // Solo borra cachés que se pueden recalcular. Nunca cartas, datos de nacimiento, residencia, sexo, registro ni hechos.
  Object.keys(localStorage)
    .filter(
      (k) =>
        k.startsWith(PREFIX_SEMESTER_BASE) ||
        k.startsWith(PREFIX_COUNCIL_BASE) ||
        k.startsWith(PREFIX_TRANSIT) ||
        k.startsWith(PREFIX_SR_BASE),
    )
    .forEach((k) => localStorage.removeItem(k));
}

// ── Residencia y semestre (SPEC-004 §5.5) ─────────────────────────────────────

export interface SemesterCacheKey {
  start_date: string;
  end_date: string;
  tz_name: string | null;
}

interface SemesterCacheEntry {
  key: SemesterCacheKey;
  data: TransitResponse;
}

function isValidSavedResidence(value: unknown): value is SavedResidence {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.latitude === "number" &&
    Number.isFinite(candidate.latitude) &&
    typeof candidate.longitude === "number" &&
    Number.isFinite(candidate.longitude) &&
    typeof candidate.tz_name === "string" &&
    candidate.tz_name.trim().length > 0 &&
    typeof candidate.label === "string"
  );
}

export function saveResidence(id: string, residence: SavedResidence): void {
  const storageKey = PREFIX_RESIDENCE + id;
  const serialized = JSON.stringify(residence);
  try {
    localStorage.setItem(storageKey, serialized);
  } catch {
    pruneStorage();
    try {
      localStorage.setItem(storageKey, serialized);
    } catch {
      /* sin espacio: se mantiene solo en memoria */
    }
  }
}

export function loadResidence(id: string): SavedResidence | null {
  try {
    const raw = localStorage.getItem(PREFIX_RESIDENCE + id);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidSavedResidence(parsed)) return null;
    return {
      latitude: parsed.latitude,
      longitude: parsed.longitude,
      tz_name: parsed.tz_name,
      label: parsed.label,
    };
  } catch {
    return null;
  }
}

export function saveSemester(
  id: string,
  key: SemesterCacheKey,
  data: TransitResponse,
): void {
  const storageKey = PREFIX_SEMESTER + id;
  const serialized = JSON.stringify({ key, data } satisfies SemesterCacheEntry);
  try {
    localStorage.setItem(storageKey, serialized);
  } catch {
    pruneStorage();
    try {
      localStorage.setItem(storageKey, serialized);
    } catch {
      /* sin espacio: se usará solo en memoria */
    }
  }
}

export function loadSemester(
  id: string,
  key: SemesterCacheKey,
): TransitResponse | null {
  try {
    const raw = localStorage.getItem(PREFIX_SEMESTER + id);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const entry = parsed as Partial<SemesterCacheEntry>;
    if (
      typeof entry.key !== "object" ||
      entry.key === null ||
      typeof entry.data !== "object" ||
      entry.data === null
    ) {
      return null;
    }
    if (
      entry.key.start_date !== key.start_date ||
      entry.key.end_date !== key.end_date ||
      entry.key.tz_name !== key.tz_name
    ) {
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

// ── Consejo, sexo y registro de aciertos (SPEC-005 §5.6) ──────────────────────

export interface CouncilCacheKey {
  start_date: string;
  end_date: string;
  tz_name: string | null;
  sex: BaziSex | null;
}

interface CouncilCacheEntry {
  key: CouncilCacheKey;
  data: CouncilResponse;
}

const VALID_LOG_KINDS = new Set(["clave", "control"]);
const VALID_LOG_TONES = new Set(["roce", "apoyo", "foco"]);
const VALID_LOG_AGREEMENTS = new Set(["coinciden", "difieren", "sin_senal"]);
const VALID_LOG_ANSWERS = new Set(["si", "parte", "no"]);

function isValidLogEntry(value: unknown): value is LogEntry {
  if (typeof value !== "object" || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === "string" &&
    typeof e.kind === "string" &&
    VALID_LOG_KINDS.has(e.kind) &&
    typeof e.start === "string" &&
    typeof e.end === "string" &&
    (e.tone === null || (typeof e.tone === "string" && VALID_LOG_TONES.has(e.tone))) &&
    (e.agreement === null ||
      (typeof e.agreement === "string" && VALID_LOG_AGREEMENTS.has(e.agreement))) &&
    typeof e.created === "string" &&
    (e.answer === null ||
      (typeof e.answer === "string" && VALID_LOG_ANSWERS.has(e.answer))) &&
    (e.answered === null || typeof e.answered === "string")
  );
}

export function saveCouncil(
  id: string,
  key: CouncilCacheKey,
  data: CouncilResponse,
): void {
  const storageKey = PREFIX_COUNCIL + id;
  const serialized = JSON.stringify({ key, data } satisfies CouncilCacheEntry);
  try {
    localStorage.setItem(storageKey, serialized);
  } catch {
    pruneStorage();
    try {
      localStorage.setItem(storageKey, serialized);
    } catch {
      /* sin espacio: se usará solo en memoria */
    }
  }
}

export function loadCouncil(
  id: string,
  key: CouncilCacheKey,
): CouncilResponse | null {
  try {
    const raw = localStorage.getItem(PREFIX_COUNCIL + id);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const entry = parsed as Partial<CouncilCacheEntry>;
    if (
      typeof entry.key !== "object" ||
      entry.key === null ||
      typeof entry.data !== "object" ||
      entry.data === null
    ) {
      return null;
    }
    if (
      entry.key.start_date !== key.start_date ||
      entry.key.end_date !== key.end_date ||
      entry.key.tz_name !== key.tz_name ||
      entry.key.sex !== key.sex
    ) {
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

export function saveSex(id: string, sex: BaziSex | null): void {
  const storageKey = PREFIX_SEX + id;
  if (sex === null) {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* ignorar si localStorage no está disponible */
    }
    return;
  }
  const serialized = JSON.stringify(sex);
  try {
    localStorage.setItem(storageKey, serialized);
  } catch {
    pruneStorage();
    try {
      localStorage.setItem(storageKey, serialized);
    } catch {
      /* sin espacio: se mantiene solo en memoria */
    }
  }
}

export function loadSex(id: string): BaziSex | null {
  try {
    const raw = localStorage.getItem(PREFIX_SEX + id);
    if (!raw) return null;
    if (raw === "F" || raw === "M") return raw;
    const parsed: unknown = JSON.parse(raw);
    return parsed === "F" || parsed === "M" ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLog(id: string, entries: LogEntry[]): boolean {
  const storageKey = PREFIX_LOG + id;
  const serialized = JSON.stringify(entries);
  try {
    localStorage.setItem(storageKey, serialized);
    return true;
  } catch {
    pruneStorage();
    try {
      localStorage.setItem(storageKey, serialized);
      return true;
    } catch {
      return false;
    }
  }
}

export function loadLog(id: string): LogEntry[] {
  try {
    const raw = localStorage.getItem(PREFIX_LOG + id);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidLogEntry);
  } catch {
    return [];
  }
}

// ── Hechos y respaldo (Ronda 4) ───────────────────────────────────────────────

export function loadFacts(id: string): Fact[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PREFIX_FACTS + id) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isFact) : [];
  } catch {
    return [];
  }
}

export function saveFacts(id: string, facts: Fact[]): boolean {
  return setKept(PREFIX_FACTS + id, JSON.stringify(facts));
}

/** Guarda algo que no se puede recalcular: si no hay espacio, primero borra cachés. */
function setKept(key: string, value: string): boolean {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      if (attempt === 0) pruneStorage();
    }
  }
  return false;
}

/** Lo que no se puede recalcular. Los cálculos guardados no van en el respaldo. */
const BACKUP_PREFIXES = [PREFIX_CHART, PREFIX_BIRTH, PREFIX_RESIDENCE, PREFIX_SEX, PREFIX_LOG, PREFIX_FACTS];

export function exportBackup(now: Date = new Date()): string {
  const items: Record<string, string> = {};
  for (const key of Object.keys(localStorage).sort()) {
    const value = localStorage.getItem(key);
    if (value !== null && BACKUP_PREFIXES.some((p) => key.startsWith(p))) items[key] = value;
  }
  return JSON.stringify({ app: "astroengine", version: 1, exported: now.toISOString(), items }, null, 1);
}

/** Completa lo que falta. No pisa lo que ya existe, y une los hechos y el registro de aciertos. */
export function importBackup(text: string): { restored: number; kept: number } | null {
  let items: unknown;
  try {
    const parsed = JSON.parse(text) as { app?: unknown; version?: unknown; items?: unknown };
    if (parsed?.app !== "astroengine" || parsed.version !== 1) return null;
    items = parsed.items;
  } catch {
    return null;
  }
  if (typeof items !== "object" || items === null || Array.isArray(items)) return null;
  let restored = 0;
  let kept = 0;
  for (const [key, value] of Object.entries(items)) {
    const prefix = BACKUP_PREFIXES.find((p) => key.startsWith(p));
    if (!prefix || typeof value !== "string") continue;
    const id = key.slice(prefix.length);
    const current = localStorage.getItem(key);
    let next = value;
    try {
      const incoming: unknown = JSON.parse(value);
      if (prefix === PREFIX_FACTS && Array.isArray(incoming)) {
        next = JSON.stringify(mergeFacts(loadFacts(id), incoming.filter(isFact)));
      } else if (prefix === PREFIX_LOG && Array.isArray(incoming)) {
        next = JSON.stringify(mergeLog(loadLog(id), incoming.filter(isValidLogEntry)));
      } else if (current !== null) {
        next = current;
      }
    } catch {
      continue;
    }
    if (next === current) kept++;
    else if (setKept(key, next)) restored++;
  }
  return { restored, kept };
}
