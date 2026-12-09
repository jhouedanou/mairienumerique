import type { Metadata } from "next";
import Link from "next/link";
import IncidentMap from "@/components/MapLoader";
import { Icon } from "@/components/Sprite";
import { activeAlerts, byQuartier, floods, openOnMap, priorities, rumeursDuMoment, weekFigures } from "@/lib/dashboard";
import { VERDICTS } from "@/lib/alertes";
import { ago, mapCenter } from "@/lib/incidents";
import { toMap } from "@/lib/queries";
import { requireStaff } from "@/lib/session";
import Relance from "./Relance";

export const metadata: Metadata = { title: "Tableau du maire" };
export const dynamic = "force-dynamic";

const nf = new Intl.NumberFormat("fr-FR");
const d1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const since = (d: Date) => new Intl.DateTimeFormat("fr-FR", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Abidjan" }).format(d).replace(":", " h ");
const today = () => {
  const s = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Abidjan" }).format(new Date());
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Fewer is better: a drop is good news. */
function Delta({ now, prev, unit = "", fmt = (n: number) => nf.format(n) }: { now: number; prev: number; unit?: string; fmt?: (n: number) => string }) {
  const d = now - prev;
  if (!d) return null;
  const good = d < 0;
  return (
    <span className={`delta delta--${good ? "good" : "bad"}`}>
      {d > 0 ? "+" : "−"}
      {fmt(Math.abs(d))}
      {unit}
      <span className="sr-only">, {good ? "mieux" : "moins bien"}</span>
    </span>
  );
}

export default async function Maire() {
  await requireStaff(["maire", "admin"]);
  const [prio, fl, fig, bars, pins, rums, alerts] = await Promise.all([priorities(), floods(), weekFigures(), byQuartier(), openOnMap(), rumeursDuMoment(), activeAlerts()]);
  const max = Math.max(1, ...bars.map((b) => b.n));
  return (
    <>
      <div className="head">
        <div>
          <h1 className="title">Ce qui bloque cette semaine.</h1>
          <p className="meta">
            <time dateTime={new Date().toISOString().slice(0, 10)}>{today()}</time>, semaine {fig.week}. Les écarts sont comparés à la semaine {fig.prevWeek}.
          </p>
        </div>
      </div>

      <div className="top">
        <section className="card" id="priorites" aria-labelledby="priorites-h">
          <div className="card-h">
            <h2 id="priorites-h">À régler en priorité</h2>
            <p>Du plus en retard au moins en retard</p>
          </div>
          {prio.length === 0 ? (
            <div className="state" style={{ display: "block" }}>
              <b>Rien ne bloque cette semaine.</b>
              <p>Aucun signalement n’a dépassé son délai. Les retards apparaissent ici, le plus ancien en premier.</p>
            </div>
          ) : (
            <ol className="prio">
              {prio.map((p, i) => (
                <li key={p.key} className={i === 0 && p.service && !p.sentAt ? "is-hot" : p.sentAt ? "is-sent" : undefined}>
                  <span className="ico">
                    <Icon name={p.icon} />
                  </span>
                  <div>
                    <b>{p.title}</b>
                    <span className="why">{p.why}</span>
                  </div>
                  <div className="prio-act">
                    <span className="late">{p.late}</span>
                    {p.service ? (
                      <Relance service={p.service} label={p.title} late={p.lateCount ?? 1} sent={!!p.sentAt} />
                    ) : (
                      <Link className="btn btn--line btn--sm" href={`/admin/publier?rumeur=${p.rumeurId}`}>
                        Faire répondre
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="flood" aria-labelledby="flood-h">
          <div className="flood-h">
            <Icon name="i-wave" />
            <h2 id="flood-h">Zones inondées en ce moment</h2>
          </div>
          {fl.rows.length === 0 ? (
            <div className="state" style={{ display: "block", background: "transparent", padding: 0 }}>
              <b>Aucune zone inondée.</b>
              <p style={{ color: "var(--gris-clair)" }}>Quand un habitant photographie une route sous l’eau, elle apparaît ici en premier.</p>
            </div>
          ) : (
            <>
              <p className="flood-n">{fl.rows.length}</p>
              <p className="flood-src">
                Mis à jour par les photos des habitants, {fl.last ? ago(fl.last) : "à l’instant"}.
                {alerts.length ? ` ${alerts.length} alerte${alerts.length > 1 ? "s" : ""} en cours.` : " Aucune alerte publiée."}
              </p>
              <ul>
                {fl.rows.map((r) => (
                  <li key={r.id}>
                    {(r.address ?? r.title).split(",")[0]}
                    {r.quartier ? `, ${r.quartier}` : ""} <span>depuis {since(r.createdAt)}</span>
                  </li>
                ))}
              </ul>
              <div className="acts">
                <Link className="btn btn--orange btn--sm" href="/admin/publier">
                  Prévenir les quartiers
                </Link>
                <a className="btn btn--line btn--sm" href="#carte">
                  Voir sur la carte
                </a>
              </div>
            </>
          )}
        </section>
      </div>

      <section aria-labelledby="chiffres-h">
        <h2 className="sr-only" id="chiffres-h">
          Les chiffres de la semaine
        </h2>
        <dl className="strip">
          <div className="k-ord">
            <dt>
              <Icon name="i-trash" />
              Ordures non ramassées
            </dt>
            <dd>
              {fig.ordures.now} <Delta {...fig.ordures} />
              <small>
                Semaine {fig.prevWeek} : {fig.ordures.prev}
              </small>
            </dd>
          </div>
          <div className="k-pan">
            <dt>
              <Icon name="i-bulb" />
              Pannes ouvertes
            </dt>
            <dd>
              {fig.pannes.now} <Delta {...fig.pannes} />
              <small>
                Semaine {fig.prevWeek} : {fig.pannes.prev}
              </small>
            </dd>
          </div>
          <div>
            <dt>
              <Icon name="i-clock" />
              Délai moyen de ramassage
            </dt>
            <dd>
              {fig.pickup.now != null ? `${d1.format(fig.pickup.now)} j` : "—"}{" "}
              {fig.pickup.now != null && fig.pickup.prev != null && <Delta now={Math.round(fig.pickup.now * 10) / 10} prev={Math.round(fig.pickup.prev * 10) / 10} unit=" j" fmt={(n) => d1.format(n)} />}
              <small>{fig.pickup.prev != null ? `Semaine ${fig.prevWeek} : ${d1.format(fig.pickup.prev)} j` : "Pas de ramassage la semaine dernière"}</small>
            </dd>
          </div>
          <div>
            <dt>
              <Icon name="i-shield" />
              Rumeurs avec réponse
            </dt>
            <dd>
              {fig.rumeurs.answered} sur {fig.rumeurs.total}
              <small>{fig.rumeurs.hours != null ? `Réponse publiée en ${fig.rumeurs.hours < 1 ? "moins d’une heure" : `${Math.round(fig.rumeurs.hours)} h`} en moyenne` : "Aucune réponse cette semaine"}</small>
            </dd>
          </div>
        </dl>
      </section>

      <div className="grid-m">
        <section className="card" id="carte" aria-labelledby="carte-h">
          <div className="card-h">
            <h2 id="carte-h">Signalements ouverts sur la carte</h2>
            <p>Un repère par lieu signalé</p>
          </div>
          {pins.length === 0 ? (
            <div className="state" style={{ display: "block" }}>
              <b>Aucun signalement ouvert.</b>
              <p>Chaque nouveau signalement apparaît ici, à l’endroit où l’habitant a pris la photo.</p>
            </div>
          ) : (
            <>
              <IncidentMap mode="view" shapes incidents={toMap(pins)} center={mapCenter()} hrefBase="/admin/incidents" label="Carte de la commune avec les signalements ouverts" />
              <p className="legend">
                <span>
                  <i className="lg lg--ord" aria-hidden="true"></i>Ordures, rond
                </span>
                <span>
                  <i className="lg lg--pan" aria-hidden="true"></i>Pannes, carré
                </span>
                <span>
                  <i className="lg lg--ino" aria-hidden="true"></i>Inondations, grand rond
                </span>
              </p>
            </>
          )}
        </section>

        <section className="card" aria-labelledby="bars-h">
          <div className="card-h">
            <h2 id="bars-h">Signalements reçus par quartier</h2>
            <p>Semaine {fig.week}.</p>
          </div>
          {bars.length === 0 ? (
            <div className="state" style={{ display: "block" }}>
              <b>Aucun signalement reçu cette semaine.</b>
              <p>Les quartiers apparaissent ici dès le premier signalement.</p>
            </div>
          ) : (
            <>
              <div className="bars">
                {bars.map((b) => (
                  <div key={b.q} className="bar-row" style={{ ["--w" as string]: (b.n / max) * 100 }} title={`${b.done} traités, ${b.open} en cours`}>
                    <b>{b.q}</b>
                    <span className="bar-track">
                      <span className="bar-fill"></span>
                    </span>
                    <span className="mono">{b.n}</span>
                  </div>
                ))}
              </div>
              <details className="table-view">
                <summary>Voir les chiffres en tableau</summary>
                <table>
                  <caption className="sr-only">Signalements reçus par quartier, semaine {fig.week}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Quartier</th>
                      <th scope="col">Reçus</th>
                      <th scope="col">Traités</th>
                      <th scope="col">En cours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bars.map((b) => (
                      <tr key={b.q}>
                        <th scope="row">{b.q}</th>
                        <td>{b.n}</td>
                        <td>{b.done}</td>
                        <td>{b.open}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </section>
      </div>

      <section className="card" id="rumeurs" aria-labelledby="rumeurs-h">
        <div className="card-h">
          <h2 id="rumeurs-h">Rumeurs du moment</h2>
          <p>Le verdict publié et combien d’habitants l’ont vu</p>
        </div>
        {rums.length === 0 ? (
          <div className="state" style={{ display: "block" }}>
            <b>Aucune rumeur signalée cette semaine.</b>
            <p>Quand un habitant demande « c’est vrai ? », la question arrive ici.</p>
          </div>
        ) : (
          <ul className="rum">
            {rums.map((r) => (
              <li key={r.id}>
                <span className={`vd vd--${r.status === "vrai" ? "vrai" : r.status === "dohi" ? "dohi" : "wait"}`}>{VERDICTS[r.status].label}</span>
                <q>{r.question}</q>
                <span className="count">{r.status === "a_verifier" ? `${nf.format(r.demandes)} demande${r.demandes > 1 ? "s" : ""}` : `${nf.format(r.vues)} vue${r.vues > 1 ? "s" : ""}`}</span>
                {r.status === "a_verifier" && (
                  <Link className="btn btn--line btn--sm" href={`/admin/publier?rumeur=${r.id}`}>
                    Faire répondre
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
