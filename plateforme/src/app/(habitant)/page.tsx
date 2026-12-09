import Link from "next/link";
import { AppBar, Screen } from "@/components/app/Bars";
import { ListenButton } from "@/components/app/Listen";
import { Icon } from "@/components/Sprite";
import { VERDICTS } from "@/lib/alertes";
import { hm, took } from "@/lib/incidents";
import { POINTS } from "@/lib/points";
import {
  activeAlertes,
  audiosFor,
  countAnswered,
  countIncidents,
  firstProof,
  getResident,
  infosUtiles,
  listRumeurs,
  mySources,
  upcomingEvents,
} from "@/lib/queries";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const longDate = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Abidjan" });
const hourNow = () => Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: "Africa/Abidjan" }).format(new Date()));

export default async function Accueil() {
  const s = await getSession();
  const me = s ? await getResident(s.user.id) : null;
  const [alertes, verdicts, events, answered, toConfirm, sources, infos] = await Promise.all([
    activeAlertes(me?.quartier),
    listRumeurs(["vrai", "dohi"]),
    upcomingEvents(),
    countAnswered(),
    countIncidents(["a_confirmer"]),
    mySources(s?.user.id ?? null),
    infosUtiles(),
  ]);
  const alert = alertes[0];
  const tracks = alert ? await audiosFor("alerte", alert.id) : [];
  const v = verdicts[0];
  const proofs = v ? await firstProof([v.id]) : new Map<string, string>();
  const followed = sources.filter((x) => x.followed);
  const hello = hourNow() >= 18 || hourNow() < 4 ? "Bonsoir" : "Bonjour";

  return (
    <Screen header={<AppBar />} labelledBy="h-accueil">
      <div className="hello">
        <p className="hello-sub">
          <Icon name="i-pin" /> {me?.quartier ? `${me.quartier}, ` : "Koumassi, "}
          {longDate.format(new Date())}
        </p>
        <h1 className="hello-title screen-h" id="h-accueil" tabIndex={-1}>
          {hello}
          {me?.prenom ? ` ${me.prenom}` : ""}.
        </h1>
      </div>

      {alert && (
        <article className="alert-card" aria-labelledby="t-alert">
          <p className="alert-by">
            <span className="live-dot" aria-hidden="true"></span>Alerte de la mairie
            <time dateTime={alert.createdAt.toISOString()}>{hm(alert.createdAt)}</time>
          </p>
          <h2 className="alert-title" id="t-alert">
            <Link className="card-link" href={`/alertes/${alert.id}`}>
              {alert.title}
            </Link>
          </h2>
          <p className="alert-text">{alert.message}</p>
          {tracks.length > 0 && (
            <div className="alert-actions">
              <ListenButton tracks={tracks} pref={me?.langue} what={`Alerte : ${alert.title}`} />
            </div>
          )}
        </article>
      )}

      {v && (
        <Link className="verdict-card" href={`/verifier/${v.id}`}>
          <p className="verdict-by">Vrai ou dohi ? Répondu en {took((v.answeredAt ?? v.createdAt).getTime() - v.createdAt.getTime())}</p>
          <blockquote className="verdict-quote">« {v.question} »</blockquote>
          <span className={`stamp ${VERDICTS[v.status].stamp}`}>
            <span className="sr-only">Verdict : </span>
            {VERDICTS[v.status].label}
          </span>
          <p className="verdict-answer">
            <b>La mairie répond :</b> {v.answer && v.answer.charAt(0).toLowerCase() + v.answer.slice(1)}
          </p>
          {proofs.get(v.id) && (
            <p className="verdict-source">
              <Icon name="i-doc" /> {proofs.get(v.id)}
            </p>
          )}
        </Link>
      )}

      <div className="quick">
        <Link className="quick-tile quick-tile--go" href="/signaler">
          <Icon name="i-camera" />
          <b>Signaler un problème</b>
          <span className="chip chip--light">+{POINTS.signalement} pts</span>
        </Link>
        <Link className="quick-tile" href="/agenda">
          <Icon name="i-calendar" />
          <b>Agenda</b>
          <span>{events.length} à venir</span>
        </Link>
        <Link className="quick-tile" href="/verifier">
          <Icon name="i-shield" />
          <b>Vrai ou dohi ?</b>
          <span>
            {answered} réponse{answered > 1 ? "s" : ""}
          </span>
        </Link>
        <Link className="quick-tile" href="/incidents">
          <Icon name="i-pin" />
          <b>Incidents du quartier</b>
          <span>{toConfirm} à confirmer</span>
        </Link>
      </div>

      <div className="section-head">
        <h2>Mes sources</h2>
        <Link className="link" href="/sources">
          Tout voir
        </Link>
      </div>
      <div className="sources-row">
        {followed.map((x) => (
          <Link key={x.id} className="source-chip" href={`/sources/${x.slug}`}>
            <span className="source-ico">
              <Icon name={x.icon} />
            </span>
            {x.name}
            {x.unread > 0 && (
              <i>
                <span className="sr-only">, nouveaux messages : </span>
                {x.unread}
              </i>
            )}
          </Link>
        ))}
      </div>

      {infos.length > 0 && (
        <>
          <div className="section-head">
            <h2>Infos utiles</h2>
          </div>
          <ul className="infos">
            {infos.map((i) => (
              <li key={i.id}>
                <span className={`info-ico${i.tone ? ` info-ico--${i.tone}` : ""}`}>
                  <Icon name={i.icon} />
                </span>
                <div>
                  <b>{i.title}</b>
                  <span>{i.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Screen>
  );
}
