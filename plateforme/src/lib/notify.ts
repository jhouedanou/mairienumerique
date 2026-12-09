import "server-only";
import { and, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";

const { notification, incident, incidentVote, user, source, sourceFollow } = schema;
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Db = Tx | typeof db;

/* Every notification comes from a source ("Mes sources"). The town hall is the source "mairie". */
export async function sourceId(tx: Db, slug = "mairie"): Promise<string | null> {
  const [s] = await tx.select({ id: source.id }).from(source).where(eq(source.slug, slug));
  return s?.id ?? null;
}

/** Notifies the person who declared the incident and, if asked, the neighbours who confirmed it. */
export async function notifyIncident(tx: Db, incidentId: string, text: string, opts: { confirmers?: boolean; exclude?: string } = {}) {
  const [inc] = await tx.select({ reporterId: incident.reporterId }).from(incident).where(eq(incident.id, incidentId));
  const ids = new Set<string>();
  if (inc?.reporterId) ids.add(inc.reporterId);
  if (opts.confirmers) {
    const voters = await tx
      .select({ userId: incidentVote.userId })
      .from(incidentVote)
      .where(and(eq(incidentVote.incidentId, incidentId), eq(incidentVote.value, "confirme")));
    voters.forEach((v) => ids.add(v.userId));
  }
  if (opts.exclude) ids.delete(opts.exclude);
  const sid = await sourceId(tx);
  if (ids.size) await tx.insert(notification).values([...ids].map((userId) => ({ userId, incidentId, sourceId: sid, text, href: `/mes-signalements#${incidentId}` })));
}

/** Notifies given people (for a rumour: whoever asked). */
export async function notifyUsers(tx: Db, userIds: string[], text: string, href: string, slug = "mairie") {
  const ids = [...new Set(userIds)];
  const sid = await sourceId(tx, slug);
  if (ids.length) await tx.insert(notification).values(ids.map((userId) => ({ userId, text, href, sourceId: sid })));
}

/**
 * Notifies residents (an alert, an information): all of them, or those of the given quartiers.
 * Residents with no quartier yet get every message, so nobody misses an alert.
 * One INSERT ... SELECT whatever the number of residents.
 */
export async function notifyResidents(tx: Db, text: string, href: string, quartiers: string[] = [], slug = "mairie") {
  const sid = await sourceId(tx, slug);
  const who = quartiers.length ? and(eq(user.role, "habitant"), or(isNull(user.quartier), inArray(user.quartier, quartiers))) : eq(user.role, "habitant");
  await tx.insert(notification).select(
    tx
      .select({
        id: sql`gen_random_uuid()`.as("id"),
        userId: user.id,
        sourceId: sql`${sid}::uuid`.as("source_id"),
        incidentId: sql`null`.as("incident_id"),
        href: sql`${href}`.as("href"),
        text: sql`${text}`.as("text"),
        readAt: sql`null`.as("read_at"),
        createdAt: sql`now()`.as("created_at"),
      })
      .from(user)
      .where(who),
  );
}

/** Notifies the followers of a source (a school, the health centre) — and everyone for a default source. */
export async function notifyFollowers(tx: Db, slug: string, text: string, href: string) {
  const [s] = await tx.select().from(source).where(eq(source.slug, slug));
  if (!s) return;
  if (s.byDefault) return notifyResidents(tx, text, href, [], slug);
  const f = await tx.select({ userId: sourceFollow.userId }).from(sourceFollow).where(eq(sourceFollow.sourceId, s.id));
  await notifyUsers(tx, f.map((x) => x.userId), text, href, slug);
}

/** Notifies staff accounts (the mayor's follow-ups go to a service's agents). */
export async function notifyStaff(tx: Db, where: { service?: string; roles?: string[] }, text: string, href: string) {
  const cond = [inArray(user.role, where.roles ?? ["agent", "admin"])];
  if (where.service) cond.push(eq(user.service, where.service));
  const staff = await tx.select({ id: user.id }).from(user).where(and(...cond));
  if (staff.length) await tx.insert(notification).values(staff.map((s) => ({ userId: s.id, text, href })));
}

export async function unreadCount(userId: string) {
  const [r] = await db.select({ n: count() }).from(notification).where(and(eq(notification.userId, userId), isNull(notification.readAt)));
  return r?.n ?? 0;
}

export async function listNotifications(userId: string, sid?: string) {
  return db
    .select({
      id: notification.id,
      text: notification.text,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
      incidentId: notification.incidentId,
      href: notification.href,
      sourceId: notification.sourceId,
    })
    .from(notification)
    .where(sid ? and(eq(notification.userId, userId), eq(notification.sourceId, sid)) : eq(notification.userId, userId))
    .orderBy(desc(notification.createdAt))
    .limit(100);
}

export async function markRead(userId: string, sid?: string) {
  await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(eq(notification.userId, userId), isNull(notification.readAt), ...(sid ? [eq(notification.sourceId, sid)] : [])));
}
