"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n";
import { deleteChart, listCharts, type SavedChartMeta } from "@/lib/storage";

const SIGN_COLORS: Record<string, string> = {
  Aries: "#EF4444", Tauro: "#16A34A", "Géminis": "#EAB308", "Cáncer": "#2563EB",
  Leo: "#F97316", Virgo: "#65A30D", Libra: "#06B6D4", Escorpio: "#7C3AED",
  Sagitario: "#DC2626", Capricornio: "#64748B", Acuario: "#0EA5E9", Piscis: "#8B5CF6",
};

/** Cartas guardadas en este navegador. `empty` se muestra solo cuando ya se leyó y no hay ninguna. */
export default function SavedCharts({
  className = "",
  showTitle = true,
  empty = null,
}: {
  className?: string;
  showTitle?: boolean;
  empty?: React.ReactNode;
}) {
  const router = useRouter();
  const { t } = useT();
  const [saved, setSaved] = useState<SavedChartMeta[] | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => {
    setSaved(listCharts());
  }, []);

  if (saved === null) return null;
  if (saved.length === 0) return <>{empty}</>;

  const button =
    "text-xs font-mono px-2 py-1 rounded-lg border border-border transition-colors min-h-[44px]";

  return (
    <div className={className}>
      {showTitle && (
        <h2 className="text-sm font-semibold text-ink-2 uppercase tracking-widest font-mono mb-3">
          {t("nueva.saved.title")}
        </h2>
      )}
      <ul className="space-y-2">
        {saved.map((c) => {
          const color = SIGN_COLORS[c.ascendant] ?? "#6B7280";
          return (
            <li
              key={c.id}
              className="bg-card border border-border rounded-xl px-4 py-3 shadow-card flex flex-wrap items-center gap-3"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: color }}
                aria-hidden
              />
              <div className="flex-1 min-w-[9rem]">
                <p className="text-sm font-semibold text-ink truncate">{c.name}</p>
                <p className="text-xs font-mono text-ink-3">
                  {c.birth_date} · {c.birth_time} ·{" "}
                  <span style={{ color }} className="font-semibold">
                    {c.ascendant} ASC
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {deleteTarget === c.id ? (
                  <>
                    <button
                      type="button"
                      className={`${button} lab-note lab-note-danger`}
                      onClick={() => {
                        deleteChart(c.id);
                        setSaved(listCharts());
                        setDeleteTarget(null);
                      }}
                    >
                      {t("nueva.saved.confirm_delete")}
                    </button>
                    <button
                      type="button"
                      className={`${button} text-ink-3`}
                      onClick={() => setDeleteTarget(null)}
                    >
                      {t("nueva.saved.cancel")}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className={`${button} text-accent hover:bg-elev`}
                      onClick={() => router.push(`/semestre/${c.id}`)}
                    >
                      {t("nueva.saved.semester")}
                    </button>
                    <button
                      type="button"
                      className={`${button} text-ink-2 hover:text-ink`}
                      onClick={() => router.push(`/hechos/${c.id}`)}
                    >
                      {t("facts.short")}
                    </button>
                    <button
                      type="button"
                      className={`${button} text-ink-2 hover:text-ink`}
                      onClick={() => router.push(`/carta/${c.id}`)}
                    >
                      {t("nueva.saved.view")}
                    </button>
                    <button
                      type="button"
                      className={`${button} text-ink-3 hover:text-ink`}
                      aria-label={t("nueva.saved.delete", { name: c.name })}
                      onClick={() => setDeleteTarget(c.id)}
                    >
                      ✕
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
