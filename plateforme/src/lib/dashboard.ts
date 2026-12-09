import "server-only";
import { and, desc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { CATEGORIES, lateDays, OPEN, SERVICES, type Category, type Service } from "./incidents";

const { incident, rumeur, alerte, relance } = schema;
const DAY = 86_400_000;

/** Monday 00:00 (Abidjan is UTC+0) of the ISO week holding d. */
export function weekStart(d = new Date()): Date {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t;
}
export function isoWeek(d = new Date()): number {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
}

const PANNES: Category[] = ["lampadaire", "caniveau", "route", "autre"];
const isOpen = inArray(incident.status, OPEN);

export type Priority = {
  key: string;
  icon: string;
  title: string;
  why: string;
  late: string;
  service?: Service;
  lateCount?: number;
  rumeurId?: string;
  sentAt?: Date | null;
};

/** "À régler en priorité": late reports grouped by service, the most late first; then the most asked rumour. */
export async function priorities(): Promise<Priority[]> {
  const now = Date.now();
  const [rows, waiting, sent] = await Promise.all([
    db.select({ id: incident.id, category: incident.category, title: incident.title, address: incident.address, quartier: incident.quartier, createdAt: incident.createdAt }).from(incident).where(isOpen),
    db.select().from(rumeur).where(eq(rumeur.status, "a_verifier")).orderBy(desc(rumeur.demandes)).limit(1),
    db.select({ service: relance.service, createdAt: relance.createdAt }).from(relance).where(gte(relance.dueAt, new Date())),
  ]);
  const by = new Map<Service, { n: number; max: number; oldest: (typeof rows)[number] }>();
  for (const r of rows) {
    const late = lateDays(r.category, r.createdAt, now);
    if (late <= 0) continue;
    const svc = CATEGORIES[r.category].service as Service;
    const g = by.get(svc);
    if (!g) by.set(svc, { n: 1, max: late, oldest: r });
    else {
      g.n++;
      if (late > g.max) Object.assign(g, { max: late, oldest: r });
    }
  }
  const out: Priority[] = [...by.entries()]
    .sort((a, b) => b[1].max - a[1].max)
    .map(([svc, g]) => {
      const c = CATEGORIES[g.oldest.category];
      const age = Math.floor((now - g.oldest.createdAt.getTime()) / DAY);
      const where = (g.oldest.address ?? g.oldest.title).split(",")[0];
      const sla = SERVICES[svc].slaDays;
      return {
        key: svc,
        icon: c.icon,
        title: SERVICES[svc].label,
        why:
          g.n > 1
            ? `${g.n} signalements ouverts depuis plus de ${sla} jour${sla > 1 ? "s" : ""}. Le plus ancien, ${where} : ${age} jours.`
            : `${c.label}, ${where}${g.oldest.quartier ? ` (${g.oldest.quartier})` : ""} : ouvert depuis ${age} jours.`,
        late: `${g.max} j de retard`,
        service: svc,
        lateCount: g.n,
        sentAt: sent.find((s) => s.service === svc)?.createdAt ?? null,
      };
    });
  const r = waiting[0];
  if (r) {
    const h = Math.max(1, Math.round((now - r.createdAt.getTime()) / 3_600_000));
    out.push({
      key: r.id,
      icon: "i-shield",
      title: `Rumeur${r.quartier ? ` à ${r.quartier}` : ""}`,
      why: `« ${r.question.replace(/[.\s]+$/, "")} ». ${r.demandes} habitant${r.demandes > 1 ? "s attendent" : " attend"} la réponse de la mairie.`,
      late: h < 48 ? `depuis ${h} h` : `depuis ${Math.round(h / 24)} j`,
      rumeurId: r.id,
    });
  }
  return out;
}

/** "Zones inondées en ce moment": flooded streets reported and not yet treated. */
export async function floods() {
  const rows = await db
    .select({ id: incident.id, title: incident.title, address: incident.address, quartier: incident.quartier, createdAt: incident.createdAt, updatedAt: incident.updatedAt })
    .from(incident)
    .where(and(isOpen, eq(incident.category, "rue_inondee")))
    .orderBy(incident.createdAt);
  const last = rows.reduce<Date | null>((m, r) => (!m || r.updatedAt > m ? r.updatedAt : m), null);
  return { rows, last };
}

type Kpi = { now: number; prev: number };

/** "Les chiffres de la semaine", each compared with last week. */
export async function weekFigures() {
  const ws = weekStart();
  const prevWs = new Date(ws.getTime() - 7 * DAY);
  // Open at a moment t: created before t and not treated or rejected before t.
  const openAt = (t: Date, cats: Category[]) =>
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(incident)
      .where(
        and(
          inArray(incident.category, cats),
          lt(incident.createdAt, t),
          or(isNull(incident.treatedAt), gte(incident.treatedAt, t)),
          sql`${incident.status} <> 'rejete' or ${incident.updatedAt} >= ${t}`,
        ),
      )
      .then((r) => r[0]?.n ?? 0);
  const pickup = (from: Date, to: Date) =>
    db
      .select({ d: sql<number | null>`avg(extract(epoch from (${incident.treatedAt} - ${incident.createdAt})) / 86400)::float` })
      .from(incident)
      .where(and(eq(incident.category, "ordures"), gte(incident.treatedAt, from), lt(incident.treatedAt, to)))
      .then((r) => r[0]?.d ?? null);
  const now = new Date();
  const [ordNow, ordPrev, panNow, panPrev, pickNow, pickPrev, rum] = await Promise.all([
    openAt(now, ["ordures"]),
    openAt(ws, ["ordures"]),
    openAt(now, PANNES),
    openAt(ws, PANNES),
    pickup(ws, now),
    pickup(prevWs, ws),
    db
      .select({
        total: sql<number>`count(*)::int`,
        answered: sql<number>`count(${rumeur.answeredAt})::int`,
        hours: sql<number | null>`avg(extract(epoch from (${rumeur.answeredAt} - ${rumeur.createdAt})) / 3600)::float`,
      })
      .from(rumeur)
      .where(and(gte(rumeur.createdAt, ws), sql`${rumeur.status} <> 'rejete'`)),
  ]);
  return {
    week: isoWeek(now),
    prevWeek: isoWeek(prevWs),
    ordures: { now: ordNow, prev: ordPrev } as Kpi,
    pannes: { now: panNow, prev: panPrev } as Kpi,
    pickup: { now: pickNow, prev: pickPrev },
    rumeurs: rum[0] ?? { total: 0, answered: 0, hours: null },
  };
}

/** "Signalements reçus par quartier" this week. */
export async function byQuartier() {
  const rows = await db
    .select({
      q: incident.quartier,
      n: sql<number>`count(*)::int`,
      done: sql<number>`count(*) filter (where ${incident.status} = 'traite')::int`,
      open: sql<number>`count(*) filter (where ${incident.status} in ('a_confirmer','confirme','verifie','en_cours'))::int`,
    })
    .from(incident)
    .where(gte(incident.createdAt, weekStart()))
    .groupBy(incident.quartier)
    .orderBy(desc(sql`count(*)`));
  return rows.map((r) => ({ ...r, q: r.q ?? "Sans quartier" }));
}

export async function openOnMap() {
  return db
    .select({ id: incident.id, title: incident.title, category: incident.category, status: incident.status, lat: incident.lat, lng: incident.lng })
    .from(incident)
    .where(isOpen);
}

/** "Rumeurs du moment": waiting ones first (most asked), then the most seen answers of the last 30 days. */
export async function rumeursDuMoment() {
  const since = new Date(Date.now() - 30 * DAY);
  const [waiting, answered] = await Promise.all([
    db.select().from(rumeur).where(eq(rumeur.status, "a_verifier")).orderBy(desc(rumeur.demandes)).limit(2),
    db
      .select()
      .from(rumeur)
      .where(and(inArray(rumeur.status, ["vrai", "dohi"]), gte(rumeur.answeredAt, since)))
      .orderBy(desc(rumeur.vues))
      .limit(4),
  ]);
  return [...waiting, ...answered].slice(0, 4);
}

/** Active alerts, to say whether the flooded quartiers were already warned. */
export async function activeAlerts() {
  return db.select({ id: alerte.id, title: alerte.title }).from(alerte).where(and(isNull(alerte.closedAt), eq(alerte.kind, "alerte")));
}
