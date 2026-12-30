/** Resumen en pantalla de docs/consejo/fuentes.md. Si cambia el registro, cambia aquí. */
import type { Lang } from "@/lib/i18n";

export type SourceStatus = "verificada" | "consultada" | "calculada" | "escuela" | "sin_verificar" | "propia";
type Text = Record<Lang, string>;
export interface SourceRow {
  rule: Text;
  source: Text;
  status: SourceStatus;
}
export interface SourceGroup {
  title: Text;
  rows: SourceRow[];
}

const row = (es: string, en: string, sEs: string, sEn: string, status: SourceStatus): SourceRow => ({
  rule: { es, en },
  source: { es: sEs, en: sEn },
  status,
});
const own = (es: string, en: string) => row(es, en, "Regla de este sitio", "This site's own rule", "propia");

export const SOURCES: SourceGroup[] = [
  {
    title: { es: "Astrología occidental: marca las fechas", en: "Western astrology: it marks the dates" },
    rows: [
      row("Posición de los planetas", "Planet positions", "Swiss Ephemeris", "Swiss Ephemeris", "calculada"),
      row("El zodiaco empieza en el equinoccio", "The zodiac starts at the equinox", "Ptolomeo, Tetrabiblos I.10 y I.22", "Ptolemy, Tetrabiblos I.10 and I.22", "consultada"),
      row("Trígono y sextil apoyan; cuadratura y oposición rozan", "Trine and sextile support; square and opposition grate", "Ptolomeo, Tetrabiblos I.13", "Ptolemy, Tetrabiblos I.13", "consultada"),
      row("Tránsitos sobre la carta natal", "Transits over the birth chart", "Ptolomeo, Tetrabiblos IV.10, con un uso más acotado que el nuestro", "Ptolemy, Tetrabiblos IV.10, with a narrower use than ours", "consultada"),
      row("Tránsitos de Urano, Neptuno y Plutón", "Transits of Uranus, Neptune and Pluto", "Uso moderno. Robert Hand, Planets in Transit (1976)", "Modern use. Robert Hand, Planets in Transit (1976)", "escuela"),
      row("Casas de Placidus", "Placidus houses", "Una entre varias divisiones vigentes", "One of several divisions in use", "escuela"),
      row("Área de vida de cada punto natal", "Life area of each birth point", "Autores modernos: Tompkins, Sasportas", "Modern authors: Tompkins, Sasportas", "sin_verificar"),
      own("La conjunción es foco, sin signo propio", "Conjunction is a focus, neither good nor bad"),
      own("Orbes de 3° y pesos de cada planeta y aspecto", "Orbs of 3° and the weight of each planet and aspect"),
      own("Hasta 4 fechas por semestre, separadas por 10 días", "Up to 4 dates per half-year, 10 days apart"),
    ],
  },
  {
    title: { es: "BaZi: da el tono del mes", en: "BaZi: it gives the month's tone" },
    rows: [
      row("Choques, armonías, daños y castigos", "Clashes, harmonies, harms and punishments", "San Ming Tong Hui (三命通会), libro 2, según un registro ajeno", "San Ming Tong Hui (三命通会), book 2, per a third-party register", "verificada"),
      row("Inicio y dirección de los ciclos de suerte", "Start and direction of luck cycles", "Shen Feng Tong Kao (神峰通考) y San Ming Tong Hui: ejemplos recalculados", "Shen Feng Tong Kao (神峰通考) and San Ming Tong Hui: examples recalculated", "calculada"),
      row("Cambio de día a medianoche solar y hora solar verdadera", "Day change at solar midnight and true solar time", "Una de las dos escuelas vigentes", "One of the two schools in use", "escuela"),
      own("Choque es roce y armonía es apoyo en el tono del mes", "Clash reads as friction and harmony as support in the month's tone"),
    ],
  },
  {
    title: { es: "Numerología: solo contexto", en: "Numerology: context only" },
    rows: [
      row("Número regente, cuadrícula y flechas", "Ruling number, grid and arrows", "David A. Phillips, capítulo 6 y pp. 82–83: ejemplos recalculados", "David A. Phillips, chapter 6 and pp. 82–83: examples recalculated", "escuela"),
      row("Significado de cada número", "Meaning of each number", "Phillips, a través de resúmenes", "Phillips, through summaries", "sin_verificar"),
    ],
  },
  {
    title: { es: "¿Anticipa hechos la astrología?", en: "Does astrology anticipate events?" },
    rows: [
      row("Un ensayo a doble ciego no encontró aciertos sobre el azar", "A double-blind test found no hits above chance", "S. Carlson, Nature 318 (1985), 419–425. S. Ertel critica su diseño", "S. Carlson, Nature 318 (1985), 419–425. S. Ertel criticizes its design", "consultada"),
      row("Una revisión de muchos estudios llegó a lo mismo", "A review of many studies reached the same result", "G. Dean e I. W. Kelly, J. of Consciousness Studies 10 (2003). K. McRitchie la discute (2016)", "G. Dean and I. W. Kelly, J. of Consciousness Studies 10 (2003). K. McRitchie disputes it (2016)", "consultada"),
    ],
  },
];
