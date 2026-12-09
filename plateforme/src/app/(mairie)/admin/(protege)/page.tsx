import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db, schema } from "@/db";
import IncidentMap from "@/components/MapLoader";
import StatusBadge from "@/components/StatusBadge";
import { ago, CATEGORIES, mapCenter, reference, STATUSES, type Status } from "@/lib/incidents";
import { listIncidents, toMap } from "@/lib/queries";

export const metadata: Metadata = { title: "Incidents · Espace mairie" };
export const dynamic = "force-dynamic";

const TABS: { key: string; label: string; statuses: Status[] }[] = [
  { key: "a-traiter", label: "À traiter", statuses: ["confirme", "a_confirmer"] },
  { key: "en-cours", label: "En cours", statuses: ["verifie", "en_cours"] },
  { key: "traites", label: "Traités", statuses: ["traite"] },
  { key: "classes", label: "Classés", statuses: ["rejete"] },
];

export default async function AdminIncidents({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const { onglet } = await searchParams;
  const tab = TABS.find((t) => t.key === onglet) ?? TABS[0];
  const [rows, counts] = await Promise.all([
    listIncidents({ status: tab.statuses, limit: 500 }),
    db
      .select({ status: schema.incident.status, n: sql<number>`count(*)::int` })
      .from(schema.incident)
      .groupBy(schema.incident.status),
  ]);
  const n = (s: Status[]) => counts.filter((c) => s.includes(c.status)).reduce((a, c) => a + c.n, 0);
  // Confirmed ones first: neighbours are waiting for an agent.
  if (tab.key === "a-traiter") rows.sort((a, b) => (a.status === b.status ? 0 : a.status === "confirme" ? -1 : 1));

  return (
    <div className="stack">
      <h1 className="h1">Incidents</h1>
      <div className="stats">
        <div className="stat"><b>{n(["confirme"])}</b><span>confirmés, à vérifier</span></div>
        <div className="stat"><b>{n(["a_confirmer"])}</b><span>en attente des voisins</span></div>
        <div className="stat"><b>{n(["verifie", "en_cours"])}</b><span>en cours</span></div>
        <div className="stat"><b>{n(["traite"])}</b><span>traités</span></div>
      </div>
      <nav className="chips" aria-label="Onglets">
        {TABS.map((t) => (
          <Link key={t.key} className="chip" href={`/admin?onglet=${t.key}`} aria-current={t.key === tab.key ? "true" : undefined}>
            {t.label} ({n(t.statuses)})
          </Link>
        ))}
      </nav>
      <div className="grid-2">
        {rows.length === 0 ? (
          <p className="card">Aucun incident dans cet onglet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Incident</th><th>Statut</th><th>Service</th><th>Déclaré</th></tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id}>
                  <td>
                    <Link href={`/admin/incidents/${i.id}`}>{i.title}</Link>
                    <div className="small muted">
                      <span className="mono">{reference(i.numero, i.createdAt)}</span> · {CATEGORIES[i.category].label}
                      {i.address ? ` · ${i.address}` : ""}
                    </div>
                  </td>
                  <td><StatusBadge status={i.status} confirmations={i.confirmations} /></td>
                  <td>{i.service ?? "—"}</td>
                  <td className="small">{ago(i.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div style={{ position: "sticky", top: 76 }}>
          <IncidentMap mode="view" incidents={toMap(rows)} center={mapCenter()} hrefBase="/admin/incidents" label={`Carte : ${STATUSES[tab.statuses[0]].label}`} />
        </div>
      </div>
    </div>
  );
}
