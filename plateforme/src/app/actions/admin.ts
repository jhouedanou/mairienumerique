"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { STAFF_STATUSES, STATUSES } from "@/lib/incidents";
import { notifyIncident } from "@/lib/notify";
import { requireStaff } from "@/lib/session";
import { createStaff } from "@/lib/staff";

const { incident, incidentEvent } = schema;

export type FormState = { ok?: string; error?: string } | undefined;

const StatusChange = z.object({
  id: z.uuid(),
  status: z.enum(STAFF_STATUSES as [string, ...string[]]).optional(),
  service: z.string().trim().max(80).optional(),
  note: z.string().trim().max(1000).optional(),
  interne: z.literal("on").optional(),
});

/** An agent verifies, starts, closes or classifies an incident, with a note for the resident or internal. */
export async function updateIncident(_: FormState, form: FormData): Promise<FormState> {
  const { session } = await requireStaff();
  const p = StatusChange.safeParse({
    id: form.get("id"),
    status: form.get("status") || undefined,
    service: form.get("service") || undefined,
    note: form.get("note") || undefined,
    interne: form.get("interne") || undefined,
  });
  if (!p.success) return { error: "Formulaire invalide." };
  const { id, status, service, note, interne } = p.data;
  if (!status && !note && !service) return { error: "Choisissez un statut ou écrivez une note." };

  await db.transaction(async (tx) => {
    await tx
      .update(incident)
      .set({
        ...(status ? { status: status as (typeof STAFF_STATUSES)[number] } : {}),
        ...(service ? { service } : {}),
        updatedAt: new Date(),
      })
      .where(eq(incident.id, id));
    await tx.insert(incidentEvent).values({
      incidentId: id,
      actorId: session.user.id,
      status: (status as (typeof STAFF_STATUSES)[number]) ?? null,
      note: note ?? null,
      interne: interne === "on",
    });
    // Residents hear about it, unless it is an internal note.
    if (interne !== "on" && (status || note)) {
      const label = status ? STATUSES[status as (typeof STAFF_STATUSES)[number]].label : "Message de la mairie";
      const [inc] = await tx.select({ title: incident.title }).from(incident).where(eq(incident.id, id));
      await notifyIncident(tx, id, `${inc?.title ?? "Incident"} : ${label}.${note ? " " + note : ""}`, { confirmers: true });
    }
  });

  revalidatePath(`/admin/incidents/${id}`);
  revalidatePath("/admin");
  revalidatePath(`/incidents/${id}`);
  revalidatePath("/");
  return { ok: "Enregistré." };
}

const NewStaff = z.object({
  name: z.string().trim().min(2, { error: "Nom trop court." }).max(80),
  email: z.email({ error: "Adresse e-mail invalide." }).trim().toLowerCase(),
  password: z.string().min(10, { error: "Mot de passe : 10 caractères au moins." }).max(128),
  role: z.enum(["agent", "maire", "admin", "mediateur"]),
  service: z.string().trim().max(30).optional(),
});

/** Only an admin creates staff accounts. */
export async function addStaff(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff(["admin"]);
  const p = NewStaff.safeParse({ ...Object.fromEntries(form), service: form.get("service") || undefined });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Formulaire invalide." };
  try {
    await createStaff({ ...p.data, service: p.data.role === "agent" ? p.data.service : undefined });
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/admin/equipe");
  return { ok: `Compte créé pour ${p.data.name}. Transmettez-lui son mot de passe en main propre.` };
}
