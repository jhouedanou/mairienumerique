"use client";

import { useActionState } from "react";
import { saveProfil, type ProfilState } from "@/app/actions/profil";
import { LANGS } from "@/lib/alertes";
import { QUARTIER_NAMES } from "@/lib/koumassi";

export default function ReglagesForm({ prenom, quartier, langue, whatsapp }: { prenom: string; quartier: string; langue: string; whatsapp: string }) {
  const [state, action, pending] = useActionState<ProfilState, FormData>(saveProfil, undefined);
  return (
    <form className="reglages" action={action}>
      <label>
        Prénom <span className="small muted">(facultatif, pour « Bonsoir »)</span>
        <input name="prenom" defaultValue={prenom} maxLength={40} autoComplete="given-name" />
      </label>
      <label>
        Quartier
        <select name="quartier" defaultValue={quartier}>
          <option value="">Choisir…</option>
          {QUARTIER_NAMES.map((q) => (
            <option key={q}>{q}</option>
          ))}
        </select>
      </label>
      <label>
        Langue des messages vocaux
        <select name="langue" defaultValue={langue}>
          {["dioula", "baoule", "francais"].map((k) => (
            <option key={k} value={k}>
              {LANGS[k]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Numéro WhatsApp <span className="small muted">(facultatif)</span>
        <input name="whatsapp" type="tel" inputMode="tel" defaultValue={whatsapp} placeholder="07 08 09 10 11" autoComplete="tel" />
      </label>
      <p className={state?.error ? "field-error" : "small muted"} data-on={state?.error ? "" : undefined} role="status">
        {state?.error ?? state?.ok ?? ""}
      </p>
      <button className={`btn btn--green btn--block${pending ? " is-loading" : ""}`} disabled={pending}>
        Enregistrer
      </button>
    </form>
  );
}
