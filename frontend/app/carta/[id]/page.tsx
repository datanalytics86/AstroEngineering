"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import type { ChartResponse, BirthData, ClickTarget } from "@/lib/types";
import {
  loadChart,
  saveYearTransits,
  saveSolarReturn,
  loadYearTransits,
  loadSolarReturn,
} from "@/lib/storage";
import { postWithWakingRetry } from "@/lib/api-fetch";
import { natalPointsForTransits } from "@/lib/natal-points";
import ChartWheel from "@/components/ChartWheel";
import InterpretationModal from "@/components/InterpretationModal";
import PlanetPositions from "@/components/PlanetPositions";
import AspectTable from "@/components/AspectTable";
import TopicSummarySection from "@/components/TopicSummarySection";
import { downloadProYearPdf } from "@/lib/download-preview-pdf";
import { generateHumanProSummary } from "@/lib/pro-human";
import { generateTierMinus1Content } from "@/lib/tier-minus1";
import { buildYearMap } from "@/lib/year-map";
import {
  buildPersonalIntensitySeries,
} from "@/lib/personal-intensity";
import ActionButton from "@/components/ActionButton";
import { useT } from "@/lib/i18n";
import { shareChartUrl } from "@/lib/share";
import ShareCards from "@/components/ShareCards";
import Disclaimer from "@/components/Disclaimer";

export default function CartaPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const { t, lang } = useT();
  const locale = lang === "en" ? "en" : "es";

  const [chart, setChart] = useState<ChartResponse | null>(null);
  const [birthData, setBirthData] = useState<BirthData | null>(null);
  const [highlighted, setHighlighted] = useState<string | undefined>(undefined);
  const [clickTarget, setClickTarget] = useState<ClickTarget | null>(null);
  const [loadingTransits, setLoadingTransits] = useState(false);
  const [transitError, setTransitError] = useState<string | null>(null);
  const [loadingSR, setLoadingSR] = useState(false);
  const [srError, setSrError] = useState<string | null>(null);
  const [techOpen, setTechOpen] = useState(false);
  const [solarTick, setSolarTick] = useState(0);
  const [shareCopied, setShareCopied] = useState(false);
  const [yearPdfBusy, setYearPdfBusy] = useState(false);
  const [yearTick, setYearTick] = useState(0);

  useEffect(() => {
    if (!id) {
      router.push("/nueva");
      return;
    }
    const data = loadChart(id);
    if (!data) {
      router.push("/nueva");
      return;
    }
    setChart(data.chart);
    setBirthData(data.birthData);
  }, [id, router]);

  const preview = useMemo(
    () =>
      chart
        ? generateTierMinus1Content(chart, chart.name, locale, birthData?.city)
        : null,
    [chart, locale, birthData]
  );
  const intensityData = useMemo(() => {
    if (!id) return [];
    const year = new Date().getFullYear();
    return buildPersonalIntensitySeries(loadYearTransits(id, year), year, locale);
  }, [id, locale, yearTick]);
  const human = useMemo(
    () => (chart ? generateHumanProSummary(chart, locale) : null),
    [chart, locale],
  );
  const yearMap = useMemo(() => {
    if (!chart || !id) return null;
    const year = new Date().getFullYear();
    return buildYearMap({
      chart,
      transits: loadYearTransits(id, year),
      solar: loadSolarReturn(id),
      year,
      lang: locale,
      place: birthData?.city,
    });
  }, [chart, id, locale, yearTick, solarTick, birthData]);

  function scrollToTopics() {
    document
      .getElementById("topic-summaries-heading")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleCalcYear() {
    if (!chart || !birthData || !id) return;
    setLoadingTransits(true);
    setTransitError(null);
    const year = new Date().getFullYear();
    const start = new Date();
    const startDate = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-01`;
    const end = new Date(start);
    end.setMonth(end.getMonth() + 12);
    const endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-01`;
    try {
      const res = await postWithWakingRetry(
        "/api/transits",
        {
          natal_planets: natalPointsForTransits(chart, birthData),
          start_date: startDate,
          end_date: endDate,
          latitude: birthData.latitude,
          longitude: birthData.longitude,
        },
        () => setTransitError(t("common.error.waking"))
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Error" }));
        throw new Error(err.detail ?? `HTTP ${res.status}`);
      }
      setTransitError(null);
      saveYearTransits(id, year, await res.json());
      setYearTick((n) => n + 1);
    } catch (e) {
      setTransitError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setLoadingTransits(false);
    }
  }

  async function handleEnsureSolar() {
    if (!chart || !birthData || !id) return;
    if (loadSolarReturn(id)) return;
    setLoadingSR(true);
    setSrError(null);
    const sunPlanet = chart.planets.find((p) => p.name === "Sol");
    if (!sunPlanet) {
      setLoadingSR(false);
      return;
    }
    try {
      const year = new Date().getFullYear();
      const res = await postWithWakingRetry(
        "/api/solar-return",
        {
          natal_sun_longitude: sunPlanet.longitude,
          year,
          latitude: birthData.latitude,
          longitude: birthData.longitude,
          timezone_offset: birthData.timezone_offset,
          name: `${chart.name} ${year}`,
        },
        () => setSrError(t("common.error.waking"))
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Error" }));
        throw new Error(err.detail ?? `HTTP ${res.status}`);
      }
      setSrError(null);
      saveSolarReturn(id, await res.json());
      setSolarTick((n) => n + 1);
    } catch (e) {
      setSrError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setLoadingSR(false);
    }
  }

  useEffect(() => {
    if (!id || !chart || !birthData) return;
    const year = new Date().getFullYear();
    if (!loadYearTransits(id, year)) void handleCalcYear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, chart, birthData]);

  useEffect(() => {
    if (!id || !chart || !birthData) return;
    if (!loadSolarReturn(id)) void handleEnsureSolar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, chart, birthData]);

  if (!chart || !preview) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[var(--ember)] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-ink-3 font-mono text-sm">{t("chart.loading")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8">
      {/* 1. Header */}
      <div className="flex flex-col gap-4 mb-5">
        <div>
          <h1 className="font-display text-3xl text-ink tracking-tight">{chart.name}</h1>
          <p className="text-ink-2 text-sm mt-1 font-mono">
            {[chart.birth_date, chart.birth_time, birthData?.city].filter(Boolean).join(" · ")}
          </p>
          <p className="text-sm text-ink-2 mt-3">{t("chart.ready")}</p>
          <p className="kicker mt-3">
            {t("chart.trust_strip")}
          </p>
          <Disclaimer className="mt-3" />
        </div>

        <div className="flex flex-wrap gap-2">
          <ActionButton
            variant="primary"
            accent="blue"
            onClick={scrollToTopics}
            className="min-h-[44px]"
          >
            {t("chart.nav.topics")}
          </ActionButton>
          <ActionButton
            variant="secondary"
            accent="blue"
            onClick={() => router.push(`/semestre/${id}`)}
            className="min-h-[44px]"
          >
            {t("semester.entry.cta")}
          </ActionButton>
          {yearMap && (
            <ActionButton
              variant="secondary"
              accent="indigo"
              className="min-h-[44px]"
              disabled={yearPdfBusy}
              onClick={async () => {
                setYearPdfBusy(true);
                try {
                  await downloadProYearPdf(yearMap);
                } finally {
                  setYearPdfBusy(false);
                }
              }}
            >
              {yearPdfBusy ? t("chart.pro.year.downloading") : t("chart.pro.year.pdf")}
            </ActionButton>
          )}
        </div>
        {birthData && (
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareChartUrl(birthData));
                setShareCopied(true);
                window.setTimeout(() => setShareCopied(false), 2000);
              } catch {
                /* ignore */
              }
            }}
            className="self-start text-sm text-ink-3 hover:text-accent min-h-[44px]"
          >
            {shareCopied ? t("chart.share.copied") : t("chart.share.copy")}
          </button>
        )}
        <ShareCards />
      </div>

      {transitError && (
        <div className="mb-5 bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-600">
          {t("chart.error.transit")}: {transitError}
        </div>
      )}

      {srError && (
        <div className="mb-5 bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-700">
          {t("chart.error.solar")}: {srError}
        </div>
      )}

      {loadingTransits && (
        <div className="mb-5 bg-card border border-border rounded-xl p-5 text-center shadow-card">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-700 text-sm mb-1">{t("chart.nav.transits_loading")}</p>
          <p className="text-ink-3 text-xs">{t("chart.loading_hint")}</p>
        </div>
      )}

      {/* 1. Wheel — expectation: "quiero ver mi carta" */}
      <section className="mb-10" aria-labelledby="chart-hero-heading">
        <div className="text-center mb-4">
          <p className="kicker mb-2">
            {t("chart.hero.badge")}
          </p>
          <h2
            id="chart-hero-heading"
            className="font-display text-xl sm:text-2xl text-ink tracking-tight"
          >
            {t("chart.wheel.title")}
          </h2>
          <p className="text-sm text-ink-2 mt-1">{t("chart.wheel.hint")}</p>
        </div>
        <div className="relative mx-auto max-w-[680px] wheel-stage p-2 sm:p-5">
          <ChartWheel
            size="hero"
            planets={chart.planets}
            houses={chart.houses}
            ascendant={chart.ascendant}
            midheaven={chart.midheaven}
            aspects={chart.aspects}
            highlightedPlanet={highlighted}
            onPlanetClick={(name) =>
              setHighlighted((prev) => (prev === name ? undefined : name))
            }
            onElementClick={(target) => {
              setClickTarget(target);
              if (target.type === "planet") setHighlighted(target.planet.name);
            }}
          />
        </div>
      </section>

      <InterpretationModal
        target={clickTarget}
        chart={chart}
        allAspects={chart.aspects}
        onClose={() => setClickTarget(null)}
      />

      {/* 2. Who you are — prevents intimidation */}
      {human && (
        <section className="mb-10 max-w-2xl mx-auto" aria-labelledby="who-heading">
          <p className="kicker mb-2">
            {t("chart.who.badge")}
          </p>
          <h2
            id="who-heading"
            className="font-display text-2xl sm:text-3xl text-ink tracking-tight"
          >
            {human.headline}
          </h2>
          <p className="text-sm text-ink-2 mt-2 mb-5">{t("chart.who.subtitle")}</p>
          <div className="space-y-3">
            <p className="text-base text-ink-2 leading-relaxed">{human.identity}</p>
            <p className="text-base text-ink-2 leading-relaxed">{human.emotion}</p>
          </div>
        </section>
      )}

      {/* 3. Six topics — real value */}
      <div className="mb-10">
        <TopicSummarySection
          preview={preview}
          intensityData={intensityData}
          yearLoading={loadingTransits}
          yearMap={yearMap}
        />
      </div>

      {/* 5. Positions + aspects — secondary, collapsed */}
      <section className="border-t border-slate-200 pt-8" aria-labelledby="tech-chart-heading">
        <button
          type="button"
          onClick={() => setTechOpen((v) => !v)}
          className="w-full flex items-start sm:items-center justify-between gap-3 text-left mb-5 min-h-[44px] group"
          aria-expanded={techOpen}
        >
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-ink-3 mb-1">
              {t("chart.tech.badge")}
            </p>
            <h2
              id="tech-chart-heading"
              className="font-semibold text-lg sm:text-xl text-ink tracking-tight group-hover:text-blue-700 transition-colors"
            >
              {t("chart.tech.title")}
            </h2>
            <p className="text-sm text-slate-500 mt-1 max-w-xl">{t("chart.tech.subtitle")}</p>
          </div>
          <span className="shrink-0 text-ink-3 font-mono text-sm mt-1" aria-hidden>
            {techOpen ? "▴" : "▾"}
          </span>
        </button>

        {techOpen && (
          <div className="max-w-3xl space-y-6">
            <PlanetPositions
              planets={chart.planets}
              highlightedPlanet={highlighted}
              onPlanetClick={(name) =>
                setHighlighted((prev) => (prev === name ? undefined : name))
              }
            />
            <AspectTable aspects={chart.aspects} highlightedPlanet={highlighted} />
          </div>
        )}
      </section>

    </div>
  );
}
