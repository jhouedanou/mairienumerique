"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { award, balance } from "@/lib/points";
import { requireUser } from "@/lib/session";

const { reward, redemption, event, eventReminder, pointsLedger } = schema;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I: read aloud at the counter

function code(prefix: string) {
  let s = "";
  for (const b of crypto.getRandomValues(new Uint8Array(4))) s += ALPHABET[b % ALPHABET.length];
  return `${prefix}-${s}`;
}

/** "Confirmer l'échange": spends the points and returns the code to show at the counter (30 days). */
export async function redeem(rewardId: string) {
  const s = await requireUser("/moi/recompenses");
  if (!z.uuid().safeParse(rewardId).success) return { error: "Récompense introuvable." };
  const [r] = await db.select().from(reward).where(and(eq(reward.id, rewardId), eq(reward.active, true)));
  if (!r) return { error: "Récompense introuvable." };
  const prefix = r.slug.slice(0, 4).toUpperCase();
  try {
    const out = await db.transaction(async (tx) => {
      // Serialises a resident's exchanges, so two taps cannot spend the same points twice.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${s.user.id}))`);
      const have = await balance(s.user.id, tx);
      if (have < r.cost) return { error: `Encore ${r.cost - have} points pour cette récompense.` };
      const c = code(prefix);
      const [row] = await tx
        .insert(redemption)
        .values({ userId: s.user.id, rewardId: r.id, code: c, expiresAt: new Date(Date.now() + 30 * 86_400_000) })
        .returning({ id: redemption.id });
      await tx.insert(pointsLedger).values({ userId: s.user.id, delta: -r.cost, reason: "echange", refId: row.id, label: "Échange", sub: r.title });
      return { code: c };
    });
    revalidatePath("/", "layout");
    return out;
  } catch {
    return { error: "L’échange n’a pas abouti. Réessayez." };
  }
}

/** "Ajouter à mon calendrier": a reminder in the app the day before. Tapping again removes it. */
export async function toggleReminder(eventId: string) {
  const s = await requireUser("/agenda");
  if (!z.uuid().safeParse(eventId).success) return { error: "Événement introuvable." };
  const del = await db
    .delete(eventReminder)
    .where(and(eq(eventReminder.eventId, eventId), eq(eventReminder.userId, s.user.id)))
    .returning();
  if (!del.length) await db.insert(eventReminder).values({ eventId, userId: s.user.id }).onConflictDoNothing();
  revalidatePath("/agenda");
  return { added: !del.length };
}

/** "J'y étais": the code given on site earns the event's points, once. */
export async function joinEvent(eventId: string, given: string) {
  const s = await requireUser("/agenda");
  if (!z.uuid().safeParse(eventId).success) return { error: "Événement introuvable." };
  const [e] = await db.select().from(event).where(eq(event.id, eventId));
  if (!e || !e.points || !e.code) return { error: "Pas de points pour cet événement." };
  if (e.startsAt.getTime() - Date.now() > 12 * 3_600_000) return { error: "Le code se donne sur place, le jour de l’événement." };
  if (given.trim().toUpperCase() !== e.code.toUpperCase()) return { error: "Ce n’est pas le bon code. Demandez-le à l’agent sur place." };
  const ok = await db.transaction((tx) => award(tx, s.user.id, e.points, "evenement", e.id, "Participation", e.title));
  revalidatePath("/", "layout");
  return ok ? { ok: `+${e.points} points. Merci d’être venu.` } : { error: "Déjà compté pour cet événement." };
}
