"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { addEvent, deleteEvent } from "@/app/actions/mairie";

type S = { ok?: string; error?: string } | undefined;

export function AddEvent() {
  const [state, action, pending] = useActionState<S, FormData>(addEvent, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action}>
      <div className="f"><label htmlFor="ev-t">Titre</label><input id="ev-t" name="title" maxLength={80} required placeholder="Quartier propre" /></div>
      <div className="f"><label htmlFor="ev-p">Lieu et horaires</label><input id="ev-p" name="place" maxLength={120} required placeholder="Place de la mairie, de 8 h à 12 h" /></div>
      <div className="proof-row">
        <div className="f"><label htmlFor="ev-d">Date</label><input id="ev-d" name="date" type="date" required /></div>
        <div className="f"><label htmlFor="ev-h">Heure</label><input id="ev-h" name="time" type="time" required defaultValue="09:00" /></div>
      </div>
      <div className="proof-row">
        <div className="f">
          <label htmlFor="ev-g">Type</label>
          <select id="ev-g" name="tag" defaultValue="mairie">
            <option value="mairie">Mairie</option><option value="culture">Culture</option><option value="sante">Santé</option><option value="sport">Sport</option>
          </select>
        </div>
        <div className="f">
          <label htmlFor="ev-n">Points pour les présents</label>
          <input id="ev-n" name="points" type="number" min={0} max={50} defaultValue={0} />
        </div>
      </div>
      <p aria-live="polite" className={state?.error ? "field-error" : "ok-msg"}>{state?.error ?? state?.ok}</p>
      <div className="row-actions"><button className="btn btn--ink" disabled={pending}>Ajouter à l’agenda</button></div>
    </form>
  );
}

export function DeleteEvent({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn btn--line btn--sm" disabled={pending} onClick={() => start(() => deleteEvent(id))}>
      Retirer
    </button>
  );
}
