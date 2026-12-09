import { auth } from "./auth";

/* Creates an agent, mayor or admin account with email and password.
   Public sign-up is off, so this goes through Better Auth's internal adapter. */
export async function createStaff(input: { name: string; email: string; password: string; role: "agent" | "maire" | "admin" | "mediateur"; service?: string }) {
  const ctx = await auth.$context;
  const existing = await ctx.internalAdapter.findUserByEmail(input.email);
  if (existing) throw new Error("Un compte existe déjà avec cette adresse.");
  const hash = await ctx.password.hash(input.password);
  const user = await ctx.internalAdapter.createUser({
    name: input.name,
    email: input.email,
    emailVerified: true,
    role: input.role,
    ...(input.service ? { service: input.service } : {}),
  }, { method: "admin" });
  await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: hash });
  return user;
}
