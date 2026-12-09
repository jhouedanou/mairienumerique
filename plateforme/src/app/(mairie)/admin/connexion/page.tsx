import type { Metadata } from "next";
import StaffLogin from "./StaffLogin";

export const metadata: Metadata = { title: "Connexion" };

export default async function Connexion({ searchParams }: { searchParams: Promise<{ refus?: string }> }) {
  const { refus } = await searchParams;
  return (
    <div className="login">
      <div className="card">
        <span className="side-logo" style={{ color: "var(--encre)", padding: 0 }} aria-hidden="true">
          <span>zéro</span>
          <b>dohi</b>
          <em>Espace mairie</em>
        </span>
        <h1>Connexion des agents</h1>
        <p className="meta">Les comptes sont créés par l’administrateur de la mairie.</p>
        {refus && (
          <p className="field-error" role="alert">
            Ce compte n’a pas accès à l’espace mairie.
          </p>
        )}
        <StaffLogin />
      </div>
    </div>
  );
}
