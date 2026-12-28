/**
 * Lógica pura del consejo (BaZi y numerología) para el sitio (SPEC-005 §5.4).
 * Esqueleto de Fase 0 — implementación asignada a A2.
 */
import type { SavedResidence, Semester, Tone } from "@/lib/semester";
import type { BirthData } from "@/lib/types";

export type BaziSex = "F" | "M";
export type BaziTone = "roce" | "apoyo" | "mixto" | "parejo";
export type PillarKey = "year" | "month" | "day" | "hour";
export type RelationKind = "choque" | "armonia" | "castigo" | "dano";
export type Agreement = "coinciden" | "difieren" | "sin_senal";

export interface BaziPillar {
  stem: string;
  branch: string;
  element: string;
  polarity: "yang" | "yin" | string;
  animal: string;
  hidden: string[];
  ten_god: string | null;
}

export interface BaziRelation {
  kind: RelationKind;
  pillar: PillarKey;
}

export interface BaziSegment {
  start: string;
  end: string;
  pillar: BaziPillar;
  relations: BaziRelation[];
  tone: BaziTone;
}

export interface BaziAlternative {
  reason: string;
  day: BaziPillar;
}

export interface BaziLuckCycle {
  start: string;
  end: string;
  pillar: BaziPillar;
}

export interface BaziLuck {
  direction: "forward" | "backward";
  start_years: number;
  start_months: number;
  approximate: boolean;
  cycles: BaziLuckCycle[];
}

export interface BaziResult {
  day_master: string;
  pillars: {
    year: BaziPillar;
    month: BaziPillar;
    day: BaziPillar;
    hour: BaziPillar | null;
  };
  alternatives: BaziAlternative[];
  warnings: string[];
  true_solar_time: string | null;
  luck: BaziLuck | null;
  months: BaziSegment[];
  years: BaziSegment[];
}

export interface NumerologyArrow {
  digits: number[];
  state: "complete" | "empty";
}

export interface NumerologyResult {
  school: "phillips";
  ruling_number: number;
  digit_counts: Record<string, number>;
  arrows: NumerologyArrow[];
  first_peak_age: number;
}

export interface CouncilResponse {
  bazi: BaziResult;
  numerology: NumerologyResult;
}

export interface CouncilRequest {
  birth_date: string;
  birth_time: string;
  birth_time_known: boolean;
  longitude: number;
  timezone_offset: number;
  tz_name?: string | null;
  sex?: BaziSex;
  residence_tz?: string;
  start_date: string;
  end_date: string;
}

export interface CouncilNote {
  date: string;
  agreement: Agreement;
  month: BaziSegment;
}

export interface AgreementTally {
  coinciden: number;
  difieren: number;
  sin_senal: number;
}

export interface MonthCopy {
  tema: string;
  consejo: string;
  motivo: string;
  ademas?: string;
}

export interface RulingCopy {
  tema: string;
  consejo: string;
}

export function councilRequest(
  _birth: BirthData,
  _residence: SavedResidence | null,
  _sex: BaziSex | null,
  _window: { start_date: string; end_date: string },
): CouncilRequest {
  throw new Error("pendiente");
}

export function segmentFor(
  _segments: BaziSegment[],
  _date: string,
): BaziSegment | null {
  throw new Error("pendiente");
}

export function agreementOf(_tone: Tone, _monthTone: BaziTone): Agreement {
  throw new Error("pendiente");
}

export function councilNotes(
  _semester: Semester,
  _council: CouncilResponse,
): CouncilNote[] {
  throw new Error("pendiente");
}

export function tally(_notes: CouncilNote[]): AgreementTally {
  throw new Error("pendiente");
}

export function monthCopy(_segment: BaziSegment, _lang: "es" | "en"): MonthCopy {
  throw new Error("pendiente");
}

export function pillarName(_pillar: BaziPillar, _lang: "es" | "en"): string {
  throw new Error("pendiente");
}

export function warningCopy(_council: CouncilResponse, _lang: "es" | "en"): string[] {
  throw new Error("pendiente");
}

export function rulingCopy(_rulingNumber: number, _lang: "es" | "en"): RulingCopy {
  throw new Error("pendiente");
}

export function arrowCopy(
  _arrow: NumerologyArrow,
  _lang: "es" | "en",
): string | null {
  throw new Error("pendiente");
}
