"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { treatIncident, validateIncident } from "@/app/actions/mairie";
import { useToast } from "@/components/mairie/Toast";

/** "Valider, +20 points" for a new report; "Marquer traité" (with the photo after) for one in progress. */
export default function RowAction({ id, title, mode }: { id: string; title: string; mode: "valider" | "traiter" }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const dlg = useRef<HTMLDialogElement>(null);
  const [err, setErr] = useState<string | null>(null);
  if (mode === "valider")
    return (
      <div className="actions">
        <button
          type="button"
          className="btn btn--green btn--sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await validateIncident(id);
              toast(r.ok ?? r.error!);
              router.refresh();
            })
          }
        >
          Valider, +20 points
        </button>
      </div>
    );
  return (
    <div className="actions">
      <button type="button" className="btn btn--green btn--sm" onClick={() => (setErr(null), dlg.current?.showModal())}>
        Marquer traité
      </button>
      <dialog ref={dlg} className="dlg" aria-labelledby={`dt-${id}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            f.set("id", id);
            start(async () => {
              const r = await treatIncident(f);
              if (r.error) return setErr(r.error);
              dlg.current?.close();
              toast(r.ok!);
              router.refresh();
            });
          }}
        >
          <h2 id={`dt-${id}`}>Marquer traité</h2>
          <p className="meta">{title}. L’habitant voit la photo avant et après.</p>
          <div className="f">
            <label htmlFor={`ph-${id}`}>Photo après l’intervention</label>
            <input id={`ph-${id}`} name="photo" type="file" accept="image/*" capture="environment" required />
          </div>
          <div className="f">
            <label htmlFor={`no-${id}`}>Un mot pour l’habitant (facultatif)</label>
            <input id={`no-${id}`} name="note" maxLength={300} placeholder="Bac vidé, caniveau curé" />
          </div>
          <p className="field-error" role="alert">
            {err}
          </p>
          <div className="row-actions">
            <button className="btn btn--green" disabled={pending}>
              {pending ? "Envoi…" : "Traité, prévenir l’habitant"}
            </button>
            <button type="button" className="btn btn--line" onClick={() => dlg.current?.close()}>
              Annuler
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
