import { AppwriteException } from "appwrite";

import { account } from "@/lib/appwrite";

// Facebook sign-in, step by step (the server half lives in
// src/lib/server/facebook.server.ts and the two /auth/facebook routes):
//   1. startFacebookLogin() sends the browser to /auth/facebook, which hands it
//      on to Facebook.
//   2. Facebook sends it back to /auth/facebook/callback on our server, which
//      finds or creates the account and redirects to /auth/callback with a
//      one-time `userId` and `secret` in the URL.
//   3. The callback page calls signInWithToken() to trade them for a session.
//
// The token is traded for a session from our own page, not by Appwrite's
// cookie, so it keeps working in browsers that block third-party cookies.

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
  // A random value we keep here and expect back unchanged at the very end. It
  // stops someone from sending a visitor a ready-made callback link that signs
  // them in to the sender's account. (The server separately checks the leg to
  // Facebook and back with its own cookie.)
  const state = randomState();
  try {
    window.sessionStorage.setItem(STATE_KEY, state);
  } catch {
    throw new Error("Your browser is blocking site storage, so sign-in can't start.");
  }
  window.location.assign(`/auth/facebook?c=${state}`);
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
