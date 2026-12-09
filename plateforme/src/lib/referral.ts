import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";

const { user } = schema;

/** The resident's invitation code ("Remblais-482"), created the first time it is shown. */
export async function ensureReferralCode(userId: string, quartier: string | null): Promise<string> {
  const [u] = await db.select({ code: user.referralCode }).from(user).where(eq(user.id, userId));
  if (u?.code) return u.code;
  const base = (quartier ?? "Koumassi").replace(/\s+/g, "-");
  for (let i = 0; i < 10; i++) {
    const code = `${base}-${String(Math.floor(100 + Math.random() * 900))}`;
    const r = await db.update(user).set({ referralCode: code }).where(and(eq(user.id, userId), isNull(user.referralCode))).returning({ id: user.id }).catch(() => []);
    if (r.length) return code;
  }
  return base;
}
