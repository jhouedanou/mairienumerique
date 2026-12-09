import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Screen, TopBar } from "@/components/app/Bars";
import { Icon } from "@/components/Sprite";
import { dayAt } from "@/lib/incidents";
import { listNotifications, markRead } from "@/lib/notify";
import { getSource } from "@/lib/queries";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const src = await getSource((await params).slug);
  return { title: src?.name ?? "Source" };
}

/** One source's messages. Opening it marks them as read. */
export default async function SourcePage({ params }: Props) {
  const { slug } = await params;
  const [src, s] = await Promise.all([getSource(slug), getSession()]);
  if (!src) notFound();
  const rows = s ? await listNotifications(s.user.id, src.id) : [];
  if (s && rows.some((r) => !r.readAt)) await markRead(s.user.id, src.id);
  return (
    <Screen labelledBy="h-source" header={<TopBar title={src.name} heading id="h-source" back="/sources" />}>
      {rows.length === 0 ? (
        <div className="state state--empty is-on">
          <Icon name={src.icon} />
          <b>Pas encore de message.</b>
          <p>Les messages de « {src.name} » s’affichent ici dès qu’ils sont publiés.</p>
        </div>
      ) : (
        <ul className="ledger">
          {rows.map((r) => (
            <li key={r.id}>
              {!r.readAt && <span className="live-dot" aria-label="Nouveau"></span>}
              <div>
                {r.href ? (
                  <Link href={r.href}>
                    <b>{r.text}</b>
                  </Link>
                ) : (
                  <b>{r.text}</b>
                )}
                <span>{dayAt(r.createdAt)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
