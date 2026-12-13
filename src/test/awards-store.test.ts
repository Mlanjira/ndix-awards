// @vitest-environment node
import { AppwriteException, type TablesDB } from "node-appwrite";
import { describe, expect, it } from "vitest";

import { countVotes, deleteRowsWhere, readVoting } from "@/lib/server/awards-store.server";

// A tiny stand-in for Appwrite: just the calls the store makes.
const fake = (impl: Record<string, (params: never) => unknown>) => impl as unknown as TablesDB;

describe("readVoting", () => {
  it("is open with no deadline when nobody has set a window yet", async () => {
    const db = fake({
      getRow: () => {
        throw new AppwriteException("not found", 404, "row_not_found");
      },
    });
    expect(await readVoting(db)).toEqual({ open: true, endsAt: null });
  });

  it("reads the saved window", async () => {
    const db = fake({
      getRow: () => ({ votingOpen: false, votingEndsAt: "2026-12-20T10:00:00.000+00:00" }),
    });
    expect(await readVoting(db)).toEqual({
      open: false,
      endsAt: "2026-12-20T10:00:00.000+00:00",
    });
  });

  it("does NOT pretend voting is open when the table is missing", async () => {
    const db = fake({
      getRow: () => {
        throw new AppwriteException("no table", 404, "table_not_found");
      },
    });
    await expect(readVoting(db)).rejects.toThrow();
  });
});

describe("countVotes", () => {
  it("asks for each nominee's match count, across more than one batch", async () => {
    const ids = Array.from({ length: 23 }, (_, i) => `n${i}`);
    const db = fake({
      listRows: (params: never) => {
        const { queries } = params as { queries: string[] };
        const id = /"(n\d+)"/.exec(queries[0] ?? "")?.[1] ?? "";
        return { total: Number(id.slice(1)) * 2, rows: [] };
      },
    });
    const counts = await countVotes(db, ids);
    expect(Object.keys(counts)).toHaveLength(23);
    expect(counts["n0"]).toBe(0);
    expect(counts["n22"]).toBe(44);
  });
});

describe("deleteRowsWhere", () => {
  it("keeps deleting until nothing is left", async () => {
    let remaining = 250;
    let calls = 0;
    const db = fake({
      deleteRows: () => {
        calls += 1;
        const batch = Math.min(100, remaining);
        remaining -= batch;
        return { total: batch, rows: new Array(batch).fill({}) };
      },
    });
    await deleteRowsWhere(db, "votes", "nomineeId", "x");
    expect(remaining).toBe(0);
    expect(calls).toBe(4);
  });
});
