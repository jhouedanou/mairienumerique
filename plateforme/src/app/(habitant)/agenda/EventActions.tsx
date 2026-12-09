"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { joinEvent, toggleReminder } from "@/app/actions/points";
import { Sheet, useApp } from "@/components/app/AppProvider";

/** "Ajouter à mon calendrier" (reminder in the app the day before) and, for events with points, "J'y étais". */
export default function EventActions({ id, title, added, points, today, ics }: { id: string; title: string; added: boolean; points: number; today: boolean; ics: string }) {
  const { toast } = useApp();
  const router = useRouter();
  const [on, setOn] = useState(added);
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button
        className="add"
        aria-pressed={on}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await toggleReminder(id);
            if ("error" in r) return toast(r.error!);
            setOn(r.added);
            if (r.added) toast("Ajouté. Rappel dans l’application la veille.");
          })
        }
      >
        {on ? "Ajouté. Rappel dans l’application la veille" : "Ajouter à mon calendrier"}
      </button>
      {on && (
        <a className="link small" href={ics} download>
          Mettre aussi dans le calendrier du téléphone
        </a>
      )}
      {points > 0 && today && (
        <button className="add add--code" onClick={() => setOpen(true)}>
          J’y étais : entrer le code
        </button>
      )}
      {points > 0 && (
        <Sheet id={`code-${id}`} open={open} onClose={() => setOpen(false)} title={title} sub={`L’agent donne le code sur place. +${points} points.`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await joinEvent(id, code);
                if (r.error) return setErr(r.error);
                setOpen(false);
                toast(r.ok!);
                router.refresh();
              });
            }}
          >
            <label htmlFor={`c-${id}`}>Code de participation</label>
            <input id={`c-${id}`} className="code-input mono" value={code} onChange={(e) => (setCode(e.target.value), setErr(null))} autoCapitalize="characters" autoComplete="off" maxLength={12} aria-invalid={err ? true : undefined} aria-describedby={`ce-${id}`} />
            <p className="field-error" id={`ce-${id}`} data-on={err ? "" : undefined} role={err ? "alert" : undefined}>
              {err}
            </p>
            <button className={`btn btn--green btn--block${pending ? " is-loading" : ""}`} disabled={pending || !code.trim()}>
              Valider le code
            </button>
          </form>
        </Sheet>
      )}
    </>
  );
}
