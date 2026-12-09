import {
  boolean,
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
  phoneNumber: text("phone_number").unique(),
  phoneNumberVerified: boolean("phone_number_verified"),
  // habitant | agent | maire | admin
  role: text("role").notNull().default("habitant"),
  quartier: text("quartier"),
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

/* ------------------------------------------------------------ Incidents (crowdsourced, Ushahidi-style)
   A resident declares, neighbours confirm, the town hall verifies and handles. */

export const incidentStatus = pgEnum("incident_status", [
  "a_confirmer", // declared, waiting for neighbours
  "confirme", // enough neighbours confirmed
  "verifie", // an agent checked on site
  "en_cours", // a service is handling it
  "traite", // done
  "rejete", // false, duplicate or gone
]);

export const incidentCategory = pgEnum("incident_category", [
  "ordures",
  "inondation",
  "eclairage",
  "voirie",
  "eau",
  "electricite",
  "securite",
  "autre",
]);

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
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    address: text("address"),
    status: incidentStatus("status").notNull().default("a_confirmer"),
    service: text("service"),
    confirmations: integer("confirmations").notNull().default(0),
    absences: integer("absences").notNull().default(0),
    reporterId: text("reporter_id").references(() => user.id, { onDelete: "set null" }),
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
    // Internal notes are for staff only.
    interne: boolean("interne").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("incident_event_incident_idx").on(t.incidentId)],
);
