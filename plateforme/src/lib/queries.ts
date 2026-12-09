import "server-only";
import { and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Status } from "./incidents";
import type { Verdict } from "./alertes";

const { incident, incidentVote, incidentEvent, user, alerte, alerteUpdate, audio, rumeur, rumeurPreuve, rumeurDemande } = schema;
const { source, sourceFollow, notification, event, eventReminder, reward, redemption, infoUtile, pointsLedger } = schema;

export type MapIncident = { id: string; title: string; category: string; status: Status; lat: number; lng: number };

export function toMap(rows: { id: string; title: string; category: string; status: Status; lat: number; lng: number }[]): MapIncident[] {
  return rows.map(({ id, title, category, status, lat, lng }) => ({ id, title, category, status, lat, lng }));
}

/* ------------------------------------------------------------ the resident */

export async function getResident(userId: string) {
  const [u] = await db
    .select({ id: user.id, prenom: user.prenom, quartier: user.quartier, langue: user.langue, role: user.role, referralCode: user.referralCode, phoneNumber: user.phoneNumber })
    .from(user)
    .where(eq(user.id, userId));
  return u ?? null;
}

/* ------------------------------------------------------------ incidents */

/** Incidents for the public map, newest first. Classified ones are hidden. */
export async function listIncidents(opts: { status?: Status[]; limit?: number } = {}) {
  return db
    .select()
    .from(incident)
    .where(opts.status?.length ? inArray(incident.status, opts.status) : ne(incident.status, "rejete"))
    .orderBy(desc(incident.createdAt))
    .limit(opts.limit ?? 200);
}

export async function countIncidents(status: Status[]) {
  const [r] = await db.select({ n: count() }).from(incident).where(inArray(incident.status, status));
  return r?.n ?? 0;
}

export async function getIncident(id: string) {
  const [row] = await db.select().from(incident).where(eq(incident.id, id));
  return row ?? null;
}

export async function incidentHistory(id: string, withInternal: boolean) {
  return db
    .select({
      id: incidentEvent.id,
      status: incidentEvent.status,
      note: incidentEvent.note,
      interne: incidentEvent.interne,
      createdAt: incidentEvent.createdAt,
      actorName: user.name,
      actorRole: user.role,
    })
    .from(incidentEvent)
    .leftJoin(user, eq(user.id, incidentEvent.actorId))
    .where(withInternal ? eq(incidentEvent.incidentId, id) : and(eq(incidentEvent.incidentId, id), eq(incidentEvent.interne, false)))
    .orderBy(asc(incidentEvent.createdAt));
}

/** The resident's votes on a set of incidents (to hide the buttons once voted). */
export async function myVotes(userId: string, ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const rows = await db
    .select({ id: incidentVote.incidentId, value: incidentVote.value })
    .from(incidentVote)
    .where(and(eq(incidentVote.userId, userId), inArray(incidentVote.incidentId, ids)));
  return new Map(rows.map((r) => [r.id, r.value]));
}

export async function myIncidents(userId: string) {
  return db
    .select()
    .from(incident)
    .where(or(eq(incident.reporterId, userId), eq(incident.mediateurId, userId)))
    .orderBy(desc(incident.createdAt));
}

/* ------------------------------------------------------------ alerts */

/** Messages in force for a resident: all-commune ones and those of their quartier. */
export async function activeAlertes(quartier?: string | null) {
  const forQuartier = quartier ? or(sql`cardinality(${alerte.quartiers}) = 0`, sql`${quartier} = any(${alerte.quartiers})`) : undefined;
  return db
    .select()
    .from(alerte)
    .where(and(isNull(alerte.closedAt), eq(alerte.kind, "alerte"), forQuartier))
    .orderBy(desc(alerte.createdAt))
    .limit(5);
}

export async function listAlertes(limit = 100) {
  return db.select().from(alerte).orderBy(desc(alerte.createdAt)).limit(limit);
}

export async function getAlerte(id: string) {
  const [row] = await db.select().from(alerte).where(eq(alerte.id, id));
  return row ?? null;
}

export async function alerteUpdates(id: string) {
  return db.select().from(alerteUpdate).where(eq(alerteUpdate.alerteId, id)).orderBy(desc(alerteUpdate.createdAt));
}

export async function audiosFor(ownerType: "alerte" | "rumeur", ownerId: string) {
  return db
    .select()
    .from(audio)
    .where(and(eq(audio.ownerType, ownerType), eq(audio.ownerId, ownerId)))
    .orderBy(asc(audio.createdAt));
}

/* ------------------------------------------------------------ Vrai ou dohi */

/** Rumours shown to residents (verdicts and those being checked). Classified ones are hidden. */
export async function listRumeurs(status?: Verdict[]) {
  return db
    .select()
    .from(rumeur)
    .where(status?.length ? inArray(rumeur.status, status) : ne(rumeur.status, "rejete"))
    .orderBy(desc(sql`coalesce(${rumeur.answeredAt}, ${rumeur.createdAt})`))
    .limit(200);
}

export async function countAnswered() {
  const [r] = await db.select({ n: count() }).from(rumeur).where(inArray(rumeur.status, ["vrai", "dohi"]));
  return r?.n ?? 0;
}

export async function getRumeur(id: string) {
  const [row] = await db.select().from(rumeur).where(eq(rumeur.id, id));
  return row ?? null;
}

export async function rumeurProofs(id: string) {
  return db.select().from(rumeurPreuve).where(eq(rumeurPreuve.rumeurId, id)).orderBy(asc(rumeurPreuve.createdAt));
}

export async function firstProof(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const rows = await db
    .selectDistinctOn([rumeurPreuve.rumeurId], { id: rumeurPreuve.rumeurId, label: rumeurPreuve.label })
    .from(rumeurPreuve)
    .where(inArray(rumeurPreuve.rumeurId, ids))
    .orderBy(rumeurPreuve.rumeurId, asc(rumeurPreuve.createdAt));
  return new Map(rows.map((r) => [r.id, r.label]));
}

export async function hasAsked(rumeurId: string, userId: string) {
  const [r] = await db
    .select({ u: rumeurDemande.userId })
    .from(rumeurDemande)
    .where(and(eq(rumeurDemande.rumeurId, rumeurId), eq(rumeurDemande.userId, userId)));
  return !!r;
}

/* ------------------------------------------------------------ sources and inbox */

/** Sources the resident follows (default ones included), with their unread counts. */
export async function mySources(userId: string | null) {
  const follows = userId
    ? await db.select({ id: sourceFollow.sourceId }).from(sourceFollow).where(eq(sourceFollow.userId, userId))
    : [];
  const followed = new Set(follows.map((f) => f.id));
  const all = await db.select().from(source).orderBy(asc(source.position));
  const unread = userId
    ? await db
        .select({ id: notification.sourceId, n: count() })
        .from(notification)
        .where(and(eq(notification.userId, userId), isNull(notification.readAt)))
        .groupBy(notification.sourceId)
    : [];
  const n = new Map(unread.map((u) => [u.id, u.n]));
  return all.map((s) => ({ ...s, followed: s.byDefault || followed.has(s.id), unread: n.get(s.id) ?? 0 }));
}

export async function getSource(slug: string) {
  const [s] = await db.select().from(source).where(eq(source.slug, slug));
  return s ?? null;
}

/* ------------------------------------------------------------ agenda */

export async function upcomingEvents(from = new Date()) {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  return db.select().from(event).where(gte(event.startsAt, start)).orderBy(asc(event.startsAt)).limit(100);
}

export async function myReminders(userId: string) {
  const rows = await db.select({ id: eventReminder.eventId }).from(eventReminder).where(eq(eventReminder.userId, userId));
  return new Set(rows.map((r) => r.id));
}

/* ------------------------------------------------------------ rewards */

export async function listRewards() {
  return db.select().from(reward).where(eq(reward.active, true)).orderBy(asc(reward.position));
}

export async function myRedemptions(userId: string) {
  return db
    .select({ id: redemption.id, rewardId: redemption.rewardId, code: redemption.code, expiresAt: redemption.expiresAt, usedAt: redemption.usedAt, title: reward.title, createdAt: redemption.createdAt })
    .from(redemption)
    .innerJoin(reward, eq(reward.id, redemption.rewardId))
    .where(eq(redemption.userId, userId))
    .orderBy(desc(redemption.createdAt));
}

/* ------------------------------------------------------------ home */

export async function infosUtiles() {
  return db.select().from(infoUtile).orderBy(asc(infoUtile.position));
}

/** For "Mes signalements": the latest public note of each report, and the points it earned the resident. */
export async function reportExtras(userId: string, ids: string[]) {
  if (!ids.length) return { notes: new Map<string, string>(), points: new Map<string, number>() };
  const [notes, pts] = await Promise.all([
    db
      .selectDistinctOn([incidentEvent.incidentId], { id: incidentEvent.incidentId, note: incidentEvent.note })
      .from(incidentEvent)
      .where(and(inArray(incidentEvent.incidentId, ids), eq(incidentEvent.interne, false), isNotNull(incidentEvent.note)))
      .orderBy(incidentEvent.incidentId, desc(incidentEvent.createdAt)),
    db
      .select({ ref: pointsLedger.refId, n: sql<number>`sum(${pointsLedger.delta})::int` })
      .from(pointsLedger)
      .where(and(eq(pointsLedger.userId, userId), eq(pointsLedger.reason, "signalement"), inArray(pointsLedger.refId, ids)))
      .groupBy(pointsLedger.refId),
  ]);
  return { notes: new Map(notes.map((r) => [r.id, r.note ?? ""])), points: new Map(pts.map((r) => [r.ref, r.n])) };
}
