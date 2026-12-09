"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function StaffLogin() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const { error } = await authClient.signIn.email({ email: String(f.get("email")), password: String(f.get("password")) });
    setBusy(false);
    if (error) return setError(error.status === 429 ? "Trop d’essais. Réessayez dans une minute." : "Adresse ou mot de passe incorrect.");
    router.push("/admin");
    router.refresh();
  }

  return (
    <form onSubmit={submit}>
      <div className="f">
        <label htmlFor="email">Adresse e-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div className="f">
        <label htmlFor="password">Mot de passe</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <p className="field-error" role="alert">
        {error}
      </p>
      <div className="row-actions">
        <button className="btn btn--orange" disabled={busy}>
          {busy ? "Connexion…" : "Se connecter"}
        </button>
      </div>
    </form>
  );
}
