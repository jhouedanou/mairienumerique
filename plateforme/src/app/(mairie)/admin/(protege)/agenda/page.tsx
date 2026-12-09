import type { Metadata } from "next";
import { asc, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import { dayAt } from "@/lib/incidents";
import { requireStaff } from "@/lib/session";
import { AddEvent, DeleteEvent } from "./Forms";

export const metadata: Metadata = { title: "Agenda" };
export const dynamic = "force-dynamic";

const TAG = { mairie: "Mairie", culture: "Culture", sante: "Santé", sport: "Sport" } as const;

function upcoming() {
  const { event } = schema;
  return db.select().from(event).where(gte(event.startsAt, new Date(Date.now() - 86_400_000))).orderBy(asc(event.startsAt));
}

export default async function Agenda() {
  await requireStaff(["agent", "maire", "admin"]);
  const rows = await upcoming();
  return (
    <section className="view is-active" aria-labelledby="agenda-h">
      <div className="head">
        <div>
          <h1 className="title" id="agenda-h">Agenda</h1>
          <p className="meta">Ce qui se passe dans la commune. Les habitants reçoivent un rappel la veille.</p>
        </div>
      </div>
      <div className="grid-2">
        <div className="card">
          {rows.length === 0 ? (
            <div className="state" style={{ display: "block" }}>
              <b>Rien à l’agenda.</b>
              <p>Ajoutez une collecte, une campagne de santé ou un match : les habitants le voient dans l’onglet Agenda.</p>
            </div>
          ) : (
            <ul className="list">
              {rows.map((e) => (
                <li key={e.id}>
                  <div className="grow">
                    <b>{e.title}</b>
                    <small>
                      {TAG[e.tag]}, {dayAt(e.startsAt)}, {e.place}
                      {e.points ? `. +${e.points} points, code ` : ""}
                      {e.code && e.points ? <span className="mono">{e.code}</span> : null}
                    </small>
                  </div>
                  <DeleteEvent id={e.id} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h2 className="card-h">Ajouter</h2>
          <AddEvent />
        </div>
      </div>
    </section>
  );
}
