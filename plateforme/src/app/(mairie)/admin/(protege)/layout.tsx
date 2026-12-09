import Link from "next/link";
import SignOut from "@/components/SignOut";
import { requireStaff } from "@/lib/session";

const ROLE_LABEL = { agent: "Agent", maire: "Maire", admin: "Administrateur", habitant: "Habitant" } as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { session, role } = await requireStaff();
  return (
    <>
      <header className="topbar">
        <div className="wrap--wide topbar-in">
          <Link className="brand" href="/admin">
            c’est pas <b>dohi</b> <small>Espace mairie</small>
          </Link>
          <nav className="topnav" aria-label="Espace mairie">
            <Link href="/admin">Incidents</Link>
            <Link href="/admin/alertes">Alertes</Link>
            <Link href="/admin/rumeurs">Vrai ou dohi</Link>
            {role === "admin" && <Link href="/admin/equipe">Équipe</Link>}
            <span className="small" style={{ color: "var(--gris-clair)", padding: "0 8px" }}>
              {session.user.name} · {ROLE_LABEL[role]}
            </span>
            <SignOut to="/admin/connexion" />
          </nav>
        </div>
      </header>
      <main className="wrap--wide">{children}</main>
    </>
  );
}
