"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Sprite";

/* The prototype's bottom bar: Accueil, Vrai/Dohi, Signaler (raised green tile), Agenda, Moi.
   Which tab is lit follows the prototype's data-tab of each screen. Hidden during the report flow. */

function tabOf(path: string): string {
  if (path.startsWith("/verifier")) return "verifier";
  if (path.startsWith("/agenda")) return "agenda";
  if (path.startsWith("/moi") || path.startsWith("/mes-signalements") || path.startsWith("/integrite")) return "moi";
  if (path.startsWith("/signaler")) return "signaler";
  return "accueil";
}

export default function TabBar() {
  const path = usePathname();
  if (path.startsWith("/signaler")) return null;
  const on = tabOf(path);
  const cur = (k: string) => (on === k ? ("page" as const) : undefined);
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      <Link href="/" aria-current={cur("accueil")}>
        <Icon name="i-home" />
        <span>Accueil</span>
      </Link>
      <Link href="/verifier" aria-current={cur("verifier")}>
        <Icon name="i-shield" />
        <span>Vrai/Dohi</span>
      </Link>
      <Link href="/signaler" className="tab-main" aria-label="Signaler un problème">
        <i>
          <Icon name="i-camera" />
        </i>
        <span>Signaler</span>
      </Link>
      <Link href="/agenda" aria-current={cur("agenda")}>
        <Icon name="i-calendar" />
        <span>Agenda</span>
      </Link>
      <Link href="/moi" aria-current={cur("moi")}>
        <Icon name="i-user" />
        <span>Moi</span>
      </Link>
    </nav>
  );
}
