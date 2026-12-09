import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, hm, reference, SERVICES, trackIndex } from "@/lib/incidents";
import { getIncident } from "@/lib/queries";
import { getSession } from "@/lib/session";
import { Icon } from "@/components/Sprite";

export const metadata: Metadata = { title: "Signalement envoyé" };
const UUID = /^[0-9a-f-]{36}$/i;

/* Prototype screen "envoye": ink background, animated check, ticket. */
export default async function Envoye({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [inc, s] = await Promise.all([getIncident(id), getSession()]);
  if (!inc || !s || (inc.reporterId !== s.user.id && inc.mediateurId !== s.user.id)) notFound();
  const service = SERVICES[CATEGORIES[inc.category].service];
  const cur = trackIndex(inc.status);
  const steps = ["Reçu", `Au service ${service.short}`, "En cours", "Traité"];
  const mediator = inc.mediateurId === s.user.id;
  return (
    <section className="screen screen--done is-active" aria-labelledby="h-envoye">
      <div className="body body--center">
        <div className="done-check" aria-hidden="true">
          <svg viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="36" />
            <path d="M24 41l11 11 22-24" />
          </svg>
        </div>
        <h1 className="h-xl screen-h" id="h-envoye" tabIndex={-1}>
          Signalement envoyé.
        </h1>
        <p className="lead lead--light">{mediator ? "La mairie l’a reçu. Donnez ce numéro à l’habitant : il suit chaque étape avec." : "La mairie l’a reçu. Vous suivez chaque étape ici."}</p>
        <div className="ticket">
          <div className="ticket-head">
            <span className="mono">N° {reference(inc.numero, inc.createdAt)}</span>
            <span className="mono">{hm(inc.createdAt)}</span>
          </div>
          <b className="ticket-cat">{CATEGORIES[inc.category].label}</b>
          <span className="ticket-place">{inc.address ?? `${inc.quartier}, Koumassi`}</span>
          <ol className="track" aria-label="Avancement">
            {steps.map((l, i) => (
              <li key={l} className={i < cur ? "is-done" : i === cur ? "is-on" : undefined} aria-current={i === cur ? "step" : undefined}>
                <i></i>
                {l}
              </li>
            ))}
          </ol>
          {!mediator && (
            <div className="ticket-points">
              <Icon name="i-coin" />{" "}
              <span>
                <b>+20 points</b> quand la mairie valide
              </span>
            </div>
          )}
        </div>
        <Link className="btn btn--paper btn--block" href={`/mes-signalements#${inc.id}`}>
          Suivre mon signalement
        </Link>
        <Link className="btn btn--ghost-light btn--block" href="/">
          Retour à l’accueil
        </Link>
      </div>
    </section>
  );
}
