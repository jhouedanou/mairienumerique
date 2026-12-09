import type { Metadata } from "next";
import Link from "next/link";
import { desc, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { KINDS } from "@/lib/alertes";
import { ago } from "@/lib/incidents";
import { requireStaff } from "@/lib/session";
import FollowUp from "./FollowUp";

export const metadata: Metadata = { title: "Alertes en cours" };
export const dynamic = "force-dynamic";

export default async function Alertes() {
  await requireStaff(["agent", "maire", "admin"]);
  const { alerte, alerteUpdate } = schema;
  const all = await db.select().from(alerte).orderBy(desc(alerte.createdAt)).limit(30);
  const open = all.filter((a) => !a.closedAt);
  const closed = all.filter((a) => a.closedAt).slice(0, 8);
  const ups = open.length ? await db.select().from(alerteUpdate).where(inArray(alerteUpdate.alerteId, open.map((a) => a.id))).orderBy(desc(alerteUpdate.createdAt)) : [];
  return (
    <section className="view is-active" aria-labelledby="alertes-h">
      <div className="head">
        <div>
          <h1 className="title" id="alertes-h">Alertes en cours</h1>
          <p className="meta">Donnez des nouvelles : chaque mise à jour arrive aux habitants des quartiers concernés.</p>
        </div>
        <Link className="btn btn--orange btn--sm" href="/admin/publier">Nouvelle alerte</Link>
      </div>
      {open.length === 0 && (
        <div className="card">
          <div className="state" style={{ display: "block" }}>
            <b>Aucune alerte en cours.</b>
            <p>Une alerte publiée reste ici jusqu’à ce que vous la terminiez.</p>
          </div>
        </div>
      )}
      {open.map((a) => (
        <article key={a.id} className="card" aria-labelledby={`al-${a.id}`}>
          <p className="meta">
            {KINDS[a.kind].prefix}, {ago(a.createdAt)}, {a.quartiers.length ? a.quartiers.join(", ") : "toute la commune"}
            {a.channels.includes("whatsapp") ? (a.whatsappSentAt ? ", WhatsApp envoyé" : ", WhatsApp pas encore confirmé") : ""}
          </p>
          <h2 className="card-h" id={`al-${a.id}`}>{a.title}</h2>
          <p>{a.message}</p>
          {ups.filter((u) => u.alerteId === a.id).length > 0 && (
            <ol className="tl" style={{ marginTop: 12 }}>
              {ups
                .filter((u) => u.alerteId === a.id)
                .map((u) => (
                  <li key={u.id}>
                    <time>{ago(u.createdAt)}</time>
                    <p>{u.text}</p>
                  </li>
                ))}
            </ol>
          )}
          <FollowUp id={a.id} />
        </article>
      ))}
      {closed.length > 0 && (
        <div className="card">
          <h2 className="card-h">Terminées</h2>
          <ul className="list">
            {closed.map((a) => (
              <li key={a.id}>
                <div className="grow">
                  <b>{a.title}</b>
                  <small>{KINDS[a.kind].prefix}, terminée {ago(a.closedAt!)}</small>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
