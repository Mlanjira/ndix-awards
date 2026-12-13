import { AppwriteException } from "appwrite";
import { beforeEach, describe, expect, it } from "vitest";

import { describeAuthError } from "@/lib/auth-errors";
import { consumeOAuthState, SignInStateError } from "@/lib/session";

describe("sign-in state check", () => {
  beforeEach(() => window.sessionStorage.clear());

  it("accepts the state we stored, once", () => {
    window.sessionStorage.setItem("ndirande-oauth-state", "abc123");
    expect(consumeOAuthState("abc123")).toBe(true);
    expect(consumeOAuthState("abc123")).toBe(false);
  });
  it("rejects a different or missing state", () => {
    window.sessionStorage.setItem("ndirande-oauth-state", "abc123");
    expect(consumeOAuthState("other")).toBe(false);
    expect(consumeOAuthState(undefined)).toBe(false);
  });
  it("rejects a callback we never started", () => {
    expect(consumeOAuthState("anything")).toBe(false);
    expect(consumeOAuthState(undefined)).toBe(false);
  });
});

describe("describeAuthError", () => {
  it("explains a state mismatch", () => {
    expect(describeAuthError(new SignInStateError()).kind).toBe("state");
  });
  it("explains an expired token", () => {
    const err = new AppwriteException("Invalid token", 401, "user_invalid_token");
    expect(describeAuthError(err).kind).toBe("expired");
  });
  it("explains a Facebook refusal", () => {
    const err = new AppwriteException("denied", 401, "user_oauth2_unauthorized");
    expect(describeAuthError(err).kind).toBe("denied");
  });
  it("never leaks raw errors", () => {
    expect(describeAuthError(new Error("boom")).message).not.toContain("boom");
  });
});
