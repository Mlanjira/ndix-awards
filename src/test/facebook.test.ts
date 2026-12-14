// @vitest-environment node
import { AppwriteException, type TablesDB, type Users } from "node-appwrite";
import { describe, expect, it } from "vitest";

import {
  BlockedAccountError,
  buildLoginUrl,
  clearedStateCookie,
  fetchFacebookProfile,
  isClientState,
  parseProfile,
  readStateCookie,
  signInFacebookProfile,
  stateCookie,
  statesMatch,
  userIdFor,
} from "@/lib/server/facebook.server";

const NONCE = "a".repeat(32);
const CLIENT = "b".repeat(32);

describe("login URL", () => {
  it("sends Facebook our redirect, state and the permissions we want", () => {
    const url = new URL(
      buildLoginUrl({
        appId: "123",
        redirectUri: "https://site.test/auth/facebook/callback",
        state: NONCE,
        version: "v25.0",
      }),
    );
    expect(url.origin + url.pathname).toBe("https://www.facebook.com/v25.0/dialog/oauth");
    expect(url.searchParams.get("client_id")).toBe("123");
    expect(url.searchParams.get("redirect_uri")).toBe("https://site.test/auth/facebook/callback");
    expect(url.searchParams.get("state")).toBe(NONCE);
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("scope")).toBe("public_profile,email");
  });
});

describe("state cookie", () => {
  it("round-trips and is HttpOnly", () => {
    const set = stateCookie(NONCE, CLIENT, true);
    expect(set).toContain("HttpOnly");
    expect(set).toContain("Secure");
    expect(set).toContain("SameSite=Lax");
    const header = `other=1; ${set.split(";")[0]}`;
    expect(readStateCookie(header)).toEqual({ nonce: NONCE, clientState: CLIENT });
  });
  it("is not marked Secure on plain http (localhost)", () => {
    expect(stateCookie(NONCE, CLIENT, false)).not.toContain("Secure");
  });
  it("rejects missing or malformed cookies", () => {
    expect(readStateCookie(null)).toBeNull();
    expect(readStateCookie("ndirande_fb_state=nope")).toBeNull();
    expect(readStateCookie("ndirande_fb_state=")).toBeNull();
  });
  it("can be cleared", () => {
    expect(clearedStateCookie(false)).toContain("Max-Age=0");
  });
  it("compares states safely", () => {
    expect(statesMatch(NONCE, NONCE)).toBe(true);
    expect(statesMatch(NONCE, "c".repeat(32))).toBe(false);
    expect(statesMatch(NONCE, "short")).toBe(false);
  });
  it("only accepts a 32-character hex client state", () => {
    expect(isClientState(CLIENT)).toBe(true);
    expect(isClientState("../../etc")).toBe(false);
    expect(isClientState(undefined)).toBe(false);
  });
});

describe("parseProfile", () => {
  it("reads a full profile", () => {
    expect(
      parseProfile({
        id: "1234567890",
        name: "  Chikondi Moyo ",
        email: "c@example.com",
        picture: { data: { url: "https://cdn.test/me.jpg" } },
      }),
    ).toEqual({
      id: "1234567890",
      name: "Chikondi Moyo",
      email: "c@example.com",
      pictureUrl: "https://cdn.test/me.jpg",
    });
  });
  it("accepts a phone-only account with no email or photo", () => {
    expect(parseProfile({ id: "42", name: "Mercy K" })).toEqual({
      id: "42",
      name: "Mercy K",
      email: null,
      pictureUrl: null,
    });
  });
  it("ignores junk emails and non-https photo links", () => {
    const profile = parseProfile({
      id: "42",
      name: "X",
      email: "not-an-email",
      picture: { data: { url: "javascript:alert(1)" } },
    });
    expect(profile.email).toBeNull();
    expect(profile.pictureUrl).toBeNull();
  });
  it("falls back to a name when Facebook gives none", () => {
    expect(parseProfile({ id: "42" }).name).toBe("Facebook user");
  });
  it("refuses a missing or odd account id", () => {
    expect(() => parseProfile({})).toThrow();
    expect(() => parseProfile({ id: "../1" })).toThrow();
  });
});

describe("fetchFacebookProfile", () => {
  const args = {
    code: "the-code",
    redirectUri: "https://site.test/auth/facebook/callback",
    appId: "123",
    appSecret: "TOP-SECRET",
    version: "v25.0",
  };

  it("trades the code for a token, then reads the profile with it", async () => {
    const seen: string[] = [];
    const fakeFetch = (async (input: string) => {
      seen.push(input);
      const body = input.includes("/oauth/access_token")
        ? { access_token: "tok" }
        : { id: "42", name: "Mercy K" };
      return { ok: true, status: 200, json: async () => body };
    }) as unknown as typeof fetch;

    const profile = await fetchFacebookProfile(args, fakeFetch);
    expect(profile.id).toBe("42");
    expect(seen[0]).toContain("code=the-code");
    expect(seen[0]).toContain("client_secret=TOP-SECRET");
    expect(seen[1]).toContain("access_token=tok");
    expect(seen[1]).not.toContain("TOP-SECRET");
  });

  it("never leaks the app secret when Facebook says no", async () => {
    const fakeFetch = (async () => ({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "This authorization code has expired." } }),
    })) as unknown as typeof fetch;
    const error = await fetchFacebookProfile(args, fakeFetch).catch((e: Error) => e);
    expect((error as Error).message).toContain("expired");
    expect((error as Error).message).not.toContain("TOP-SECRET");
  });
});

// --- find-or-create against a fake Appwrite ---------------------------------

type Calls = {
  created: unknown[];
  renamed: unknown[];
  upserts: Record<string, unknown>[];
  tokens: unknown[];
};

function fakeAppwrite(opts: {
  existing?: { name: string; status?: boolean };
  raceOnCreate?: boolean;
}) {
  const calls: Calls = { created: [], renamed: [], upserts: [], tokens: [] };
  let exists = Boolean(opts.existing);
  let user = { name: opts.existing?.name ?? "", status: opts.existing?.status ?? true };
  const users = {
    get: async () => {
      if (!exists) throw new AppwriteException("nope", 404, "user_not_found");
      return user;
    },
    create: async (params: { name: string }) => {
      calls.created.push(params);
      if (opts.raceOnCreate) {
        exists = true;
        user = { name: params.name, status: true };
        throw new AppwriteException("exists", 409, "user_already_exists");
      }
      exists = true;
      user = { name: params.name, status: true };
      return user;
    },
    updateName: async (params: unknown) => {
      calls.renamed.push(params);
      return user;
    },
    createToken: async (params: unknown) => {
      calls.tokens.push(params);
      return { secret: "one-time-secret" };
    },
  } as unknown as Users;
  const db = {
    upsertRow: async (params: { data: Record<string, unknown> }) => {
      calls.upserts.push(params.data);
      return {};
    },
  } as unknown as TablesDB;
  return { users, db, calls };
}

describe("signInFacebookProfile", () => {
  const phoneOnly = { id: "42", name: "Mercy K", email: null, pictureUrl: null };

  it("signs in someone with NO email: creates an email-less user and saves the profile", async () => {
    const { users, db, calls } = fakeAppwrite({});
    const result = await signInFacebookProfile(phoneOnly, { users, db });

    expect(result).toEqual({ userId: userIdFor("42"), secret: "one-time-secret" });
    expect(calls.created).toEqual([{ userId: "fb42", name: "Mercy K" }]); // no email key at all
    expect(calls.upserts[0]).toEqual({
      facebookId: "42",
      name: "Mercy K",
      email: null,
      pictureUrl: null,
    });
  });

  it("mints a long, short-lived token", async () => {
    const { users, db, calls } = fakeAppwrite({});
    await signInFacebookProfile(phoneOnly, { users, db });
    expect(calls.tokens).toEqual([{ userId: "fb42", length: 64, expire: 60 }]);
  });

  it("reuses the same account next time and keeps the name fresh", async () => {
    const { users, db, calls } = fakeAppwrite({ existing: { name: "Old Name" } });
    await signInFacebookProfile({ ...phoneOnly, email: "m@example.com" }, { users, db });
    expect(calls.created).toHaveLength(0);
    expect(calls.renamed).toEqual([{ userId: "fb42", name: "Mercy K" }]);
    expect(calls.upserts[0]?.["email"]).toBe("m@example.com");
  });

  it("survives two first-time sign-ins landing together", async () => {
    const { users, db } = fakeAppwrite({ raceOnCreate: true });
    await expect(signInFacebookProfile(phoneOnly, { users, db })).resolves.toMatchObject({
      userId: "fb42",
    });
  });

  it("refuses a blocked account", async () => {
    const { users, db, calls } = fakeAppwrite({ existing: { name: "Mercy K", status: false } });
    await expect(signInFacebookProfile(phoneOnly, { users, db })).rejects.toBeInstanceOf(
      BlockedAccountError,
    );
    expect(calls.tokens).toHaveLength(0);
  });
});
