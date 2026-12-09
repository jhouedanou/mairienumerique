"use client";

import { useActionState, useEffect, useRef } from "react";
import { addStaff, type FormState } from "@/app/actions/admin";

export default function AddStaffForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addStaff, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} className="stack" action={action}>
      <div className="field">
        <label htmlFor="name">Nom</label>
        <input id="name" name="name" className="input" required />
      </div>
      <div className="field">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" className="input" required />
      </div>
      <div className="field">
        <label htmlFor="password">Mot de passe provisoire</label>
        <input id="password" name="password" type="text" className="input" minLength={10} required autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="role">Rôle</label>
        <select id="role" name="role" className="select" defaultValue="agent">
          <option value="agent">Agent</option>
          <option value="maire">Maire</option>
          <option value="admin">Administrateur</option>
        </select>
      </div>
      <p aria-live="polite" className={state?.error ? "error" : "ok"}>{state?.error ?? state?.ok}</p>
      <button className="btn btn--green" disabled={pending}>{pending ? "Création…" : "Créer le compte"}</button>
    </form>
  );
}
