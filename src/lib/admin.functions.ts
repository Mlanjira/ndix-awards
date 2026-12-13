import { createServerFn } from "@tanstack/react-start";
import { ID } from "node-appwrite";
import { z } from "zod";

import {
  ACCENTS,
  CATEGORIES_TABLE_ID,
  DATABASE_ID,
  LIMITS,
  NOMINEES_TABLE_ID,
  SETTINGS_TABLE_ID,
  VOTES_TABLE_ID,
  VOTING_ROW_ID,
  type Catalog,
} from "@/lib/awards";
import { requireAdmin, createAdminClient } from "@/lib/server/appwrite.server";
import {
  countVotes,
  deleteRowsWhere,
  isRowNotFound,
  listCategoryRows,
  listNominees,
  loadCatalog,
  nextPosition,
} from "@/lib/server/awards-store.server";
import { STARTER_AWARDS } from "@/lib/starter-awards";

// Every function here starts with requireAdmin(): it verifies the caller's JWT
// and refuses anyone without the `admin` label in Appwrite.
const jwtSchema = z.string().min(1).max(4096);
const baseSchema = z.object({ jwt: jwtSchema });
const idSchema = z.string().min(1).max(36);
const accentSchema = z.enum(ACCENTS);

export type AdminResult = { ok: true } | { ok: false; message: string };

export type AdminSummary = {
  catalog: Catalog;
  /** nomineeId -> votes */
  counts: Record<string, number>;
  totalVotes: number;
};

/** Everything the admin screens need in one call. */
export const adminGetSummary = createServerFn({ method: "POST" })
  .validator((data: unknown) => baseSchema.parse(data))
  .handler(async ({ data }): Promise<AdminSummary> => {
    await requireAdmin(data.jwt);
    const { tablesDB } = createAdminClient();
    const catalog = await loadCatalog(tablesDB);
    const ids = catalog.categories.flatMap((category) => category.nominees.map((n) => n.id));
    const counts = await countVotes(tablesDB, ids);
    const totalVotes = Object.values(counts).reduce((sum, count) => sum + count, 0);
    return { catalog, counts, totalVotes };
  });

const categorySchema = z.object({
  jwt: jwtSchema,
  id: idSchema.optional(),
  title: z.string().trim().min(1).max(LIMITS.title),
  blurb: z.string().trim().max(LIMITS.blurb),
  accent: accentSchema,
});

export const adminSaveCategory = createServerFn({ method: "POST" })
  .validator((data: unknown) => categorySchema.parse(data))
  .handler(async ({ data }): Promise<AdminResult> => {
    await requireAdmin(data.jwt);
    const { tablesDB } = createAdminClient();

    const existing = await listCategoryRows(tablesDB);
    const wanted = data.title.toLowerCase();
    if (existing.some((row) => row.$id !== data.id && row.title.toLowerCase() === wanted)) {
      return { ok: false, message: "A category with that name already exists." };
    }

    if (data.id) {
      try {
        await tablesDB.updateRow({
          databaseId: DATABASE_ID,
          tableId: CATEGORIES_TABLE_ID,
          rowId: data.id,
          data: { title: data.title, blurb: data.blurb, accent: data.accent },
        });
      } catch (err) {
        if (isRowNotFound(err)) return { ok: false, message: "That category no longer exists." };
        throw err;
      }
      return { ok: true };
    }

    await tablesDB.createRow({
      databaseId: DATABASE_ID,
      tableId: CATEGORIES_TABLE_ID,
      rowId: ID.unique(),
      data: {
        title: data.title,
        blurb: data.blurb,
        accent: data.accent,
        position: await nextPosition(tablesDB, CATEGORIES_TABLE_ID),
      },
    });
    return { ok: true };
  });

export const adminDeleteCategory = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ jwt: jwtSchema, id: idSchema }).parse(data))
  .handler(async ({ data }): Promise<AdminResult> => {
    await requireAdmin(data.jwt);
    const { tablesDB } = createAdminClient();

    // Votes first, then nominees, then the category: a failure half-way never
    // leaves votes pointing at a category that is already gone.
    await deleteRowsWhere(tablesDB, VOTES_TABLE_ID, "categoryId", data.id);
    await deleteRowsWhere(tablesDB, NOMINEES_TABLE_ID, "categoryId", data.id);
    try {
      await tablesDB.deleteRow({
        databaseId: DATABASE_ID,
        tableId: CATEGORIES_TABLE_ID,
        rowId: data.id,
      });
    } catch (err) {
      if (!isRowNotFound(err)) throw err;
    }
    return { ok: true };
  });

const nomineeSchema = z.object({
  jwt: jwtSchema,
  id: idSchema.optional(),
  categoryId: idSchema,
  name: z.string().trim().min(1).max(LIMITS.name),
  tagline: z.string().trim().max(LIMITS.tagline),
  accent: accentSchema,
});

export const adminSaveNominee = createServerFn({ method: "POST" })
  .validator((data: unknown) => nomineeSchema.parse(data))
  .handler(async ({ data }): Promise<AdminResult> => {
    await requireAdmin(data.jwt);
    const { tablesDB } = createAdminClient();

    const categories = await listCategoryRows(tablesDB);
    if (!categories.some((row) => row.$id === data.categoryId)) {
      return { ok: false, message: "Choose an existing category." };
    }

    const nominees = await listNominees(tablesDB);
    const wanted = data.name.toLowerCase();
    const duplicate = nominees.some(
      (n) =>
        n.id !== data.id && n.categoryId === data.categoryId && n.name.toLowerCase() === wanted,
    );
    if (duplicate) return { ok: false, message: "This name is already in that category." };

    if (data.id) {
      const current = nominees.find((n) => n.id === data.id);
      if (!current) return { ok: false, message: "That nominee no longer exists." };
      const moved = current.categoryId !== data.categoryId;
      // Votes for a nominee only make sense in the category they were cast in.
      if (moved) await deleteRowsWhere(tablesDB, VOTES_TABLE_ID, "nomineeId", data.id);
      await tablesDB.updateRow({
        databaseId: DATABASE_ID,
        tableId: NOMINEES_TABLE_ID,
        rowId: data.id,
        data: {
          categoryId: data.categoryId,
          name: data.name,
          tagline: data.tagline,
          accent: data.accent,
          ...(moved ? { position: await nextPosition(tablesDB, NOMINEES_TABLE_ID) } : {}),
        },
      });
      return { ok: true };
    }

    await tablesDB.createRow({
      databaseId: DATABASE_ID,
      tableId: NOMINEES_TABLE_ID,
      rowId: ID.unique(),
      data: {
        categoryId: data.categoryId,
        name: data.name,
        tagline: data.tagline,
        accent: data.accent,
        position: await nextPosition(tablesDB, NOMINEES_TABLE_ID),
      },
    });
    return { ok: true };
  });

export const adminDeleteNominee = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ jwt: jwtSchema, id: idSchema }).parse(data))
  .handler(async ({ data }): Promise<AdminResult> => {
    await requireAdmin(data.jwt);
    const { tablesDB } = createAdminClient();

    await deleteRowsWhere(tablesDB, VOTES_TABLE_ID, "nomineeId", data.id);
    try {
      await tablesDB.deleteRow({
        databaseId: DATABASE_ID,
        tableId: NOMINEES_TABLE_ID,
        rowId: data.id,
      });
    } catch (err) {
      if (!isRowNotFound(err)) throw err;
    }
    return { ok: true };
  });

export const adminSetVoting = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        jwt: jwtSchema,
        open: z.boolean(),
        endsAt: z.string().datetime({ offset: true }).nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<AdminResult> => {
    await requireAdmin(data.jwt);
    const { tablesDB } = createAdminClient();
    await tablesDB.upsertRow({
      databaseId: DATABASE_ID,
      tableId: SETTINGS_TABLE_ID,
      rowId: VOTING_ROW_ID,
      data: { votingOpen: data.open, votingEndsAt: data.endsAt },
    });
    return { ok: true };
  });

/** Fills an EMPTY ballot with the starter lineup. Refuses if anything exists. */
export const adminLoadStarterAwards = createServerFn({ method: "POST" })
  .validator((data: unknown) => baseSchema.parse(data))
  .handler(async ({ data }): Promise<AdminResult> => {
    await requireAdmin(data.jwt);
    const { tablesDB } = createAdminClient();

    if ((await listCategoryRows(tablesDB)).length > 0) {
      return { ok: false, message: "The starter lineup can only be loaded into an empty ballot." };
    }

    // upsertRow (not createRow) so a second click or a half-finished first run
    // simply finishes the job instead of failing on rows that already exist.
    let nomineePosition = 0;
    for (const [categoryIndex, category] of STARTER_AWARDS.entries()) {
      await tablesDB.upsertRow({
        databaseId: DATABASE_ID,
        tableId: CATEGORIES_TABLE_ID,
        rowId: category.id,
        data: {
          title: category.title,
          blurb: category.blurb,
          accent: category.accent,
          position: categoryIndex,
        },
      });
      for (const nominee of category.nominees) {
        await tablesDB.upsertRow({
          databaseId: DATABASE_ID,
          tableId: NOMINEES_TABLE_ID,
          rowId: nominee.id,
          data: {
            categoryId: category.id,
            name: nominee.name,
            tagline: nominee.tagline,
            accent: nominee.accent,
            position: nomineePosition++,
          },
        });
      }
    }
    return { ok: true };
  });
