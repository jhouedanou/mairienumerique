import type { Metadata } from "next";
import Link from "next/link";
import { Screen, TopBar } from "@/components/app/Bars";
import { Icon } from "@/components/Sprite";
import { mySources } from "@/lib/queries";
import { getSession } from "@/lib/session";
import AddSource from "./AddSource";

export const metadata: Metadata = { title: "Mes sources" };
export const dynamic = "force-dynamic";

export default async function Sources() {
  const s = await getSession();
  const all = await mySources(s?.user.id ?? null);
  const followed = all.filter((x) => x.followed);
  const unread = followed.reduce((t, x) => t + x.unread, 0);
  return (
    <Screen labelledBy="h-sources" header={<TopBar title="Mes sources" heading id="h-sources" />}>
      {followed.length === 0 ? (
        <div className="state state--empty is-on">
          <Icon name="i-fav" />
          <b>Vous ne suivez aucune source.</b>
          <p>Ajoutez la mairie, l’école ou le centre de santé pour recevoir leurs messages ici.</p>
        </div>
      ) : (
        <>
          {unread > 0 && (
            <p className="banner">
              <b>
                {unread} nouveau{unread > 1 ? "x" : ""} message{unread > 1 ? "s" : ""}
              </b>
              <span>de vos sources</span>
            </p>
          )}
          <ul className="menu menu--sources">
            {followed.map((x) => (
              <li key={x.id}>
                <Link href={`/sources/${x.slug}`}>
                  <span className="source-ico source-ico--lg">
                    <Icon name={x.icon} />
                  </span>
                  <span className="m-main">
                    <b>{x.name}</b>
                    <span>{x.sub}</span>
                  </span>
                  {x.unread > 0 && (
                    <i className="count">
                      <span className="sr-only">Nouveaux messages : </span>
                      {x.unread}
                    </i>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <AddSource sources={all.map((x) => ({ slug: x.slug, name: x.name, sub: x.sub, icon: x.icon, followed: x.followed, byDefault: x.byDefault }))} />
    </Screen>
  );
}
