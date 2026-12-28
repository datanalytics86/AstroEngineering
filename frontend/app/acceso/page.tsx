"use client";

import { useState } from "react";
import ActionButton from "@/components/ActionButton";
import { safeNext } from "@/lib/auth/owner";
import { useT } from "@/lib/i18n";

type SubmitState = "idle" | "submitting" | "error" | "unavailable" | "success";

export default function AccesoPage() {
  const { t } = useT();
  const [key, setKey] = useState("");
  const [status, setStatus] = useState<SubmitState>("idle");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "submitting") return;
    setStatus("submitting");
    try {
      const res = await fetch("/api/auth/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      if (res.ok) {
        setKey("");
        setStatus("success");
        // Carga completa: el servidor debe ver la sesión recién creada.
        window.location.assign(safeNext(new URLSearchParams(window.location.search).get("next")));
        return;
      }
      if (res.status === 404) {
        setStatus("unavailable");
        return;
      }
      setStatus("error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="max-w-sm mx-auto px-4 py-16 space-y-6">
      <h1 className="font-display text-3xl text-ink">{t("owner.title")}</h1>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <label htmlFor="owner-key" className="block text-sm text-ink-2">
            {t("owner.label")}
          </label>
          <input
            id="owner-key"
            name="key"
            type="password"
            autoComplete="current-password"
            required
            disabled={status === "submitting"}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            className="w-full border border-border rounded-lg px-3 py-2.5 bg-card text-ink min-h-[44px]"
          />
        </div>
        <ActionButton
          type="submit"
          variant="primary"
          accent="indigo"
          disabled={status === "submitting"}
          className="w-full min-h-[44px]"
        >
          {status === "submitting" ? t("owner.submitting") : t("owner.submit")}
        </ActionButton>
        {status === "error" && (
          <p role="alert" className="text-sm text-[var(--ember)]">
            {t("owner.error")}
          </p>
        )}
        {status === "unavailable" && (
          <p role="status" className="text-sm text-ink-2">
            {t("owner.unavailable")}
          </p>
        )}
        {status === "success" && (
          <p role="status" className="text-sm text-[var(--accent)]">
            {t("owner.success")}
          </p>
        )}
      </form>
    </div>
  );
}
