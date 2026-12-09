"use client";

import { useActionState, useEffect, useRef } from "react";
import { addProof, answerRumeur, type ProofState, type VerdictState } from "@/app/actions/rumeurs";

export function VerdictForm({ id, status, answer }: { id: string; status: string; answer: string }) {
  const [state, action, pending] = useActionState<VerdictState, FormData>(answerRumeur, undefined);
  return (
    <form className="stack" action={action}>
      <input type="hidden" name="id" value={id} />
      <fieldset className="field" style={{ border: 0 }}>
        <legend className="label" style={{ marginBottom: 6 }}>Verdict</legend>
        <div className="cats">
          <label className="cat"><input type="radio" name="status" value="dohi" defaultChecked={status === "dohi"} /><span>Dohi (c’est faux)</span></label>
          <label className="cat"><input type="radio" name="status" value="vrai" defaultChecked={status === "vrai"} /><span>Vrai</span></label>
          <label className="cat"><input type="radio" name="status" value="rejete" defaultChecked={status === "rejete"} /><span>Classer</span></label>
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="answer">La réponse de la mairie</label>
        <textarea id="answer" name="answer" className="textarea" defaultValue={answer} maxLength={1200} placeholder="Le marché reste ouvert. Seule l’allée C ferme jeudi de 6 h à 12 h." />
      </div>
      <p aria-live="polite" className={state?.error ? "error" : "ok"}>{state?.error ?? state?.ok}</p>
      <button className="btn btn--green" disabled={pending}>{pending ? "Publication…" : "Publier la réponse"}</button>
    </form>
  );
}

export function ProofForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ProofState, FormData>(addProof, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} className="stack" action={action}>
      <input type="hidden" name="id" value={id} />
      <div className="field">
        <label htmlFor="label">Titre de la preuve</label>
        <input id="label" name="label" className="input" maxLength={140} placeholder="Arrêté municipal n° 2026-114" />
      </div>
      <div className="field">
        <label htmlFor="file">Fichier <span className="muted">(PDF ou photo, 4 Mo au plus)</span></label>
        <input id="file" name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" />
      </div>
      <div className="field">
        <label htmlFor="url">ou un lien</label>
        <input id="url" name="url" type="url" className="input" placeholder="https://" />
      </div>
      <p aria-live="polite" className={state?.error ? "error" : "ok"}>{state?.error ?? state?.ok}</p>
      <button className="btn btn--outline" disabled={pending}>{pending ? "Ajout…" : "Ajouter la preuve"}</button>
    </form>
  );
}
