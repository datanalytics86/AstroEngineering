/**
 * Lógica pura del registro de aciertos (SPEC-005 §5.5).
 * Esqueleto de Fase 0 — implementación asignada a A2.
 */
import type { Agreement, CouncilNote } from "@/lib/council";
import type { Semester, Tone } from "@/lib/semester";
import type { DailyLoad } from "@/lib/types";

export type LogKind = "clave" | "control";
export type LogAnswer = "si" | "parte" | "no";

export interface LogEntry {
  id: string;
  kind: LogKind;
  start: string;
  end: string;
  tone: Tone | null;
  agreement: Agreement | null;
  created: string;
  answer: LogAnswer | null;
  answered: string | null;
}

export interface LogBucketSummary {
  total: number;
  si: number;
  parte: number;
  no: number;
}

export interface LogSummary {
  clave: LogBucketSummary;
  control: LogBucketSummary;
  ready: boolean;
  missing: number;
}

export function syncLog(
  _log: LogEntry[],
  _semester: Semester,
  _notes: CouncilNote[],
  _dailyLoad: DailyLoad[],
  _today: string,
): LogEntry[] {
  throw new Error("pendiente");
}

export function dueQuestions(_log: LogEntry[], _today: string): LogEntry[] {
  throw new Error("pendiente");
}

export function answerLog(
  _log: LogEntry[],
  _id: string,
  _answer: LogAnswer,
  _today: string,
): LogEntry[] {
  throw new Error("pendiente");
}

export function logSummary(_log: LogEntry[]): LogSummary {
  throw new Error("pendiente");
}

export function logCsv(_log: LogEntry[]): string {
  throw new Error("pendiente");
}
