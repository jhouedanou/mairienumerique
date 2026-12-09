import type { Metadata } from "next";
import { count, eq } from "drizzle-orm";
import { Screen, TopBar } from "@/components/app/Bars";
import { db, schema } from "@/db";
import { POINTS } from "@/lib/points";
import { getResident } from "@/lib/queries";
import { ensureReferralCode } from "@/lib/referral";
import { getSession } from "@/lib/session";
import { siteUrl } from "@/lib/whatsapp";
import Invite from "./Invite";

export const metadata: Metadata = { title: "Parrainer un voisin" };
export const dynamic = "force-dynamic";

export default async function Parrainer() {
  const s = await getSession();
  const me = s ? await getResident(s.user.id) : null;
  const code = s ? await ensureReferralCode(s.user.id, me?.quartier ?? null) : null;
  const [r] = s ? await db.select({ n: count() }).from(schema.user).where(eq(schema.user.referredBy, s.user.id)) : [{ n: 0 }];
  return (
    <Screen labelledBy="h-parrainer" header={<TopBar title="Parrainer un voisin" back="/moi" />}>
      <h1 className="h-lg screen-h" id="h-parrainer" tabIndex={-1}>
        Un voisin inscrit, {POINTS.parrainage} points.
      </h1>
      <p className="lead">Invitez un voisin. Vous gagnez {POINTS.parrainage} points quand il s’inscrit.</p>
      {code ? <Invite code={code} url={`${siteUrl()}/?parrain=${encodeURIComponent(code)}`} /> : <p className="small muted">Ouverture de votre compte…</p>}
      <p className="hint">
        {r.n > 0 ? (
          <>
            <b>
              {r.n} voisin{r.n > 1 ? "s" : ""}
            </b>{" "}
            {r.n > 1 ? "ont" : "a"} déjà rejoint grâce à vous.
          </>
        ) : (
          "Pas encore de voisin inscrit avec votre code."
        )}
      </p>
    </Screen>
  );
}
