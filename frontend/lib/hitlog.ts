/**
 * Lógica pura del registro de aciertos (SPEC-005 §5.5).
 * Sin React, sin localStorage, sin red y sin dependencias externas.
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

const MS_PER_DAY = 86_400_000;
const CONTROL_MAX_OFFSET_DAYS = 60;
const MIN_ANSWERS_PER_KIND = 5;
const CSV_HEADER = "kind,start,end,tone,agreement,created,answer,answered";

interface DateSpan {
  start: string;
  end: string;
}

function parseIsoUtcMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function diffDays(a: string, b: string): number {
  return Math.round((parseIsoUtcMs(a) - parseIsoUtcMs(b)) / MS_PER_DAY);
}

function overlaps(a: DateSpan, b: DateSpan): boolean {
  return a.start <= b.end && b.start <= a.end;
}

/** Busca el tramo tranquilo del mismo largo con menor carga media dentro de ±60 días. */
function findControlSpan(
  kd: DateSpan,
  daily: DailyLoad[],
  keySpans: DateSpan[],
  takenSpans: DateSpan[],
  today: string,
): DateSpan | null {
  const len = diffDays(kd.end, kd.start) + 1;
  if (len < 1 || daily.length < len) return null;

  let best: { start: string; end: string; mean: number } | null = null;

  for (let i = 0; i <= daily.length - len; i++) {
    const start = daily[i].date;
    const end = daily[i + len - 1].date;

    if (start <= today) continue;
    if (diffDays(end, start) !== len - 1) continue;
    if (Math.abs(diffDays(start, kd.start)) > CONTROL_MAX_OFFSET_DAYS) continue;

    const candidate: DateSpan = { start, end };
    if (keySpans.some((span) => overlaps(candidate, span))) continue;
    if (takenSpans.some((span) => overlaps(candidate, span))) continue;

    let sum = 0;
    for (let j = i; j < i + len; j++) {
      sum += daily[j].load;
    }
    const mean = sum / len;

    if (best === null || mean < best.mean) {
      best = { start, end, mean };
    }
  }

  return best ? { start: best.start, end: best.end } : null;
}

/**
 * Incorpora fechas clave futuras que no se solapen con lo ya guardado y, por cada una,
 * un tramo de control tranquilo del mismo largo. Si no agrega nada, devuelve la misma referencia.
 */
export function syncLog(
  log: LogEntry[],
  semester: Semester,
  notes: CouncilNote[],
  dailyLoad: DailyLoad[],
  today: string,
): LogEntry[] {
  const agreementByDate = new Map<string, Agreement>(
    notes.map((n) => [n.date, n.agreement]),
  );
  const sortedDaily =
    dailyLoad.length <= 1
      ? dailyLoad
      : [...dailyLoad].sort((a, b) => a.date.localeCompare(b.date));

  const keySpans: DateSpan[] = semester.dates.map((kd) => ({
    start: kd.start,
    end: kd.end,
  }));

  const current: LogEntry[] = [...log];
  let added = false;

  for (const kd of semester.dates) {
    if (kd.start <= today) continue;
    if (current.some((entry) => overlaps(entry, kd))) continue;

    const claveEntry: LogEntry = {
      id: `clave-${kd.start}`,
      kind: "clave",
      start: kd.start,
      end: kd.end,
      tone: kd.tone,
      agreement: agreementByDate.get(kd.date) ?? null,
      created: today,
      answer: null,
      answered: null,
    };
    current.push(claveEntry);
    added = true;

    const controlSpan = findControlSpan(kd, sortedDaily, keySpans, current, today);
    if (controlSpan) {
      current.push({
        id: `control-${controlSpan.start}`,
        kind: "control",
        start: controlSpan.start,
        end: controlSpan.end,
        tone: null,
        agreement: null,
        created: today,
        answer: null,
        answered: null,
      });
    }
  }

  return added ? current : log;
}

/** Une lo guardado con lo que hay en memoria: otra pestaña pudo responder o agregar tramos. */
export function mergeLog(stored: LogEntry[], memory: LogEntry[]): LogEntry[] {
  const byId = new Map(stored.map((entry) => [entry.id, entry]));
  for (const entry of memory) {
    const saved = byId.get(entry.id);
    if (!saved || (saved.answer === null && entry.answer !== null)) byId.set(entry.id, entry);
  }
  return [...byId.values()];
}

/** Devuelve los tramos vencidos sin respuesta, del más antiguo al más reciente. */
export function dueQuestions(log: LogEntry[], today: string): LogEntry[] {
  return log
    .filter((entry) => entry.answer === null && entry.end < today)
    .sort(
      (a, b) =>
        a.start.localeCompare(b.start) ||
        a.end.localeCompare(b.end) ||
        a.id.localeCompare(b.id),
    );
}

/** Registra una respuesta definitiva si el tramo existe, terminó y aún no tenía respuesta. */
export function answerLog(
  log: LogEntry[],
  id: string,
  answer: LogAnswer,
  today: string,
): LogEntry[] {
  return log.map((entry) => {
    if (entry.id !== id || entry.answer !== null || entry.end >= today) {
      return entry;
    }
    return {
      ...entry,
      answer,
      answered: today,
    };
  });
}

/** Resume las respuestas registradas por tipo y si ya alcanza el mínimo para comparar. */
export function logSummary(log: LogEntry[]): LogSummary {
  const clave: LogBucketSummary = { total: 0, si: 0, parte: 0, no: 0 };
  const control: LogBucketSummary = { total: 0, si: 0, parte: 0, no: 0 };

  for (const entry of log) {
    if (entry.answer === null) continue;
    const bucket = entry.kind === "clave" ? clave : control;
    bucket.total += 1;
    bucket[entry.answer] += 1;
  }

  const missing =
    Math.max(0, MIN_ANSWERS_PER_KIND - clave.total) +
    Math.max(0, MIN_ANSWERS_PER_KIND - control.total);
  const ready =
    clave.total >= MIN_ANSWERS_PER_KIND &&
    control.total >= MIN_ANSWERS_PER_KIND;

  return { clave, control, ready, missing };
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Exporta el registro entregado como CSV con cabecera estándar. */
export function logCsv(log: LogEntry[]): string {
  const rows = log.map((entry) =>
    [
      entry.kind,
      entry.start,
      entry.end,
      entry.tone ?? "",
      entry.agreement ?? "",
      entry.created,
      entry.answer ?? "",
      entry.answered ?? "",
    ]
      .map(csvCell)
      .join(","),
  );
  return [CSV_HEADER, ...rows].join("\n");
}
