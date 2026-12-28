/** Textos bilingües de las fases lunares para las guías. Tono simbólico, sin predicciones. */
import type { Lang } from "./retro-meanings";

interface Bilingual {
  es: string;
  en: string;
}

const FASE_LUNAR: Record<string, Bilingual & { title: Bilingual }> = {
  nueva: {
    title: { es: "Luna nueva", en: "New Moon" },
    es: "Cierre de un ciclo y semilla del siguiente: buen momento simbólico para poner una intención nueva, aunque los resultados tardarán en verse.",
    en: "The close of one cycle and the seed of the next: a symbolic moment for setting a new intention, even if results take time to show.",
  },
  creciente: {
    title: { es: "Cuarto creciente", en: "First Quarter" },
    es: "Impulso y primera fricción: lo que se sembró en la Luna nueva empieza a chocar con la realidad y pide ajuste, no abandono.",
    en: "Momentum and first friction: what was planted at the New Moon starts meeting resistance, calling for adjustment rather than giving up.",
  },
  llena: {
    title: { es: "Luna llena", en: "Full Moon" },
    es: "Culminación e iluminación: lo que estaba en marcha se hace visible, con toda su claridad y su tensión emocional.",
    en: "Culmination and illumination: what was underway becomes visible, with all its clarity and its emotional charge.",
  },
  menguante: {
    title: { es: "Cuarto menguante", en: "Last Quarter" },
    es: "Cierre y liberación: buen momento simbólico para soltar lo que ya cumplió su función antes de que empiece un ciclo nuevo.",
    en: "Closure and release: a symbolic moment to let go of what has served its purpose before a new cycle begins.",
  },
};

export function getMoonPhaseReading(phase: string, lang: Lang): { title: string; text: string } {
  const entry = FASE_LUNAR[phase];
  if (!entry) return { title: phase, text: "" };
  return { title: entry.title[lang], text: entry[lang] };
}
