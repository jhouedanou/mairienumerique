import "server-only";
import { and, desc, eq, gte, sql, sum } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Tx } from "./notify";

const { pointsLedger, user } = schema;
type Db = Tx | typeof db;

/** The prototype's rules ("+20 points quand la mairie valide", "+5 points par confirmation utile"…). */
export const POINTS = { signalement: 20, confirmation: 5, parrainage: 15 } as const;

/**
 * Credits (or debits) points once per (user, reason, ref): replaying an action never pays twice.
 * The resident's quartier is stored with the line, for "Quartiers du mois".
 */
export async function award(tx: Db, userId: string, delta: number, reason: string, refId: string, label: string, sub?: string) {
  const [u] = await tx.select({ quartier: user.quartier }).from(user).where(eq(user.id, userId));
  const rows = await tx
    .insert(pointsLedger)
    .values({ userId, delta, reason, refId, label, sub, quartier: u?.quartier ?? null })
    .onConflictDoNothing()
    .returning({ id: pointsLedger.id });
  return rows.length > 0;
}

export async function balance(userId: string, tx: Db = db): Promise<number> {
  const [r] = await tx.select({ n: sum(pointsLedger.delta) }).from(pointsLedger).where(eq(pointsLedger.userId, userId));
  return Number(r?.n ?? 0);
}

export async function ledger(userId: string, limit = 20) {
  return db.select().from(pointsLedger).where(eq(pointsLedger.userId, userId)).orderBy(desc(pointsLedger.createdAt)).limit(limit);
}

/** Points earned this month by the residents of each quartier (spending does not count). */
export async function quartierBoard(from: Date) {
  return db
    .select({ quartier: pointsLedger.quartier, points: sql<number>`sum(${pointsLedger.delta})::int` })
    .from(pointsLedger)
    .where(and(gte(pointsLedger.createdAt, from), sql`${pointsLedger.delta} > 0`, sql`${pointsLedger.quartier} is not null`))
    .groupBy(pointsLedger.quartier)
    .orderBy(desc(sql`sum(${pointsLedger.delta})`));
}

export function monthStart(d = new Date()): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}
