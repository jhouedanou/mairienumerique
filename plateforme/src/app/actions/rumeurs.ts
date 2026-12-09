"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { notifyUsers } from "@/lib/notify";
import { requireStaff, requireUser } from "@/lib/session";
import { saveProof } from "@/lib/storage";

const { rumeur, rumeurDemande, rumeurPreuve } = schema;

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

export type VerdictState = { ok?: string; error?: string } | undefined;

const Verdict = z.object({
  id: z.uuid(),
  status: z.enum(["vrai", "dohi", "rejete"], { error: "Choisissez le verdict." }),
  answer: z.string().trim().max(1200).optional(),
});

/** The town hall answers: Vrai or Dohi, with its explanation. Everyone who asked is notified. */
export async function answerRumeur(_: VerdictState, form: FormData): Promise<VerdictState> {
  const { session } = await requireStaff();
  const p = Verdict.safeParse({ id: form.get("id"), status: form.get("status"), answer: form.get("answer") || undefined });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Formulaire invalide." };
  const { id, status, answer } = p.data;
  if (status !== "rejete" && (!answer || answer.length < 10)) return { error: "Expliquez la réponse de la mairie (10 caractères au moins)." };

  await db.transaction(async (tx) => {
    const [r] = await tx
      .update(rumeur)
      .set({ status, answer: answer ?? null, answeredBy: session.user.id, answeredAt: new Date(), updatedAt: new Date() })
      .where(eq(rumeur.id, id))
      .returning({ question: rumeur.question });
    if (!r || status === "rejete") return;
    const askers = await tx.select({ userId: rumeurDemande.userId }).from(rumeurDemande).where(eq(rumeurDemande.rumeurId, id));
    const verdict = status === "vrai" ? "VRAI" : "DOHI";
    await notifyUsers(tx, askers.map((a) => a.userId), `La mairie a répondu : « ${r.question} » → ${verdict}.`, `/verifier/${id}`);
  });

  revalidatePath(`/admin/rumeurs/${id}`);
  revalidatePath("/admin/rumeurs");
  revalidatePath("/verifier", "layout");
  return { ok: status === "rejete" ? "Question classée." : "Réponse publiée. Les habitants qui ont demandé sont prévenus." };
}

export type ProofState = { ok?: string; error?: string } | undefined;

/** A proof: an uploaded file (PDF or photo) or a link. */
export async function addProof(_: ProofState, form: FormData): Promise<ProofState> {
  await requireStaff();
  const id = String(form.get("id") ?? "");
  if (!z.uuid().safeParse(id).success) return { error: "Question introuvable." };
  const label = String(form.get("label") ?? "").trim().slice(0, 140);
  if (label.length < 3) return { error: "Donnez un titre à la preuve (par exemple : Arrêté municipal n° 2026-114)." };

  const file = form.get("file");
  const link = String(form.get("url") ?? "").trim();
  let url: string, kind: string;
  if (file instanceof File && file.size > 0) {
    try {
      url = await saveProof(file);
    } catch (e) {
      return { error: (e as Error).message };
    }
    kind = file.type === "application/pdf" ? "document" : "image";
  } else if (link) {
    if (!z.url({ protocol: /^https?$/ }).safeParse(link).success) return { error: "Lien invalide (il doit commencer par https://)." };
    url = link;
    kind = "lien";
  } else return { error: "Ajoutez un fichier ou un lien." };

  await db.insert(rumeurPreuve).values({ rumeurId: id, label, url, kind });
  revalidatePath(`/admin/rumeurs/${id}`);
  revalidatePath(`/verifier/${id}`);
  return { ok: "Preuve ajoutée." };
}

export async function removeProof(proofId: string, rumeurId: string) {
  await requireStaff();
  if (!z.uuid().safeParse(proofId).success || !z.uuid().safeParse(rumeurId).success) return;
  await db.delete(rumeurPreuve).where(and(eq(rumeurPreuve.id, proofId), eq(rumeurPreuve.rumeurId, rumeurId)));
  revalidatePath(`/admin/rumeurs/${rumeurId}`);
  revalidatePath(`/verifier/${rumeurId}`);
}
