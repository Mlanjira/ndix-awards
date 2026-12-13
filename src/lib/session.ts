import { AppwriteException, OAuthProvider } from "appwrite";

import { account } from "@/lib/appwrite";

// Facebook sign-in, step by step:
//   1. startFacebookLogin() sends the browser to Facebook (through Appwrite).
//   2. Facebook sends it back to Appwrite, which sends it on to /auth/callback
//      with a one-time `userId` and `secret` in the URL.
//   3. The callback page calls signInWithToken() to trade them for a session.
//
// We use the token flow (createOAuth2Token) instead of createOAuth2Session on
// purpose: the session cookie of a hosted Appwrite project belongs to another
// domain, and browsers increasingly block those third-party cookies. Trading
// the token from our own page keeps the session working in every browser.

const STATE_KEY = "ndirande-oauth-state";

/** The sign-in that came back wasn't one this browser started. */
export class SignInStateError extends Error {
  constructor() {
    super("This sign-in was not started in this browser.");
    this.name = "SignInStateError";
  }
}

function randomState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Sends the browser to Facebook. Leaves the page; nothing runs after it. */
export function startFacebookLogin(): void {
  // A random value we keep here and expect back unchanged. It stops someone
  // from sending a visitor a ready-made callback link that signs them in to
  // the sender's account.
  const state = randomState();
  try {
    window.sessionStorage.setItem(STATE_KEY, state);
  } catch {
    throw new Error("Your browser is blocking site storage, so sign-in can't start.");
  }
  const origin = window.location.origin;
  account.createOAuth2Token({
    provider: OAuthProvider.Facebook,
    success: `${origin}/auth/callback`,
    failure: `${origin}/auth/failed`,
    state,
  });
}

/** Checks the `state` that came back against the one we stored. Single use. */
export function consumeOAuthState(received: string | undefined): boolean {
  let expected: string | null = null;
  try {
    expected = window.sessionStorage.getItem(STATE_KEY);
    window.sessionStorage.removeItem(STATE_KEY);
  } catch {
    return false;
  }
  return Boolean(expected) && expected === received;
}

/**
 * Trades the one-time userId + secret for a real session.
 *
 * Appwrite refuses to create a session while the browser already has one
 * (401 `user_session_already_exists`), so drop the old one and try once more.
 */
export async function signInWithToken(userId: string, secret: string) {
  try {
    return await account.createSession({ userId, secret });
  } catch (err) {
    if (err instanceof AppwriteException && err.type === "user_session_already_exists") {
      try {
        await account.deleteSession({ sessionId: "current" });
      } catch {
        // Already gone — the retry below will tell us if anything is still wrong.
      }
      return account.createSession({ userId, secret });
    }
    throw err;
  }
}

/** Ends the current session. Never throws — "already signed out" is fine. */
export async function signOut() {
  try {
    await account.deleteSession({ sessionId: "current" });
  } catch {
    // No active session (expired, or deleted elsewhere) — nothing to undo.
  }
}
