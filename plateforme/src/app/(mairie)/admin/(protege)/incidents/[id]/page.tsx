import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import IncidentMap from "@/components/MapLoader";
import StatusBadge from "@/components/StatusBadge";
import { CATEGORIES, mapCenter, reference, STATUSES } from "@/lib/incidents";
import { formatPhone } from "@/lib/phone";
import { getIncident, incidentHistory, toMap } from "@/lib/queries";
import { siteUrl, waTo } from "@/lib/whatsapp";
import UpdateForm from "./UpdateForm";

export const metadata: Metadata = { title: "Incident · Espace mairie" };

export default async function AdminIncident({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const inc = await getIncident(id);
  if (!inc) notFound();
  const [history, reporter] = await Promise.all([
    incidentHistory(id, true),
    inc.reporterId
      ? db.select({ name: schema.user.name, phone: schema.user.phoneNumber }).from(schema.user).where(eq(schema.user.id, inc.reporterId)).then((r) => r[0])
      : null,
  ]);

  return (
    <div className="stack">
      <Link className="link" href="/admin">← Tous les incidents</Link>
      <div className="row">
        <StatusBadge status={inc.status} confirmations={inc.confirmations} />
        <span className="mono muted">{reference(inc.numero, inc.createdAt)}</span>
      </div>
      <h1 className="h1">{inc.title}</h1>
      <div className="grid-2">
        <div className="stack">
          <p className="muted">
            {CATEGORIES[inc.category].label} · {inc.createdAt.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}
            {inc.address ? ` · ${inc.address}` : ""}
          </p>
          {inc.photoUrl && <img src={inc.photoUrl} alt={`Photo : ${inc.title}`} style={{ borderRadius: 16, maxHeight: 420, objectFit: "cover" }} />}
          {inc.description && <p>{inc.description}</p>}
          <p className="small">
            <b>{inc.confirmations}</b> confirmation{inc.confirmations > 1 ? "s" : ""} · <b>{inc.absences}</b> « plus là »
            {reporter?.phone && <> · WhatsApp de l’habitant : {formatPhone(reporter.phone)}</>}
          </p>
          <IncidentMap mode="view" small incidents={toMap([inc])} center={mapCenter()} hrefBase="/admin/incidents" label="Carte : position de l’incident" />
          {reporter?.phone && (
            <a
              className="btn btn--green btn--sm"
              href={waTo(reporter.phone, `Bonjour, ici la mairie, au sujet de votre signalement « ${inc.title} » (${reference(inc.numero, inc.createdAt)}). ${siteUrl()}/incidents/${inc.id}`)}
              target="_blank"
              rel="noopener"
            >
              Écrire à l’habitant sur WhatsApp
            </a>
          )}
          <p className="small">
            <a className="link" href={`https://www.openstreetmap.org/?mlat=${inc.lat}&mlon=${inc.lng}#map=18/${inc.lat}/${inc.lng}`} target="_blank" rel="noreferrer">
              Ouvrir l’itinéraire
            </a>
          </p>
        </div>
        <div className="stack">
          <div className="card stack">
            <h2 className="h2">Traiter</h2>
            <UpdateForm id={inc.id} service={inc.service ?? ""} />
          </div>
          <h2 className="h2">Historique</h2>
          <ol className="timeline">
            {history.map((h) => (
              <li key={h.id} className={h.interne ? "interne" : undefined}>
                <span className="small muted">
                  {h.createdAt.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}
                  {h.actorName ? ` · ${h.actorName}` : ""}
                  {h.interne ? " · note interne" : ""}
                </span>
                <p>
                  {h.status && <b>{STATUSES[h.status].label}. </b>}
                  {h.note}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
