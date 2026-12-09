import type { Metadata } from "next";
import AlerteCard from "@/components/AlerteCard";
import { listAlertes } from "@/lib/queries";
import AlerteForm from "./AlerteForm";

export const metadata: Metadata = { title: "Alertes · Espace mairie" };
export const dynamic = "force-dynamic";

export default async function AdminAlertes() {
  const rows = await listAlertes();
  return (
    <div className="grid-2">
      <div className="stack">
        <h1 className="h1">Alertes</h1>
        {rows.length === 0 && <p className="card">Aucune alerte publiée.</p>}
        <ul className="list">
          {rows.map((a) => (
            <li key={a.id}><AlerteCard a={a} href={`/admin/alertes/${a.id}`} /></li>
          ))}
        </ul>
      </div>
      <div className="card stack" style={{ position: "sticky", top: 76 }}>
        <h2 className="h2">Publier une alerte</h2>
        <p className="small muted">Elle apparaît dans l’application et chaque habitant reçoit une notification. Ensuite, diffusez-la sur WhatsApp.</p>
        <AlerteForm />
      </div>
    </div>
  );
}
