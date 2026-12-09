import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous } from "better-auth/plugins";
import { db, schema } from "@/db";

export const auth = betterAuth({
  appName: "Zéro Dohi",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
  }),
  telemetry: { enabled: false },
  // Staff (agents, mayor) sign in with email and password. Accounts are created by an admin, never by sign-up.
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 10 },
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "habitant", input: false },
      quartier: { type: "string", required: false, input: true },
      service: { type: "string", required: false, input: false },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 60, updateAge: 60 * 60 * 24 },
  rateLimit: {
    enabled: true,
    customRules: {
      "/sign-in/anonymous": { window: 60, max: 5 },
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  plugins: [
    // Residents get an account on their phone without a code: one tap, no SMS.
    // Kept when the same browser later signs in as staff (no deletion on link).
    anonymous({
      emailDomainName: "habitant.cestpasdohi.local",
      generateName: () => "Habitant",
      disableDeleteAnonymousUser: true,
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
