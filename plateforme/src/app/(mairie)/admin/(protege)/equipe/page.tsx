import type { Metadata } from "next";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/session";
import AddStaffForm from "./AddStaffForm";

export const metadata: Metadata = { title: "Équipe · Espace mairie" };

const LABEL: Record<string, string> = { agent: "Agent", maire: "Maire", admin: "Administrateur" };

export default async function Equipe() {
  await requireStaff(["admin"]);
  const staff = await db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.user.role })
    .from(schema.user)
    .where(inArray(schema.user.role, ["agent", "maire", "admin"]))
    .orderBy(schema.user.name);

  return (
    <div className="grid-2">
      <div className="stack">
        <h1 className="h1">Équipe</h1>
        <table className="table">
          <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th></tr></thead>
          <tbody>
            {staff.map((u) => (
              <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{LABEL[u.role] ?? u.role}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card stack">
        <h2 className="h2">Ajouter un compte</h2>
        <AddStaffForm />
      </div>
    </div>
  );
}
