import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Screen, TopBar } from "@/components/app/Bars";
import { Player } from "@/components/app/Listen";
import { ShareButton } from "@/components/app/Share";
import IncidentMap from "@/components/MapLoader";
import { Icon } from "@/components/Sprite";
import { hm, SERVICES, type Service } from "@/lib/incidents";
import { alerteUpdates, audiosFor, getAlerte, getResident } from "@/lib/queries";
import { getSession } from "@/lib/session";
import { siteUrl } from "@/lib/whatsapp";

type Props = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const a = UUID.test(id) ? await getAlerte(id) : null;
  return { title: a?.title ?? "Alerte" };
}

const TODO_ICON = { stop: ["i-stop", "todo-ico--red"], detour: ["i-detour", "todo-ico--green"], info: ["i-alert", ""] } as const;

export default async function AlertePage({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const a = await getAlerte(id);
  if (!a) notFound();
  const s = await getSession();
  const [tracks, updates, me] = await Promise.all([audiosFor("alerte", a.id), alerteUpdates(a.id), s ? getResident(s.user.id) : null]);
  const service = a.service && a.service in SERVICES ? SERVICES[a.service as Service].short : null;
  const last = updates[0];
  const isAlert = a.kind === "alerte";
  const share = `${isAlert ? "Alerte mairie" : "Info mairie"} : ${a.title}. ${a.message} Vérifié par la mairie, c’est pas dohi.`;
  const url = `${siteUrl()}/alertes/${a.id}`;
  const stops = a.todo.filter((t) => t.kind === "stop");
  const detours = a.todo.filter((t) => t.kind === "detour");

  return (
    <Screen
      className="screen--alert"
      labelledBy="h-alerte"
      flush
      header={<TopBar title={isAlert ? "Alerte" : "Information"} tone={isAlert ? "orange" : undefined} right={<ShareButton text={share} url={url} voiceUrl={tracks[0]?.url} label="Partager l’alerte" />} />}
    >
      <div className="alert-hero" style={isAlert ? undefined : { background: "var(--vert-pale)" }}>
        <h1 className="h-xl screen-h" id="h-alerte" tabIndex={-1}>
          {a.title}
        </h1>
        {a.closedAt ? (
          <p className="alert-state">Terminée à {hm(a.closedAt)}</p>
        ) : (
          <p className="alert-state">
            <span className="live-dot" aria-hidden="true"></span>En cours depuis <time dateTime={a.createdAt.toISOString()}>{hm(a.createdAt)}</time>
          </p>
        )}
        {last && (
          <p className="alert-state">
            Mise à jour à <time dateTime={last.createdAt.toISOString()}>{hm(last.createdAt)}</time>
            {service ? ` par le service ${service}` : ""}
          </p>
        )}
      </div>
      <div className="pad">
        <p className="alert-text" style={{ marginBottom: 16 }}>
          {a.message}
        </p>
        {a.lat != null && a.lng != null && (
          <div style={{ position: "relative" }}>
            <IncidentMap mode="zone" center={[a.lat, a.lng]} radius={a.radius ?? 150} label={`Carte : zone concernée, ${a.title}`} />
            {stops.length > 0 && <span className="map-tag map-tag--red">{stops[0].title}</span>}
            {detours.length > 0 && <span className="map-tag map-tag--green">{detours[0].title}</span>}
          </div>
        )}

        <Player tracks={tracks} pref={me?.langue} what={`Alerte : ${a.title}`} />

        {a.todo.length > 0 && (
          <>
            <h2 className="h-sm">Ce qu’il faut faire</h2>
            <ul className="todo">
              {a.todo.map((t, i) => (
                <li key={i}>
                  <span className={`todo-ico ${TODO_ICON[t.kind][1]}`}>
                    <Icon name={TODO_ICON[t.kind][0]} />
                  </span>
                  <div>
                    <b>{t.title}</b>
                    <span>{t.text}</span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        <h2 className="h-sm">Suivi de la mairie</h2>
        <ol className="timeline">
          {a.closedAt && (
            <li className="is-new">
              <time>{hm(a.closedAt)}</time>
              <p>
                <b>Alerte terminée.</b>
              </p>
            </li>
          )}
          {updates.map((u, i) => (
            <li key={u.id} className={i === 0 && !a.closedAt ? "is-new" : undefined}>
              <time>{hm(u.createdAt)}</time>
              <p>
                <b>Mise à jour.</b> {u.text}
              </p>
            </li>
          ))}
          <li>
            <time>{hm(a.createdAt)}</time>
            <p>
              <b>{isAlert ? "Alerte publiée" : "Information publiée"}</b> par la mairie{service ? `, service ${service}` : ""}.
            </p>
          </li>
        </ol>

        <ShareButton text={share} url={url} voiceUrl={tracks[0]?.url} variant="block" label="Prévenir mes voisins" />
        <p className="hint">Par WhatsApp, même sans l’application.</p>
      </div>
    </Screen>
  );
}
