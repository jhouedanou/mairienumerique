import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { rumeurRef, VERDICTS, type Verdict } from "@/lib/alertes";
import { ago } from "@/lib/incidents";

export const metadata: Metadata = { title: "Vrai ou dohi · Espace mairie" };
export const dynamic = "force-dynamic";

const TABS: { key: string; label: string; status: Verdict }[] = [
  { key: "a-verifier", label: "À vérifier", status: "a_verifier" },
  { key: "dohi", label: "Dohi", status: "dohi" },
  { key: "vrai", label: "Vrai", status: "vrai" },
  { key: "classees", label: "Classées", status: "rejete" },
];

export default async function AdminRumeurs({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const { onglet } = await searchParams;
  const tab = TABS.find((t) => t.key === onglet) ?? TABS[0];
  const r = schema.rumeur;
  // Most asked first: that is where the rumour spreads.
  const rows = await db
    .select()
    .from(r)
    .where(eq(r.status, tab.status))
    .orderBy(tab.status === "a_verifier" ? desc(r.demandes) : desc(r.answeredAt), desc(r.createdAt))
    .limit(300);

  return (
    <div className="stack">
      <h1 className="h1">Vrai ou dohi</h1>
      <p className="lead">Les questions des habitants sur les rumeurs. Répondez avec un verdict et une preuve : la réponse est publiée et chacun est prévenu.</p>
      <nav className="chips" aria-label="Onglets">
        {TABS.map((t) => (
          <Link key={t.key} className="chip" href={`/admin/rumeurs?onglet=${t.key}`} aria-current={t.key === tab.key ? "true" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="card">Aucune question dans cet onglet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Question</th><th>Demandes</th><th>Statut</th><th>Reçue</th></tr>
          </thead>
          <tbody>
            {rows.map((q) => (
              <tr key={q.id}>
                <td>
                  <Link href={`/admin/rumeurs/${q.id}`}>« {q.question} »</Link>
                  <div className="small muted mono">{rumeurRef(q.numero)}</div>
                </td>
                <td><b>{q.demandes}</b></td>
                <td><span className={`stamp stamp--sm stamp--${VERDICTS[q.status].stamp}`}>{VERDICTS[q.status].label}</span></td>
                <td className="small">{ago(q.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
