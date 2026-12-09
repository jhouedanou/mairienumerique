"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { askRumeur, type AskState } from "@/app/actions/rumeurs";
import { Sheet, useApp } from "@/components/app/AppProvider";
import { Icon } from "@/components/Sprite";

/* "Qu’avez-vous entendu ?" (prototype #sheet-rumeur), opened by the ask bar or by the empty state. */

const OPEN = "cpd:ask";

export function AskBar() {
  return (
    <button className="ask" onClick={() => window.dispatchEvent(new Event(OPEN))}>
      <Icon name="i-search" />
      <span>Qu’avez-vous entendu ?</span>
      <b>Demander</b>
    </button>
  );
}

export function AskButton({ children, className = "btn btn--green btn--sm" }: { children: React.ReactNode; className?: string }) {
  return (
    <button className={className} onClick={() => window.dispatchEvent(new Event(OPEN))}>
      {children}
    </button>
  );
}

export function AskSheet() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  // The error goes away as soon as the resident types (prototype behaviour).
  const [typed, setTyped] = useState(false);
  const { toast } = useApp();
  const router = useRouter();
  const [state, action, pending] = useActionState<AskState, FormData>(async (prev, fd) => {
    setTyped(false);
    const r = await askRumeur(prev, fd);
    if (r?.ok) {
      setOpen(false);
      setText("");
      toast(r.ok);
      router.refresh();
    }
    return r;
  }, undefined);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(OPEN, on);
    return () => window.removeEventListener(OPEN, on);
  }, []);
  const err = state?.error && !typed ? state.error : undefined;
  return (
    <Sheet id="rumeur" open={open} onClose={() => setOpen(false)} title="Qu’avez-vous entendu ?" sub="La mairie vérifie et vous répond. Votre nom n’est pas publié.">
      <form action={action} noValidate>
        <label htmlFor="rumeur-txt">La rumeur, en quelques mots</label>
        <textarea
          id="rumeur-txt"
          name="question"
          rows={3}
          maxLength={400}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setTyped(true);
          }}
          placeholder="Par exemple : on dit que le marché de nuit va fermer"
          aria-invalid={err ? true : undefined}
          aria-describedby="rumeur-err"
        />
        <p className="field-error" id="rumeur-err" data-on={err ? "" : undefined} role={err ? "alert" : undefined}>
          {err}
        </p>
        <button className={`btn btn--green btn--block${pending ? " is-loading" : ""}`} disabled={pending}>
          Demander à la mairie
        </button>
      </form>
    </Sheet>
  );
}
