"use client";

import { useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { exportBackup, importBackup } from "@/lib/storage";

const BUTTON = "text-sm px-4 py-2 rounded-xl border border-border text-ink min-h-[44px] hover:bg-elev";

/** Descarga y recupera lo guardado en este navegador. */
export default function BackupPanel({ onRestored }: { onRestored: () => void }) {
  const { t } = useT();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  function download() {
    const url = URL.createObjectURL(new Blob([exportBackup()], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `astroengine-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function restore(file: File) {
    const r = importBackup(await file.text());
    setMessage(r ? t("backup.done", { restored: r.restored, kept: r.kept }) : t("backup.bad_file"));
    if (r) onRestored();
  }

  return (
    <section aria-labelledby="backup-title" className="border-t border-border pt-6 space-y-3">
      <h2 id="backup-title" className="font-semibold text-ink">{t("backup.title")}</h2>
      <p className="text-sm text-ink-2 leading-relaxed">{t("backup.help")}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BUTTON} onClick={download}>{t("backup.download")}</button>
        <button type="button" className={BUTTON} onClick={() => input.current?.click()}>{t("backup.restore")}</button>
        <input ref={input} type="file" accept="application/json,.json" className="hidden" aria-label={t("backup.restore")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void restore(file);
          }} />
      </div>
      <p role="status" className="text-sm text-ink-2">{message}</p>
    </section>
  );
}
