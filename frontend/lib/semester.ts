/**
 * Lógica pura para la vista "Tus próximos 6 meses" (SPEC-004).
 * Esqueleto de Fase 0 — implementación asignada a A1.
 */
import type { BirthData, ChartResponse, Residence, TransitRequest, TransitResponse } from "./types";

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

export function addDays(_iso: string, _n: number): string {
  throw new Error("pendiente");
}

export function todayIn(_tz: string | null | undefined, _now?: Date): string {
  throw new Error("pendiente");
}

export function semesterWindow(
  _today: string,
  _days = 182,
): { start_date: string; end_date: string } {
  throw new Error("pendiente");
}

export const PREVIEW_DAYS = 30;

export function buildSemester(_data: TransitResponse, _maxRows = 14): Semester {
  throw new Error("pendiente");
}

export function previewSemester(
  _data: TransitResponse,
  _days = PREVIEW_DAYS,
  _maxRows = 14,
): Semester & { hiddenDates: number } {
  throw new Error("pendiente");
}

export function adviceFor(
  _natal: string,
  _tone: Tone,
  _lang: "es" | "en",
): { efecto: string; consejo: string } | null {
  throw new Error("pendiente");
}

export function backgroundCopy(
  _transit: string,
  _tone: Tone,
  _lang: "es" | "en",
): { titulo: string; consejo: string } | null {
  throw new Error("pendiente");
}

export function contactSentence(
  _contact: { transit: string; aspect: string; natal: string },
  _lang: "es" | "en",
): string {
  throw new Error("pendiente");
}

export function resolveResidence(
  _birth: BirthData,
  _saved: SavedResidence | null,
): { residence: SavedResidence | null; assumed: boolean } {
  throw new Error("pendiente");
}

export function semesterRequest(
  _chart: ChartResponse,
  _birth: BirthData,
  _residence: SavedResidence | null,
  _now?: Date,
): TransitRequest {
  throw new Error("pendiente");
}
