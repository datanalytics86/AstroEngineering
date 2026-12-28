import { createElement, type ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type { YearMapContent } from "./year-map";

export function slugifyPdfName(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || "mapa";
}

export async function downloadProYearPdf(content: YearMapContent): Promise<void> {
  const [{ pdf, Font }, { default: ProYearDocument }, { registerLabFonts }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/pdf/ProYearDocument"),
    import("@/components/pdf/register-lab-fonts"),
  ]);
  registerLabFonts();
  await Promise.all([
    Font.load({ fontFamily: "LabSerif" }),
    Font.load({ fontFamily: "LabSans" }),
    Font.load({ fontFamily: "LabMono" }),
  ]).catch(() => {
    /* built-in fallbacks if a face fails to fetch */
  });
  const doc = createElement(ProYearDocument, { content }) as unknown as ReactElement<DocumentProps>;
  const blob = await pdf(doc).toBlob();
  const prefix = content.lang === "en" ? "year-map" : "mapa-del-anio";
  const filename = `${prefix}-${content.year}-${slugifyPdfName(content.name)}.pdf`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
