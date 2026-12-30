"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { postWithWakingRetry } from "@/lib/api-fetch";
import {
  addFacts, detectable, FACT_AREAS, FACT_TONES, historyRange, MAX_NOTE, parseFacts, testFacts,
  type Fact, type FactArea, type FactDraft, type FactTone, type History, type MethodId, type MethodResult,
} from "@/lib/facts";
import { useT } from "@/lib/i18n";
import { natalPointsForTransits } from "@/lib/natal-points";
import { todayIn } from "@/lib/semester";
import { loadChart, loadFacts, saveFacts } from "@/lib/storage";
import type { BirthData, ChartResponse } from "@/lib/types";

const INPUT =
  "w-full bg-card border border-border rounded-xl px-3 py-2 text-sm text-ink min-h-[44px] placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]/30";
const BUTTON = "text-sm px-4 py-2 rounded-xl border border-border text-ink min-h-[44px] hover:bg-elev disabled:opacity-50";
const METHODS: MethodId[] = ["actual", "personal"];
const EMPTY: FactDraft = { date: "", note: "", area: null, tone: null, weight: 2 };

export default function HechosPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t, lang: locale } = useT();
  const [data, setData] = useState<{ chart: ChartResponse; birthData: BirthData } | null>(null);
  const [facts, setFacts] = useState<Fact[]>([]);
  const [draft, setDraft] = useState<FactDraft>(EMPTY);
  const [bulk, setBulk] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<Record<MethodId, MethodResult> | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved = loadChart(id);
    if (!saved) {
      router.push("/nueva");
      return;
    }
    setData(saved);
    setFacts(loadFacts(id));
  }, [id, router]);

  if (!data) return <p className="max-w-3xl mx-auto px-4 py-12 text-ink-2">{t("chart.loading")}</p>;
  const { chart, birthData } = data;
  const today = todayIn(null);
  const pct = (x: number) =>
    new Intl.NumberFormat(locale === "en" ? "en-US" : "es-CL", { style: "percent", maximumFractionDigits: 1 }).format(x);

  function store(next: Fact[]): boolean {
    if (!saveFacts(id, next)) {
      setMessage(t("facts.save_error"));
      return false;
    }
    setFacts(next);
    setResult(null);
    return true;
  }

  function add(drafts: FactDraft[], badLines: number[] = []): boolean {
    // Se relee por si hay otra pestaña abierta con esta misma carta.
    const r = addFacts(loadFacts(id), drafts, {
      birth: birthData.birth_date,
      today,
      newId: () => crypto.randomUUID(),
    });
    if (!store(r.facts)) return false;
    const parts = [t("facts.added", { n: r.added })];
    if (r.outOfRange) parts.push(t("facts.out_of_range", { n: r.outOfRange }));
    if (r.repeated) parts.push(t("facts.repeated", { n: r.repeated }));
    if (badLines.length) parts.push(t("facts.bad_lines", { lines: badLines.join(", ") }));
    setMessage(parts.join(" "));
    return r.added > 0;
  }

  async function compare() {
    const range = historyRange(facts);
    if (!range) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await postWithWakingRetry(
        "/api/history",
        { natal_planets: natalPointsForTransits(chart, birthData), ...range },
        () => setMessage(t("common.error.waking")),
      );
      if (!res.ok) throw new Error(String(res.status));
      setResult(testFacts(facts, (await res.json()) as History));
      setMessage(null);
    } catch (e) {
      setMessage(t(e instanceof Error && e.message === "429" ? "facts.error_busy" : "facts.error"));
    } finally {
      setBusy(false);
    }
  }

  const power = detectable(facts.length);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl text-ink">{t("facts.title", { name: chart.name })}</h1>
        <p className="text-sm text-ink-2 leading-relaxed">{t("facts.intro")}</p>
      </header>

      <section aria-labelledby="facts-add" className="space-y-4">
        <h2 id="facts-add" className="font-semibold text-ink">{t("facts.add_title")}</h2>
        <form
          className="grid gap-3 sm:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (add([{ ...draft, note: draft.note.trim() }])) setDraft(EMPTY);
          }}
        >
          <label className="text-xs text-ink-2 space-y-1">
            {t("facts.date")}
            <input type="date" required min={birthData.birth_date} max={today} value={draft.date}
              onChange={(e) => setDraft({ ...draft, date: e.target.value })} className={INPUT} />
          </label>
          <label className="text-xs text-ink-2 space-y-1">
            {t("facts.area")}
            <select value={draft.area ?? ""} className={INPUT}
              onChange={(e) => setDraft({ ...draft, area: (e.target.value || null) as FactArea | null })}>
              <option value="">{t("facts.none")}</option>
              {FACT_AREAS.map((a) => <option key={a} value={a}>{t(`semester.area.${a}`)}</option>)}
            </select>
          </label>
          <label className="text-xs text-ink-2 space-y-1">
            {t("facts.tone")}
            <select value={draft.tone ?? ""} className={INPUT}
              onChange={(e) => setDraft({ ...draft, tone: (e.target.value || null) as FactTone | null })}>
              <option value="">{t("facts.none")}</option>
              {FACT_TONES.map((x) => <option key={x} value={x}>{t(`facts.tone.${x}`)}</option>)}
            </select>
          </label>
          <label className="text-xs text-ink-2 space-y-1">
            {t("facts.weight")}
            <select value={draft.weight} className={INPUT}
              onChange={(e) => setDraft({ ...draft, weight: Number(e.target.value) as 1 | 2 | 3 })}>
              {([1, 2, 3] as const).map((w) => <option key={w} value={w}>{t(`facts.weight.${w}`)}</option>)}
            </select>
          </label>
          <label className="text-xs text-ink-2 space-y-1 sm:col-span-3">
            {t("facts.note")}
            <input required maxLength={MAX_NOTE} value={draft.note} className={INPUT}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>
          <button type="submit" className={`${BUTTON} self-end`}>{t("facts.add")}</button>
        </form>
        <details>
          <summary className="text-sm text-accent cursor-pointer min-h-[44px] flex items-center">{t("facts.bulk_title")}</summary>
          <label className="block text-xs text-ink-2 space-y-2">
            {t("facts.bulk_help")}
            <textarea rows={6} value={bulk} onChange={(e) => setBulk(e.target.value)}
              placeholder={t("facts.bulk_example")} className={`${INPUT} font-mono`} />
          </label>
          <button type="button" disabled={!bulk.trim()} className={`${BUTTON} mt-2`}
            onClick={() => {
              const { drafts, badLines } = parseFacts(bulk);
              if (add(drafts, badLines) && badLines.length === 0) setBulk("");
            }}>
            {t("facts.bulk_add")}
          </button>
        </details>
        <p role="status" className="text-sm text-ink-2 min-h-[1.25rem]">{message}</p>
      </section>

      <section aria-labelledby="facts-test" className="space-y-3">
        <h2 id="facts-test" className="font-semibold text-ink">{t("facts.test_title")}</h2>
        <p className="text-sm text-ink-2 leading-relaxed">
          {power === null
            ? t("facts.power_none", { n: facts.length })
            : t("facts.power", { n: facts.length, x: power.toLocaleString(locale === "en" ? "en-US" : "es-CL") })}{" "}
          {t("facts.peek")}
        </p>
        <button type="button" onClick={compare} disabled={busy || facts.length === 0} className={BUTTON}>
          {busy ? t("facts.testing") : t("facts.test")}
        </button>
        {result && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-ink-3">
                <tr>
                  {(["method", "hits", "expected", "as_good", "verdict"] as const).map((k) => (
                    <th key={k} scope="col" className="py-2 pr-3 font-normal align-bottom">{t(`facts.col.${k}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {METHODS.map((m) => {
                  const r = result[m];
                  return (
                    <tr key={m} className="border-t border-border align-top">
                      <th scope="row" className="py-3 pr-3 font-semibold text-ink">{t(`facts.method.${m}`)}</th>
                      <td className="py-3 pr-3">{t("facts.of", { a: r.hits, b: r.total })}</td>
                      <td className="py-3 pr-3">{r.expected.toLocaleString(locale === "en" ? "en-US" : "es-CL", { maximumFractionDigits: 1 })}</td>
                      <td className="py-3 pr-3">{pct(r.asGood)}</td>
                      <td className="py-3">{t(r.beatsChance ? "facts.verdict.yes" : "facts.verdict.no")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="text-xs text-ink-3 mt-3 leading-relaxed">{t("facts.method_note")}</p>
          </div>
        )}
      </section>

      <section aria-labelledby="facts-list" className="space-y-3">
        <h2 id="facts-list" className="font-semibold text-ink">{t("facts.list_title", { n: facts.length })}</h2>
        {facts.length === 0 && <p className="text-sm text-ink-2">{t("facts.empty")}</p>}
        <ul className="divide-y divide-border">
          {facts.map((f) => (
            <li key={f.id} className="py-2 flex items-center gap-3">
              <span className="font-mono text-xs text-ink-3 shrink-0">{f.date}</span>
              <span className="flex-1 text-sm text-ink min-w-0 break-words">
                {f.note}
                <span className="block text-xs text-ink-3">
                  {[f.area && t(`semester.area.${f.area}`), f.tone && t(`facts.tone.${f.tone}`), t(`facts.weight.${f.weight}`)]
                    .filter(Boolean).join(" · ")}
                </span>
              </span>
              <button type="button" className="text-ink-3 hover:text-ink min-h-[44px] min-w-[44px]"
                aria-label={t("facts.delete", { note: f.note })}
                onClick={() => store(loadFacts(id).filter((x) => x.id !== f.id))}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-ink-3 leading-relaxed">{t("facts.privacy")}</p>
      <Link href={`/semestre/${id}`} className="inline-flex items-center min-h-[44px] text-accent underline text-sm">
        {t("facts.back")}
      </Link>
    </div>
  );
}
