"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { CATEGORIES, CONFIRMATIONS_NEEDED } from "@/lib/incidents";
import { getSession, requireUser } from "@/lib/session";
import { savePhoto } from "@/lib/storage";

const { incident, incidentVote, incidentEvent } = schema;

const NewIncident = z.object({
  category: z.enum(Object.keys(CATEGORIES) as [keyof typeof CATEGORIES, ...(keyof typeof CATEGORIES)[]], {
    error: "Choisissez le type de problème.",
  }),
  title: z.string().trim().min(4, { error: "Décrivez le problème en quelques mots." }).max(120),
  description: z.string().trim().max(1000).optional(),
  address: z.string().trim().max(200).optional(),
  lat: z.coerce.number().min(-90).max(90, { error: "Position invalide." }),
  lng: z.coerce.number().min(-180).max(180, { error: "Position invalide." }),
});

export type DeclareState = { errors?: Record<string, string[] | undefined>; message?: string } | undefined;

export async function declareIncident(_: DeclareState, form: FormData): Promise<DeclareState> {
  const s = await requireUser("/incidents/nouveau");

  const parsed = NewIncident.safeParse({
    category: form.get("category"),
    title: form.get("title"),
    description: form.get("description") || undefined,
    address: form.get("address") || undefined,
    lat: form.get("lat"),
    lng: form.get("lng"),
  });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  let photoUrl: string | null = null;
  const photo = form.get("photo");
  if (photo instanceof File && photo.size > 0) {
    try {
      photoUrl = await savePhoto(photo);
    } catch (e) {
      return { errors: { photo: [(e as Error).message] } };
    }
  }

  const [row] = await db
    .insert(incident)
    .values({ ...parsed.data, photoUrl, reporterId: s.user.id, service: CATEGORIES[parsed.data.category].service })
    .returning({ id: incident.id });
  await db.insert(incidentEvent).values({ incidentId: row.id, actorId: s.user.id, status: "a_confirmer", note: "Incident déclaré." });

  revalidatePath("/");
  redirect(`/incidents/${row.id}?nouveau=1`);
}

/** A neighbour confirms the incident is there, or says it is gone. One vote per person, changeable. */
export async function voteIncident(incidentId: string, value: "confirme" | "absent") {
  const s = await getSession();
  if (!s) redirect(`/connexion?suite=${encodeURIComponent(`/incidents/${incidentId}`)}`);
  if (!z.uuid().safeParse(incidentId).success) return { error: "Incident introuvable." };

  const [inc] = await db.select({ reporterId: incident.reporterId, status: incident.status }).from(incident).where(eq(incident.id, incidentId));
  if (!inc) return { error: "Incident introuvable." };
  if (inc.reporterId === s.user.id) return { error: "Vous avez déclaré cet incident : ce sont vos voisins qui le confirment." };
  if (inc.status === "traite" || inc.status === "rejete") return { error: "Cet incident est clos." };

  await db.transaction(async (tx) => {
    await tx
      .insert(incidentVote)
      .values({ incidentId, userId: s.user.id, value })
      .onConflictDoUpdate({ target: [incidentVote.incidentId, incidentVote.userId], set: { value, createdAt: new Date() } });

    // Recount from the votes, so the counters never drift.
    const [c] = await tx
      .select({
        oui: sql<number>`count(*) filter (where ${incidentVote.value} = 'confirme')::int`,
        non: sql<number>`count(*) filter (where ${incidentVote.value} = 'absent')::int`,
      })
      .from(incidentVote)
      .where(eq(incidentVote.incidentId, incidentId));

    const promote = inc.status === "a_confirmer" && c.oui >= CONFIRMATIONS_NEEDED;
    await tx
      .update(incident)
      .set({ confirmations: c.oui, absences: c.non, updatedAt: new Date(), ...(promote ? { status: "confirme" as const } : {}) })
      .where(eq(incident.id, incidentId));
    if (promote) {
      await tx.insert(incidentEvent).values({
        incidentId,
        status: "confirme",
        note: `${c.oui} voisins confirment. La mairie envoie un agent vérifier.`,
      });
    }
  });

  revalidatePath(`/incidents/${incidentId}`);
  revalidatePath("/");
  return { ok: true };
}

export async function myVote(incidentId: string, userId: string) {
  const [v] = await db
    .select({ value: incidentVote.value })
    .from(incidentVote)
    .where(and(eq(incidentVote.incidentId, incidentId), eq(incidentVote.userId, userId)));
  return v?.value ?? null;
}
