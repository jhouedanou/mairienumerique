"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/Sprite";
import { authClient } from "@/lib/auth-client";

type Item = { href: string; icon: string; label: string; badge?: number; badgeSr?: string };

/** The ink rail of the mock-ups: the agent's three jobs first, then the rest of the town hall's tools. */
export default function SideNav({ main, more, who, sub, initials, home }: { main: Item[]; more: Item[]; who: string; sub: string; initials: string; home: string }) {
  const path = usePathname();
  const router = useRouter();
  const cur = (href: string) => (path === href || path.startsWith(href + "/") ? ("page" as const) : undefined);
  const item = (i: Item) => (
    <Link key={i.href} className="nav-b" href={i.href} aria-current={cur(i.href)}>
      <Icon name={i.icon} />
      {i.label}
      {i.badge ? (
        <i>
          {i.badge}
          {i.badgeSr && <span className="sr-only"> {i.badgeSr}</span>}
        </i>
      ) : null}
    </Link>
  );
  return (
    <header className="side">
      <Link className="side-logo" href={home} aria-label="Zéro Dohi, espace mairie">
        <span aria-hidden="true">zéro</span>
        <b aria-hidden="true">dohi</b>
        <em aria-hidden="true">Espace mairie</em>
      </Link>
      <nav className="side-nav" aria-label="Espace mairie">
        {main.map(item)}
        {more.length > 0 && <p className="side-h">Aussi</p>}
        {more.map(item)}
      </nav>
      <div className="side-user">
        <span className="avatar" aria-hidden="true">
          {initials}
        </span>
        <div>
          <b>{who}</b>
          <span>{sub}</span>
        </div>
      </div>
      <button
        type="button"
        className="side-out"
        onClick={async () => {
          await authClient.signOut();
          router.push("/admin/connexion");
          router.refresh();
        }}
      >
        Se déconnecter
      </button>
    </header>
  );
}
