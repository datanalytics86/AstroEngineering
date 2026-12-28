/**
 * Utilidades de formateo de fechas y etiquetas para la pantalla /semestre/[id].
 * Todas las fechas YYYY-MM-DD se interpretan con parseLocalDate para evitar
 * desfases de zona horaria.
 */
import { format } from "date-fns";
import { enUS, es } from "date-fns/locale";
import { parseLocalDate } from "@/lib/date-utils";

const PLANET_LABELS_EN: Record<string, string> = {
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

const PLANET_LABELS_ES: Record<string, string> = {
  MC: "Medio Cielo",
};

function localeFor(lang: "es" | "en") {
  return lang === "en" ? enUS : es;
}

/** Día y mes completos: "27 de junio" (es) / "June 27" (en). */
export function formatDayMonth(iso: string, lang: "es" | "en"): string {
  const d = parseLocalDate(iso);
  if (lang === "en") {
    return format(d, "MMMM d", { locale: enUS });
  }
  return format(d, "d 'de' MMMM", { locale: es });
}

/** Día numérico sin ceros a la izquierda: "27". */
export function formatDayNumber(iso: string): string {
  return String(parseLocalDate(iso).getDate());
}

/** Nombre completo del mes: "junio" (es) / "June" (en). */
export function formatMonthName(iso: string, lang: "es" | "en"): string {
  return format(parseLocalDate(iso), "MMMM", { locale: localeFor(lang) });
}

/** Año calendario en 4 dígitos a partir de una fecha YYYY-MM-DD. */
export function formatYear(iso: string): string {
  return String(parseLocalDate(iso).getFullYear());
}

/** Mes abreviado de 3 letras: "jul" (es) / "Jul" (en). */
export function formatShortMonth(iso: string, lang: "es" | "en"): string {
  return format(parseLocalDate(iso), "MMM", { locale: localeFor(lang) }).replace(/\.$/, "");
}

/** Día y mes abreviado: "23 jun" (es) / "Jun 23" (en). */
export function formatShortDayMonth(iso: string, lang: "es" | "en"): string {
  const d = parseLocalDate(iso);
  if (lang === "en") {
    return format(d, "MMM d", { locale: enUS });
  }
  return format(d, "d MMM", { locale: es }).replace(/\.$/, "");
}

/** Ventana legible: "Del 23 al 29 de junio" o "Del 30 de agosto al 4 de septiembre". */
export function formatWindowRange(
  startIso: string,
  endIso: string,
  lang: "es" | "en",
): string {
  const s = parseLocalDate(startIso);
  const e = parseLocalDate(endIso);
  const sameMonth = s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth();

  if (startIso === endIso) {
    return lang === "en"
      ? formatDayMonth(startIso, "en")
      : `El ${formatDayMonth(startIso, "es")}`;
  }

  if (lang === "en") {
    const startMonth = format(s, "MMMM", { locale: enUS });
    const endMonth = format(e, "MMMM", { locale: enUS });
    if (sameMonth) {
      return `${startMonth} ${s.getDate()}–${e.getDate()}`;
    }
    return `${startMonth} ${s.getDate()} to ${endMonth} ${e.getDate()}`;
  }

  const startMonth = format(s, "MMMM", { locale: es });
  const endMonth = format(e, "MMMM", { locale: es });
  if (sameMonth) {
    return `Del ${s.getDate()} al ${e.getDate()} de ${endMonth}`;
  }
  return `Del ${s.getDate()} de ${startMonth} al ${e.getDate()} de ${endMonth}`;
}

/**
 * Formatea un par de fechas para el titular de la vista previa (30 días).
 * En español, si ambas caen en el mismo mes: "8" y "20 de enero".
 */
export function formatPreviewDatePair(
  firstIso: string,
  secondIso: string,
  lang: "es" | "en",
): { a: string; b: string } {
  const d1 = parseLocalDate(firstIso);
  const d2 = parseLocalDate(secondIso);
  const sameMonth = d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth();

  if (sameMonth) {
    if (lang === "en") {
      return {
        a: formatDayMonth(firstIso, "en"),
        b: String(d2.getDate()),
      };
    }
    return {
      a: String(d1.getDate()),
      b: formatDayMonth(secondIso, "es"),
    };
  }

  return {
    a: formatDayMonth(firstIso, lang),
    b: formatDayMonth(secondIso, lang),
  };
}

/** Une una lista de fechas formateadas con "y" / "and". */
export function formatDateList(isos: string[], lang: "es" | "en"): string {
  const labels = isos.map((d) => formatDayMonth(d, lang));
  if (labels.length <= 1) return labels[0] ?? "";
  const conj = lang === "en" ? " and " : " y ";
  if (labels.length === 2) return `${labels[0]}${conj}${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}${conj}${labels[labels.length - 1]}`;
}

/** Etiqueta del par planetario en cada fila del cronograma. */
export function formatPlanetPair(
  transit: string,
  natal: string,
  lang: "es" | "en",
): string {
  if (lang === "en") {
    const t = PLANET_LABELS_EN[transit] ?? transit;
    const n = PLANET_LABELS_EN[natal] ?? natal;
    return `${t} & ${n}`;
  }
  const t = PLANET_LABELS_ES[transit] ?? transit;
  const n = PLANET_LABELS_ES[natal] ?? natal;
  return `${t} y ${n}`;
}

/** Diferencia en días calendario entre dos fechas YYYY-MM-DD usando parseLocalDate. */
export function calendarDayDiff(aIso: string, bIso: string): number {
  const a = parseLocalDate(aIso);
  const b = parseLocalDate(bIso);
  const aUtc = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const bUtc = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((aUtc - bUtc) / 86_400_000);
}
