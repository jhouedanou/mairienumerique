"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { QUARTIER_NAMES } from "@/lib/koumassi";
import { markRead, notifyUsers, sourceId } from "@/lib/notify";
import { normalizePhone } from "@/lib/phone";
import { award, POINTS } from "@/lib/points";
import { getSession, requireUser } from "@/lib/session";

const { user } = schema;

export type ProfilState = { ok?: string; error?: string } | undefined;

const Profil = z.object({
  prenom: z.string().trim().max(40).optional(),
  quartier: z.enum(QUARTIER_NAMES as [string, ...string[]]).optional(),
  langue: z.enum(["dioula", "baoule", "francais"]).optional(),
  whatsapp: z.string().trim().max(30).optional(),
});

/** Réglages: first name, quartier, preferred voice language, WhatsApp number (all optional). */
export async function saveProfil(_: ProfilState, form: FormData): Promise<ProfilState> {
  const s = await requireUser("/moi/reglages");
  const p = Profil.safeParse({
    prenom: form.get("prenom") || undefined,
    quartier: form.get("quartier") || undefined,
    langue: form.get("langue") || undefined,
    whatsapp: form.get("whatsapp") || undefined,
  });
  if (!p.success) return { error: "Vérifiez les champs." };
  let phone: string | null = null;
  if (p.data.whatsapp) {
    phone = normalizePhone(p.data.whatsapp);
    if (!phone) return { error: "Numéro WhatsApp : 10 chiffres, par exemple 07 08 09 10 11." };
  }
  await db
    .update(user)
    .set({ prenom: p.data.prenom || null, quartier: p.data.quartier ?? null, langue: p.data.langue ?? null, phoneNumber: phone, updatedAt: new Date() })
    .where(eq(user.id, s.user.id));
  revalidatePath("/", "layout");
  return { ok: "Enregistré." };
}

/** Asked once (first report, first visit of "Moi"): the resident's quartier. */
export async function setQuartier(quartier: string) {
  const s = await requireUser("/");
  if (!QUARTIER_NAMES.includes(quartier)) return { error: "Quartier inconnu." };
  await db.update(user).set({ quartier, updatedAt: new Date() }).where(eq(user.id, s.user.id));
  revalidatePath("/", "layout");
  return { ok: true };
}

/** A new resident came through a neighbour's link: 15 points to the neighbour, once. */
export async function claimReferral(code: string) {
  const s = await getSession();
  if (!s || !/^[\p{L}-]{2,30}-\d{3}$/u.test(code)) return;
  const [parrain] = await db.select({ id: user.id }).from(user).where(eq(user.referralCode, code));
  if (!parrain || parrain.id === s.user.id) return;
  await db.transaction(async (tx) => {
    const set = await tx
      .update(user)
      .set({ referredBy: parrain.id })
      .where(and(eq(user.id, s.user.id), isNull(user.referredBy)))
      .returning({ id: user.id });
    if (!set.length) return;
    const paid = await award(tx, parrain.id, POINTS.parrainage, "parrainage", s.user.id, "Voisin parrainé", "Un voisin s’est inscrit");
    if (paid) await notifyUsers(tx, [parrain.id], `Un voisin s’est inscrit avec votre code. +${POINTS.parrainage} points.`, "/moi");
  });
}

/** Opening a source marks its messages as read. */
export async function readSource(slug: string) {
  const s = await requireUser("/sources");
  const sid = await sourceId(db, slug);
  if (sid) await markRead(s.user.id, sid);
  revalidatePath("/", "layout");
}

/** "Ajouter une source": follow or unfollow a school, the health centre, the market. */
export async function toggleFollow(slug: string) {
  const s = await requireUser("/sources");
  const sid = await sourceId(db, slug);
  if (!sid) return { error: "Source introuvable." };
  const { sourceFollow } = schema;
  const del = await db
    .delete(sourceFollow)
    .where(and(eq(sourceFollow.sourceId, sid), eq(sourceFollow.userId, s.user.id)))
    .returning();
  if (!del.length) await db.insert(sourceFollow).values({ sourceId: sid, userId: s.user.id });
  revalidatePath("/sources");
  revalidatePath("/");
  return { following: !del.length };
}
