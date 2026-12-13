// One short-lived Appwrite JWT shared by every server-function call in the
// browser. Appwrite rate-limits JWT creation, and JWTs live 15 minutes, so a
// token is reused for 10.
import { account } from "@/lib/appwrite";

const REUSE_MS = 10 * 60 * 1000;
let cached: { jwt: string; at: number } | null = null;
// Calls that arrive while a token is being created share that one request.
let pending: Promise<string> | null = null;
let generation = 0;

export async function getJwt(force = false) {
  if (!force && cached && Date.now() - cached.at < REUSE_MS) return cached.jwt;
  if (!pending) {
    const mine = generation;
    pending = account
      .createJWT()
      .then(({ jwt }) => {
        if (mine === generation) cached = { jwt, at: Date.now() };
        return jwt;
      })
      .finally(() => {
        if (mine === generation) pending = null;
      });
  }
  return pending;
}

/** Forget the token (call on logout so the next account never reuses it). */
export function clearJwtCache() {
  cached = null;
  pending = null;
  generation += 1;
}
