"use client";

import { useActionState, useEffect, useRef } from "react";
import { updateIncident, type FormState } from "@/app/actions/admin";
import { STAFF_STATUSES, STATUSES } from "@/lib/incidents";

export default function UpdateForm({ id, service }: { id: string; service: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateIncident, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} className="stack" action={action}>
      <input type="hidden" name="id" value={id} />
      <div className="field">
        <label htmlFor="status">Nouveau statut</label>
        <select id="status" name="status" className="select" defaultValue="">
          <option value="">Ne pas changer</option>
          {STAFF_STATUSES.map((s) => (
            <option key={s} value={s}>{STATUSES[s].label}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="service">Service</label>
        <input id="service" name="service" className="input" defaultValue={service} />
      </div>
      <div className="field">
        <label htmlFor="note">Message</label>
        <textarea id="note" name="note" className="textarea" placeholder="Visible par l’habitant, sauf si la case ci-dessous est cochée." />
      </div>
      <label className="row" style={{ justifyContent: "flex-start" }}>
        <input type="checkbox" name="interne" /> Note interne (invisible pour les habitants)
      </label>
      <p aria-live="polite" className={state?.error ? "error" : "ok"}>{state?.error ?? state?.ok}</p>
      <button className="btn btn--green" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
    </form>
  );
}
