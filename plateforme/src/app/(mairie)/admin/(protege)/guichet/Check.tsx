"use client";

import { useState, useTransition } from "react";
import { checkCode } from "@/app/actions/mairie";

export default function Check() {
  const [code, setCode] = useState("");
  const [res, setRes] = useState<{ ok?: string; error?: string; valid?: boolean } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setRes(await checkCode(code, false)));
      }}
    >
      <div className="f" style={{ marginTop: 0 }}>
        <label htmlFor="code">Code de l’habitant</label>
        <input id="code" value={code} onChange={(e) => (setCode(e.target.value.toUpperCase()), setRes(null))} placeholder="PRIO-7HK2" autoComplete="off" className="mono" style={{ fontSize: 20, letterSpacing: ".08em" }} />
      </div>
      <p role="status" className={res?.error ? "field-error" : "ok-msg"} style={{ marginTop: 8 }}>{res?.error ?? res?.ok}</p>
      <div className="row-actions">
        <button className="btn btn--ink" disabled={pending || code.length < 6}>Vérifier</button>
        {res?.valid && (
          <button type="button" className="btn btn--green" disabled={pending} onClick={() => start(async () => (setRes(await checkCode(code, true)), setCode("")))}>
            Marquer utilisé
          </button>
        )}
      </div>
    </form>
  );
}
