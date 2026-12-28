"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import BirthDataForm from "@/components/BirthDataForm";
import type { BirthData, ChartResponse } from "@/lib/types";
import SavedCharts from "@/components/SavedCharts";
import { saveChart } from "@/lib/storage";
import { postWithWakingRetry } from "@/lib/api-fetch";
import { useT } from "@/lib/i18n";
import { decodeSharePayload } from "@/lib/share";

export default function NuevaCartaPage() {
  const router = useRouter();
  const { t } = useT();
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [preset, setPreset] = useState<"einstein" | BirthData | null>(null);
  const [autoSubmit, setAutoSubmit] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("demo") === "1") {
        setPreset("einstein");
        setAutoSubmit(true);
        return;
      }
      const share = params.get("share");
      if (share) {
        const data = decodeSharePayload(share);
        if (data) {
          const appliedKey = `astro_share_applied:${share}`;
          const already = sessionStorage.getItem(appliedKey);
          setPreset(data);
          if (!already) {
            sessionStorage.setItem(appliedKey, "1");
            setAutoSubmit(true);
            setShareBusy(true);
          }
        } else {
          setError(t("nueva.share.invalid"));
        }
      }
    } catch {
      /* ignore */
    }
  }, [t]);

  async function handleSubmit(data: BirthData) {
    setLoading(true);
    setError(null);
    try {
      const res = await postWithWakingRetry("/api/chart", data, () =>
        setError(t("common.error.waking")),
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Error desconocido" }));
        throw new Error(err.detail ?? `HTTP ${res.status}`);
      }
      const chart: ChartResponse = await res.json();
      const id = saveChart(chart, data);
      router.push(`/carta/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al calcular la carta");
    } finally {
      setLoading(false);
      setShareBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-start p-6 bg-base pt-12">
      <div className="w-full max-w-lg">
        {/* Hero */}
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl text-ink tracking-tight mb-2">
            {t("nueva.title")}
          </h1>
          <p className="text-ink-2 leading-relaxed text-sm whitespace-pre-line">
            {t("nueva.subtitle")}
          </p>
          <p className="text-[11px] font-mono text-ink-3 mt-3">
            {t("nueva.trust")}
          </p>
        </div>

        {/* Formulario */}
        {shareBusy && (
          <p className="mb-4 text-sm text-ink-2 text-center">{t("nueva.share.calculating")}</p>
        )}

        <div className="bg-card border border-border rounded-2xl p-6 shadow-card">
          <BirthDataForm
            onSubmit={handleSubmit}
            loading={loading}
            preset={preset}
            autoSubmit={autoSubmit}
          />
        </div>

        {error && (
          <div className="mt-4 lab-note lab-note-danger rounded-xl p-4 text-sm">
            {error}
          </div>
        )}

        <SavedCharts className="mt-8" />

        {/* Info técnica */}
        <div className="mt-6 grid grid-cols-3 gap-3 text-center">
          {[
            { label: t("nueva.features.ephemeris"), sub: t("nueva.features.ephemeris.sub") },
            { label: t("nueva.features.planets"), sub: t("nueva.features.planets.sub") },
            { label: t("nueva.features.transits"), sub: t("nueva.features.transits.sub") },
          ].map((item) => (
            <div key={item.label} className="bg-card border border-border rounded-xl p-3 shadow-card">
              <div className="text-xs font-semibold text-ink-2">{item.label}</div>
              <div className="text-xs text-ink-3 font-mono mt-0.5">{item.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
