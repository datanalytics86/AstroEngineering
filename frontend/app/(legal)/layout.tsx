import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Legal — AstroEngine",
  description: "Términos, privacidad, reembolsos y contacto.",
};

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
