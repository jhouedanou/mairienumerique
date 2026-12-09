import { authClient } from "./auth-client";

/** Creates the resident's account on this phone (no code), then goes on. */
export async function startSession(): Promise<string | null> {
  const { error } = await authClient.signIn.anonymous();
  if (!error) return null;
  return error.status === 429 ? "Trop d’essais. Réessayez dans une minute." : "Impossible de continuer. Vérifiez la connexion, puis réessayez.";
}
