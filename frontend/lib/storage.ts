import type { ChartResponse, BirthData, TransitResponse, MundaneResponse, CalendarResponse } from "./types";
import type { SavedResidence } from "./semester";

const PREFIX_CHART   = "astro_chart_";
const PREFIX_TRANSIT = "astro_transit_";
const PREFIX_BIRTH   = "astro_birth_";
const PREFIX_MUNDANE = "astro_mundane_v6:";
const PREFIX_CALENDAR = "astro_calendar_v2:";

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
const TRANSIT_YEAR_VERSION = "v3:";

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

// ── Mundane (astrología mundial / geopolítica) ────────────────────────────────
// Caché v2: invalida las respuestas guardadas con el corpus histórico viejo
// (16 eventos, sin match_type/themes/cyclic_index) cuando se despliega este
// corpus ampliado y verificado (52 eventos).
// Caché v3: invalida v2 al añadir los disparadores rápidos de Marte (kind
// "trigger", window_start/window_end) — la forma de la respuesta cambió.
// Caché v4: invalida v3 al añadir eclipses (kind "eclipse").
// Caché v5: invalida v4 al añadir el modo "impacto por país" (national_impacts
// /national_planets/national_chart_note en la respuesta).

export type MundaneMode = "world" | "natal" | "country";

// `id` es la carta guardada (modo "natal") o el id de país (modo "country");
// null/"" en modo "world".
function mundaneKey(year: number, mode: MundaneMode, id: string | null): string {
  return `${PREFIX_MUNDANE}${year}_${mode}_${id ?? "world"}`;
}

export function saveMundane(
  year: number,
  mode: MundaneMode,
  id: string | null,
  data: MundaneResponse,
): void {
  const key = mundaneKey(year, mode, id);
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    pruneStorage();
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* sin espacio: se usará solo en memoria */ }
  }
}

export function loadMundane(
  year: number,
  mode: MundaneMode,
  id: string | null,
): MundaneResponse | null {
  try {
    const str = localStorage.getItem(mundaneKey(year, mode, id));
    return str ? JSON.parse(str) : null;
  } catch {
    return null;
  }
}

// ── Calendario astrológico diario ────────────────────────────────────────────

function calendarKey(year: number, month: number): string {
  return `${PREFIX_CALENDAR}${year}_${month}`;
}

export function saveCalendar(year: number, month: number, data: CalendarResponse): void {
  const key = calendarKey(year, month);
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    pruneStorage();
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* sin espacio: se usará solo en memoria */ }
  }
}

export function loadCalendar(year: number, month: number): CalendarResponse | null {
  try {
    const str = localStorage.getItem(calendarKey(year, month));
    return str ? JSON.parse(str) : null;
  } catch {
    return null;
  }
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
  Object.keys(localStorage)
    .filter((k) => isTransitKeyForChart(k, id) || isSolarReturnKeyForChart(k, id))
    .forEach((k) => localStorage.removeItem(k));
}

// ── AstroIngeniería Pro unlock (soft paywall, localStorage) ───────────────────
// Clave: astro_pro_{chartId}. Valor: { unlocked: true, at: ISO, expiresAt: ISO | null }
// expiresAt null = permanente. Por defecto 30 días desde el unlock.

const PREFIX_PRO = "astro_pro_";

export interface ProUnlockRecord {
  unlocked: boolean;
  at: string;
  expiresAt: string | null;
  sessionId?: string;
  source?: "soft" | "stripe";
}

export function isProUnlocked(_chartId: string): boolean {
  // H-12: el cliente no otorga Pro. Fuente de verdad: /api/pro/entitlements.
  return false;
}

export function unlockPro(
  _chartId: string,
  _permanentOrOpts: boolean | { permanent?: boolean; sessionId?: string; source?: "soft" | "stripe" } = false,
): void {
  // H-12: no-op. Pro solo existe con entitlement de servidor.
}

// ── Housekeeping ──────────────────────────────────────────────────────────────

function pruneStorage(): void {
  const keys = Object.keys(localStorage).filter(
    (k) =>
      k.startsWith(PREFIX_CHART) ||
      k.startsWith(PREFIX_TRANSIT) ||
      k.startsWith(PREFIX_BIRTH) ||
      k.startsWith(PREFIX_SR_BASE) ||
      k.startsWith(PREFIX_PRO)
  );
  // Eliminar las 5 entradas más antiguas
  keys.slice(0, 5).forEach((k) => localStorage.removeItem(k));
}

// ── Residencia y semestre (SPEC-004 §5.5 — esqueletos de Fase 0, A2 implementa) ──

export interface SemesterCacheKey {
  start_date: string;
  end_date: string;
  tz_name: string | null;
}

export function saveResidence(_id: string, _residence: SavedResidence): void {
  throw new Error("pendiente");
}

export function loadResidence(_id: string): SavedResidence | null {
  throw new Error("pendiente");
}

export function saveSemester(
  _id: string,
  _key: SemesterCacheKey,
  _data: TransitResponse,
): void {
  throw new Error("pendiente");
}

export function loadSemester(
  _id: string,
  _key: SemesterCacheKey,
): TransitResponse | null {
  throw new Error("pendiente");
}
