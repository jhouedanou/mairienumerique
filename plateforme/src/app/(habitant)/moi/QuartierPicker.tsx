"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setQuartier } from "@/app/actions/profil";
import { useApp } from "@/components/app/AppProvider";
import { QUARTIER_NAMES } from "@/lib/koumassi";

/** Asked once: the resident's quartier (alerts for their quartier, "Quartiers du mois"). */
export default function QuartierPicker() {
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const { toast } = useApp();
  const router = useRouter();
  return (
    <form
      className="ask-quartier"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await setQuartier(q);
          if ("error" in r) return toast(r.error!);
          toast(`C’est noté : ${q}.`);
          router.refresh();
        });
      }}
    >
      <label htmlFor="quartier">
        <b>Votre quartier ?</b> Pour recevoir les alertes du quartier et faire gagner vos voisins.
      </label>
      <select id="quartier" value={q} onChange={(e) => setQ(e.target.value)} required>
        <option value="">Choisir…</option>
        {QUARTIER_NAMES.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      <button className={`btn btn--ink btn--sm${pending ? " is-loading" : ""}`} disabled={!q || pending}>
        Enregistrer
      </button>
    </form>
  );
}
