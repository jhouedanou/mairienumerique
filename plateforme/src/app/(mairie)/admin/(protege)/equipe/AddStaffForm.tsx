"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addStaff, type FormState } from "@/app/actions/admin";

export default function AddStaffForm({ services }: { services: string[][] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addStaff, undefined);
  const [role, setRole] = useState("agent");
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action}>
      <div className="f">
        <label htmlFor="name">Nom</label>
        <input id="name" name="name" required />
      </div>
      <div className="f">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required />
      </div>
      <div className="f">
        <label htmlFor="password">Mot de passe provisoire</label>
        <input id="password" name="password" type="text" minLength={10} required autoComplete="off" />
      </div>
      <div className="f">
        <label htmlFor="role">Rôle</label>
        <select id="role" name="role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="agent">Agent</option>
          <option value="mediateur">Médiateur</option>
          <option value="maire">Maire</option>
          <option value="admin">Administrateur</option>
        </select>
      </div>
      {role === "agent" && (
        <div className="f">
          <label htmlFor="service">Service</label>
          <select id="service" name="service" defaultValue="proprete">
            {services.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
      )}
      <p aria-live="polite" className={state?.error ? "field-error" : "ok-msg"}>{state?.error ?? state?.ok}</p>
      <div className="row-actions">
        <button className="btn btn--ink" disabled={pending}>{pending ? "Création…" : "Créer le compte"}</button>
      </div>
    </form>
  );
}
