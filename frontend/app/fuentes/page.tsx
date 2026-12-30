"use client";

import { useT } from "@/lib/i18n";
import { SOURCES } from "@/lib/sources";

export default function FuentesPage() {
  const { t, lang: locale } = useT();
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl text-ink">{t("sources.title")}</h1>
        <p className="text-sm text-ink-2 leading-relaxed">{t("sources.intro")}</p>
      </header>
      {SOURCES.map((g) => (
        <section key={g.title.es} className="space-y-2">
          <h2 className="font-semibold text-ink">{g.title[locale]}</h2>
          <ul className="divide-y divide-border">
            {g.rows.map((r) => (
              <li key={r.rule.es} className="py-3 grid gap-1 sm:grid-cols-[1fr_1fr_7rem] sm:gap-4 text-sm">
                <span className="text-ink">{r.rule[locale]}</span>
                <span className="text-ink-2">{r.source[locale]}</span>
                <span className="text-xs text-ink-3 sm:text-right">{t(`sources.status.${r.status}`)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <dl className="border-t border-border pt-4 text-xs text-ink-3 space-y-1">
        {(["verificada", "consultada", "calculada", "escuela", "sin_verificar", "propia"] as const).map((s) => (
          <div key={s} className="flex gap-2">
            <dt className="font-semibold text-ink-2 shrink-0">{t(`sources.status.${s}`)}:</dt>
            <dd>{t(`sources.status_help.${s}`)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
