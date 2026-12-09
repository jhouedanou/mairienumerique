"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { redeem } from "@/app/actions/points";
import { Sheet, useApp } from "@/components/app/AppProvider";
import { Icon } from "@/components/Sprite";

type R = { id: string; cost: number; title: string; sub: string; icon: string; tone: string | null; done: boolean };

/** Prototype "Récompenses" + sheet "redeem": the code appears once the exchange is confirmed. */
export default function Rewards({ rewards, points }: { rewards: R[]; points: number }) {
  const { toast } = useApp();
  const router = useRouter();
  const [pick, setPick] = useState<R | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <ul className="rewards">
        {rewards.map((r) => {
          const ok = r.cost <= points;
          return (
            <li key={r.id} className={`reward${r.done ? " is-done" : ""}`}>
              <span className={`reward-ico${r.tone ? ` reward-ico--${r.tone}` : ""}`}>
                <Icon name={r.icon} />
              </span>
              <div>
                <b>{r.title}</b>
                <span>{r.sub}</span>
              </div>
              <button
                className={`btn btn--sm ${r.done ? "" : ok ? "btn--green" : "btn--locked"}`}
                aria-label={r.done ? `${r.title} : échangé` : ok ? `Échanger ${r.cost} points contre : ${r.title}` : `${r.title} : ${r.cost} points, pas encore assez`}
                onClick={() => {
                  if (r.done) return toast("Déjà échangé. Votre code est dans « Moi ».");
                  if (!ok) return toast(`Encore ${r.cost - points} points pour cette récompense.`);
                  setCode(null);
                  setPick(r);
                }}
              >
                {r.done ? "Échangé" : `${r.cost} pts`}
              </button>
            </li>
          );
        })}
      </ul>
      <Sheet id="redeem" open={!!pick} onClose={() => setPick(null)} title={pick?.title ?? ""} sub="Présentez ce code au guichet. Il est valable 30 jours.">
        <div className="code code--static" aria-live="polite">
          <b className="mono">{code ?? "••••-••••"}</b>
          {!code && <span className="small">Le code s’affiche après l’échange ({pick?.cost} points).</span>}
        </div>
        {code ? (
          <button className="btn btn--ink btn--block" onClick={() => setPick(null)}>
            Fermer
          </button>
        ) : (
          <button
            className={`btn btn--green btn--block${pending ? " is-loading" : ""}`}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await redeem(pick!.id);
                if ("error" in r && r.error) {
                  setPick(null);
                  return toast(r.error);
                }
                setCode((r as { code: string }).code);
                toast("C’est fait. Votre code est dans « Moi ».");
                router.refresh();
              })
            }
          >
            Confirmer l’échange
          </button>
        )}
      </Sheet>
    </>
  );
}
