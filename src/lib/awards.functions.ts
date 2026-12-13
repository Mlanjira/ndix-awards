import { createServerFn } from "@tanstack/react-start";
import { ID } from "node-appwrite";
import { z } from "zod";

import { DATABASE_ID, VOTES_TABLE_ID, type Ballot, type Catalog } from "@/lib/awards";
import { isAdmin } from "@/lib/roles";
import { createAdminClient, getUserFromJwt } from "@/lib/server/appwrite.server";
import {
  countVotes,
  findVote,
  isConflict,
  listNominees,
  loadCatalog,
  readBallot,
  readVoting,
} from "@/lib/server/awards-store.server";
import { isVotingOpen } from "@/lib/voting";

// Every call carries the voter's short-lived Appwrite JWT. The server asks
// Appwrite who it belongs to and never trusts an id sent by the browser.
const jwtSchema = z.string().min(1).max(4096);
const baseSchema = z.object({ jwt: jwtSchema });

/** Categories, nominees and the voting window. Needs a signed-in voter. */
export const getCatalog = createServerFn({ method: "POST" })
  .validator((data: unknown) => baseSchema.parse(data))
  .handler(async ({ data }): Promise<Catalog> => {
    await getUserFromJwt(data.jwt);
    const { tablesDB } = createAdminClient();
    return loadCatalog(tablesDB);
  });

/** The signed-in voter's own picks. */
export const getMyBallot = createServerFn({ method: "POST" })
  .validator((data: unknown) => baseSchema.parse(data))
  .handler(async ({ data }): Promise<Ballot> => {
    const user = await getUserFromJwt(data.jwt);
    const { tablesDB } = createAdminClient();
    return readBallot(tablesDB, user.$id);
  });

const castSchema = z.object({
  jwt: jwtSchema,
  categoryId: z.string().min(1).max(36),
  nomineeId: z.string().min(1).max(36),
});

export type CastVoteResult =
  { ok: true } | { ok: false; reason: "closed" | "invalid"; message: string };

/**
 * Records or changes the voter's pick for one category. One vote per person per
 * category is enforced twice: by looking for an existing vote here, and by the
 * unique (userId, categoryId) index in the database if two taps race.
 */
export const castVote = createServerFn({ method: "POST" })
  .validator((data: unknown) => castSchema.parse(data))
  .handler(async ({ data }): Promise<CastVoteResult> => {
    const user = await getUserFromJwt(data.jwt);
    const { tablesDB } = createAdminClient();

    if (!isVotingOpen(await readVoting(tablesDB))) {
      return { ok: false, reason: "closed", message: "Voting has closed." };
    }

    // The nominee must exist AND belong to this category.
    const nominees = await listNominees(tablesDB);
    const nominee = nominees.find((n) => n.id === data.nomineeId);
    if (!nominee || nominee.categoryId !== data.categoryId) {
      return {
        ok: false,
        reason: "invalid",
        message: "That nominee isn't in this category any more. Refresh and try again.",
      };
    }

    const save = async (): Promise<void> => {
      const existing = await findVote(tablesDB, user.$id, data.categoryId);
      if (existing) {
        if (existing.nomineeId !== data.nomineeId) {
          await tablesDB.updateRow({
            databaseId: DATABASE_ID,
            tableId: VOTES_TABLE_ID,
            rowId: existing.$id,
            data: { nomineeId: data.nomineeId },
          });
        }
        return;
      }
      await tablesDB.createRow({
        databaseId: DATABASE_ID,
        tableId: VOTES_TABLE_ID,
        rowId: ID.unique(),
        data: { userId: user.$id, categoryId: data.categoryId, nomineeId: data.nomineeId },
      });
    };

    try {
      await save();
    } catch (err) {
      // Two taps landed together and the unique index stopped the second
      // insert. The vote exists now, so run once more and it becomes an update.
      if (!isConflict(err)) throw err;
      await save();
    }
    return { ok: true };
  });

const resultsSchema = z.object({ jwt: jwtSchema, categoryId: z.string().min(1).max(36) });

export type CategoryResults = { locked: true } | { locked: false; counts: Record<string, number> };

/**
 * Vote counts for one category. They stay locked until the caller has voted in
 * that category themselves (admins can always see them), so the "results unlock
 * after you vote" rule is enforced here and not just hidden in the browser.
 */
export const getCategoryResults = createServerFn({ method: "POST" })
  .validator((data: unknown) => resultsSchema.parse(data))
  .handler(async ({ data }): Promise<CategoryResults> => {
    const user = await getUserFromJwt(data.jwt);
    const { tablesDB } = createAdminClient();

    if (!isAdmin(user)) {
      const mine = await findVote(tablesDB, user.$id, data.categoryId);
      if (!mine) return { locked: true };
    }

    const nominees = (await listNominees(tablesDB)).filter((n) => n.categoryId === data.categoryId);
    const counts = await countVotes(
      tablesDB,
      nominees.map((n) => n.id),
    );
    return { locked: false, counts };
  });
