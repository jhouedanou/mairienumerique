import type { Metadata } from "next";
import Link from "next/link";
import { Screen, TopBar } from "@/components/app/Bars";
import IncidentMap from "@/components/MapLoader";
import { Icon } from "@/components/Sprite";
import { ago, CATEGORIES, mapCenter, SERVICES, type Status } from "@/lib/incidents";
import { activeAlertes, getResident, listIncidents, myVotes, reportExtras, toMap } from "@/lib/queries";
import { getSession } from "@/lib/session";
import Vote from "./Vote";

export const metadata: Metadata = { title: "Incidents du quartier" };
export const dynamic = "force-dynamic";

const FILTERS: { key: string; label: string; status: Status[] }[] = [
  { key: "all", label: "Tout", status: ["a_confirmer", "confirme", "verifie", "en_cours"] },
  { key: "new", label: "À confirmer", status: ["a_confirmer"] },
  { key: "crowd", label: "Confirmés", status: ["confirme"] },
  { key: "ok", label: "Vérifiés", status: ["verifie", "en_cours"] },
];

export default async function Incidents({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f = "all" } = await searchParams;
  const filter = FILTERS.find((x) => x.key === f) ?? FILTERS[0];
  const s = await getSession();
  const [rows, me] = await Promise.all([listIncidents({ status: filter.status, limit: 60 }), s ? getResident(s.user.id) : null]);
  const ids = rows.map((r) => r.id);
  const [votes, extras, alertes] = await Promise.all([
    s ? myVotes(s.user.id, ids) : new Map<string, string>(),
    reportExtras("", ids),
    activeAlertes(me?.quartier),
  ]);
  const flood = alertes.find((a) => a.kind === "alerte");
  const counts = { ok: 0, crowd: 0, neu: 0 };
  for (const r of rows) {
    if (r.status === "a_confirmer") counts.neu++;
    else if (r.status === "confirme") counts.crowd++;
    else counts.ok++;
  }
  const where = me?.quartier ?? "Koumassi";

  return (
    <Screen labelledBy="h-incidents" header={<TopBar title="Incidents du quartier" heading id="h-incidents" />}>
      <IncidentMap
        mode="view"
        incidents={toMap(rows)}
        center={mapCenter()}
        label={`Carte : ${rows.length} incident${rows.length > 1 ? "s" : ""} signalé${rows.length > 1 ? "s" : ""} à ${where}, dont ${counts.ok} vérifié${counts.ok > 1 ? "s" : ""} par la mairie, ${counts.crowd} confirmé${counts.crowd > 1 ? "s" : ""} par les voisins et ${counts.neu} à confirmer`}
      />
      <ul className="inc-legend" aria-hidden="true">
        <li>
          <i className="inc-dot inc-dot--ok"></i>Vérifié par la mairie
        </li>
        <li>
          <i className="inc-dot inc-dot--crowd"></i>Confirmé par les voisins
        </li>
        <li>
          <i className="inc-dot inc-dot--new"></i>À confirmer
        </li>
      </ul>
      <Link className="btn btn--green btn--block" href="/signaler">
        <Icon name="i-plus" /> Déclarer un incident
      </Link>
      <div className="chips" role="group" aria-label="Filtrer les incidents">
        {FILTERS.map((x) => (
          <Link key={x.key} className="chip-f" href={x.key === "all" ? "/incidents" : `/incidents?f=${x.key}`} aria-pressed={x.key === filter.key} scroll={false}>
            {x.label}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="state state--empty is-on">
          <Icon name="i-pin" />
          <b>Rien à signaler ici.</b>
          <p>Vous voyez un problème dans le quartier ? Déclarez-le, vos voisins le confirment et la mairie vérifie.</p>
          <Link className="btn btn--green btn--sm" href="/signaler">
            Déclarer un incident
          </Link>
        </div>
      ) : (
        <ul className="incidents">
          {rows.map((r) => {
            const service = SERVICES[CATEGORIES[r.category].service].short;
            const note = extras.notes.get(r.id);
            let badge: React.ReactNode, line: string;
            if (r.status === "a_confirmer") {
              badge = (
                <span className="badge">
                  <Icon name="i-clock" />À confirmer
                </span>
              );
              line = `${r.precision ? `${r.precision.replace(/\.$/, "")}. ` : ""}Déclaré par un habitant${r.photoUrl ? ", photo jointe" : ""}.`;
            } else if (r.status === "confirme") {
              badge = (
                <span className="badge badge--orange">
                  <Icon name="i-users" />
                  Confirmé par {r.confirmations} voisins
                </span>
              );
              line = `Transmis au service ${service}. La mairie vérifie sur place.`;
            } else {
              badge = (
                <span className="badge badge--green">
                  <Icon name="i-shield" />
                  Vérifié par la mairie
                </span>
              );
              line = note || `Le service ${service} s’en occupe.`;
            }
            return (
              <li key={r.id} id={r.id}>
                <article className="inc">
                  <div className="report-head">
                    {badge}
                    <span className="small muted">{ago(r.createdAt)}</span>
                  </div>
                  <b>{r.title}</b>
                  <span className="small muted">{line}</span>
                  {r.status === "a_confirmer" && <Vote id={r.id} count={r.confirmations} voted={votes.has(r.id)} mine={r.reporterId === s?.user.id} />}
                  {r.category === "rue_inondee" && r.status !== "a_confirmer" && flood && (
                    <Link className="link" href={`/alertes/${flood.id}`}>
                      Voir l’alerte
                    </Link>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </Screen>
  );
}
