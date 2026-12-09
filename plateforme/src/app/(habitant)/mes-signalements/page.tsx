import type { Metadata } from "next";
import Link from "next/link";
import { Screen, TopBar } from "@/components/app/Bars";
import BeforeAfter from "@/components/app/BeforeAfter";
import { Icon } from "@/components/Sprite";
import { CATEGORIES, day, PROGRESS, reference, SERVICES, STATUSES } from "@/lib/incidents";
import { myIncidents, reportExtras } from "@/lib/queries";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Mes signalements" };
export const dynamic = "force-dynamic";

const BADGE = { grey: "", orange: "badge--orange", green: "badge--green", red: "badge--red" } as const;

function days(a: Date, b: Date) {
  const d = Math.max(1, Math.round((b.getTime() - a.getTime()) / 86_400_000));
  return `${d} jour${d > 1 ? "s" : ""}`;
}

export default async function MesSignalements() {
  const s = await getSession();
  const rows = s ? await myIncidents(s.user.id) : [];
  const { notes, points } = s ? await reportExtras(s.user.id, rows.map((r) => r.id)) : { notes: new Map(), points: new Map() };

  return (
    <Screen labelledBy="h-suivi" header={<TopBar title="Mes signalements" heading id="h-suivi" back="/moi" />}>
      {rows.length === 0 ? (
        <div className="state state--empty is-on">
          <Icon name="i-camera" />
          <b>Aucun signalement pour l’instant.</b>
          <p>Un tas d’ordures, un lampadaire en panne ? Prenez une photo, la mairie s’en occupe et vous tient au courant ici.</p>
          <Link className="btn btn--green btn--sm" href="/signaler">
            Signaler un problème
          </Link>
        </div>
      ) : (
        <div className="reports">
          {rows.map((r) => {
            const st = STATUSES[r.status];
            const service = SERVICES[CATEGORIES[r.category].service].label;
            const done = r.status === "traite";
            const earned = points.get(r.id);
            let line: string;
            if (done && r.treatedAt) line = `Traité en ${days(r.createdAt, r.treatedAt)}.${r.photoAfterUrl ? " Glissez pour voir avant et après." : ""}`;
            else if (r.status === "rejete") line = notes.get(r.id) || "Classé par la mairie.";
            else line = `${service}. ${notes.get(r.id) || "Reçu, en attente de vérification."}`;
            return (
              <article className="report" id={r.id} key={r.id}>
                <div className="report-head">
                  <span className={`badge ${BADGE[st.tone as keyof typeof BADGE] ?? ""}`}>
                    <Icon name={done ? "i-check" : st.icon} />
                    {st.label}
                  </span>
                  <span className="mono small">{reference(r.numero, r.createdAt)}</span>
                </div>
                <b>{r.title}</b>
                <span className="small muted">{line}</span>
                {done && r.photoAfterUrl && r.photoUrl ? (
                  <BeforeAfter before={r.photoUrl} after={r.photoAfterUrl} beforeLabel={`Avant, ${day(r.createdAt)}`} afterLabel={`Après, ${day(r.treatedAt ?? r.updatedAt)}`} />
                ) : !done && r.status !== "rejete" ? (
                  <div className="bar" role="progressbar" aria-label="Avancement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={PROGRESS[r.status]}>
                    <i style={{ width: `${PROGRESS[r.status]}%` }}></i>
                  </div>
                ) : null}
                {earned ? (
                  <span className="earned">
                    <Icon name="i-coin" />+{earned} points gagnés
                  </span>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </Screen>
  );
}
