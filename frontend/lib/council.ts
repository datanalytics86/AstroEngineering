/**
 * Lógica pura del consejo (BaZi y numerología) para el sitio (SPEC-005 §5.4).
 * Sin React, sin localStorage, sin red y sin dependencias externas.
 */
import corpus from "./council-corpus.json";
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

type Lang = "es" | "en";
type LocalizedText = Record<Lang, string>;
type LocalizedTemaConsejo = Record<Lang, { tema: string; consejo: string }>;

interface CouncilCorpus {
  grupo_de_dios: Record<string, string>;
  meses: Record<string, LocalizedTemaConsejo>;
  areas: Record<PillarKey, LocalizedText>;
  relaciones: Record<RelationKind | "ninguna", LocalizedText>;
  acuerdo: Record<Agreement, LocalizedText>;
  elementos: Record<string, LocalizedText>;
  animales: Record<string, LocalizedText>;
  avisos: Record<string, LocalizedText>;
  regente: Record<string, LocalizedTemaConsejo>;
  flechas: Record<string, Partial<Record<"complete" | "empty", LocalizedText>>>;
}

const CORPUS = corpus as unknown as CouncilCorpus;

/** Une etiquetas de áreas con comas y la conjunción correspondiente al idioma. */
function joinAreas(items: string[], lang: Lang): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  const conj = lang === "es" ? "y" : "and";
  if (items.length === 2) return `${items[0]} ${conj} ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} ${conj} ${items[items.length - 1]}`;
}

/** Construye la frase para un tipo de relación si existen pilares afectados. */
function relationSentence(
  relations: BaziRelation[],
  kind: RelationKind,
  lang: Lang,
): string | null {
  const seen = new Set<PillarKey>();
  const labels: string[] = [];
  for (const rel of relations) {
    if (rel.kind !== kind || seen.has(rel.pillar)) continue;
    seen.add(rel.pillar);
    const label = CORPUS.areas[rel.pillar]?.[lang];
    if (label) labels.push(label);
  }
  if (labels.length === 0) return null;
  const template = CORPUS.relaciones[kind]?.[lang];
  if (!template) return null;
  return template.replace("{areas}", joinAreas(labels, lang));
}

/** Arma el cuerpo de POST /api/council sin enviar nombre, ciudad ni latitud. */
export function councilRequest(
  birth: BirthData,
  residence: SavedResidence | null,
  sex: BaziSex | null,
  window: { start_date: string; end_date: string },
): CouncilRequest {
  const req: CouncilRequest = {
    birth_date: birth.birth_date,
    birth_time: birth.birth_time,
    birth_time_known: birth.birth_time_known !== false,
    longitude: birth.longitude,
    timezone_offset: birth.timezone_offset,
    start_date: window.start_date,
    end_date: window.end_date,
  };
  const birthTz = birth.tz_name?.trim();
  if (birthTz) {
    req.tz_name = birthTz;
  }
  if (sex) {
    req.sex = sex;
  }
  const residenceTz = residence?.tz_name?.trim();
  if (residenceTz) {
    req.residence_tz = residenceTz;
  }
  return req;
}

/** Busca el tramo de BaZi que contiene la fecha YYYY-MM-DD (ambos extremos incluidos). */
export function segmentFor(
  segments: BaziSegment[],
  date: string,
): BaziSegment | null {
  for (const seg of segments) {
    if (seg.start <= date && date <= seg.end) {
      return seg;
    }
  }
  return null;
}

/** Compara el tono occidental de una fecha clave con el tono del mes chino. */
export function agreementOf(tone: Tone, monthTone: BaziTone): Agreement {
  if (
    (tone === "roce" && monthTone === "roce") ||
    (tone === "apoyo" && monthTone === "apoyo")
  ) {
    return "coinciden";
  }
  if (
    (tone === "roce" && monthTone === "apoyo") ||
    (tone === "apoyo" && monthTone === "roce")
  ) {
    return "difieren";
  }
  return "sin_senal";
}

/** Texto oficial del corpus para el grado de acuerdo entre tradiciones. */
export function agreementCopy(agreement: Agreement, lang: Lang): string {
  return CORPUS.acuerdo[agreement]?.[lang] ?? "";
}

/** Anota cada fecha clave con su mes chino y acuerdo, omitiendo fechas fuera de rango. */
export function councilNotes(
  semester: Semester,
  council: CouncilResponse,
): CouncilNote[] {
  const notes: CouncilNote[] = [];
  for (const kd of semester.dates) {
    const month = segmentFor(council.bazi.months, kd.date);
    if (!month) continue;
    notes.push({
      date: kd.date,
      agreement: agreementOf(kd.tone, month.tone),
      month,
    });
  }
  return notes;
}

/** Cuenta cuántas fechas coinciden, difieren o no muestran señal. */
export function tally(notes: CouncilNote[]): AgreementTally {
  const counts: AgreementTally = { coinciden: 0, difieren: 0, sin_senal: 0 };
  for (const note of notes) {
    counts[note.agreement] += 1;
  }
  return counts;
}

/** Traduce un tramo mensual de BaZi a tema, consejo, motivo y nota adicional. */
export function monthCopy(segment: BaziSegment, lang: Lang): MonthCopy {
  const group = segment.pillar.ten_god
    ? CORPUS.grupo_de_dios[segment.pillar.ten_god]
    : undefined;
  const base = group ? CORPUS.meses[group]?.[lang] : undefined;

  const primaryParts: string[] = [];
  for (const kind of ["choque", "armonia"] as const) {
    const sentence = relationSentence(segment.relations, kind, lang);
    if (sentence) primaryParts.push(sentence);
  }
  const motivo =
    primaryParts.length > 0
      ? primaryParts.join(" ")
      : CORPUS.relaciones.ninguna[lang];

  const extraParts: string[] = [];
  for (const kind of ["castigo", "dano"] as const) {
    const sentence = relationSentence(segment.relations, kind, lang);
    if (sentence) extraParts.push(sentence);
  }

  const copy: MonthCopy = {
    tema: base?.tema ?? "",
    consejo: base?.consejo ?? "",
    motivo,
  };
  if (extraParts.length > 0) {
    copy.ademas = extraParts.join(" ");
  }
  return copy;
}

/** Convierte un pilar en nombre legible (ej. "Buey de metal yin" / "Yin Metal Ox"). */
export function pillarName(pillar: BaziPillar, lang: Lang): string {
  const animal =
    CORPUS.animales[pillar.animal.toLowerCase()]?.[lang] ?? pillar.animal;
  const element =
    CORPUS.elementos[pillar.element.toLowerCase()]?.[lang] ?? pillar.element;
  const pol = pillar.polarity.toLowerCase();

  if (lang === "en") {
    const polTitle = pol ? `${pol[0].toUpperCase()}${pol.slice(1)}` : "";
    return `${polTitle} ${element} ${animal}`.trim();
  }
  return `${animal} de ${element.toLowerCase()} ${pol}`.trim();
}

/** Traduce los avisos conocidos y la versión alternativa de cambio de día a las 23:00. */
export function warningCopy(council: CouncilResponse, lang: Lang): string[] {
  const messages: string[] = [];

  for (const code of council.bazi.warnings) {
    if (code === "day_change_23") continue;
    const text = CORPUS.avisos[code]?.[lang];
    if (text) messages.push(text);
  }

  for (const alt of council.bazi.alternatives) {
    const template = CORPUS.avisos[alt.reason]?.[lang];
    if (!template) continue;
    const formattedPillar = `${alt.day.stem}${alt.day.branch}, ${pillarName(alt.day, lang)}`;
    messages.push(template.replace("{pilar}", formattedPillar));
  }

  return messages;
}

/** Tema y consejo del número regente según la escuela Phillips. */
export function rulingCopy(rulingNumber: number, lang: Lang): RulingCopy {
  const entry = CORPUS.regente[String(rulingNumber)]?.[lang];
  return entry
    ? { tema: entry.tema, consejo: entry.consejo }
    : { tema: "", consejo: "" };
}

/** Texto de una flecha numerológica completa o vacía, o null si no aplica. */
export function arrowCopy(arrow: NumerologyArrow, lang: Lang): string | null {
  const key = arrow.digits.join("");
  return CORPUS.flechas[key]?.[arrow.state]?.[lang] ?? null;
}
