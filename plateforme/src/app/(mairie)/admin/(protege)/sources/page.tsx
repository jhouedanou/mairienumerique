import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/session";
import { DeleteInfo, InfoForm, PostForm } from "./Forms";

export const metadata: Metadata = { title: "Sources et infos utiles" };
export const dynamic = "force-dynamic";

export default async function Sources() {
  await requireStaff(["agent", "maire", "admin"]);
  const [sources, infos] = await Promise.all([
    db.select({ slug: schema.source.slug, name: schema.source.name }).from(schema.source).orderBy(asc(schema.source.name)),
    db.select().from(schema.infoUtile).orderBy(asc(schema.infoUtile.position)),
  ]);
  return (
    <section className="view is-active" aria-labelledby="sources-h">
      <div className="head">
        <div>
          <h1 className="title" id="sources-h">Sources et infos utiles</h1>
          <p className="meta">L’école, le centre de santé et le marché écrivent aux habitants qui les suivent. Les infos utiles s’affichent sur l’accueil.</p>
        </div>
      </div>
      <div className="grid-2">
        <div className="card">
          <h2 className="card-h">Écrire au nom d’une source</h2>
          <PostForm sources={sources.map((s) => [s.slug, s.name])} />
        </div>
        <div className="card">
          <h2 className="card-h">Infos utiles</h2>
          <ul className="list">
            {infos.map((i) => (
              <li key={i.id} style={{ display: "block" }}>
                <InfoForm info={{ id: i.id, title: i.title, text: i.text }} />
                <div className="row-actions" style={{ marginTop: 4 }}><DeleteInfo id={i.id} /></div>
              </li>
            ))}
          </ul>
          <h3 className="card-h" style={{ marginTop: 16, fontSize: 16 }}>Nouvelle info</h3>
          <InfoForm />
        </div>
      </div>
    </section>
  );
}
