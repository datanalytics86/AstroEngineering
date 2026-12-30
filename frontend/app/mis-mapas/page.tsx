"use client";

import Link from "next/link";
import { useState } from "react";
import BackupPanel from "@/components/BackupPanel";
import SavedCharts from "@/components/SavedCharts";
import { useT } from "@/lib/i18n";

export default function MisCartasPage() {
  const { t } = useT();
  const [version, setVersion] = useState(0);
  return (
    <div className="max-w-lg mx-auto px-4 py-12 space-y-6">
      <h1 className="font-display text-3xl text-ink">{t("maps.title")}</h1>
      <SavedCharts
        key={version}
        showTitle={false}
        empty={
          <p className="text-sm text-ink-2">
            {t("maps.empty")}{" "}
            <Link href="/nueva" className="text-accent underline">
              {t("nav.new_chart")}
            </Link>
          </p>
        }
      />
      <p className="text-xs text-ink-3">{t("maps.note")}</p>
      <BackupPanel onRestored={() => setVersion((v) => v + 1)} />
    </div>
  );
}
