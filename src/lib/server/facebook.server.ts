// Facebook sign-in, done by us instead of through Appwrite's built-in provider.
//
// Why: Appwrite's Facebook provider needs an email address, and many Facebook
// accounts (phone sign-ups, people who decline the email permission) don't
// have one to share. Here the Facebook ID is the identity and the email is
// optional. Server only — it holds the Facebook App Secret.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { AppwriteException, type TablesDB, type Users } from "node-appwrite";

import { DATABASE_ID, PROFILES_TABLE_ID } from "@/lib/awards";

export const FACEBOOK_STATE_COOKIE = "ndirande_fb_state";
// The cookie only travels to the two Facebook routes.
const COOKIE_PATH = "/auth/facebook";
const DEFAULT_GRAPH_VERSION = "v25.0";
// One-time sign-in tokens live for a minute: just long enough to redirect.
const TOKEN_LENGTH = 64;
const TOKEN_SECONDS = 60;

const CLIENT_STATE = /^[a-f0-9]{32}$/;
const FACEBOOK_ID = /^\d{1,30}$/;

export type FacebookConfig = { appId: string; appSecret: string; version: string };

export function facebookConfig(): FacebookConfig | null {
  const appId = process.env["FACEBOOK_APP_ID"];
  const appSecret = process.env["FACEBOOK_APP_SECRET"];
  if (!appId || !appSecret) return null;
  return {
    appId,
    appSecret,
    version: process.env["FACEBOOK_GRAPH_VERSION"] || DEFAULT_GRAPH_VERSION,
  };
}

/** The public address of the site. APP_URL wins when a proxy hides the real host. */
export function appOrigin(request: Request): string {
  const override = process.env["APP_URL"];
  if (override) return new URL(override).origin;
  return new URL(request.url).origin;
}

export function redirectUriFor(origin: string): string {
  return `${origin}/auth/facebook/callback`;
}

export function isClientState(value: unknown): value is string {
  return typeof value === "string" && CLIENT_STATE.test(value);
}

export function newNonce(): string {
  return randomBytes(16).toString("hex");
}

export function buildLoginUrl(args: {
  appId: string;
  redirectUri: string;
  state: string;
  version: string;
}): string {
  const params = new URLSearchParams({
    client_id: args.appId,
    redirect_uri: args.redirectUri,
    state: args.state,
    response_type: "code",
    // The email is optional: people may decline it, and sign-in works without.
    scope: "public_profile,email",
  });
  return `https://www.facebook.com/${args.version}/dialog/oauth?${params.toString()}`;
}

// --- the state cookie ------------------------------------------------------
// Holds two random values: `nonce` (round-trips through Facebook as `state`, so
// we know the answer belongs to a sign-in we started in THIS browser) and
// `clientState` (the page's own check for the very last hop, see session.ts).

export function stateCookie(nonce: string, clientState: string, secure: boolean): string {
  return [
    `${FACEBOOK_STATE_COOKIE}=${nonce}.${clientState}`,
    `Path=${COOKIE_PATH}`,
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=600",
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}

export function clearedStateCookie(secure: boolean): string {
  return [
    `${FACEBOOK_STATE_COOKIE}=`,
    `Path=${COOKIE_PATH}`,
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}

export function readStateCookie(header: string | null) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name !== FACEBOOK_STATE_COOKIE) continue;
    const [nonce, clientState] = rest.join("=").split(".");
    if (nonce && /^[a-f0-9]{32}$/.test(nonce) && isClientState(clientState)) {
      return { nonce, clientState };
    }
  }
  return null;
}

export function statesMatch(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// --- talking to Facebook ---------------------------------------------------

export type FacebookProfile = {
  id: string;
  name: string;
  /** null when the account has no email, or the person declined to share it. */
  email: string | null;
  pictureUrl: string | null;
};

/** Reads Facebook's `/me` answer. Throws if it has no usable ID. */
export function parseProfile(data: unknown): FacebookProfile {
  const body = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const id = typeof body["id"] === "string" ? body["id"] : "";
  if (!FACEBOOK_ID.test(id)) throw new Error("Facebook did not return a usable account ID.");

  const rawName = typeof body["name"] === "string" ? body["name"].trim() : "";
  const email = typeof body["email"] === "string" ? body["email"].trim() : "";
  const picture = body["picture"] as { data?: { url?: unknown } } | undefined;
  const url = picture?.data?.url;

  return {
    id,
    name: (rawName || "Facebook user").slice(0, 128),
    email: email.includes("@") ? email.slice(0, 320) : null,
    pictureUrl: typeof url === "string" && url.startsWith("https://") ? url.slice(0, 2048) : null,
  };
}

async function graph(fetchImpl: typeof fetch, url: string): Promise<Record<string, unknown>> {
  const response = await fetchImpl(url, { headers: { Accept: "application/json" } });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    // Only Facebook's own message is surfaced: the URL holds the app secret.
    const error = body["error"] as { message?: unknown } | undefined;
    const reason = typeof error?.message === "string" ? error.message : `HTTP ${response.status}`;
    throw new Error(`Facebook said no: ${reason}`);
  }
  return body;
}

/** Trades the one-time `code` for the person's Facebook profile. */
export async function fetchFacebookProfile(
  args: { code: string; redirectUri: string } & FacebookConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<FacebookProfile> {
  const base = `https://graph.facebook.com/${args.version}`;

  const token = await graph(
    fetchImpl,
    `${base}/oauth/access_token?${new URLSearchParams({
      client_id: args.appId,
      client_secret: args.appSecret,
      redirect_uri: args.redirectUri,
      code: args.code,
    }).toString()}`,
  );
  const accessToken = token["access_token"];
  if (typeof accessToken !== "string" || !accessToken) {
    throw new Error("Facebook did not return an access token.");
  }

  const me = await graph(
    fetchImpl,
    `${base}/me?${new URLSearchParams({
      fields: "id,name,email,picture.type(large)",
      access_token: accessToken,
    }).toString()}`,
  );
  return parseProfile(me);
}

// --- our side: find or create the user, save the profile, mint a token ------

/** The Appwrite user ID for a Facebook account. Same person, same ID, always. */
export function userIdFor(facebookId: string): string {
  return `fb${facebookId}`;
}

function isUserNotFound(err: unknown) {
  return err instanceof AppwriteException && err.code === 404 && err.type === "user_not_found";
}

function isConflict(err: unknown) {
  return err instanceof AppwriteException && err.code === 409;
}

export class BlockedAccountError extends Error {
  constructor() {
    super("This account has been blocked.");
    this.name = "BlockedAccountError";
  }
}

/**
 * Makes sure an Appwrite user exists for this Facebook account (no email
 * needed), refreshes the saved profile, and returns a short one-time token the
 * browser trades for a session.
 */
export async function signInFacebookProfile(
  profile: FacebookProfile,
  { users, db }: { users: Users; db: TablesDB },
): Promise<{ userId: string; secret: string }> {
  const userId = userIdFor(profile.id);

  let user;
  try {
    user = await users.get({ userId });
  } catch (err) {
    if (!isUserNotFound(err)) throw err;
    try {
      user = await users.create({ userId, name: profile.name });
    } catch (createErr) {
      // Two first-time sign-ins landed together: the other one won. Use theirs.
      if (!isConflict(createErr)) throw createErr;
      user = await users.get({ userId });
    }
  }

  // An admin can block a user in the Appwrite console. Respect that here.
  if (user.status === false) throw new BlockedAccountError();

  if (user.name !== profile.name) await users.updateName({ userId, name: profile.name });

  await db.upsertRow({
    databaseId: DATABASE_ID,
    tableId: PROFILES_TABLE_ID,
    rowId: userId,
    data: {
      facebookId: profile.id,
      name: profile.name,
      email: profile.email,
      pictureUrl: profile.pictureUrl,
    },
  });

  const token = await users.createToken({ userId, length: TOKEN_LENGTH, expire: TOKEN_SECONDS });
  return { userId, secret: token.secret };
}
