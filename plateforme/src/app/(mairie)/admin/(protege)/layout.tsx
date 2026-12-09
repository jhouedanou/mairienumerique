import { and, count, eq, inArray } from "drizzle-orm";
import SideNav from "@/components/mairie/SideNav";
import ToastProvider from "@/components/mairie/Toast";
import { db, schema } from "@/db";
import { categoriesOf, SERVICES, type Service } from "@/lib/incidents";
import { requireStaff } from "@/lib/session";

const ROLE = { agent: "Agent", maire: "Maire", admin: "Administrateur", mediateur: "Médiateur", habitant: "Habitant" } as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { session, role } = await requireStaff(["agent", "maire", "admin", "mediateur"]);
  const service = (session.user as { service?: string | null }).service ?? null;
  const cats = role === "agent" ? categoriesOf(service) : null;
  const open = ["a_confirmer", "confirme", "verifie", "en_cours"] as const;
  const [[left], [waiting]] = await Promise.all([
    db
      .select({ n: count() })
      .from(schema.incident)
      .where(and(inArray(schema.incident.status, [...open]), cats ? inArray(schema.incident.category, cats) : undefined)),
    db.select({ n: count() }).from(schema.rumeur).where(eq(schema.rumeur.status, "a_verifier")),
  ]);

  const main =
    role === "mediateur"
      ? [{ href: "/signaler", icon: "i-camera", label: "Signaler pour un habitant" }]
      : [
          ...(role !== "agent" ? [{ href: "/admin/maire", icon: "i-list", label: "Ce qui bloque" }] : []),
          { href: "/admin/publier", icon: "i-send", label: "Publier un message" },
          { href: "/admin/signalements", icon: "i-camera", label: "Signalements", badge: left.n, badgeSr: "à traiter" },
          { href: "/admin/rumeurs", icon: "i-shield", label: "Répondre à une rumeur", badge: waiting.n, badgeSr: "en attente" },
        ];
  const more =
    role === "mediateur"
      ? []
      : [
          { href: "/admin/alertes", icon: "i-bell", label: "Alertes en cours" },
          { href: "/admin/agenda", icon: "i-calendar", label: "Agenda" },
          { href: "/admin/sources", icon: "i-fav", label: "Sources et infos utiles" },
          { href: "/admin/guichet", icon: "i-check", label: "Guichet" },
          ...(role === "admin" ? [{ href: "/admin/equipe", icon: "i-users", label: "Équipe" }] : []),
        ];
  const name = session.user.name || ROLE[role];
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const sub = role === "agent" && service && service in SERVICES ? SERVICES[service as Service].label : ROLE[role];

  return (
    <ToastProvider>
      <div className="app">
        <SideNav main={main} more={more} who={name} sub={sub} initials={initials} home={role === "agent" ? "/admin/publier" : role === "mediateur" ? "/admin/mediateur" : "/admin/maire"} />
        <main className="main" id="main">
          {process.env.NEXT_PUBLIC_DEMO === "1" && (
            <p className="demo-strip">
              <b>Démo</b> Données fictives. Les messages partent seulement vers les comptes de démonstration.
            </p>
          )}
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
