import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, inArray } from "drizzle-orm";
import { Icon } from "@/components/Sprite";
import { db, schema } from "@/db";
import { ago, categoriesOf, CATEGORIES, lateDays, reference, SERVICES, type Service } from "@/lib/incidents";
import { requireStaff } from "@/lib/session";
import RowAction from "./RowAction";

export const metadata: Metadata = { title: "Signalements à traiter" };
export const dynamic = "force-dynamic";

const OPEN = ["a_confirmer", "confirme", "verifie", "en_cours"] as const;
const isoWeek = (d: Date) => {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
};

export default async function Signalements() {
  const { session, role } = await requireStaff(["agent", "maire", "admin"]);
  const service = (session.user as { service?: string | null }).service ?? null;
  const cats = role === "agent" ? categoriesOf(service) : null;
  const { incident } = schema;
  const rows = await db
    .select()
    .from(incident)
    .where(and(inArray(incident.status, [...OPEN]), cats ? inArray(incident.category, cats) : undefined))
    .orderBy(asc(incident.createdAt));
  const who = cats && service ? SERVICES[service as Service].label : "Tous les services";
  return (
    <section className="view is-active" aria-labelledby="signalements-h">
      <div className="head">
        <div>
          <h1 className="title" id="signalements-h" tabIndex={-1}>
            Signalements à traiter
          </h1>
          <p className="meta">
            {who}, semaine {isoWeek(new Date())}. Le plus ancien en premier.
          </p>
        </div>
      </div>
      <div className="card">
        {rows.length === 0 ? (
          <div className="state" style={{ display: "block" }}>
            <b>Rien à traiter pour l’instant.</b>
            <p>Les nouveaux signalements arrivent ici avec la photo de l’habitant. Il est prévenu dès que vous marquez le problème comme traité.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="queue">
              <caption className="sr-only">Signalements à traiter, du plus ancien au plus récent</caption>
              <thead>
                <tr>
                  <th scope="col">Photo</th>
                  <th scope="col">Problème</th>
                  <th scope="col">Lieu</th>
                  <th scope="col">Reçu</th>
                  <th scope="col">Statut</th>
                  <th scope="col">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const c = CATEGORIES[r.category];
                  const late = lateDays(r.category, r.createdAt) > 0;
                  const started = r.status === "en_cours";
                  const isNew = r.status === "a_confirmer" || r.status === "confirme";
                  return (
                    <tr key={r.id}>
                      <td>
                        {r.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="thumb" src={r.photoUrl} alt="Photo envoyée par l’habitant" style={{ objectFit: "cover" }} />
                        ) : (
                          <span className="thumb" aria-label="Pas de photo"></span>
                        )}
                      </td>
                      <td>
                        <Link href={`/admin/incidents/${r.id}`} className="cat-pill" style={{ textDecoration: "none", color: "inherit" }}>
                          <Icon name={c.icon} />
                          {c.label}
                        </Link>
                        <small className="mono" style={{ display: "block", color: "var(--gris)", marginTop: 4 }}>
                          {reference(r.numero, r.createdAt)}
                        </small>
                      </td>
                      <td className="where">
                        {(r.address ?? r.title).split(",")[0]}
                        <small>{r.quartier}</small>
                      </td>
                      <td>
                        <span className={`age${late ? " age--late" : ""}`}>{ago(r.createdAt)}</span>
                      </td>
                      <td>
                        <span className={`st${isNew ? " st--new" : ""}`}>{started ? "En cours" : isNew ? (r.status === "confirme" ? `Nouveau, ${r.confirmations} voisins` : "Nouveau") : "Vérifié"}</span>
                      </td>
                      <td>
                        <RowAction id={r.id} title={r.title} mode={started ? "traiter" : "valider"} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="foot-note">Chaque signalement a un numéro. L’habitant voit le statut changer dans son application.</p>
    </section>
  );
}
