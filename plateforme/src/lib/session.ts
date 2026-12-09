import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export type Role = "habitant" | "agent" | "maire" | "admin";
export const STAFF: Role[] = ["agent", "maire", "admin"];

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export function roleOf(s: Awaited<ReturnType<typeof getSession>>): Role | null {
  return (s?.user as { role?: Role } | undefined)?.role ?? null;
}

/** For resident pages and actions: signed in, any role. */
export async function requireUser(next = "/") {
  const s = await getSession();
  if (!s) redirect(`/connexion?suite=${encodeURIComponent(next)}`);
  return s;
}

/** For the admin: signed in with one of the given roles. */
export async function requireStaff(roles: Role[] = STAFF) {
  const s = await getSession();
  if (!s) redirect("/admin/connexion");
  const role = roleOf(s);
  if (!role || !roles.includes(role)) redirect("/admin/connexion?refus=1");
  return { session: s, role };
}
