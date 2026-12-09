import type { Metadata } from "next";
import { requireStaff } from "@/lib/session";
import Check from "./Check";

export const metadata: Metadata = { title: "Guichet" };

export default async function Guichet() {
  await requireStaff(["agent", "maire", "admin"]);
  return (
    <section className="view is-active" aria-labelledby="guichet-h">
      <div className="head">
        <div>
          <h1 className="title" id="guichet-h">Guichet</h1>
          <p className="meta">L’habitant montre son code (dans « Moi », puis « Mes codes »). Vérifiez-le, puis marquez-le utilisé.</p>
        </div>
      </div>
      <div className="card" style={{ maxWidth: 520 }}>
        <Check />
      </div>
    </section>
  );
}
