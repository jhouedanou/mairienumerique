import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { removeProof } from "@/app/actions/rumeurs";
import { rumeurRef, VERDICTS } from "@/lib/alertes";
import { getRumeur, rumeurProofs } from "@/lib/queries";
import { siteUrl, waShare } from "@/lib/whatsapp";
import { ProofForm, VerdictForm } from "./Forms";

export const metadata: Metadata = { title: "Question · Espace mairie" };

export default async function AdminRumeur({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const r = await getRumeur(id);
  if (!r) notFound();
  const proofs = await rumeurProofs(id);
  const v = VERDICTS[r.status];
  const answered = r.status === "vrai" || r.status === "dohi";
  const share = `« ${r.question} » La mairie a vérifié : ${v.label.toUpperCase()}. ${r.answer ?? ""} ${siteUrl()}/verifier/${r.id}`;

  return (
    <div className="stack">
      <Link className="link" href="/admin/rumeurs">← Toutes les questions</Link>
      <div className="row">
        <span className={`stamp stamp--${v.stamp}`}>{v.label}</span>
        <span className="mono muted">{rumeurRef(r.numero)} · {r.demandes} demande{r.demandes > 1 ? "s" : ""} · {r.vues} vues</span>
      </div>
      <p className="quote" style={{ fontSize: 28 }}>{r.question}</p>
      <div className="grid-2">
        <div className="card stack">
          <h2 className="h2">{answered ? "Modifier la réponse" : "Répondre"}</h2>
          <VerdictForm id={r.id} status={r.status} answer={r.answer ?? ""} />
          {answered && (
            <a className="btn btn--green" href={waShare(share)} target="_blank" rel="noopener">Diffuser la réponse sur WhatsApp</a>
          )}
        </div>
        <div className="card stack">
          <h2 className="h2">Preuves</h2>
          {proofs.length === 0 && <p className="small muted">Aucune preuve. Un arrêté, une photo de l’affiche, un communiqué : la réponse convainc mieux avec.</p>}
          <ul className="proofs">
            {proofs.map((p) => (
              <li key={p.id} className="row">
                <a className="link" href={p.url} target="_blank" rel="noopener">{p.label}</a>
                <form action={removeProof.bind(null, p.id, r.id)}>
                  <button className="btn btn--outline btn--sm">Retirer</button>
                </form>
              </li>
            ))}
          </ul>
          <ProofForm id={r.id} />
        </div>
      </div>
    </div>
  );
}
