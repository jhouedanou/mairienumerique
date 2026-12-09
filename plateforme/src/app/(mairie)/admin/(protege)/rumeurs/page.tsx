import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { ago } from "@/lib/incidents";
import { rumeurRef, VERDICTS } from "@/lib/alertes";
import { requireStaff } from "@/lib/session";
import ClassButton from "./ClassButton";

export const metadata: Metadata = { title: "Répondre à une rumeur" };
export const dynamic = "force-dynamic";

export default async function Rumeurs() {
  await requireStaff(["agent", "maire", "admin"]);
  const { rumeur } = schema;
  const [waiting, answered] = await Promise.all([
    db.select().from(rumeur).where(eq(rumeur.status, "a_verifier")).orderBy(desc(rumeur.demandes), asc(rumeur.createdAt)),
    db.select().from(rumeur).where(ne(rumeur.status, "a_verifier")).orderBy(desc(rumeur.answeredAt)).limit(8),
  ]);
  return (
    <section className="view is-active" aria-labelledby="rumeurs-h">
      <div className="head">
        <div>
          <h1 className="title" id="rumeurs-h" tabIndex={-1}>Répondre à une rumeur</h1>
          <p className="meta">Les questions des habitants, la plus demandée en premier. La mairie répond sous 24 h.</p>
        </div>
      </div>
      <div className="card">
        {waiting.length === 0 ? (
          <div className="state" style={{ display: "block" }}>
            <b>Aucune rumeur en attente.</b>
            <p>Quand un habitant demande « C’est vrai ? », sa question arrive ici. Tous ceux qui l’ont aussi entendue sont prévenus de votre réponse.</p>
          </div>
        ) : (
          <ul className="list">
            {waiting.map((r) => (
              <li key={r.id}>
                <span className="vd vd--wait">{r.demandes}</span>
                <div className="grow">
                  <b>« {r.question} »</b>
                  <small>
                    {r.demandes} demande{r.demandes > 1 ? "s" : ""}
                    {r.quartier ? `, ${r.quartier}` : ""}, {ago(r.createdAt)}. <span className="mono">{rumeurRef(r.numero)}</span>
                  </small>
                </div>
                <ClassButton id={r.id} />
                <Link className="btn btn--orange btn--sm" href={`/admin/publier?rumeur=${r.id}`}>Répondre</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {answered.length > 0 && (
        <div className="card">
          <h2 className="card-h">Déjà répondu</h2>
          <ul className="list">
            {answered.map((r) => (
              <li key={r.id}>
                <span className={`vd vd--${r.status === "vrai" ? "vrai" : r.status === "dohi" ? "dohi" : "wait"}`}>{VERDICTS[r.status].label}</span>
                <div className="grow">
                  <b>« {r.question} »</b>
                  <small>{r.vues} vues, {r.demandes} demandes{r.answeredAt ? `, répondu ${ago(r.answeredAt)}` : ""}</small>
                </div>
                {r.status !== "rejete" && <Link className="link" href={`/verifier/${r.id}`} target="_blank">Voir</Link>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
