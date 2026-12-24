"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { SavedResidence } from "@/lib/semester";
import type { PlaceHit } from "@/lib/types";
import { useT } from "@/lib/i18n";

export interface ResidencePickerProps {
  value: SavedResidence | null;
  onSelect: (r: SavedResidence) => void;
  onCancel: () => void;
}

function formatHitLabel(hit: PlaceHit): string {
  return [hit.name, hit.admin1, hit.country_name].filter(Boolean).join(", ");
}

function isSameResidence(value: SavedResidence | null, hit: PlaceHit): boolean {
  if (!value) return false;
  return (
    value.tz_name === hit.tz &&
    Math.abs(value.latitude - hit.lat) < 0.01 &&
    Math.abs(value.longitude - hit.lon) < 0.01
  );
}

export function ResidencePicker({ value, onSelect, onCancel }: ResidencePickerProps) {
  const { lang, t } = useT();
  const listboxId = useId();
  const noteId = useId();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [error, setError] = useState<string | null>(null);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function handleQueryChange(e: React.ChangeEvent<HTMLInputElement>) {
    const next = e.target.value;
    setQuery(next);
    setError(null);
    setActiveIndex(-1);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (abortRef.current) abortRef.current.abort();

    const trimmed = next.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setOpen(false);
      setLoading(false);
      return;
    }

    timeoutRef.current = setTimeout(async () => {
      setLoading(true);
      const ac = new AbortController();
      abortRef.current = ac;
      try {
        const url = `/api/places?q=${encodeURIComponent(trimmed)}&lang=${lang}&limit=8`;
        const res = await fetch(url, { signal: ac.signal });
        if (res.status === 429) {
          setError(t("residence.rate_limited"));
          setResults([]);
          setOpen(false);
          return;
        }
        if (!res.ok) {
          setError(t("residence.empty"));
          setResults([]);
          setOpen(false);
          return;
        }
        const data: unknown = await res.json();
        const rawHits: PlaceHit[] = Array.isArray(data) ? data : [];
        // Solo ofrecemos lugares con zona horaria IANA válida
        const hits = rawHits.filter(
          (h): h is PlaceHit =>
            typeof h === "object" &&
            h !== null &&
            typeof h.tz === "string" &&
            h.tz.trim().length > 0,
        );
        setResults(hits);
        if (hits.length > 0) {
          setOpen(true);
          setActiveIndex(0);
        } else {
          setOpen(false);
          setError(t("residence.empty"));
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setResults([]);
        setOpen(false);
        setError(t("residence.empty"));
      } finally {
        if (!ac.signal.aborted) {
          setLoading(false);
        }
      }
    }, 250);
  }

  function selectHit(hit: PlaceHit) {
    if (!hit.tz || !hit.tz.trim()) return;
    const residence: SavedResidence = {
      latitude: hit.lat,
      longitude: hit.lon,
      tz_name: hit.tz.trim(),
      label: formatHitLabel(hit),
    };
    setOpen(false);
    onSelect(residence);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
      return;
    }
    if (e.key === "ArrowDown") {
      if (results.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev + 1) % results.length);
      return;
    }
    if (e.key === "ArrowUp") {
      if (results.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      return;
    }
    if (e.key === "Enter" && open && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      selectHit(results[activeIndex]);
    }
  }

  const isExpanded = open && results.length > 0;
  const activeDescendant =
    isExpanded && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={containerRef} className="w-full space-y-2">
      <div className="flex items-stretch gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isExpanded}
            aria-controls={listboxId}
            aria-activedescendant={activeDescendant}
            aria-label={t("residence.ask")}
            aria-describedby={noteId}
            value={query}
            onChange={handleQueryChange}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              if (results.length > 0) setOpen(true);
            }}
            placeholder={t("residence.placeholder")}
            autoComplete="off"
            autoFocus
            className="w-full min-h-[44px] bg-card border border-border rounded-xl px-4 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]/30 focus:border-[var(--ember)] transition-colors hover:border-[var(--line-strong)]"
          />

          {isExpanded && (
            <ul
              id={listboxId}
              role="listbox"
              aria-label={t("residence.ask")}
              className="absolute z-20 w-full mt-1.5 bg-card border border-border rounded-xl shadow-card-md overflow-hidden max-h-72 overflow-y-auto"
            >
              {results.map((hit, i) => {
                const isActive = i === activeIndex;
                const current = isSameResidence(value, hit);
                return (
                  <li
                    key={hit.id || `${hit.lat}-${hit.lon}-${i}`}
                    id={`${listboxId}-opt-${i}`}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectHit(hit)}
                    className={`min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer border-b border-border last:border-0 transition-colors ${
                      isActive ? "bg-elev text-ink" : "text-ink-2 hover:bg-elev"
                    }`}
                  >
                    <span className="text-sm truncate">
                      {formatHitLabel(hit)}
                    </span>
                    <span className="text-xs font-mono text-ink-3 shrink-0">
                      {current ? `✓ ${hit.tz}` : hit.tz}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 py-2.5 rounded-xl border border-border bg-card text-sm text-ink-2 hover:text-ink hover:bg-elev hover:border-[var(--line-strong)] transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]/30"
        >
          {t("residence.cancel")}
        </button>
      </div>

      {loading && (
        <p className="text-xs text-ink-3" role="status" aria-live="polite">
          {t("residence.loading")}
        </p>
      )}

      {!loading && error && (
        <p className="text-xs text-ink-3" role="status" aria-live="polite">
          {error}
        </p>
      )}

      <p id={noteId} className="text-xs text-ink-3">
        {t("residence.note")}
      </p>
    </div>
  );
}

export default ResidencePicker;
