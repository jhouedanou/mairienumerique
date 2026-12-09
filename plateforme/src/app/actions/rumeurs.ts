"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/session";

const { rumeur, rumeurDemande } = schema;

export type AskState = { error?: string; ok?: string } | undefined;

/** A resident asks: "I heard this, is it true?" Their name is never published. */
export async function askRumeur(_: AskState, form: FormData): Promise<AskState> {
  const s = await requireUser("/verifier");
  const q = z.string().trim().min(3, { error: "Écrivez ce que vous avez entendu, même en quelques mots." }).max(400).safeParse(form.get("question"));
  if (!q.success) return { error: q.error.issues[0].message };
  const [me] = await db.select({ quartier: schema.user.quartier }).from(schema.user).where(eq(schema.user.id, s.user.id));
  await db.transaction(async (tx) => {
    const [row] = await tx.insert(rumeur).values({ question: q.data, askedBy: s.user.id, quartier: me?.quartier ?? null }).returning({ id: rumeur.id });
    await tx.insert(rumeurDemande).values({ rumeurId: row.id, userId: s.user.id });
  });
  revalidatePath("/verifier");
  return { ok: "Envoyé. La mairie répond sous 24 h." };
}

/** "J'ai entendu ça aussi": raises the rumour in the town hall's list, and the resident is told of the answer. */
export async function alsoHeard(id: string) {
  const s = await requireUser(`/verifier/${id}`);
  if (!z.uuid().safeParse(id).success) return { error: "Question introuvable." };
  await db.transaction(async (tx) => {
    const added = await tx.insert(rumeurDemande).values({ rumeurId: id, userId: s.user.id }).onConflictDoNothing().returning();
    if (added.length) await tx.update(rumeur).set({ demandes: sql`${rumeur.demandes} + 1` }).where(eq(rumeur.id, id));
  });
  revalidatePath(`/verifier/${id}`);
  return { ok: true };
}
