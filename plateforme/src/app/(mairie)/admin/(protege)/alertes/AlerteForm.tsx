"use client";

import { useActionState } from "react";
import { publishAlerte, type AlerteState } from "@/app/actions/alertes";
import { LEVELS } from "@/lib/alertes";

export default function AlerteForm() {
  const [state, action, pending] = useActionState<AlerteState, FormData>(publishAlerte, undefined);
  const f = state?.fields ?? {};
  return (
    <form className="stack" action={action}>
      <div className="field">
        <label htmlFor="title">Titre</label>
        <input id="title" name="title" className="input" maxLength={100} placeholder="Inondation au carrefour du Marché" aria-invalid={f.title ? true : undefined} />
        {f.title && <p className="error">{f.title[0]}</p>}
      </div>
      <div className="field">
        <label htmlFor="message">Message</label>
        <textarea id="message" name="message" className="textarea" maxLength={600} placeholder="Route fermée jusqu’à demain matin." aria-invalid={f.message ? true : undefined} />
        {f.message && <p className="error">{f.message[0]}</p>}
      </div>
      <div className="field">
        <label htmlFor="consigne">Ce qu’il faut faire <span className="muted">(facultatif)</span></label>
        <input id="consigne" name="consigne" className="input" maxLength={200} placeholder="Passez par le boulevard." />
      </div>
      <div className="field">
        <label htmlFor="zone">Quartier <span className="muted">(vide : toute la commune)</span></label>
        <input id="zone" name="zone" className="input" maxLength={80} />
      </div>
      <div className="field">
        <label htmlFor="level">Niveau</label>
        <select id="level" name="level" className="select" defaultValue="important">
          {Object.entries(LEVELS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </div>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button className="btn btn--green" disabled={pending}>{pending ? "Publication…" : "Publier l’alerte"}</button>
    </form>
  );
}
