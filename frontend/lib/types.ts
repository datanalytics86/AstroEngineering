// ── Backend Input Types ────────────────────────────────────────────────────────

export interface BirthData {
  name: string;
  birth_date: string;       // "YYYY-MM-DD"
  birth_time: string;       // "HH:MM"
  latitude: number;
  longitude: number;
  timezone_offset: number;  // UTC offset en horas, ej: -4
  tz_name?: string;         // IANA, p.ej. America/Santiago
  city?: string;            // etiqueta humana del lugar (para PDF / portada)
  birth_time_known?: boolean; // si falta, se asume hora conocida
}

export interface Residence {
  latitude: number;
  longitude: number;
  tz_name: string;          // IANA, p.ej. America/Santiago
}

export interface PlaceHit {
  id: string;
  name: string;
  admin1: string;
  country_code: string;
  country_name: string;
  lat: number;
  lon: number;
  tz: string;
  population: number;
}

export interface TransitRequest {
  natal_planets: Pick<PlanetPosition, "name" | "longitude">[];
  start_date: string;       // "YYYY-MM-DD"
  end_date: string;         // "YYYY-MM-DD"
  latitude: number;
  longitude: number;
  residence?: Residence;
}

export interface SolarReturnRequest {
  natal_sun_longitude: number;
  year: number;
  latitude: number;
  longitude: number;
  timezone_offset: number;
  name?: string;
}

// ── Chart Response Types ───────────────────────────────────────────────────────

export interface PlanetPosition {
  name: string;
  symbol: string;
  longitude: number;        // 0-360, eclíptica
  sign: string;
  sign_symbol: string;
  degree_in_sign: number;
  degree_display: string;   // "24°14'02\""
  house: number;            // 1-12
  retrograde: boolean;
  speed: number;
}

export interface HouseCusp {
  number: number;           // 1-12
  cusp_longitude: number;
  sign: string;
  degree_display: string;
}

export interface AnglePoint {
  longitude: number;
  sign: string;
  degree_display: string;
}

export interface Aspect {
  planet1: string;
  planet2: string;
  aspect_name: string;
  aspect_symbol: string;
  exact_angle: number;
  actual_angle: number;
  orb: number;
  applying: boolean;
  nature: "armonioso" | "tenso" | "neutro" | "menor";
}

export interface ChartResponse {
  name: string;
  birth_date: string;
  birth_time: string;
  latitude: number;
  longitude: number;
  timezone_offset: number;
  tz_name?: string | null;
  utc_offset_used?: number | null;
  tz_warning?: string | null;
  chart_warning?: string | null;
  planets: PlanetPosition[];
  houses: HouseCusp[];
  ascendant: AnglePoint;
  midheaven: AnglePoint;
  aspects: Aspect[];
}

// ── Transit Response Types ─────────────────────────────────────────────────────

export type ImportanceLevel = "crítica" | "alta" | "media" | "baja";
export type NatureType = "armonioso" | "tenso" | "neutro" | "menor";
export type InterpNature = "constructivo" | "desafiante" | "transformador" | "expansivo";

export interface ExactPass {
  utc: string;                // "YYYY-MM-DDTHH:MM:SSZ"
  local_date: string | null;  // "YYYY-MM-DD" o null si no hay residencia
  retrograde: boolean;
}

export interface TransitEvent {
  transit_planet: string;
  transit_longitude: number;
  transit_sign: string;
  transit_retrograde?: boolean;
  natal_planet: string;
  natal_longitude: number;
  aspect_name: string;
  orb: number;
  applying: boolean;
  exact_date: string | null;  // ISO 8601
  exact_passes?: ExactPass[];
  enters_orb: string;         // "YYYY-MM-DD"
  leaves_orb: string;         // "YYYY-MM-DD"
  nature: NatureType;
  importance: ImportanceLevel;
  score: number;
}

export interface SkyPlanet {
  name: string;
  symbol: string;
  longitude: number;          // 0-360, eclíptica
  sign: string;
  sign_symbol: string;
  degree_in_sign: number;
  degree_display: string;
  retrograde: boolean;
  speed: number;              // °/día — negativo = retrógrado
}

export interface MonthlyForecast {
  month: string;              // "YYYY-MM"
  transits_active: TransitEvent[];
  intensity_score: number;    // 0-10
  dominant_theme: string;
  theme_summary: string;
  life_areas_affected: string[];
  sky?: SkyPlanet[];          // posiciones planetarias a mitad de mes (día 15)
}

export interface ChartSummary {
  headline: string;
  core_identity: string;
  emotional_nature: string;
  life_purpose: string;
  key_strengths: string[];
  key_challenges: string[];
  dominant_element: string;
  dominant_modality: string;
  house_emphasis: { house: number; domain: string; planet_count: number };
  stelliums: { sign: string; planets: string[] }[];
  notable_aspects: string[];
  advice: string;
}

/** Capa A del resumen Pro — cero jerga, misma voz que Tier -1. */
export interface HumanProSummary {
  headline: string;
  identity: string;
  emotion: string;
  purpose: string;
  strengths: string[];
  challenges: string[];
  advice: string;
  emphasis: string;
}

export interface IntensityReading {
  headline: string;
  body: string;
  peakLabels: string[];
}

export interface Tier1Reading {
  aspect: Aspect;
  impact: string;
}

// ── Topic Summary (freemium: 6 temas free + capa Pro) ─────────────────────────

export type TopicId =
  | "amor"
  | "dinero"
  | "trabajo"
  | "salud"
  | "familia"
  | "crecimiento";

export type StrengthLevel = "alta" | "media" | "desafio";

/** Badge humano del Preview PDF (mapeo de StrengthLevel). */
export type HumanBadge = "potencial_fuerte" | "equilibrado" | "area_practica";

export interface TopicSummary {
  id: TopicId;
  title: string;
  shortHeadline: string;
  paragraphs: string[];
  keywords: string[];
  strengthLevel: StrengthLevel;
  relatedPlanets: string[];
  relatedHouses: number[];
}

/** Una sección del Tier -1 Free PDF Preview — 100% lenguaje humano. */
export interface TierMinus1Section {
  id: TopicId;
  title: string;
  headline: string;
  paragraphs: string[];
  tips: string[];
  badge: HumanBadge;
  badgeLabel: string;
  keywords: string[];
}

/** Documento listo para renderizar el PDF Preview. */
export interface TierMinus1Content {
  name: string;
  firstName: string;
  lang: "es" | "en";
  coverKicker: string;
  coverTitle: string;
  coverLead: string;
  birthDateLabel: string;
  birthTimeLabel: string;
  birthPlace: string;
  sections: TierMinus1Section[];
  ctaKicker: string;
  ctaHeadline: string;
  ctaBody: string;
  ctaButton: string;
  ctaUrl: string;
  footer: string;
}

/** Punto mensual del Índice de Intensidad Personal. */
export interface IntensityPoint {
  month: string; // "YYYY-MM"
  value: number; // 0–10
  label: string;
}

export interface ExactAspectEvent {
  date: string;               // "YYYY-MM-DD"
  transit_planet: string;
  aspect: string;
  natal_planet: string;
  interpretation_key: string;
}

export interface RetroPeriod {
  planet: string;
  symbol: string;
  start_date: string;  // estación retrógrada, "YYYY-MM-DD"
  end_date: string;    // estación directa, "YYYY-MM-DD"
  start_sign: string;
  end_sign: string;
  days: number;
}

export interface DailyLoad {
  date: string;               // "YYYY-MM-DD"
  load: number;
  percentile: number;         // 0-100 con un decimal
}

export interface KeyEvent {
  date: string;
  kind: "eclipse_solar" | "eclipse_lunar" | "lunation";
  natal: string;
  orb: number;
  visible?: boolean | null;
  magnitude?: number | null;
}

export interface TransitResponse {
  current_transits: TransitEvent[];
  timeline: MonthlyForecast[];
  exact_aspects_calendar: ExactAspectEvent[];
  retro_periods?: RetroPeriod[];
  raw_intensity?: number[];
  daily_load?: DailyLoad[];
  key_events?: KeyEvent[];
}

// ── Interpretation Engine Types ────────────────────────────────────────────────

export interface TransitInterpretation {
  key: string;
  transit_planet: string;
  natal_planet: string;
  aspect: string;
  title: string;
  summary: string;
  detailed: string;
  life_areas: string[];
  nature: InterpNature;
  advice: string;
  duration_note: string;
}

// ── Natal Interpretation Types ─────────────────────────────────────────────────

export interface NatalInterpretation {
  title: string;
  subtitle?: string;
  principal: string;
  strengths: string[];
  challenges: string[];
  growth: string;
  keywords: string[];
  keyphrase: string;
  house_synthesis?: HouseSynthesis;
  angle_analysis?: AngleDeepAnalysis;
}

export type HouseTone = "constructive" | "challenging" | "transformative" | "latent";

/** Síntesis de una casa como unidad (planetas + regente + cúspide + ángulos). */
export interface HouseSynthesis {
  house: number;
  name: string;
  synthesis: string;
  ruler_condition: string;
  angular_connection: string;
  overall_tone: HouseTone;
}

/** Lectura profunda de ASC / MC / IC / DSC. */
export interface AngleDeepAnalysis {
  name: "ASC" | "DSC" | "MC" | "IC";
  title: string;
  subtitle: string;
  principal: string;
  ruler_condition: string;
  solar_relation?: string;
  strengths: string[];
  challenges: string[];
  growth: string;
  keywords: string[];
  keyphrase: string;
}

// ── Transit Executive Summary Types ───────────────────────────────────────────

export interface MajorCycle {
  planet: string;
  aspect: string;
  natal_planet: string;
  enters: string;
  leaves: string;
  headline: string;
  description: string;
  life_area: string;
}

export interface QuarterNarrative {
  quarter: string;        // "Q1 2026", "Q2 2026" …
  months: string;         // "Ene–Mar 2026"
  intensity: "alta" | "media" | "baja";
  narrative: string;
  key_transit: string;
}

export interface TransitExecutiveSummary {
  headline: string;
  year_theme: string;
  year_description: string;
  major_cycles: MajorCycle[];
  quarters: QuarterNarrative[];
  opportunities: string[];
  challenges: string[];
  integrating_advice: string;
  peak_month: string;
  peak_month_label: string;
}

export type ClickTarget =
  | { type: "planet"; planet: PlanetPosition; aspects: Aspect[] }
  | { type: "aspect"; aspect: Aspect }
  | { type: "house"; house: HouseCusp }
  | { type: "angle"; name: "ASC" | "DSC" | "MC" | "IC"; longitude: number; sign: string; degree_display: string }

// ── Mundane (astrología mundial / geopolítica) ─────────────────────────────────

export interface MundaneSkyBody {
  name: string;
  symbol: string;
  longitude: number;          // 0-360, eclíptica
  sign: string;
  sign_symbol: string;
  degree_in_sign: number;
  degree_display: string;
  retrograde: boolean;
  speed: number;
}

export type MundaneMatchType = "exact" | "phase";

export interface MundaneAnalog {
  id: string;                 // enlaza con el corpus bilingüe (mundane-corpus.ts)
  date: string;               // "YYYY-MM-DD"
  region: string;
  tags: string[];
  sky: MundaneSkyBody[];
  match_type: MundaneMatchType;   // "exact" (mismo aspecto) | "phase" (misma pareja, otra fase del ciclo)
  event_aspect: string | null;    // aspecto real del evento histórico (firmas de aspecto)
}

export interface NatalImpact {
  config_id: string;
  natal_planet: string;
  body: string;
  aspect: string;
  orb: number;
  importance: ImportanceLevel;
}

export type EclipseType = "solar" | "lunar";
export type EclipseSubtype = "total" | "anular" | "parcial" | "penumbral";

export interface AlignmentComponent {
  bodies: string[];          // par de cuerpos, ej. ["Júpiter", "Urano"]
  aspect: string;
  exact_date: string;        // "YYYY-MM-DD" — fecha exacta de ESE par individual
  orb: number;               // orbe recomputado en la exact_date del alineamiento
}

export interface MundaneConfiguration {
  id: string;
  exact_date: string;         // "YYYY-MM-DD"
  kind: "aspect" | "ingress" | "trigger" | "eclipse" | "alignment";
  bodies: string[];
  aspect: string | null;
  sign: string | null;
  longitudes: Record<string, number>;
  signature: Record<string, unknown>;
  sky: MundaneSkyBody[];
  analogs: MundaneAnalog[];
  themes: string[];           // temas agregados de LOS ANÁLOGOS de esta configuración (máx 6)
  window_start?: string;      // disparadores: primer día con orbe <= 2° / alineamientos: 1ª fecha exacta componente
  window_end?: string;        // disparadores: último día con orbe <= 2° / alineamientos: última fecha exacta componente
  eclipse_type?: EclipseType | null;         // eclipses: "solar" | "lunar"
  eclipse_subtype?: EclipseSubtype | null;   // eclipses: "total" | "anular" | "parcial" | "penumbral"
  components?: AlignmentComponent[] | null;      // alineamientos: aspectos de par que lo componen
  alignment_degree?: number | null;              // alineamientos: grado-en-signo común, si todos coinciden (±2.5°)
}

export interface CyclicIndexPoint {
  month: string;              // "YYYY-MM"
  value: number;               // suma de separaciones angulares (0-180°) de los 10 pares lentos
}

// ── Impacto por país (cartas nacionales, tradición de Campion) ────────────────

export interface CountryInfo {
  id: string;
  name_es: string;
  name_en: string;
}

export interface NationalChartNote {
  es: string;
  en: string;
}

export interface MundaneResponse {
  start_date: string;
  end_date: string;
  configurations: MundaneConfiguration[];
  probable_themes: string[];
  natal_impacts: NatalImpact[];
  cyclic_index: CyclicIndexPoint[];
  national_impacts?: NatalImpact[];
  national_planets?: PlanetPosition[];
  national_chart_note?: NationalChartNote | null;
}

// ── Calendario astrológico diario ───────────────────────────────────────────

export type CalendarEventType = "ingress" | "moon_phase" | "station" | "aspect" | "eclipse";
export type MoonPhaseName = "nueva" | "creciente" | "llena" | "menguante";
export type StationType = "retrograde" | "direct";

export interface CalendarEvent {
  type: CalendarEventType;
  body?: string | null;
  bodies?: string[] | null;
  sign?: string | null;
  phase?: MoonPhaseName | null;
  station?: StationType | null;
  aspect?: string | null;
  orb?: number | null;
  eclipse_type?: EclipseType | null;
  eclipse_subtype?: EclipseSubtype | null;
}

export interface CalendarBodyPos {
  sign: string;
  degree_in_sign: number;
  longitude?: number | null;
}

export interface CalendarFastPos {
  name: string;
  sign: string;
  degree_in_sign: number;
  retrograde: boolean;
}

export interface CalendarSlowSegment {
  name: string;
  sign: string;
  from_date: string;
  to_date: string;
  retrograde_mid: boolean;
}

export interface CalendarDay {
  date: string; // YYYY-MM-DD
  moon: CalendarBodyPos;
  sun: CalendarBodyPos;
  events: CalendarEvent[];
  fast: CalendarFastPos[];
}

export interface CalendarMonth {
  year: number;
  month: number;
  days: CalendarDay[];
  slow: CalendarSlowSegment[];
}

export interface CalendarResponse {
  months: CalendarMonth[];
}
