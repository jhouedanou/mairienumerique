import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { phoneNumber } from "better-auth/plugins";
import { db, schema } from "@/db";
import { sendSms } from "./sms";
import { isIvorianPhone } from "./phone";

export const auth = betterAuth({
  appName: "C’est pas dohi",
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
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 60, updateAge: 60 * 60 * 24 },
  rateLimit: {
    enabled: true,
    customRules: {
      "/phone-number/send-otp": { window: 60, max: 3 },
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  plugins: [
    // Residents sign in with their phone: a 6-digit code by SMS, an account on first login.
    phoneNumber({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 5,
      phoneNumberValidator: isIvorianPhone,
      sendOTP: async ({ phoneNumber: to, code }) => {
        await sendSms(to, `C’est pas dohi : votre code est ${code}. Il expire dans 5 minutes.`);
      },
      signUpOnVerification: {
        getTempEmail: (p) => `${p.replace(/\D/g, "")}@habitant.cestpasdohi.local`,
        getTempName: () => "Habitant",
      },
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
