// Database reads and writes for the awards. Server only (see appwrite.server.ts).
import { AppwriteException, Query, type Models, type TablesDB } from "node-appwrite";

import {
  CATEGORIES_TABLE_ID,
  DATABASE_ID,
  DEFAULT_VOTING,
  NOMINEES_TABLE_ID,
  SETTINGS_TABLE_ID,
  VOTES_TABLE_ID,
  VOTING_ROW_ID,
  isAccent,
  type Ballot,
  type Catalog,
  type Category,
  type Nominee,
  type VotingSettings,
} from "@/lib/awards";

type CategoryRow = Models.Row & {
  title: string;
  blurb?: string | null;
  accent: string;
  position?: number | null;
};
type NomineeRow = Models.Row & {
  categoryId: string;
  name: string;
  tagline?: string | null;
  accent: string;
  position?: number | null;
};
type VoteRow = Models.Row & { userId: string; categoryId: string; nomineeId: string };
type SettingsRow = Models.Row & { votingOpen?: boolean | null; votingEndsAt?: string | null };

const PAGE = 1000;
// How many "how many votes?" questions to ask Appwrite at once.
const COUNT_BATCH = 10;

export function isRowNotFound(err: unknown) {
  return (
    err instanceof AppwriteException &&
    err.code === 404 &&
    (err.type === "row_not_found" || err.type === "document_not_found")
  );
}

export function isConflict(err: unknown) {
  return err instanceof AppwriteException && err.code === 409;
}

function toNominee(row: NomineeRow): Nominee {
  return {
    id: row.$id,
    categoryId: row.categoryId,
    name: row.name,
    tagline: row.tagline ?? "",
    accent: isAccent(row.accent) ? row.accent : "coral",
    position: row.position ?? 0,
  };
}

export async function readVoting(db: TablesDB): Promise<VotingSettings> {
  try {
    const row = await db.getRow<SettingsRow>({
      databaseId: DATABASE_ID,
      tableId: SETTINGS_TABLE_ID,
      rowId: VOTING_ROW_ID,
    });
    return { open: row.votingOpen !== false, endsAt: row.votingEndsAt ?? null };
  } catch (err) {
    // No row yet means nobody has set a window: voting is simply open. Any
    // other failure (missing table, bad key) must surface, not look "open".
    if (isRowNotFound(err)) return { ...DEFAULT_VOTING };
    throw err;
  }
}

export async function listCategoryRows(db: TablesDB) {
  const res = await db.listRows<CategoryRow>({
    databaseId: DATABASE_ID,
    tableId: CATEGORIES_TABLE_ID,
    queries: [Query.orderAsc("position"), Query.orderAsc("$createdAt"), Query.limit(PAGE)],
  });
  return res.rows;
}

export async function listNominees(db: TablesDB): Promise<Nominee[]> {
  const res = await db.listRows<NomineeRow>({
    databaseId: DATABASE_ID,
    tableId: NOMINEES_TABLE_ID,
    queries: [Query.orderAsc("position"), Query.orderAsc("$createdAt"), Query.limit(PAGE)],
  });
  return res.rows.map(toNominee);
}

/** Every category with its nominees, in display order, plus the voting window. */
export async function loadCatalog(db: TablesDB): Promise<Catalog> {
  const [categoryRows, nominees, voting] = await Promise.all([
    listCategoryRows(db),
    listNominees(db),
    readVoting(db),
  ]);
  const categories: Category[] = categoryRows.map((row) => ({
    id: row.$id,
    title: row.title,
    blurb: row.blurb ?? "",
    accent: isAccent(row.accent) ? row.accent : "coral",
    position: row.position ?? 0,
    nominees: nominees.filter((nominee) => nominee.categoryId === row.$id),
  }));
  return { categories, voting };
}

/** What this person picked, as { categoryId: nomineeId }. */
export async function readBallot(db: TablesDB, userId: string): Promise<Ballot> {
  const res = await db.listRows<VoteRow>({
    databaseId: DATABASE_ID,
    tableId: VOTES_TABLE_ID,
    queries: [Query.equal("userId", userId), Query.limit(PAGE)],
  });
  return Object.fromEntries(res.rows.map((row) => [row.categoryId, row.nomineeId]));
}

export async function findVote(db: TablesDB, userId: string, categoryId: string) {
  const res = await db.listRows<VoteRow>({
    databaseId: DATABASE_ID,
    tableId: VOTES_TABLE_ID,
    queries: [Query.equal("userId", userId), Query.equal("categoryId", categoryId), Query.limit(1)],
  });
  return res.rows[0] ?? null;
}

/**
 * Votes per nominee, as { nomineeId: count }. Asks Appwrite for the match
 * count of each nominee instead of downloading every vote, so the cost grows
 * with the number of nominees, not the number of voters.
 */
export async function countVotes(
  db: TablesDB,
  nomineeIds: string[],
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (let i = 0; i < nomineeIds.length; i += COUNT_BATCH) {
    const batch = nomineeIds.slice(i, i + COUNT_BATCH);
    const totals = await Promise.all(
      batch.map((nomineeId) =>
        db.listRows<VoteRow>({
          databaseId: DATABASE_ID,
          tableId: VOTES_TABLE_ID,
          queries: [Query.equal("nomineeId", nomineeId), Query.limit(1)],
        }),
      ),
    );
    batch.forEach((nomineeId, index) => {
      counts[nomineeId] = totals[index]?.total ?? 0;
    });
  }
  return counts;
}

/** Deletes every row where `column` equals `value`, in pages until none are left. */
export async function deleteRowsWhere(
  db: TablesDB,
  tableId: string,
  column: string,
  value: string,
): Promise<void> {
  // Bounded loop: a runaway can never spin forever.
  for (let round = 0; round < 500; round++) {
    const res = await db.deleteRows({
      databaseId: DATABASE_ID,
      tableId,
      queries: [Query.equal(column, value), Query.limit(100)],
    });
    if (!res.rows.length) return;
  }
}

/** The next free display position in a table (largest + 1). */
export async function nextPosition(db: TablesDB, tableId: string): Promise<number> {
  const res = await db.listRows<CategoryRow>({
    databaseId: DATABASE_ID,
    tableId,
    queries: [Query.orderDesc("position"), Query.limit(1)],
  });
  const top = res.rows[0]?.position;
  return typeof top === "number" ? top + 1 : 0;
}
