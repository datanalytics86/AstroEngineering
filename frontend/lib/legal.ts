/** Identidad legal (D11): nombre y correo se configuran en Vercel, porque el repositorio es público. */
const LEGAL_NAME = (process.env.NEXT_PUBLIC_LEGAL_NAME || "").trim();
const SUPPORT_EMAIL = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "").trim();

export const legalIdentityReady = Boolean(LEGAL_NAME && SUPPORT_EMAIL);

/** Completa los textos legales. Lo que no esté configurado queda visible como marcador. */
export function fillLegal(text: string): string {
  return text
    .replaceAll("{{LEGAL_NAME}}", () => LEGAL_NAME || "{{LEGAL_NAME}}")
    .replaceAll("{{SUPPORT_EMAIL}}", () => SUPPORT_EMAIL || "{{SUPPORT_EMAIL}}");
}
