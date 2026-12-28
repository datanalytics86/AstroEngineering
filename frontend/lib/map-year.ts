/** Qué año corresponde mostrar en la carta. Funciones puras. */

/** Año del mapa: en diciembre ya interesa el siguiente. */
export function mapYear(now: Date = new Date()): number {
  return now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
}

/** Año del retorno solar vigente: antes del cumpleaños todavía rige el del año pasado. */
export function solarReturnYear(birthDate: string, now: Date = new Date()): number {
  const [, month, day] = birthDate.split("-").map(Number);
  const had = now.getMonth() + 1 > month || (now.getMonth() + 1 === month && now.getDate() >= day);
  return had ? now.getFullYear() : now.getFullYear() - 1;
}
