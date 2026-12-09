"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { voteIncident } from "@/app/actions/incidents";
import { useApp } from "@/components/app/AppProvider";
import { CONFIRMATIONS_NEEDED } from "@/lib/incidents";

/** The trust meter (N voisins confirment, sur 3) and "Je confirme" / "Ce n'est plus là". */
export default function Vote({ id, count, voted, mine }: { id: string; count: number; voted: boolean; mine: boolean }) {
  const { toast } = useApp();
  const router = useRouter();
  const [n, setN] = useState(count);
  const [done, setDone] = useState(voted);
  const [pending, start] = useTransition();
  const vote = (v: "confirme" | "absent") =>
    start(async () => {
      const r = await voteIncident(id, v);
      if ("error" in r && r.error) return toast(r.error);
      setDone(true);
      if (v === "confirme" && "count" in r) {
        setN(r.count);
        toast(r.promoted ? `Confirmé par ${r.count} voisins. La mairie envoie un agent.` : r.points ? "+5 points. Merci, vos voisins comptent sur vous." : "Merci, c’est noté.");
      } else toast("Merci. Si d’autres voisins le disent, l’incident est retiré.");
      router.refresh();
    });
  const k = Math.min(n, CONFIRMATIONS_NEEDED);
  return (
    <>
      <div className="inc-trust">
        <span className="inc-meter" aria-hidden="true">
          {Array.from({ length: CONFIRMATIONS_NEEDED }, (_, i) => (
            <i key={i} className={i < k ? "is-on" : undefined}></i>
          ))}
        </span>
        <span aria-live="polite">
          {n} voisin{n > 1 ? "s" : ""} confirme{n > 1 ? "nt" : ""}
        </span>
        <span className="small muted">sur {CONFIRMATIONS_NEEDED}</span>
      </div>
      {mine ? (
        <p className="small muted">Vous l’avez déclaré : ce sont vos voisins qui le confirment.</p>
      ) : done ? (
        <p className="small muted">Merci, votre avis est compté.</p>
      ) : (
        <div className="inc-actions">
          <button className="btn btn--ink btn--sm" disabled={pending} onClick={() => vote("confirme")}>
            Je confirme
          </button>
          <button className="btn btn--outline btn--sm" disabled={pending} onClick={() => vote("absent")}>
            Ce n’est plus là
          </button>
        </div>
      )}
    </>
  );
}
