import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { closeAlerte } from "@/app/actions/alertes";
import AlerteCard from "@/components/AlerteCard";
import { getAlerte } from "@/lib/queries";
import { siteUrl, waShare } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Alerte · Espace mairie" };

export default async function AdminAlerte({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ publiee?: string }> }) {
  const { id } = await params;
  const { publiee } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const a = await getAlerte(id);
  if (!a) notFound();
  const text = `Alerte de la mairie${a.zone ? ` (${a.zone})` : ""} : ${a.title}. ${a.message}${a.consigne ? ` ${a.consigne}` : ""} Vérifié par la mairie, c’est pas dohi. ${siteUrl()}/alertes/${a.id}`;

  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <Link className="link" href="/admin/alertes">← Toutes les alertes</Link>
      {publiee && <p className="card ok" role="status">Alerte publiée dans l’application. Les habitants ont reçu une notification.</p>}
      <AlerteCard a={a} full />
      {!a.closedAt && (
        <div className="card stack">
          <h2 className="h2">Diffuser sur WhatsApp</h2>
          <p className="small muted">WhatsApp s’ouvre avec le message prêt. Choisissez la chaîne ou les groupes de la mairie, puis envoyez.</p>
          <a className="btn btn--green" href={waShare(text)} target="_blank" rel="noopener">Ouvrir WhatsApp avec le message</a>
          <form action={closeAlerte.bind(null, a.id)}>
            <button className="btn btn--outline">Marquer l’alerte comme terminée</button>
          </form>
        </div>
      )}
    </div>
  );
}
