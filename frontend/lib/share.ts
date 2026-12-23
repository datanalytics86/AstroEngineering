import type { BirthData } from "./types";
import { siteUrl } from "./site";

function toBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(raw: string): string {
  const pad = raw.replace(/-/g, "+").replace(/_/g, "/");
  const padded = pad + "=".repeat((4 - (pad.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeSharePayload(data: BirthData): string {
  const knownFlag = data.birth_time_known === false ? "0" : "1";
  const compact = [
    data.name,
    data.birth_date,
    data.birth_time,
    String(data.latitude),
    String(data.longitude),
    String(data.timezone_offset),
    data.city ?? "",
    knownFlag,
  ].join("|");
  return toBase64Url(compact);
}

export function decodeSharePayload(raw: string): BirthData | null {
  try {
    const compact = fromBase64Url(raw);
    const [name, birth_date, birth_time, lat, lng, tz, city, known] = compact.split("|");
    const latitude = Number(lat);
    const longitude = Number(lng);
    const timezone_offset = Number(tz);
    if (!name || !birth_date || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }
    return {
      name,
      birth_date,
      birth_time: birth_time || "12:00",
      latitude,
      longitude,
      timezone_offset: Number.isFinite(timezone_offset) ? timezone_offset : 0,
      city: city || undefined,
      // Enlaces antiguos (7 campos, sin bandera) se tratan como hora conocida.
      birth_time_known: known === "0" ? false : true,
    };
  } catch {
    return null;
  }
}

export function shareChartUrl(data: BirthData): string {
  const origin = typeof window !== "undefined" ? window.location.origin : siteUrl();
  return `${origin}/nueva?share=${encodeURIComponent(encodeSharePayload(data))}`;
}

export function shareOrigin(): string {
  return typeof window !== "undefined" ? window.location.origin : siteUrl();
}

export function areasShareUrl(ref?: string | null): string {
  const u = new URL("/s/areas", shareOrigin());
  if (ref) u.searchParams.set("ref", ref);
  return u.toString();
}

export function wordsShareUrl(words: [string, string, string], ref?: string | null): string {
  const u = new URL("/s/words", shareOrigin());
  u.searchParams.set("w1", words[0]);
  u.searchParams.set("w2", words[1]);
  u.searchParams.set("w3", words[2]);
  if (ref) u.searchParams.set("ref", ref);
  return u.toString();
}

export function sanitizeShareWord(raw: string | null | undefined): string {
  return (raw || "")
    .replace(/[^a-zA-Z0-9À-ÿ \-]/g, "")
    .trim()
    .slice(0, 24);
}
