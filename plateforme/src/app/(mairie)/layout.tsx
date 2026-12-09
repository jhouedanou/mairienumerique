import type { Metadata, Viewport } from "next";
import "@/styles/tokens.css";
import "@/styles/outils.css";
import "@/styles/mairie.css";
import { Sprite } from "@/components/Sprite";

export const metadata: Metadata = {
  title: { default: "Espace mairie · Zéro Dohi", template: "%s · Espace mairie" },
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#15112b", width: "device-width", initialScale: 1 };

// The town hall space: same parts as the mock-ups outils/agent.html and outils/maire.html.
export default function MairieLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <Sprite />
        {children}
      </body>
    </html>
  );
}
