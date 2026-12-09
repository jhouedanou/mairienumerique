"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { LEVELS } from "@/lib/alertes";
import { notifyAllResidents } from "@/lib/notify";
import { requireStaff } from "@/lib/session";

const { alerte } = schema;

export type AlerteState = { error?: string; fields?: Record<string, string[] | undefined> } | undefined;

const NewAlerte = z.object({
  title: z.string().trim().min(4, { error: "Un titre court : ce que les habitants doivent savoir." }).max(100),
  message: z.string().trim().min(10, { error: "Le message est trop court." }).max(600),
  consigne: z.string().trim().max(200).optional(),
  zone: z.string().trim().max(80).optional(),
  level: z.enum(Object.keys(LEVELS) as [keyof typeof LEVELS, ...(keyof typeof LEVELS)[]]),
});

/** An agent publishes an alert: it shows in the app at once, and every resident gets a notification. */
export async function publishAlerte(_: AlerteState, form: FormData): Promise<AlerteState> {
  const { session } = await requireStaff();
  const p = NewAlerte.safeParse({
    title: form.get("title"),
    message: form.get("message"),
    consigne: form.get("consigne") || undefined,
    zone: form.get("zone") || undefined,
    level: form.get("level"),
  });
  if (!p.success) return { fields: z.flattenError(p.error).fieldErrors };

  const id = await db.transaction(async (tx) => {
    const [row] = await tx.insert(alerte).values({ ...p.data, authorId: session.user.id }).returning({ id: alerte.id });
    const where = p.data.zone ? ` (${p.data.zone})` : "";
    await notifyAllResidents(tx, `Alerte de la mairie${where} : ${p.data.title}`, `/alertes/${row.id}`);
    return row.id;
  });

  revalidatePath("/", "layout");
  redirect(`/admin/alertes/${id}?publiee=1`);
}

/** Ends an alert (the road is open again). It stays readable, marked as over. */
export async function closeAlerte(id: string) {
  await requireStaff();
  if (!z.uuid().safeParse(id).success) return;
  await db.update(alerte).set({ closedAt: new Date(), updatedAt: new Date() }).where(eq(alerte.id, id));
  revalidatePath("/", "layout");
}
