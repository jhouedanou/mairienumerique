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
    <form ref={form} action={action}>
      <input type="hidden" name="id" value={id} />
      <div className="f">
        <label htmlFor="status">Nouveau statut</label>
        <select id="status" name="status" defaultValue="">
          <option value="">Ne pas changer</option>
          {STAFF_STATUSES.map((s) => (
            <option key={s} value={s}>{STATUSES[s].label}</option>
          ))}
        </select>
      </div>
      <div className="f">
        <label htmlFor="service">Service</label>
        <input id="service" name="service" defaultValue={service} />
      </div>
      <div className="f">
        <label htmlFor="note">Message</label>
        <textarea id="note" name="note" placeholder="Visible par l’habitant, sauf si la case ci-dessous est cochée." />
      </div>
      <label className="meta" style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input type="checkbox" name="interne" /> Note interne (invisible pour les habitants)
      </label>
      <p aria-live="polite" className={state?.error ? "field-error" : "ok-msg"}>{state?.error ?? state?.ok}</p>
      <button className="btn btn--ink" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
    </form>
  );
}
