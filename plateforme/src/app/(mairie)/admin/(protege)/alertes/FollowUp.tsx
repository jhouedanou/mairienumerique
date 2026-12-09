"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateAlerte } from "@/app/actions/mairie";
import { useToast } from "@/components/mairie/Toast";

export default function FollowUp({ id }: { id: string }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const go = (close: boolean) =>
    start(async () => {
      const r = await updateAlerte(id, text, close);
      if (r.error) return setErr(r.error);
      setErr(null);
      setText("");
      toast(r.ok!);
      router.refresh();
    });
  return (
    <div>
      <div className="f">
        <label htmlFor={`up-${id}`}>
          Mise à jour <span className="count">{text.length}/200</span>
        </label>
        <input id={`up-${id}`} value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="L’eau baisse. La route rouvre à 18 h." />
      </div>
      <p className="field-error" role="alert">{err}</p>
      <div className="row-actions">
        <button type="button" className="btn btn--ink btn--sm" disabled={pending} onClick={() => go(false)}>Publier la mise à jour</button>
        <button type="button" className="btn btn--line btn--sm" disabled={pending} onClick={() => go(true)}>Terminer l’alerte</button>
      </div>
    </div>
  );
}
