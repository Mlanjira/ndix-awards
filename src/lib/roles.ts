import type { Models } from "appwrite";

// Roles live in Appwrite's user LABELS, not in anything the browser can write:
// labels are read-only for clients and can only be changed from the Appwrite
// console or a server using the API key. Everyone starts as a "player"; an
// admin is simply an account carrying the `admin` label.
//
//   Make an admin:  Appwrite console → Auth → Users → (the user) → Labels → add `admin`
//
// This file is shared by the browser (to decide what to show) and the server
// (to decide what to allow), so it must stay free of server-only imports.

export type Role = "player" | "admin";

export const ADMIN_LABEL = "admin";

type HasLabels = Pick<Models.User<Models.Preferences>, "labels">;

export function getRole(user: HasLabels | null | undefined): Role {
  return user?.labels?.includes(ADMIN_LABEL) ? "admin" : "player";
}

export function isAdmin(user: HasLabels | null | undefined): boolean {
  return getRole(user) === "admin";
}
