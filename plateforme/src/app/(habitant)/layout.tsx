import type { Metadata, Viewport } from "next";
import "@/styles/tokens.css";
import "@/styles/app.css";
import AppProvider from "@/components/app/AppProvider";
import EnsureSession from "@/components/app/EnsureSession";
import OfflineSender from "@/components/app/OfflineSender";
import TabBar from "@/components/app/TabBar";
import { Sprite } from "@/components/Sprite";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: { default: "Zéro Dohi", template: "%s · Zéro Dohi" },
  description: "La mairie prévient ses habitants, répond aux rumeurs avec des preuves et reçoit les signalements avec photo.",
};

export const viewport: Viewport = { themeColor: "#f6f1e6", width: "device-width", initialScale: 1, viewportFit: "cover" };

// The resident app: same layout as the prototype (app/index.html), one column, bottom tab bar.
export default async function HabitantLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const demo = process.env.NEXT_PUBLIC_DEMO === "1";
  return (
    <html lang="fr">
      <body>
        <Sprite />
        <div className="shell">
          {demo && (
            <p className="demo-strip">
              <b>Démo</b>
              <span>Données fictives, logo provisoire</span>
            </p>
          )}
          <AppProvider>
            <EnsureSession signedIn={!!s} />
            {s && <OfflineSender />}
            <main className="screens" id="screens">
              {children}
            </main>
            <TabBar />
          </AppProvider>
        </div>
      </body>
    </html>
  );
}
