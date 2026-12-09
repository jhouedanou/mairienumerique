import type { Metadata, Viewport } from "next";
import "@/styles/tokens.css";
import "@/styles/legacy-admin.css";

export const metadata: Metadata = {
  title: { default: "Espace mairie · C’est pas dohi", template: "%s · Espace mairie" },
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#15112b", width: "device-width", initialScale: 1 };

export default function MairieLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
