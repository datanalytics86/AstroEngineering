"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import type { BirthData, PlaceHit } from "@/lib/types";
import { useT } from "@/lib/i18n";

interface Props {
  onSubmit: (data: BirthData) => void;
  loading?: boolean;
  preset?: "einstein" | BirthData | null;
  autoSubmit?: boolean;
}

interface GeoAddress {
  country_code?: string;
  country?: string;
  state?: string;
  province?: string;
  region?: string;
  county?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  city_district?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  [key: string]: string | undefined;
}

interface GeoResult {
  display_name: string;
  lat: string;
  lon: string;
  address?: GeoAddress;
}

// Lookup de estado/provincia → zona IANA para países con múltiples zonas horarias.
// Evita que alguien de Los Ángeles reciba "America/New_York" y su Ascendente
// quede desplazado ~45° por error de zona.
const STATE_TZ: Record<string, string> = {
  // EE.UU.
  "Alabama": "America/Chicago",       "Alaska": "America/Anchorage",
  "Arizona": "America/Phoenix",       "Arkansas": "America/Chicago",
  "California": "America/Los_Angeles","Colorado": "America/Denver",
  "Connecticut": "America/New_York",  "Delaware": "America/New_York",
  "Florida": "America/New_York",      "Georgia": "America/New_York",
  "Hawaii": "Pacific/Honolulu",       "Idaho": "America/Denver",
  "Illinois": "America/Chicago",      "Indiana": "America/Indiana/Indianapolis",
  "Iowa": "America/Chicago",          "Kansas": "America/Chicago",
  "Kentucky": "America/New_York",     "Louisiana": "America/Chicago",
  "Maine": "America/New_York",        "Maryland": "America/New_York",
  "Massachusetts": "America/New_York","Michigan": "America/Detroit",
  "Minnesota": "America/Chicago",     "Mississippi": "America/Chicago",
  "Missouri": "America/Chicago",      "Montana": "America/Denver",
  "Nebraska": "America/Chicago",      "Nevada": "America/Los_Angeles",
  "New Hampshire": "America/New_York","New Jersey": "America/New_York",
  "New Mexico": "America/Denver",     "New York": "America/New_York",
  "North Carolina": "America/New_York","North Dakota": "America/Chicago",
  "Ohio": "America/New_York",         "Oklahoma": "America/Chicago",
  "Oregon": "America/Los_Angeles",    "Pennsylvania": "America/New_York",
  "Rhode Island": "America/New_York", "South Carolina": "America/New_York",
  "South Dakota": "America/Chicago",  "Tennessee": "America/Chicago",
  "Texas": "America/Chicago",         "Utah": "America/Denver",
  "Vermont": "America/New_York",      "Virginia": "America/New_York",
  "Washington": "America/Los_Angeles","West Virginia": "America/New_York",
  "Wisconsin": "America/Chicago",     "Wyoming": "America/Denver",
  // Canadá
  "British Columbia": "America/Vancouver", "Alberta": "America/Edmonton",
  "Saskatchewan": "America/Regina",        "Manitoba": "America/Winnipeg",
  "Ontario": "America/Toronto",            "Quebec": "America/Toronto",
  "New Brunswick": "America/Halifax",      "Nova Scotia": "America/Halifax",
  "Prince Edward Island": "America/Halifax","Newfoundland and Labrador": "America/St_Johns",
  // Australia
  "New South Wales": "Australia/Sydney",   "Victoria": "Australia/Melbourne",
  "Queensland": "Australia/Brisbane",      "South Australia": "Australia/Adelaide",
  "Western Australia": "Australia/Perth",  "Tasmania": "Australia/Hobart",
  "Northern Territory": "Australia/Darwin","Australian Capital Territory": "Australia/Sydney",
  // Brasil
  "São Paulo": "America/Sao_Paulo",     "Rio de Janeiro": "America/Sao_Paulo",
  "Minas Gerais": "America/Sao_Paulo",  "Bahia": "America/Bahia",
  "Rio Grande do Sul": "America/Sao_Paulo","Paraná": "America/Sao_Paulo",
  "Amazonas": "America/Manaus",         "Pará": "America/Belem",
  "Acre": "America/Rio_Branco",         "Mato Grosso": "America/Cuiaba",
  "Mato Grosso do Sul": "America/Campo_Grande",
  // México
  "Sonora": "America/Hermosillo",       "Chihuahua": "America/Chihuahua",
  "Sinaloa": "America/Mazatlan",        "Baja California": "America/Tijuana",
  "Baja California Sur": "America/Mazatlan",
};

// Lookup de zonas IANA por código de país (principales)
const COUNTRY_TZ: Record<string, string> = {
  cl: "America/Santiago",     ar: "America/Argentina/Buenos_Aires",
  pe: "America/Lima",         co: "America/Bogota",
  mx: "America/Mexico_City",  us: "America/New_York",
  gb: "Europe/London",        es: "Europe/Madrid",
  fr: "Europe/Paris",         de: "Europe/Berlin",
  it: "Europe/Rome",          pt: "Europe/Lisbon",
  br: "America/Sao_Paulo",    ve: "America/Caracas",
  bo: "America/La_Paz",       ec: "America/Guayaquil",
  py: "America/Asuncion",     uy: "America/Montevideo",
  gt: "America/Guatemala",    cr: "America/Costa_Rica",
  pa: "America/Panama",       cu: "America/Havana",
  do: "America/Santo_Domingo",pr: "America/Puerto_Rico",
  au: "Australia/Sydney",     nz: "Pacific/Auckland",
  jp: "Asia/Tokyo",           cn: "Asia/Shanghai",
  in: "Asia/Kolkata",         ru: "Europe/Moscow",
  za: "Africa/Johannesburg",  eg: "Africa/Cairo",
  ng: "Africa/Lagos",         ke: "Africa/Nairobi",
  ae: "Asia/Dubai",           sa: "Asia/Riyadh",
  tr: "Europe/Istanbul",      gr: "Europe/Athens",
  pl: "Europe/Warsaw",        nl: "Europe/Amsterdam",
  be: "Europe/Brussels",      ch: "Europe/Zurich",
  at: "Europe/Vienna",        se: "Europe/Stockholm",
  no: "Europe/Oslo",          dk: "Europe/Copenhagen",
  fi: "Europe/Helsinki",      hu: "Europe/Budapest",
  ro: "Europe/Bucharest",     ua: "Europe/Kiev",
  ca: "America/Toronto",
};

/** Dado un nombre IANA y una fecha de nacimiento, obtiene el offset UTC histórico en horas */
function getHistoricalOffset(ianaZone: string, birthDate: string): number | null {
  try {
    const date = new Date(`${birthDate}T12:00:00`);
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: ianaZone,
      timeZoneName: "shortOffset",
    });
    const parts = formatter.formatToParts(date);
    const tzPart = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    // tzPart tiene forma "GMT-4" o "GMT+5:30"
    const match = tzPart.match(/GMT([+-])(\d+)(?::(\d+))?/);
    if (!match) return null;
    const sign = match[1] === "+" ? 1 : -1;
    const hours = parseInt(match[2], 10);
    const minutes = match[3] ? parseInt(match[3], 10) : 0;
    return sign * (hours + minutes / 60);
  } catch {
    return null;
  }
}

/** Datos de la carta de Einstein para demo */
const DEMO_DATA = {
  name: "Albert Einstein",
  birth_date: "1879-03-14",
  birth_time: "11:30",
  city_search: "Ulm, Alemania",
  latitude: "48.4011",
  longitude: "9.9876",
  timezone_offset: "1",
  ianaZone: "Europe/Berlin",
};

// ── DatePicker custom ─────────────────────────────────────────────────────────

const MONTHS_ES = [
  "Enero","Febrero","Marzo","Abril","Mayo","Junio",
  "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre",
];

interface DatePickerProps {
  value: string;            // YYYY-MM-DD
  onChange: (v: string) => void;
  maxDate?: Date;
}

function DatePicker({ value, onChange, maxDate }: DatePickerProps) {
  const today = maxDate ?? new Date();
  const parsedDate = value ? new Date(value + "T12:00:00") : null;

  const [mode, setMode] = useState<"day" | "month" | "year">("day");
  const [viewYear, setViewYear]   = useState(parsedDate?.getFullYear() ?? today.getFullYear() - 30);
  const [viewMonth, setViewMonth] = useState(parsedDate?.getMonth() ?? today.getMonth());
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (!value) return;
    const d = new Date(value + "T12:00:00");
    if (Number.isNaN(d.getTime())) return;
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }, [value]);

  function formatDisplay(v: string): string {
    if (!v) return "";
    const d = new Date(v + "T12:00:00");
    return `${d.getDate()} ${MONTHS_ES[d.getMonth()].toLowerCase()} ${d.getFullYear()}`;
  }

  // Decade for year picker
  const decadeStart = Math.floor(viewYear / 10) * 10;

  // Build calendar days
  function buildDays(): (number | null)[] {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstDay + 6) % 7; // Mon-first
    const cells: (number | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }

  function selectDay(day: number) {
    const mm = String(viewMonth + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    onChange(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  }

  function isDisabled(day: number): boolean {
    const d = new Date(viewYear, viewMonth, day);
    return d > today;
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full bg-card border rounded-xl px-4 py-2.5 text-left text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--focus)]/30 ${
          open ? "border-[var(--ember)]" : "border-border hover:border-[var(--line-strong)]"
        } ${value ? "text-ink" : "text-ink-3"} font-mono`}
      >
        {value ? formatDisplay(value) : "Selecciona fecha"}
      </button>

      {open && (
        <div className="absolute z-50 mt-1.5 bg-card border border-border rounded-2xl shadow-card-md p-3 w-72">
          {/* Header de navegación */}
          <div className="flex items-center justify-between mb-2 gap-1">
            <button
              type="button"
              onClick={() => {
                if (mode === "day") {
                  const d = new Date(viewYear, viewMonth - 1, 1);
                  setViewYear(d.getFullYear()); setViewMonth(d.getMonth());
                } else if (mode === "month") {
                  setViewYear((y) => y - 1);
                } else {
                  setViewYear((y) => y - 10);
                }
              }}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-ink-2 hover:bg-elev text-sm"
            >‹</button>

            <button
              type="button"
              onClick={() => setMode(mode === "day" ? "month" : mode === "month" ? "year" : "year")}
              className="flex-1 text-center text-sm font-semibold text-ink hover:text-accent transition-colors px-2 py-1 rounded-lg hover:bg-elev"
            >
              {mode === "day"
                ? `${MONTHS_ES[viewMonth]} ${viewYear}`
                : mode === "month"
                  ? viewYear
                  : `${decadeStart} – ${decadeStart + 9}`}
            </button>

            <button
              type="button"
              onClick={() => {
                if (mode === "day") {
                  const d = new Date(viewYear, viewMonth + 1, 1);
                  setViewYear(d.getFullYear()); setViewMonth(d.getMonth());
                } else if (mode === "month") {
                  setViewYear((y) => y + 1);
                } else {
                  setViewYear((y) => y + 10);
                }
              }}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-ink-2 hover:bg-elev text-sm"
            >›</button>
          </div>

          {/* Vista: días */}
          {mode === "day" && (
            <>
              <div className="grid grid-cols-7 mb-1">
                {["Lu","Ma","Mi","Ju","Vi","Sá","Do"].map((d) => (
                  <div key={d} className="text-center text-xs text-ink-3 py-1 font-mono">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-0.5">
                {buildDays().map((day, i) => {
                  if (!day) return <div key={`e-${i}`} />;
                  const str = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                  const selected = value === str;
                  const disabled = isDisabled(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={disabled}
                      onClick={() => selectDay(day)}
                      className={`h-8 w-full rounded-lg text-xs font-mono transition-colors ${
                        selected
                          ? "bg-[var(--ember)] text-[var(--bg)] font-semibold"
                          : disabled
                            ? "text-ink-3 cursor-not-allowed"
                            : "text-ink-2 hover:bg-[var(--accent-soft)] hover:text-ink"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Vista: meses */}
          {mode === "month" && (
            <div className="grid grid-cols-3 gap-1">
              {MONTHS_ES.map((m, i) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { setViewMonth(i); setMode("day"); }}
                  className={`py-2 rounded-xl text-xs font-mono transition-colors ${
                    i === viewMonth
                      ? "bg-[var(--ember)] text-[var(--bg)] font-semibold"
                      : "text-ink-2 hover:bg-[var(--accent-soft)] hover:text-ink"
                  }`}
                >
                  {m.slice(0, 3)}
                </button>
              ))}
            </div>
          )}

          {/* Vista: años / décadas */}
          {mode === "year" && (
            <div className="grid grid-cols-4 gap-1">
              {Array.from({ length: 12 }, (_, i) => decadeStart - 1 + i).map((y) => (
                <button
                  key={y}
                  type="button"
                  disabled={y > today.getFullYear() || y < 1800}
                  onClick={() => { setViewYear(y); setMode("month"); }}
                  className={`py-2 rounded-xl text-xs font-mono transition-colors ${
                    y === viewYear
                      ? "bg-[var(--ember)] text-[var(--bg)] font-semibold"
                      : y > today.getFullYear() || y < 1800
                        ? "text-ink-3 cursor-not-allowed"
                        : "text-ink-2 hover:bg-[var(--accent-soft)] hover:text-ink"
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── TimePicker ────────────────────────────────────────────────────────────────
// Usa input[type=time] nativo: interfaz del navegador, validación automática,
// funciona en móvil con scroll wheel, devuelve siempre "HH:MM" en 24h.

interface TimePickerProps {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}

function TimePicker({ value, onChange, disabled }: TimePickerProps) {
  return (
    <input
      type="time"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={`w-full bg-card border rounded-xl px-4 py-2.5 text-sm font-mono text-ink
        focus:outline-none focus:ring-2 focus:ring-[var(--focus)]/30 focus:border-[var(--ember)]
        border-border transition-colors disabled:opacity-40 disabled:cursor-not-allowed
        hover:border-[var(--line-strong)]`}
    />
  );
}

// ── Componente principal ──────────────────────────────────────────────────────

export default function BirthDataForm({
  onSubmit,
  loading = false,
  preset = null,
  autoSubmit = false,
}: Props) {
  const { t } = useT();
  const presetApplied = useRef(false);
  const [form, setForm] = useState({
    name:            "",
    birth_date:      "",
    birth_time:      "",
    latitude:        "",
    longitude:       "",
    timezone_offset: "-4",
    city_search:     "",
  });
  const [ianaZone, setIanaZone]     = useState<string | null>(null);
  const [tzLabel, setTzLabel]       = useState<string | null>(null);
  const [timeUnknown, setTimeUnknown] = useState(
    () => typeof preset === "object" && preset !== null && preset.birth_time_known === false,
  );
  const [geoResults, setGeoResults] = useState<PlaceHit[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [demoToast, setDemoToast]   = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchAbort = useRef<AbortController | null>(null);
  const dropdownRef   = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Recalcular offset cuando cambia fecha o zona IANA
  const recalcTz = useCallback((zone: string, date: string) => {
    const offset = getHistoricalOffset(zone, date || "1990-01-01");
    if (offset !== null) {
      setForm((prev) => ({ ...prev, timezone_offset: String(offset) }));
      const sign = offset >= 0 ? "+" : "";
      const hrs = Math.floor(Math.abs(offset));
      const mins = Math.round((Math.abs(offset) - hrs) * 60);
      const label = mins > 0 ? `UTC${sign}${hrs}:${String(mins).padStart(2,"0")}` : `UTC${sign}${hrs}`;
      setTzLabel(`${zone.split("/").pop()?.replace("_"," ")} · ${label}`);
    }
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === "birth_date" && ianaZone) recalcTz(ianaZone, value);
  }

  function handleDateChange(v: string) {
    setForm((prev) => ({ ...prev, birth_date: v }));
    if (ianaZone) recalcTz(ianaZone, v);
  }

  function handleTimeChange(v: string) {
    setForm((prev) => ({ ...prev, birth_time: v }));
  }

  function handleCityChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, city_search: value }));
    setPlacesError(null);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (searchAbort.current) searchAbort.current.abort();
    if (value.length < 2) { setGeoResults([]); setShowDropdown(false); return; }

    searchTimeout.current = setTimeout(async () => {
      setGeoLoading(true);
      const ac = new AbortController();
      searchAbort.current = ac;
      try {
        const lang = typeof document !== "undefined" && document.documentElement.lang === "en" ? "en" : "es";
        const url = `/api/places?q=${encodeURIComponent(value)}&lang=${lang}&limit=8`;
        const res = await fetch(url, { signal: ac.signal });
        if (res.status === 429) {
          setPlacesError(t("form.rate_limited"));
          setGeoResults([]);
          setShowDropdown(false);
          return;
        }
        const data = await res.json();
        const hits: PlaceHit[] = Array.isArray(data) ? data : [];
        setGeoResults(hits);
        setShowDropdown(hits.length > 0);
        if (hits.length === 0) setPlacesError(t("form.places_empty"));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setGeoResults([]);
      } finally {
        setGeoLoading(false);
      }
    }, 250);
  }

  /** Formatea el resultado de Nominatim usando el objeto address estructurado.
   *  Muestra hasta 4 niveles: barrio/comuna · ciudad · región · país
   *  Ejemplo: "Santiago Centro · Santiago · Región Metropolitana · Chile" */
  function formatCityLabel(displayName: string, address?: GeoAddress): string {
    if (!address) {
      // Fallback: parsear display_name
      const parts = displayName.split(",").map((s) => s.trim()).filter((p) => !/^\d+$/.test(p));
      if (parts.length <= 1) return displayName;
      const country = parts[parts.length - 1];
      const region  = parts.length >= 3 ? parts[parts.length - 2] : null;
      return region ? `${parts[0]} · ${region} · ${country}` : `${parts[0]} · ${country}`;
    }

    // Nivel más fino disponible (barrio / comuna / distrito)
    const micro =
      address.neighbourhood ?? address.quarter ??
      address.suburb ?? address.city_district ?? null;

    // Ciudad / municipio
    const city =
      address.city ?? address.town ?? address.village ?? address.municipality ?? null;

    // Estado / región / provincia
    const region =
      address.state ?? address.region ?? address.province ?? address.county ?? null;

    // País
    const country = address.country ?? null;

    const parts = [micro, city, region, country].filter(Boolean) as string[];
    // Desduplicar partes consecutivas iguales (ej. ciudad = región en ciudades-estado)
    const deduped = parts.filter((p, i) => i === 0 || p !== parts[i - 1]);

    return deduped.length > 0 ? deduped.join(" · ") : displayName;
  }

  function selectCity(result: PlaceHit) {
    const lat = result.lat.toFixed(4);
    const lon = result.lon.toFixed(4);
    const birthDate = form.birth_date || "1990-01-01";
    const zone = result.tz || COUNTRY_TZ[result.country_code] || null;

    let newOffset = String(Math.max(-12, Math.min(12, Math.round(result.lon / 15))));
    let newLabel: string | null = null;

    if (zone) {
      const offset = getHistoricalOffset(zone, birthDate);
      if (offset !== null) {
        newOffset = String(offset);
        const sign = offset >= 0 ? "+" : "";
        const hrs = Math.floor(Math.abs(offset));
        const mins = Math.round((Math.abs(offset) - hrs) * 60);
        const label = mins > 0 ? `UTC${sign}${hrs}:${String(mins).padStart(2,"0")}` : `UTC${sign}${hrs}`;
        newLabel = `${zone} · ${label}`;
      }
      setIanaZone(zone);
    } else {
      setIanaZone(null);
    }

    const cityLabel = [result.name, result.admin1, result.country_name].filter(Boolean).join(" · ");
    setForm((prev) => ({
      ...prev,
      city_search:     cityLabel,
      latitude:        lat,
      longitude:       lon,
      timezone_offset: newOffset,
    }));
    setTzLabel(newLabel);
    setShowDropdown(false);
  }

  function handleSolarChart() {
    const next = !timeUnknown;
    setTimeUnknown(next);
    // Al desactivar se vacía: el mediodía supuesto no puede quedar como hora real.
    setForm((prev) => ({ ...prev, birth_time: next ? "12:00" : "" }));
  }

  function applyBirthData(data: BirthData, cityLabel?: string) {
    setForm({
      name:            data.name,
      birth_date:      data.birth_date,
      birth_time:      data.birth_time || (data.birth_time_known === false ? "12:00" : ""),
      latitude:        String(data.latitude),
      longitude:       String(data.longitude),
      timezone_offset: String(data.timezone_offset),
      city_search:     cityLabel ?? data.city ?? "",
    });
    setTimeUnknown(data.birth_time_known === false);
  }

  function einsteinPayload(): BirthData {
    return {
      name: DEMO_DATA.name,
      birth_date: DEMO_DATA.birth_date,
      birth_time: DEMO_DATA.birth_time,
      latitude: parseFloat(DEMO_DATA.latitude),
      longitude: parseFloat(DEMO_DATA.longitude),
      timezone_offset: parseFloat(DEMO_DATA.timezone_offset),
      city: DEMO_DATA.city_search,
      birth_time_known: true,
    };
  }

  function fillEinstein(): BirthData {
    const data = einsteinPayload();
    applyBirthData(data, DEMO_DATA.city_search);
    setIanaZone(DEMO_DATA.ianaZone);
    const offset = getHistoricalOffset(DEMO_DATA.ianaZone, DEMO_DATA.birth_date);
    if (offset !== null) {
      const sign = offset >= 0 ? "+" : "";
      setTzLabel(`${DEMO_DATA.ianaZone.split("/").pop()} · UTC${sign}${offset}`);
      setForm((prev) => ({ ...prev, timezone_offset: String(offset) }));
    }
    return data;
  }

  function loadDemo() {
    if (loading) return;
    const data = fillEinstein();
    onSubmit(data);
  }

  useEffect(() => {
    if (!preset || presetApplied.current) return;
    presetApplied.current = true;
    if (preset === "einstein") {
      const data = fillEinstein();
      if (autoSubmit) onSubmit(data);
      return;
    }
    applyBirthData(preset);
    if (autoSubmit) {
      onSubmit(preset);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply preset once on mount
  }, [preset, autoSubmit]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.birth_date || !form.latitude || !form.longitude) return;
    onSubmit({
      name:             form.name,
      birth_date:       form.birth_date,
      birth_time:       form.birth_time || "12:00",
      latitude:         parseFloat(form.latitude),
      longitude:        parseFloat(form.longitude),
      timezone_offset:  parseFloat(form.timezone_offset),
      tz_name:          ianaZone || undefined,
      city:             form.city_search.trim() || undefined,
      birth_time_known: !timeUnknown,
    });
  }

  // Validación visual
  const valid = {
    name:    form.name.trim().length > 0,
    date:    !!form.birth_date,
    time:    !!form.birth_time,
    coords:  !!form.latitude && !!form.longitude,
  };
  const allValid = valid.name && valid.date && valid.time && valid.coords;

  function FieldCheck({ ok }: { ok: boolean }) {
    if (!ok) return null;
    return <span className="text-[var(--ok)] text-xs ml-1.5">✓</span>;
  }

  const labelClass = "block text-xs font-semibold uppercase tracking-widest text-ink-2 mb-1.5";
  const inputClass = `w-full bg-card border border-border rounded-xl px-4 py-2.5 text-sm text-ink
    placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]/30 focus:border-[var(--ember)]
    transition-colors font-mono hover:border-[var(--line-strong)]`;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Nombre */}
      <div>
        <label className={labelClass}>
          Nombre <FieldCheck ok={valid.name} />
        </label>
        <input
          type="text" name="name" value={form.name} onChange={handleChange}
          placeholder="Tu nombre o apodo" required
          className={inputClass}
        />
      </div>

      {/* Fecha + Hora */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>
            Fecha de nacimiento <FieldCheck ok={valid.date} />
          </label>
          <DatePicker
            value={form.birth_date}
            onChange={handleDateChange}
            maxDate={new Date()}
          />
        </div>
        <div>
          <label className={labelClass}>
            Hora local <FieldCheck ok={valid.time} />
          </label>
          <TimePicker
            value={form.birth_time}
            onChange={handleTimeChange}
            disabled={timeUnknown}
          />
          <button
            type="button"
            aria-pressed={timeUnknown}
            onClick={handleSolarChart}
            className="mt-1.5 text-xs text-accent hover:text-ink hover:underline transition-colors min-h-[44px]"
          >
            {t("form.unknown_time")}
          </button>
        </div>
      </div>

      {timeUnknown && (
        <p className="text-xs lab-note lab-note-warn rounded-lg px-3 py-2">
          {t("form.unknown_time_note")}
        </p>
      )}

      {/* Ciudad */}
      <div className="relative" ref={dropdownRef}>
        <label className={labelClass}>
          Ciudad de nacimiento
          {geoLoading && <span className="ml-2 text-accent animate-pulse font-normal normal-case">buscando…</span>}
        </label>
        <input
          type="text" name="city_search" value={form.city_search}
          onChange={handleCityChange}
          onFocus={() => geoResults.length > 0 && setShowDropdown(true)}
          placeholder={t("form.city.placeholder")}
          autoComplete="off"
          className={inputClass}
        />
        {showDropdown && geoResults.length > 0 && (
          <div className="absolute z-10 w-full mt-1.5 bg-card border border-border rounded-xl shadow-card-md overflow-hidden">
            {geoResults.map((r, i) => (
              <button
                key={i} type="button"
                onClick={() => selectCity(r)}
                className="w-full text-left px-4 py-2.5 hover:bg-elev transition-colors border-b border-border last:border-0"
              >
                <span className="text-sm text-ink-2 font-mono block truncate">
                  {[r.name, r.admin1, r.country_name].filter(Boolean).join(" · ")}
                </span>
              </button>
            ))}
          </div>
        )}
        {placesError && <p className="mt-1 text-xs text-ink-3">{placesError}</p>}
        <p className="mt-1 text-xs text-ink-3">
          {t("form.city_hint")}
        </p>
      </div>

      <details className="rounded-xl border border-border bg-elev px-3 py-2">
        <summary className="text-xs text-ink-2 cursor-pointer min-h-[44px] flex items-center">
          {t("form.advanced")}
        </summary>
        <div className="pt-3 space-y-3">
      {/* Coordenadas */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-ink-3 mb-1">{t("form.lat")}</label>
          <input
            type="number" name="latitude" value={form.latitude} onChange={handleChange}
            step="0.0001" min="-90" max="90" placeholder="-33.4489" required
            className={inputClass + " text-sm py-2"}
          />
        </div>
        <div>
          <label className="block text-xs text-ink-3 mb-1">{t("form.lng")}</label>
          <input
            type="number" name="longitude" value={form.longitude} onChange={handleChange}
            step="0.0001" min="-180" max="180" placeholder="-70.6693" required
            className={inputClass + " text-sm py-2"}
          />
        </div>
      </div>

      {/* Zona horaria */}
      <div>
        <label className={labelClass}>{t("form.timezone_label")}</label>
        {tzLabel ? (
          <div className="flex items-center gap-2 px-4 py-2.5 lab-note lab-note-ok rounded-xl text-sm">
            <span className="text-[var(--ok)] text-xs">✓</span>
            <span className="font-mono text-ink-2 text-xs">{tzLabel}</span>
            <button
              type="button"
              onClick={() => { setTzLabel(null); setIanaZone(null); }}
              className="ml-auto text-xs text-ink-3 hover:text-ink"
            >
              ajustar
            </button>
          </div>
        ) : (
          <select
            name="timezone_offset" value={form.timezone_offset} onChange={handleChange}
            className={inputClass}
          >
            {[
              [-12,"UTC-12"],[-11,"UTC-11"],[-10,"UTC-10 (Hawaii)"],[-8,"UTC-8 (Los Ángeles)"],
              [-7,"UTC-7 (Denver)"],[-6,"UTC-6 (Ciudad de México)"],[-5,"UTC-5 (Bogotá / Lima)"],
              [-4,"UTC-4 (Santiago / Caracas)"],[-3,"UTC-3 (Buenos Aires)"],[-2,"UTC-2"],
              [-1,"UTC-1"],[0,"UTC+0 (Londres)"],[1,"UTC+1 (Madrid / París)"],
              [2,"UTC+2 (Atenas)"],[3,"UTC+3 (Moscú)"],[4,"UTC+4 (Dubái)"],
              [5.5,"UTC+5:30 (India)"],[8,"UTC+8 (Pekín)"],[9,"UTC+9 (Tokio)"],[10,"UTC+10 (Sídney)"],[12,"UTC+12"],
            ].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        )}
      </div>
        </div>
      </details>

      {/* Submit */}
      <button
        type="submit" disabled={loading || !allValid}
        className={`w-full font-semibold py-3.5 rounded-xl transition-all text-sm flex items-center justify-center gap-2 ${
          allValid
            ? "bg-[var(--ember)] hover:brightness-110 text-[var(--bg)]"
            : "bg-elev text-ink-3 cursor-not-allowed"
        }`}
      >
        {loading ? (
          <>
            <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            {t("form.calculating")}
          </>
        ) : (
          t("form.submit")
        )}
      </button>

      <p className="text-[11px] text-ink-3 text-center leading-relaxed">
        {t("form.privacy_note")}{" "}
        <a href="/privacidad" className="underline hover:text-accent">
          {t("footer.privacy")}
        </a>
      </p>

      {/* Demo */}
      <div className="text-center pt-1">
        <button
          type="button"
          onClick={loadDemo}
          disabled={loading}
          className="focus-lab w-full min-h-[44px] text-sm text-accent hover:text-ink border border-border hover:border-[var(--line-strong)] rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {t("form.demo")}
        </button>
      </div>

      {/* Toast demo */}
      {demoToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs px-4 py-2.5 rounded-xl shadow-lg z-50">
          {t("form.demo_loaded")}
        </div>
      )}
    </form>
  );
}
