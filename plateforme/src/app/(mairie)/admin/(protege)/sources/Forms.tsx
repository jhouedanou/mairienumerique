"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { deleteInfo, postToSource, saveInfo } from "@/app/actions/mairie";

type S = { ok?: string; error?: string } | undefined;

export function PostForm({ sources }: { sources: string[][] }) {
  const [state, action, pending] = useActionState<S, FormData>(postToSource, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action}>
      <div className="f">
        <label htmlFor="src">Source</label>
        <select id="src" name="slug">{sources.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <div className="f">
        <label htmlFor="src-t">Message</label>
        <textarea id="src-t" name="text" rows={3} maxLength={200} required placeholder="Réunion des parents jeudi à 17 h." />
      </div>
      <p aria-live="polite" className={state?.error ? "field-error" : "ok-msg"}>{state?.error ?? state?.ok}</p>
      <div className="row-actions"><button className="btn btn--ink" disabled={pending}>Envoyer</button></div>
    </form>
  );
}

export function InfoForm({ info }: { info?: { id: string; title: string; text: string } }) {
  const [state, action, pending] = useActionState<S, FormData>(saveInfo, undefined);
  const k = info?.id ?? "new";
  return (
    <form action={action}>
      {info && <input type="hidden" name="id" value={info.id} />}
      <div className="proof-row">
        <div className="f"><label htmlFor={`it-${k}`}>Titre</label><input id={`it-${k}`} name="title" maxLength={60} defaultValue={info?.title} required /></div>
        <div className="f"><label htmlFor={`ix-${k}`}>Texte</label><input id={`ix-${k}`} name="text" maxLength={140} defaultValue={info?.text} required /></div>
      </div>
      <p aria-live="polite" className={state?.error ? "field-error" : "ok-msg"}>{state?.error ?? state?.ok}</p>
      <button className="btn btn--line btn--sm" disabled={pending}>{info ? "Enregistrer" : "Ajouter"}</button>
    </form>
  );
}

export function DeleteInfo({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" className="link" disabled={pending} onClick={() => start(() => deleteInfo(id))}>Retirer</button>;
}
