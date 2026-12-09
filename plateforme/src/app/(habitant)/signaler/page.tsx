import type { Metadata } from "next";
import { mapCenter } from "@/lib/incidents";
import { getSession, roleOf } from "@/lib/session";
import Report from "./Report";

export const metadata: Metadata = { title: "Signaler un problème" };

export default async function Signaler() {
  const s = await getSession();
  return <Report center={mapCenter()} mediator={roleOf(s) === "mediateur"} />;
}
