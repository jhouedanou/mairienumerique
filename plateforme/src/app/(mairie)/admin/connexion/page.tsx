import type { Metadata } from "next";
import StaffLogin from "./StaffLogin";

export const metadata: Metadata = { title: "Espace mairie" };

export default async function AdminConnexion({ searchParams }: { searchParams: Promise<{ refus?: string }> }) {
  const { refus } = await searchParams;
  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-in">
          <span className="brand">c’est pas <b>dohi</b> <small>Espace mairie</small></span>
        </div>
      </header>
      <main className="wrap">
        <div className="stack" style={{ maxWidth: 440 }}>
          <h1 className="h1">Espace mairie</h1>
          <p className="lead">Pour les agents, le maire et son cabinet. Votre compte est créé par l’administrateur de la mairie.</p>
          {refus && <p className="error" role="alert">Ce compte n’a pas accès à l’espace mairie.</p>}
          <StaffLogin />
        </div>
      </main>
    </>
  );
}
