"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { KINDS, LANGS } from "@/lib/alertes";
import { CATEGORIES, inBounds } from "@/lib/incidents";
import { QUARTIER_NAMES } from "@/lib/koumassi";
import { notifyFollowers, notifyIncident, notifyResidents, notifyStaff, notifyUsers } from "@/lib/notify";
import { award, POINTS } from "@/lib/points";
import { requireStaff, type Role } from "@/lib/session";
import { saveAudio, savePhoto, saveProof } from "@/lib/storage";
import { siteUrl } from "@/lib/whatsapp";

const { alerte, alerteUpdate, audio, rumeur, rumeurDemande, rumeurPreuve, incident, incidentEvent, redemption, reward, event, infoUtile, relance } = schema;
const AGENTS: Role[] = ["agent", "maire", "admin"];

/* ------------------------------------------------------------ Publier un message */

const Message = z.object({
  kind: z.enum(["alerte", "info", "rumeur"]),
  title: z.string().trim().max(60),
  message: z.string().trim().max(160),
  all: z.boolean(),
  quartiers: z.array(z.enum(QUARTIER_NAMES as [string, ...string[]])),
  channels: z.array(z.enum(["app", "wa", "voc"])),
  rumeurId: z.uuid().optional(),
  verdict: z.enum(["vrai", "dohi"]).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  radius: z.number().int().min(30).max(2000).optional(),
  todoStop: z.string().trim().max(80).optional(),
  todoDetour: z.string().trim().max(80).optional(),
});

export type PublishResult =
  | { ok: true; id: string; href: string; wa: string | null; channels: string[]; reached: number }
  | { ok: false; errors: Partial<Record<"t" | "m" | "z" | "c" | "v" | "a", string>>; error?: string };

/** The exact texts of the mock-up's errors. */
const ERR = {
  t: "Écrivez un titre : c’est la première ligne que les habitants liront.",
  m: "Écrivez le message : où, jusqu’à quand, et quoi faire.",
  z: "Choisissez au moins un quartier, ou toute la commune.",
  c: "Choisissez au moins un canal.",
  v: "Choisissez le verdict : vrai ou dohi.",
  a: "Ajoutez au moins un enregistrement, ou coupez le canal Message vocal.",
};

/**
 * "Publier partout": one text, up to three channels.
 * - Application: a notification to the residents of the chosen quartiers, and the home screen.
 * - WhatsApp: the text ready to paste in the town hall's channel (wa.me); the agent confirms it is sent.
 * - Vocal: the recordings, each in the language the agent chose.
 * A rumour answer also stores the verdict and proofs, and tells everyone who asked.
 */
export async function publishMessage(form: FormData): Promise<PublishResult> {
  const { session } = await requireStaff(AGENTS);
  const num = (k: string) => (form.get(k) ? Number(form.get(k)) : undefined);
  const p = Message.safeParse({
    kind: form.get("kind"),
    title: form.get("title") ?? "",
    message: form.get("message") ?? "",
    all: form.get("all") === "1",
    quartiers: form.getAll("quartiers"),
    channels: form.getAll("channels"),
    rumeurId: form.get("rumeurId") || undefined,
    verdict: form.get("verdict") || undefined,
    lat: num("lat"),
    lng: num("lng"),
    radius: num("radius"),
    todoStop: form.get("todoStop") || undefined,
    todoDetour: form.get("todoDetour") || undefined,
  });
  if (!p.success) return { ok: false, errors: {}, error: "Formulaire invalide. Rechargez la page." };
  const d = p.data;

  // Voice tracks: audio_0, lang_0, sec_0, audio_1…
  const tracks: { file: File; lang: string; seconds: number | null }[] = [];
  for (let i = 0; i < 6; i++) {
    const f = form.get(`audio_${i}`);
    if (!(f instanceof File) || !f.size) continue;
    const lang = String(form.get(`lang_${i}`) ?? "").trim().toLowerCase();
    tracks.push({ file: f, lang: lang || "francais", seconds: Number(form.get(`sec_${i}`)) || null });
  }

  const errors: Partial<Record<keyof typeof ERR, string>> = {};
  if (!d.title) errors.t = ERR.t;
  if (!d.message) errors.m = ERR.m;
  if (!d.all && !d.quartiers.length) errors.z = ERR.z;
  if (!d.channels.length) errors.c = ERR.c;
  if (d.kind === "rumeur" && !d.verdict) errors.v = ERR.v;
  if (d.channels.includes("voc") && !tracks.length) errors.a = ERR.a;
  if (Object.keys(errors).length) return { ok: false, errors };
  if (d.lat != null && d.lng != null && !inBounds([d.lat, d.lng])) return { ok: false, errors: {}, error: "Le lieu choisi est hors de la commune." };
  if (d.kind === "rumeur" && !d.rumeurId) return { ok: false, errors: {}, error: "Choisissez la rumeur à laquelle vous répondez." };

  let urls: { lang: string; url: string; seconds: number | null }[] = [];
  const proofs: { label: string; subtitle: string | null; url: string; kind: string }[] = [];
  try {
    urls = await Promise.all(tracks.map(async (t) => ({ lang: t.lang, seconds: t.seconds, url: await saveAudio(t.file) })));
    for (let i = 0; i < 4; i++) {
      const f = form.get(`proof_${i}`);
      if (!(f instanceof File) || !f.size) continue;
      const label = String(form.get(`proofLabel_${i}`) ?? "").trim().slice(0, 140) || f.name;
      proofs.push({ label, subtitle: String(form.get(`proofSub_${i}`) ?? "").trim().slice(0, 140) || null, url: await saveProof(f), kind: f.type === "application/pdf" ? "document" : "image" });
    }
  } catch (e) {
    return { ok: false, errors: {}, error: (e as Error).message };
  }

  const quartiers = d.all ? [] : d.quartiers;
  const service = (session.user as { service?: string }).service ?? null;
  const k = KINDS[d.kind];

  const out = await db.transaction(async (tx) => {
    if (d.kind === "rumeur") {
      const [r] = await tx
        .update(rumeur)
        .set({ status: d.verdict!, answer: `${d.title}. ${d.message}`.replace(/\.\./g, "."), answeredBy: session.user.id, answeredByLabel: service === "communication" || !service ? "Service communication" : `Service ${service}`, answeredAt: new Date(), updatedAt: new Date() })
        .where(and(eq(rumeur.id, d.rumeurId!), eq(rumeur.status, "a_verifier")))
        .returning({ id: rumeur.id, question: rumeur.question });
      if (!r) return null;
      if (proofs.length) await tx.insert(rumeurPreuve).values(proofs.map((x) => ({ ...x, rumeurId: r.id })));
      if (urls.length) await tx.insert(audio).values(urls.map((u) => ({ ...u, ownerType: "rumeur" as const, ownerId: r.id })));
      const href = `/verifier/${r.id}`;
      const askers = await tx.select({ userId: rumeurDemande.userId }).from(rumeurDemande).where(eq(rumeurDemande.rumeurId, r.id));
      if (d.channels.includes("app")) {
        await notifyUsers(tx, askers.map((a) => a.userId), `La mairie a répondu : « ${r.question} » → ${d.verdict === "vrai" ? "VRAI" : "DOHI"}.`, href);
      }
      return { id: r.id, href, reached: askers.length };
    }
    const todo = [
      ...(d.todoStop ? [{ kind: "stop" as const, title: "Route fermée", text: d.todoStop }] : []),
      ...(d.todoDetour ? [{ kind: "detour" as const, title: "Déviation", text: d.todoDetour }] : []),
    ];
    const [a] = await tx
      .insert(alerte)
      .values({
        kind: d.kind,
        title: d.title,
        message: d.message,
        quartiers,
        lat: d.lat ?? null,
        lng: d.lng ?? null,
        radius: d.lat != null ? (d.radius ?? 150) : null,
        todo,
        service,
        channels: d.channels.map((c) => (c === "wa" ? "whatsapp" : c === "voc" ? "vocal" : c)),
        authorId: session.user.id,
      })
      .returning({ id: alerte.id });
    if (urls.length) await tx.insert(audio).values(urls.map((u) => ({ ...u, ownerType: "alerte" as const, ownerId: a.id })));
    const href = `/alertes/${a.id}`;
    let reached = 0;
    if (d.channels.includes("app")) {
      await notifyResidents(tx, `${k.prefix} : ${d.title}`, href, quartiers);
      const [c] = await tx.execute<{ n: number }>(
        quartiers.length
          ? sql`select count(*)::int as n from "user" where role = 'habitant' and (quartier is null or quartier = any(${quartiers}))`
          : sql`select count(*)::int as n from "user" where role = 'habitant'`,
      ).then((r) => r.rows);
      reached = c?.n ?? 0;
    }
    return { id: a.id, href, reached };
  });
  if (!out) return { ok: false, errors: {}, error: "Cette rumeur a déjà reçu une réponse." };

  const url = `${siteUrl()}${out.href}`;
  const voice = urls.length ? ` Écoutez le message vocal (${urls.map((u) => LANGS[u.lang] ?? u.lang).join(", ")}) : ${url}` : "";
  const wa = d.channels.includes("wa") ? `https://wa.me/?text=${encodeURIComponent(`*${k.prefix} : ${d.title}*\n${d.message}\nVérifié par la mairie. Zéro Dohi.\n${url}${voice}`)}` : null;

  revalidatePath("/", "layout");
  return { ok: true, id: out.id, href: out.href, wa, channels: d.channels, reached: out.reached };
}

/** The agent pasted the text in the WhatsApp channel: the preview turns green, the follow-up says so. */
export async function markWhatsappSent(alerteId: string) {
  await requireStaff(AGENTS);
  if (!z.uuid().safeParse(alerteId).success) return;
  await db.update(alerte).set({ whatsappSentAt: new Date() }).where(eq(alerte.id, alerteId));
  revalidatePath("/admin/alertes");
}

/** "Suivi de la mairie": an update on an alert, or the end of it. */
export async function updateAlerte(alerteId: string, text: string, close: boolean) {
  const { session } = await requireStaff(AGENTS);
  if (!z.uuid().safeParse(alerteId).success) return { error: "Alerte introuvable." };
  const t = text.trim().slice(0, 200);
  if (!t && !close) return { error: "Écrivez la mise à jour." };
  await db.transaction(async (tx) => {
    const [a] = await tx.select({ title: alerte.title, quartiers: alerte.quartiers }).from(alerte).where(eq(alerte.id, alerteId));
    if (!a) return;
    if (t) await tx.insert(alerteUpdate).values({ alerteId, text: t, authorId: session.user.id });
    await tx.update(alerte).set({ updatedAt: new Date(), ...(close ? { closedAt: new Date() } : {}) }).where(eq(alerte.id, alerteId));
    await notifyResidents(tx, close ? `Fin d’alerte : ${a.title}.${t ? " " + t : ""}` : `Mise à jour : ${a.title}. ${t}`, `/alertes/${alerteId}`, a.quartiers);
  });
  revalidatePath("/", "layout");
  return { ok: close ? "Alerte terminée. Les habitants sont prévenus." : "Mise à jour publiée." };
}

/** A question that is not for the town hall, or already answered elsewhere. Not shown to residents. */
export async function classRumeur(id: string) {
  const { session } = await requireStaff(AGENTS);
  if (!z.uuid().safeParse(id).success) return;
  await db.update(rumeur).set({ status: "rejete", answeredBy: session.user.id, answeredAt: new Date(), updatedAt: new Date() }).where(eq(rumeur.id, id));
  revalidatePath("/admin/rumeurs");
  revalidatePath("/verifier");
}

/* ------------------------------------------------------------ Signalements */

/** "Valider, +20 points": the problem is real; the resident earns 20 points and sees "en cours". */
export async function validateIncident(id: string) {
  const { session } = await requireStaff(AGENTS);
  if (!z.uuid().safeParse(id).success) return { error: "Signalement introuvable." };
  const r = await db.transaction(async (tx) => {
    const [inc] = await tx
      .update(incident)
      .set({ status: "en_cours", validatedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(incident.id, id), sql`${incident.status} in ('a_confirmer', 'confirme', 'verifie')`))
      .returning({ title: incident.title, reporterId: incident.reporterId, quartier: incident.quartier, category: incident.category });
    if (!inc) return null;
    const svc = CATEGORIES[inc.category].sub.toLowerCase().replace("service ", "");
    await tx.insert(incidentEvent).values({ incidentId: id, actorId: session.user.id, status: "en_cours", note: `Validé par le service ${svc}. Intervention en cours.` });
    if (inc.reporterId) await award(tx, inc.reporterId, POINTS.signalement, "signalement", id, "Signalement validé", inc.title.split(",")[0]);
    await notifyIncident(tx, id, `« ${inc.title} » : validé par la mairie. +${POINTS.signalement} points. Intervention en cours.`, { confirmers: true });
    return inc;
  });
  if (!r) return { error: "Déjà validé." };
  revalidatePath("/", "layout");
  return { ok: "Validé. L’habitant reçoit 20 points et voit « en cours »." };
}

/** "Marquer traité": with the photo after, so the resident sees before and after. */
export async function treatIncident(form: FormData) {
  const { session } = await requireStaff(AGENTS);
  const id = String(form.get("id") ?? "");
  if (!z.uuid().safeParse(id).success) return { error: "Signalement introuvable." };
  const photo = form.get("photo");
  if (!(photo instanceof File) || !photo.size) return { error: "Ajoutez la photo après l’intervention : l’habitant voit l’avant et l’après." };
  let url: string;
  try {
    url = await savePhoto(photo);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const note = String(form.get("note") ?? "").trim().slice(0, 300);
  await db.transaction(async (tx) => {
    const [inc] = await tx
      .update(incident)
      .set({ status: "traite", photoAfterUrl: url, treatedAt: new Date(), updatedAt: new Date() })
      .where(eq(incident.id, id))
      .returning({ title: incident.title, reporterId: incident.reporterId, validatedAt: incident.validatedAt });
    if (!inc) return;
    await tx.insert(incidentEvent).values({ incidentId: id, actorId: session.user.id, status: "traite", note: note || "Traité. Photo après jointe." });
    // Treated without going through "Valider": the reporter still earns the points.
    if (inc.reporterId && !inc.validatedAt) await award(tx, inc.reporterId, POINTS.signalement, "signalement", id, "Signalement validé", inc.title.split(",")[0]);
    await notifyIncident(tx, id, `« ${inc.title} » : traité. Voyez la photo avant et après.`, { confirmers: true });
  });
  revalidatePath("/", "layout");
  return { ok: "Traité. L’habitant est prévenu dans son application." };
}

/* ------------------------------------------------------------ Guichet */

/** At the counter: checks a reward code, then marks it used. */
export async function checkCode(raw: string, use: boolean) {
  const { session } = await requireStaff(AGENTS);
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z]{3,5}-[A-Z0-9]{4}$/.test(code)) return { error: "Code au format PRIO-7HK2." };
  const [r] = await db
    .select({ id: redemption.id, usedAt: redemption.usedAt, expiresAt: redemption.expiresAt, title: reward.title })
    .from(redemption)
    .innerJoin(reward, eq(reward.id, redemption.rewardId))
    .where(eq(redemption.code, code));
  if (!r) return { error: "Code inconnu." };
  if (r.usedAt) return { error: `Code déjà utilisé (${r.title}).` };
  if (r.expiresAt < new Date()) return { error: `Code expiré (${r.title}).` };
  if (!use) return { ok: `Code valable : ${r.title}.`, valid: true };
  await db.update(redemption).set({ usedAt: new Date(), usedBy: session.user.id }).where(and(eq(redemption.id, r.id), sql`${redemption.usedAt} is null`));
  return { ok: `C’est fait : ${r.title}. Le code ne servira plus.` };
}

/* ------------------------------------------------------------ Agenda, sources, infos utiles */

const NewEvent = z.object({
  title: z.string().trim().min(3).max(80),
  place: z.string().trim().min(3).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  tag: z.enum(["mairie", "culture", "sante", "sport"]),
  points: z.coerce.number().int().min(0).max(50),
});

export async function addEvent(_: unknown, form: FormData) {
  const { session } = await requireStaff(AGENTS);
  const p = NewEvent.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Vérifiez le titre, le lieu, la date et l’heure." };
  const startsAt = new Date(`${p.data.date}T${p.data.time}:00Z`); // Abidjan is UTC+0
  // Events with points get a code to give on site.
  const code = p.data.points ? Math.random().toString(36).slice(2, 8).toUpperCase() : null;
  await db.insert(event).values({ title: p.data.title, place: p.data.place, tag: p.data.tag, points: p.data.points, code, startsAt, authorId: session.user.id });
  revalidatePath("/agenda");
  revalidatePath("/admin/agenda");
  return { ok: code ? `Ajouté. Code à donner sur place : ${code}.` : "Ajouté à l’agenda." };
}

export async function deleteEvent(id: string) {
  await requireStaff(AGENTS);
  if (!z.uuid().safeParse(id).success) return;
  await db.delete(event).where(eq(event.id, id));
  revalidatePath("/agenda");
  revalidatePath("/admin/agenda");
}

/** A message from a source (school, health centre, market) to the residents who follow it. */
export async function postToSource(_: unknown, form: FormData) {
  await requireStaff(AGENTS);
  const slug = String(form.get("slug") ?? "");
  const text = String(form.get("text") ?? "").trim().slice(0, 200);
  if (text.length < 5) return { error: "Écrivez le message." };
  await db.transaction((tx) => notifyFollowers(tx, slug, text, `/sources/${slug}`));
  revalidatePath("/", "layout");
  return { ok: "Message envoyé aux habitants qui suivent cette source." };
}

export async function saveInfo(_: unknown, form: FormData) {
  await requireStaff(AGENTS);
  const id = String(form.get("id") ?? "");
  const title = String(form.get("title") ?? "").trim().slice(0, 60);
  const text = String(form.get("text") ?? "").trim().slice(0, 140);
  if (!title || !text) return { error: "Titre et texte, tous les deux." };
  if (z.uuid().safeParse(id).success) await db.update(infoUtile).set({ title, text, updatedAt: new Date() }).where(eq(infoUtile.id, id));
  else await db.insert(infoUtile).values({ title, text, icon: String(form.get("icon") ?? "i-alert"), position: 99 });
  revalidatePath("/");
  revalidatePath("/admin/sources");
  return { ok: "Enregistré. L’accueil des habitants est à jour." };
}

export async function deleteInfo(id: string) {
  await requireStaff(AGENTS);
  if (!z.uuid().safeParse(id).success) return;
  await db.delete(infoUtile).where(eq(infoUtile.id, id));
  revalidatePath("/");
  revalidatePath("/admin/sources");
}

/* ------------------------------------------------------------ Tableau du maire */

/** "Relancer le service": the service's agents are notified; an answer is expected within 48 h. */
export async function relancer(service: string, label: string, late: number) {
  const { session } = await requireStaff(["maire", "admin"]);
  if (!/^[a-z_]{2,30}$/.test(service)) return { error: "Service inconnu." };
  await db.transaction(async (tx) => {
    await tx.insert(relance).values({ service, label: label.slice(0, 120), byId: session.user.id, dueAt: new Date(Date.now() + 48 * 3_600_000) });
    await notifyStaff(tx, { service }, `Le maire relance votre service (${label}) : ${late} signalement${late > 1 ? "s" : ""} en retard. Réponse attendue sous 48 h.`, "/admin/signalements");
  });
  revalidatePath("/admin/maire");
  return { ok: "Relance envoyée. Réponse attendue sous 48 h." };
}
