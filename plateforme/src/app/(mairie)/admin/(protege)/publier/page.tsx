import type { Metadata } from "next";
import { asc, count, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { mapCenter } from "@/lib/incidents";
import { QUARTIER_NAMES } from "@/lib/koumassi";
import { requireStaff } from "@/lib/session";
import Compose from "./Compose";

export const metadata: Metadata = { title: "Publier un message" };
export const dynamic = "force-dynamic";

const when = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Abidjan" });

export default async function Publier({ searchParams }: { searchParams: Promise<{ rumeur?: string }> }) {
  await requireStaff(["agent", "maire", "admin"]);
  const { rumeur: rid } = await searchParams;
  const { user, rumeur } = schema;
  const [byQ, pending] = await Promise.all([
    db.select({ q: user.quartier, n: count() }).from(user).where(eq(user.role, "habitant")).groupBy(user.quartier),
    db
      .select({ id: rumeur.id, question: rumeur.question, demandes: rumeur.demandes })
      .from(rumeur)
      .where(eq(rumeur.status, "a_verifier"))
      .orderBy(desc(rumeur.demandes), asc(rumeur.createdAt)),
  ]);
  const byQuartier: Record<string, number> = {};
  let none = 0;
  for (const r of byQ) {
    if (r.q) byQuartier[r.q] = r.n;
    else none = r.n;
  }
  const total = byQ.reduce((n, r) => n + r.n, 0);
  const now = when.format(new Date()).replace(/:(\d\d)/, " h $1").replace(/ à /, ", ");
  return (
    <section className="view is-active" aria-labelledby="publier-h">
      <div className="head">
        <div>
          <h1 className="title" id="publier-h" tabIndex={-1}>
            Écrire une fois. Prévenir tout le monde.
          </h1>
          <p className="meta">
            <time dateTime={new Date().toISOString()}>{now.charAt(0).toUpperCase() + now.slice(1)}</time>. Un seul texte part sur les trois canaux.
          </p>
        </div>
      </div>
      <Compose
        quartiers={QUARTIER_NAMES}
        residents={{ total, byQuartier, none }}
        rumeurs={pending}
        initialRumeur={rid && pending.some((p) => p.id === rid) ? rid : null}
        center={mapCenter()}
      />
    </section>
  );
}
