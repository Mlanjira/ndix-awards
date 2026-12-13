import { clearJwtCache } from "@/lib/jwt";
import { signOut } from "@/lib/session";

/** Signs out on this device and returns to the login page. */
export async function logout(): Promise<void> {
  clearJwtCache();
  await signOut();
  // A full reload wipes everything cached for this person, and avoids the
  // signed-in guard racing us when it notices the session is gone.
  window.location.replace("/login");
}
