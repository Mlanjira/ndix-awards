import { AppwriteException } from "appwrite";

import { SignInStateError } from "@/lib/session";

export type AuthErrorKind =
  "offline" | "rate-limit" | "state" | "expired" | "denied" | "server" | "unknown";

export type AuthErrorInfo = {
  kind: AuthErrorKind;
  title: string;
  message: string;
};

const NETWORK_MESSAGE =
  /failed to fetch|network|load failed|fetch failed|timed? ?out|econn|enotfound/i;

/**
 * Turns whatever the Appwrite SDK threw into something a voter can act on.
 * Raw SDK messages ("Failed to fetch", "Unexpected token '<'...") mean nothing
 * to them, so they never reach the screen.
 */
export function describeAuthError(err: unknown): AuthErrorInfo {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const isAppwrite = err instanceof AppwriteException;
  const message = err instanceof Error ? err.message : "";

  if (err instanceof SignInStateError) {
    return {
      kind: "state",
      title: "Let's start that again",
      message:
        "For your safety we only finish sign-ins that began in this browser. Go back and tap Continue with Facebook again.",
    };
  }

  if (
    offline ||
    (isAppwrite && err.code === 0) ||
    (err instanceof TypeError && NETWORK_MESSAGE.test(message)) ||
    NETWORK_MESSAGE.test(message)
  ) {
    return {
      kind: "offline",
      title: "Check your internet connection",
      message:
        "We couldn't reach the server. Make sure you're online (or that your data bundle hasn't run out), then try again.",
    };
  }

  if (isAppwrite && err.code === 429) {
    return {
      kind: "rate-limit",
      title: "Too many attempts",
      message: "Please wait a minute or two, then try again.",
    };
  }

  if (isAppwrite && err.type === "user_invalid_token") {
    return {
      kind: "expired",
      title: "That sign-in expired",
      message: "Sign-ins only work once, for a short time. Go back and start again.",
    };
  }

  if (isAppwrite && err.type.startsWith("user_oauth2")) {
    return {
      kind: "denied",
      title: "Facebook didn't approve the sign-in",
      message:
        "Try again and allow Ndirande Awards to see your name and email. If it keeps happening, tell the awards team.",
    };
  }

  if (isAppwrite && err.code >= 500) {
    return {
      kind: "server",
      title: "Our server is having trouble",
      message: "This isn't your fault. Give it a moment and try again.",
    };
  }

  return {
    kind: "unknown",
    title: "Something went wrong",
    message: "We couldn't sign you in. Please try again in a moment.",
  };
}
