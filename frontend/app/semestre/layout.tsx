import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tus próximos 6 meses",
  robots: { index: false, follow: false },
};

export default function SemestreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
