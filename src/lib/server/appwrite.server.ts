// Server-only Appwrite admin client. It's protected from ever reaching the
// browser bundle by vite.config.ts's importProtection, which errors on any
// client-reachable import of a file under a `server/` directory (this one) —
// the API key here bypasses all permission rules, so it must never ship.
//
// Deliberately NOT `import "server-only"`: that package only no-ops under the
// "react-server" resolve condition (Next.js's RSC bundler). This is a plain
// Vite/Nitro build with no such condition, so its runtime check would throw
// even in genuine server-side code.
import { Account, Client, TablesDB, Users } from "node-appwrite";

import { isAdmin } from "@/lib/roles";

function readConfig() {
  // The endpoint and project ID are the same values the browser uses, so the
  // VITE_ ones are enough. APPWRITE_ENDPOINT / APPWRITE_PROJECT_ID are optional
  // server-side overrides (see .env.example).
  return {
    endpoint: process.env["APPWRITE_ENDPOINT"] || import.meta.env.VITE_APPWRITE_ENDPOINT,
    project: process.env["APPWRITE_PROJECT_ID"] || import.meta.env.VITE_APPWRITE_PROJECT_ID,
    apiKey: process.env["APPWRITE_API_KEY"],
  };
}

// Config is read when a server function runs, not when this module loads, so a
// missing key shows up as a clear error on that one request instead of taking
// down every page that happens to import the module.
export function createAdminClient() {
  const { endpoint, project, apiKey } = readConfig();

  if (!endpoint || !project || !apiKey) {
    throw new Error(
      "Missing Appwrite config. Set VITE_APPWRITE_ENDPOINT, VITE_APPWRITE_PROJECT_ID and APPWRITE_API_KEY (copy .env.example to .env), then restart the dev server.",
    );
  }

  const client = new Client().setEndpoint(endpoint).setProject(project).setKey(apiKey);
  return { client, tablesDB: new TablesDB(client), users: new Users(client) };
}

/**
 * Works out who is calling from a short-lived JWT the browser created with
 * `account.createJWT()`. The server never trusts a user id sent by the browser:
 * it asks Appwrite who the token belongs to.
 */
export async function getUserFromJwt(jwt: string) {
  const { endpoint, project } = readConfig();
  if (!endpoint || !project) throw new Error("Missing Appwrite config.");

  const client = new Client().setEndpoint(endpoint).setProject(project).setJWT(jwt);
  return new Account(client).get();
}

/**
 * Use at the top of any server function that only admins may run:
 *
 *   await requireAdmin(data.jwt);
 *
 * It verifies the caller from their JWT and throws unless the account carries
 * the `admin` label. The check is done here, with the label Appwrite holds, so
 * nothing the browser sends can talk its way past it.
 */
export async function requireAdmin(jwt: string) {
  const user = await getUserFromJwt(jwt);
  if (!isAdmin(user)) throw new Error("Forbidden: admin access required.");
  return user;
}
