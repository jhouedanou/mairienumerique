import type { Metadata } from "next";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { SERVICES, type Service } from "@/lib/incidents";
import { requireStaff } from "@/lib/session";
import AddStaffForm from "./AddStaffForm";

export const metadata: Metadata = { title: "Équipe" };

const LABEL: Record<string, string> = { agent: "Agent", maire: "Maire", admin: "Administrateur", mediateur: "Médiateur" };

export default async function Equipe() {
  await requireStaff(["admin"]);
  const { user } = schema;
  const staff = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, service: user.service })
    .from(user)
    .where(inArray(user.role, ["agent", "maire", "admin", "mediateur"]))
    .orderBy(user.name);

  return (
    <section className="view is-active" aria-labelledby="equipe-h">
      <div className="head">
        <div>
          <h1 className="title" id="equipe-h">Équipe</h1>
          <p className="meta">Chaque agent voit les signalements de son service. Les médiateurs signalent pour les habitants sans téléphone.</p>
        </div>
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="table-wrap">
            <table className="queue">
              <thead>
                <tr><th scope="col">Nom</th><th scope="col">E-mail</th><th scope="col">Rôle</th><th scope="col">Service</th></tr>
              </thead>
              <tbody>
                {staff.map((u) => (
                  <tr key={u.id}>
                    <td><b>{u.name}</b></td>
                    <td className="mono">{u.email}</td>
                    <td>{LABEL[u.role] ?? u.role}</td>
                    <td>{u.service && u.service in SERVICES ? SERVICES[u.service as Service].label : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <h2 className="card-h">Ajouter un compte</h2>
          <AddStaffForm services={Object.entries(SERVICES).map(([v, s]) => [v, s.label])} />
        </div>
      </div>
    </section>
  );
}
