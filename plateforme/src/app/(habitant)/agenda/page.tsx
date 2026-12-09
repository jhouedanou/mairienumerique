import type { Metadata } from "next";
import Link from "next/link";
import { Screen, TitleBar } from "@/components/app/Bars";
import { Icon } from "@/components/Sprite";
import { myReminders, upcomingEvents } from "@/lib/queries";
import { getSession } from "@/lib/session";
import EventActions from "./EventActions";

export const metadata: Metadata = { title: "Agenda" };
export const dynamic = "force-dynamic";

const TAGS = {
  mairie: { label: "Mairie", cls: "tag--orange" },
  culture: { label: "Culture", cls: "tag--culture" },
  sante: { label: "Santé", cls: "tag--green" },
  sport: { label: "Sport", cls: "tag--sport" },
} as const;
type Tag = keyof typeof TAGS;

const dayNum = new Intl.DateTimeFormat("fr-FR", { day: "numeric", timeZone: "Africa/Abidjan" });
const mon = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "Africa/Abidjan" });
const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Abidjan" });

export default async function Agenda({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f } = await searchParams;
  const tag = f && f in TAGS ? (f as Tag) : null;
  const s = await getSession();
  const [all, mine] = await Promise.all([upcomingEvents(), s ? myReminders(s.user.id) : new Set<string>()]);
  const rows = tag ? all.filter((e) => e.tag === tag) : all;
  const today = ymd.format(new Date());

  return (
    <Screen labelledBy="h-agenda" header={<TitleBar id="h-agenda">Agenda</TitleBar>}>
      <p className="lead">Mairie, quartiers, école, santé : tout au même endroit.</p>
      <div className="chips" role="group" aria-label="Filtrer l’agenda">
        <Link className="chip-f" href="/agenda" aria-pressed={!tag} scroll={false}>
          Tout
        </Link>
        {(Object.keys(TAGS) as Tag[]).map((k) => (
          <Link key={k} className="chip-f" href={`/agenda?f=${k}`} aria-pressed={tag === k} scroll={false}>
            {TAGS[k].label}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="state state--empty is-on">
          <Icon name="i-calendar" />
          <b>Rien de prévu ici pour l’instant.</b>
          <p>Les rendez-vous de la mairie, des écoles et du centre de santé s’affichent dès qu’ils sont publiés.</p>
          {tag && (
            <Link className="btn btn--ink btn--sm" href="/agenda">
              Voir tout l’agenda
            </Link>
          )}
        </div>
      ) : (
        <ul className="events">
          {rows.map((e) => (
            <li className="event" key={e.id}>
              <div className="date">
                <b>{dayNum.format(e.startsAt)}</b>
                <span>{mon.format(e.startsAt)}</span>
              </div>
              <div className="ev-main">
                <span className={`tag ${TAGS[e.tag].cls}`}>{TAGS[e.tag].label}</span>
                <b>{e.title}</b>
                <span>
                  {e.place}
                  {e.points > 0 && (
                    <>
                      {" "}
                      <b className="t-green">+{e.points} points</b>
                    </>
                  )}
                </span>
                <EventActions id={e.id} title={e.title} added={mine.has(e.id)} points={e.points} today={ymd.format(e.startsAt) === today} ics={`/api/agenda/${e.id}`} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
