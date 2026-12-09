import type { Metadata } from "next";
import { Screen, TopBar } from "@/components/app/Bars";
import { getResident } from "@/lib/queries";
import { getSession } from "@/lib/session";
import ReglagesForm from "./Form";

export const metadata: Metadata = { title: "Réglages" };
export const dynamic = "force-dynamic";

export default async function Reglages() {
  const s = await getSession();
  const me = s ? await getResident(s.user.id) : null;
  return (
    <Screen labelledBy="h-reglages" header={<TopBar title="Réglages" heading id="h-reglages" back="/moi" />}>
      <ReglagesForm prenom={me?.prenom ?? ""} quartier={me?.quartier ?? ""} langue={me?.langue ?? "dioula"} whatsapp={me?.phoneNumber ?? ""} />
      <p className="hint">Votre nom n’est jamais publié. Le numéro sert seulement à vous prévenir sur WhatsApp.</p>
    </Screen>
  );
}
