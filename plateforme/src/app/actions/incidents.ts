"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { CATEGORIES, CONFIRMATIONS_NEEDED, inBounds } from "@/lib/incidents";
import { nearestQuartier } from "@/lib/koumassi";
import { notifyIncident } from "@/lib/notify";
import { normalizePhone } from "@/lib/phone";
import { award, POINTS } from "@/lib/points";
import { getSession, requireUser, roleOf } from "@/lib/session";
import { saveAudio, savePhoto } from "@/lib/storage";

const { incident, incidentVote, incidentEvent } = schema;

const NewReport = z.object({
  category: z.enum(Object.keys(CATEGORIES) as [keyof typeof CATEGORIES, ...(keyof typeof CATEGORIES)[]], { error: "Choisissez le type de problème." }),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  address: z.string().trim().max(200).optional(),
  precision: z.string().trim().max(300).optional(),
  // Mediators: the resident's WhatsApp, so they can follow up.
  pour: z.string().trim().max(30).optional(),
  // Client-generated id: a report sent twice (offline queue) is stored once.
  clientId: z.uuid().optional(),
});

export type ReportResult = { ok: true; id: string } | { ok: false; error: string };

/**
 * "Envoyer le signalement": photo, category, place, optional precision and voice note.
 * The service follows from the category; the quartier from the position.
 */
export async function sendReport(form: FormData): Promise<ReportResult> {
  const s = await getSession();
  if (!s) return { ok: false, error: "Session expirée. Rechargez la page, votre signalement reste sur le téléphone." };
  const p = NewReport.safeParse({
    category: form.get("category"),
    lat: form.get("lat"),
    lng: form.get("lng"),
    address: form.get("address") || undefined,
    precision: form.get("precision") || undefined,
    pour: form.get("pour") || undefined,
    clientId: form.get("clientId") || undefined,
  });
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Formulaire incomplet." };
  const { category, lat, lng, address, precision, pour, clientId } = p.data;
  if (!inBounds([lat, lng])) return { ok: false, error: "Ce lieu est hors de la commune. Placez le repère sur la carte." };

  if (clientId) {
    const [dup] = await db.select({ id: incident.id }).from(incident).where(eq(incident.id, clientId));
    if (dup) return { ok: true, id: dup.id };
  }

  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return { ok: false, error: "Prenez la photo pour continuer." };
  let photoUrl: string;
  let voiceUrl: string | null = null;
  try {
    photoUrl = await savePhoto(photo);
    const voice = form.get("voice");
    if (voice instanceof File && voice.size > 0) voiceUrl = await saveAudio(voice);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const mediator = roleOf(s) === "mediateur";
  let note = "Signalement reçu.";
  if (mediator) {
    const phone = pour ? normalizePhone(pour) : null;
    note = `Signalé au guichet par un médiateur pour un habitant${phone ? ` (WhatsApp ${phone})` : ""}.`;
  }
  const c = CATEGORIES[category];
  const road = address?.split(",")[0]?.trim();
  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(incident)
      .values({
        ...(clientId ? { id: clientId } : {}),
        category,
        title: road ? `${c.label}, ${road.charAt(0).toLowerCase() + road.slice(1)}` : c.label,
        description: precision ?? null,
        precision: precision ?? null,
        address: address ?? null,
        photoUrl,
        voiceUrl,
        lat,
        lng,
        quartier: nearestQuartier(lat, lng),
        service: c.service,
        reporterId: mediator ? null : s.user.id,
        mediateurId: mediator ? s.user.id : null,
      })
      .returning({ id: incident.id });
    await tx.insert(incidentEvent).values({ incidentId: row.id, actorId: s.user.id, status: "a_confirmer", note });
    return row.id;
  });

  revalidatePath("/", "layout");
  return { ok: true, id };
}

/**
 * "Je confirme" (+5 points, once per incident) or "Ce n'est plus là".
 * Three confirmations: the town hall sends an agent. Three "gone", more than confirmations: withdrawn.
 */
export async function voteIncident(incidentId: string, value: "confirme" | "absent") {
  const s = await requireUser("/incidents");
  if (!z.uuid().safeParse(incidentId).success) return { error: "Incident introuvable." };

  const [inc] = await db.select({ reporterId: incident.reporterId, status: incident.status, title: incident.title }).from(incident).where(eq(incident.id, incidentId));
  if (!inc) return { error: "Incident introuvable." };
  if (inc.reporterId === s.user.id) return { error: "Vous avez déclaré cet incident : ce sont vos voisins qui le confirment." };
  if (inc.status === "traite" || inc.status === "rejete") return { error: "Cet incident est clos." };

  const r = await db.transaction(async (tx) => {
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
    const withdraw = inc.status === "a_confirmer" && c.non >= CONFIRMATIONS_NEEDED && c.non > c.oui;
    await tx
      .update(incident)
      .set({ confirmations: c.oui, absences: c.non, updatedAt: new Date(), ...(promote ? { status: "confirme" as const } : withdraw ? { status: "rejete" as const } : {}) })
      .where(eq(incident.id, incidentId));
    if (promote) {
      await tx.insert(incidentEvent).values({ incidentId, status: "confirme", note: `Confirmé par ${c.oui} voisins. La mairie envoie un agent vérifier.` });
      await notifyIncident(tx, incidentId, `${c.oui} voisins ont confirmé « ${inc.title} ». La mairie envoie un agent vérifier.`);
    }
    if (withdraw) await tx.insert(incidentEvent).values({ incidentId, status: "rejete", note: "Retiré : plusieurs voisins disent que ce n’est plus là." });
    const points = value === "confirme" ? await award(tx, s.user.id, POINTS.confirmation, "confirmation", incidentId, "Confirmation utile", inc.title) : false;
    return { count: c.oui, promoted: promote, points };
  });

  revalidatePath("/", "layout");
  return { ok: true as const, ...r };
}
