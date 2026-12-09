import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ago, CATEGORIES, reference, STATUSES } from "@/lib/incidents";
import { requireStaff } from "@/lib/session";

export const metadata: Metadata = { title: "Médiateur" };
export const dynamic = "force-dynamic";

/** Mediators report for residents without a smartphone, then give them the SIG ticket. */
export default async function Mediateur() {
  const { session } = await requireStaff(["mediateur", "admin"]);
  const { incident } = schema;
  const mine = await db.select().from(incident).where(eq(incident.mediateurId, session.user.id)).orderBy(desc(incident.createdAt)).limit(30);
  return (
    <section className="view is-active" aria-labelledby="med-h">
      <div className="head">
        <div>
          <h1 className="title" id="med-h">Signaler pour un habitant</h1>
          <p className="meta">Prenez la photo avec l’habitant, choisissez le problème, placez-le sur la carte. Donnez-lui ensuite son numéro de suivi.</p>
        </div>
        <Link className="btn btn--orange" href="/signaler">Nouveau signalement</Link>
      </div>
      <div className="card">
        <h2 className="card-h">Vos signalements</h2>
        {mine.length === 0 ? (
          <p className="meta">Aucun pour l’instant.</p>
        ) : (
          <ul className="list">
            {mine.map((i) => (
              <li key={i.id}>
                <div className="grow">
                  <b>{i.title}</b>
                  <small>{CATEGORIES[i.category].label}, {ago(i.createdAt)}, {STATUSES[i.status].label}</small>
                </div>
                <span className="mono">{reference(i.numero, i.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
