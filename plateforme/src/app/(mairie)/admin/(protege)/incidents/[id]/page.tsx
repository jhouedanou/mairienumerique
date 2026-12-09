import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import IncidentMap from "@/components/MapLoader";
import { CATEGORIES, mapCenter, reference, STATUSES } from "@/lib/incidents";
import { formatPhone } from "@/lib/phone";
import { getIncident, incidentHistory, toMap } from "@/lib/queries";
import { siteUrl, waTo } from "@/lib/whatsapp";
import UpdateForm from "./UpdateForm";

export const metadata: Metadata = { title: "Signalement" };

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
    <section className="view is-active stack" aria-labelledby="inc-h">
      <Link className="link" href="/admin/signalements">← Signalements à traiter</Link>
      <div className="head">
        <div>
          <h1 className="title" id="inc-h">{inc.title}</h1>
          <p className="meta">
            <span className={`st${inc.status === "a_confirmer" || inc.status === "confirme" ? " st--new" : inc.status === "traite" ? " st--ok" : ""}`}>{STATUSES[inc.status].label}</span>{" "}
            <span className="mono">{reference(inc.numero, inc.createdAt)}</span>
          </p>
        </div>
      </div>
      <div className="grid-2">
        <div className="stack">
          <p className="meta">
            {CATEGORIES[inc.category].label}, {inc.createdAt.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Abidjan" })}
            {inc.address ? `, ${inc.address}` : ""}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {inc.photoUrl && <img src={inc.photoUrl} alt={`Photo : ${inc.title}`} style={{ borderRadius: 16, maxHeight: 420, objectFit: "cover" }} />}
          {inc.description && <p>{inc.description}</p>}
          <p className="meta">
            <b>{inc.confirmations}</b> confirmation{inc.confirmations > 1 ? "s" : ""}, <b>{inc.absences}</b> « plus là »
            {reporter?.phone && <>. WhatsApp de l’habitant : {formatPhone(reporter.phone)}</>}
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
          <p className="meta">
            <a className="link" href={`https://www.openstreetmap.org/?mlat=${inc.lat}&mlon=${inc.lng}#map=18/${inc.lat}/${inc.lng}`} target="_blank" rel="noreferrer">
              Ouvrir l’itinéraire
            </a>
          </p>
        </div>
        <div className="stack">
          <div className="card">
            <h2 className="card-h">Note ou statut</h2>
            <UpdateForm id={inc.id} service={inc.service ?? ""} />
          </div>
          <div className="card">
          <h2 className="card-h">Historique</h2>
          <ol className="tl">
            {history.map((h) => (
              <li key={h.id}>
                <time>
                  {h.createdAt.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Abidjan" })}
                  {h.actorName ? `, ${h.actorName}` : ""}
                </time>
                {h.interne && <span className="int"> Note interne</span>}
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
    </section>
  );
}
