"use client";

import { useState, useTransition } from "react";
import { relancer } from "@/app/actions/mairie";
import { useToast } from "@/components/mairie/Toast";

/** "Relancer le service": the row turns green, the service's agents are notified. */
export default function Relance({ service, label, late, sent }: { service: string; label: string; late: number; sent: boolean }) {
  const [done, setDone] = useState(sent);
  const [pending, start] = useTransition();
  const toast = useToast();
  if (done) return <small>Relancé. Réponse attendue sous 48 h.</small>;
  return (
    <button
      type="button"
      className="btn btn--ink btn--sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await relancer(service, label, late);
          if (r?.error) return toast(r.error);
          setDone(true);
          toast(`${label} relancé. Réponse attendue sous 48 h.`);
        })
      }
    >
      Relancer le service
    </button>
  );
}
