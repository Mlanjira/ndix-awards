// Shared (browser + server) types and constants for the awards ballot.
// Keep this file free of server-only imports: the browser uses it too.

export const DATABASE_ID = "ndirande-awards";
export const CATEGORIES_TABLE_ID = "categories";
export const NOMINEES_TABLE_ID = "nominees";
export const VOTES_TABLE_ID = "votes";
export const SETTINGS_TABLE_ID = "settings";
export const PROFILES_TABLE_ID = "profiles";
/** The one row in `settings` that holds the voting window. */
export const VOTING_ROW_ID = "voting";

export const ACCENTS = ["coral", "mustard", "cobalt", "pink", "leaf"] as const;
export type Accent = (typeof ACCENTS)[number];

export function isAccent(value: unknown): value is Accent {
  return typeof value === "string" && (ACCENTS as readonly string[]).includes(value);
}

/** Field lengths. These match the column sizes in appwrite/tables.json. */
export const LIMITS = { title: 100, blurb: 300, name: 100, tagline: 300 } as const;

export type Nominee = {
  id: string;
  categoryId: string;
  name: string;
  tagline: string;
  accent: Accent;
  position: number;
};

export type Category = {
  id: string;
  title: string;
  blurb: string;
  accent: Accent;
  position: number;
  nominees: Nominee[];
};

export type VotingSettings = {
  /** Master switch. Off means voting is closed whatever the deadline says. */
  open: boolean;
  /** ISO date-time when voting closes, or null for no deadline. */
  endsAt: string | null;
};

export const DEFAULT_VOTING: VotingSettings = { open: true, endsAt: null };

export type Catalog = { categories: Category[]; voting: VotingSettings };

/** categoryId -> the nomineeId this person picked. */
export type Ballot = Record<string, string>;

export type NomineeResult = Nominee & { count: number; percentage: number };

/** Two-letter badge for a nominee or person ("The Redeemed Singers" -> "RS"). */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word && word.toLowerCase() !== "the")
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

/** "Chikondi Moyo" -> "Chikondi". Falls back to "friend" when Facebook gave no name. */
export function firstName(name: string | null | undefined): string {
  return name?.trim().split(/\s+/)[0] || "friend";
}
