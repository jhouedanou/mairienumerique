import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export type Role = "habitant" | "mediateur" | "agent" | "maire" | "admin";
export const STAFF: Role[] = ["agent", "maire", "admin"];

// One lookup per request, however many components ask.
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export function roleOf(s: Awaited<ReturnType<typeof getSession>>): Role | null {
  return (s?.user as { role?: Role } | undefined)?.role ?? null;
}

/**
 * For resident pages and actions: signed in, any role.
 * Residents never sign up: the app opens their account on first visit (EnsureSession),
 * so without a session we send them back to the page, which opens it.
 */
export async function requireUser(next = "/") {
  const s = await getSession();
  if (!s) redirect(next.startsWith("/") ? next : "/");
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
