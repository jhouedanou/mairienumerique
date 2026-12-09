import {
  boolean,
  jsonb,
  uniqueIndex,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------ Better Auth tables
   Shape expected by Better Auth (core + phone-number plugin + the `role` field). */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  // Residents' accounts are created on their phone without a code (Better Auth anonymous plugin).
  isAnonymous: boolean("is_anonymous").default(false),
  // Optional WhatsApp number given by the resident, so the town hall can write via wa.me. Never verified.
  phoneNumber: text("phone_number"),
  // habitant | mediateur | agent | maire | admin
  role: text("role").notNull().default("habitant"),
  // First name shown on the home screen ("Bonsoir Awa."). Optional.
  prenom: text("prenom"),
  // A quartier of the commune (src/lib/koumassi.ts). Asked once.
  quartier: text("quartier"),
  // Preferred language for voice messages: dioula | baoule | francais.
  langue: text("langue"),
  // Agents: their service (proprete, assainissement, eclairage, voirie, communication).
  service: text("service"),
  // Referral: "Remblais-482". Given to neighbours; 15 points when one joins.
  referralCode: text("referral_code").unique(),
  referredBy: text("referred_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------ Signalements and incidents
   A resident (or a mediator for them) reports with a photo; neighbours confirm;
   the service validates (+20 points), handles, and closes with a photo "after". */

export const incidentStatus = pgEnum("incident_status", [
  "a_confirmer", // received, waiting for neighbours or the service
  "confirme", // three neighbours confirmed
  "verifie", // validated by the service (+20 points to the reporter)
  "en_cours", // being handled
  "traite", // done, photo after
  "rejete", // false, duplicate or gone
]);

export const incidentCategory = pgEnum("incident_category", ["ordures", "caniveau", "lampadaire", "rue_inondee", "route", "autre"]);

export const voteValue = pgEnum("vote_value", ["confirme", "absent"]);

export const incident = pgTable(
  "incident",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    numero: serial("numero").notNull().unique(),
    category: incidentCategory("category").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    photoUrl: text("photo_url"),
    photoAfterUrl: text("photo_after_url"),
    // The resident's voice note ("Précision" by voice).
    voiceUrl: text("voice_url"),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    address: text("address"),
    precision: text("precision"),
    quartier: text("quartier"),
    status: incidentStatus("status").notNull().default("a_confirmer"),
    service: text("service"),
    confirmations: integer("confirmations").notNull().default(0),
    absences: integer("absences").notNull().default(0),
    reporterId: text("reporter_id").references(() => user.id, { onDelete: "set null" }),
    // Set when a mediator reported at the desk for a resident.
    mediateurId: text("mediateur_id").references(() => user.id, { onDelete: "set null" }),
    validatedAt: timestamp("validated_at"),
    treatedAt: timestamp("treated_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("incident_status_idx").on(t.status), index("incident_created_idx").on(t.createdAt)],
);

export const incidentVote = pgTable(
  "incident_vote",
  {
    incidentId: uuid("incident_id").notNull().references(() => incident.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    value: voteValue("value").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.incidentId, t.userId] })],
);

// The incident's history, shown to the resident and to the agents.
export const incidentEvent = pgTable(
  "incident_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    incidentId: uuid("incident_id").notNull().references(() => incident.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    status: incidentStatus("status"),
    note: text("note"),
    interne: boolean("interne").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("incident_event_incident_idx").on(t.incidentId)],
);

/* ------------------------------------------------------------ Sources and the inbox
   "Mes sources": the mairie, a school, the health centre, the market. Each notification comes
   from a source; the bell opens the sources with their unread counts. */

export const source = pgTable("source", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  sub: text("sub").notNull(), // "Alertes et informations"
  icon: text("icon").notNull(), // i-mairie | i-school | i-cross | i-market
  // Followed by every resident by default (the mairie).
  byDefault: boolean("by_default").notNull().default(false),
  position: integer("position").notNull().default(0),
});

export const sourceFollow = pgTable(
  "source_follow",
  {
    sourceId: uuid("source_id").notNull().references(() => source.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.sourceId, t.userId] })],
);

export const notification = pgTable(
  "notification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    sourceId: uuid("source_id").references(() => source.id, { onDelete: "set null" }),
    incidentId: uuid("incident_id").references(() => incident.id, { onDelete: "cascade" }),
    href: text("href"),
    text: text("text").notNull(),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("notification_user_idx").on(t.userId, t.readAt)],
);

/* ------------------------------------------------------------ Messages from the town hall
   The agent writes once (title 60, message 160), picks quartiers and channels:
   the app (notification), WhatsApp (wa.me, sent by the agent), voice (recorded tracks). */

export const alertKind = pgEnum("alert_kind", ["alerte", "info"]);

export type TodoItem = { kind: "stop" | "detour" | "info"; title: string; text: string };

export const alerte = pgTable(
  "alerte",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: alertKind("kind").notNull().default("alerte"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    // Quartiers concerned; empty means the whole commune.
    quartiers: text("quartiers").array().notNull().default([]),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    radius: integer("radius"),
    todo: jsonb("todo").$type<TodoItem[]>().notNull().default([]),
    service: text("service"),
    channels: text("channels").array().notNull().default(["app"]),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    whatsappSentAt: timestamp("whatsapp_sent_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    closedAt: timestamp("closed_at"),
  },
  (t) => [index("alerte_created_idx").on(t.createdAt)],
);

// "Suivi de la mairie": updates posted on an alert.
export const alerteUpdate = pgTable("alerte_update", {
  id: uuid("id").primaryKey().defaultRandom(),
  alerteId: uuid("alerte_id").notNull().references(() => alerte.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Voice messages recorded by an agent, one per language, several per alert or answer.
export const audioOwner = pgEnum("audio_owner", ["alerte", "rumeur"]);
export const audio = pgTable(
  "audio",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerType: audioOwner("owner_type").notNull(),
    ownerId: uuid("owner_id").notNull(),
    lang: text("lang").notNull(), // dioula | baoule | francais | ...
    url: text("url").notNull(),
    seconds: integer("seconds"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("audio_owner_idx").on(t.ownerType, t.ownerId)],
);

/* ------------------------------------------------------------ Vrai ou dohi */

export const rumeurStatus = pgEnum("rumeur_status", ["a_verifier", "vrai", "dohi", "rejete"]);

export const rumeur = pgTable(
  "rumeur",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    numero: serial("numero").notNull().unique(),
    question: text("question").notNull(),
    quartier: text("quartier"),
    status: rumeurStatus("status").notNull().default("a_verifier"),
    answer: text("answer"),
    // "Service communication", "Centre de santé"...
    answeredByLabel: text("answered_by_label"),
    askedBy: text("asked_by").references(() => user.id, { onDelete: "set null" }),
    answeredBy: text("answered_by").references(() => user.id, { onDelete: "set null" }),
    answeredAt: timestamp("answered_at"),
    demandes: integer("demandes").notNull().default(1),
    vues: integer("vues").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("rumeur_status_idx").on(t.status)],
);

export const rumeurDemande = pgTable(
  "rumeur_demande",
  {
    rumeurId: uuid("rumeur_id").notNull().references(() => rumeur.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.rumeurId, t.userId] })],
);

export const rumeurPreuve = pgTable("rumeur_preuve", {
  id: uuid("id").primaryKey().defaultRandom(),
  rumeurId: uuid("rumeur_id").notNull().references(() => rumeur.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  subtitle: text("subtitle"),
  url: text("url").notNull(),
  kind: text("kind").notNull().default("lien"), // document | image | lien
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------ Points, rewards, quartiers */

// Every point earned or spent. The balance is the sum. One gain per (user, reason, ref).
export const pointsLedger = pgTable(
  "points_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    delta: integer("delta").notNull(),
    reason: text("reason").notNull(), // signalement | confirmation | parrainage | evenement | echange
    label: text("label").notNull(), // "Signalement validé"
    sub: text("sub"), // "Dépôt sauvage, 26 nov."
    refId: text("ref_id").notNull(),
    quartier: text("quartier"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("points_once_idx").on(t.userId, t.reason, t.refId), index("points_user_idx").on(t.userId)],
);

export const reward = pgTable("reward", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  cost: integer("cost").notNull(),
  title: text("title").notNull(),
  sub: text("sub").notNull(),
  icon: text("icon").notNull(),
  tone: text("tone"), // blue | orange
  position: integer("position").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const redemption = pgTable("redemption", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  rewardId: uuid("reward_id").notNull().references(() => reward.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(), // PRIO-7HK2
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  usedBy: text("used_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------ Agenda */

export const eventTag = pgEnum("event_tag", ["mairie", "culture", "sante", "sport"]);

export const event = pgTable("event", {
  id: uuid("id").primaryKey().defaultRandom(),
  startsAt: timestamp("starts_at").notNull(),
  title: text("title").notNull(),
  place: text("place").notNull(), // "Place de la mairie, de 9 h à 18 h"
  tag: eventTag("tag").notNull(),
  points: integer("points").notNull().default(0),
  // Given on site: residents type it in to earn the event's points.
  code: text("code"),
  authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const eventReminder = pgTable(
  "event_reminder",
  {
    eventId: uuid("event_id").notNull().references(() => event.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    notifiedAt: timestamp("notified_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] })],
);

/* ------------------------------------------------------------ Infos utiles (home screen) */

export const infoUtile = pgTable("info_utile", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(), // "Pharmacie de garde"
  text: text("text").notNull(),
  icon: text("icon").notNull(), // i-cross | i-drop | i-truck
  tone: text("tone"), // green | blue
  position: integer("position").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ------------------------------------------------------------ The mayor's follow-ups */

export const relance = pgTable("relance", {
  id: uuid("id").primaryKey().defaultRandom(),
  service: text("service").notNull(),
  label: text("label").notNull(), // the priority row: "Éclairage public"
  byId: text("by_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  dueAt: timestamp("due_at").notNull(),
});
