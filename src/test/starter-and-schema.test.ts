import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  CATEGORIES_TABLE_ID,
  DATABASE_ID,
  NOMINEES_TABLE_ID,
  PROFILES_TABLE_ID,
  SETTINGS_TABLE_ID,
  VOTES_TABLE_ID,
  isAccent,
} from "@/lib/awards";
import { STARTER_AWARDS } from "@/lib/starter-awards";

type Table = {
  $id: string;
  databaseId: string;
  columns: { key: string; required: boolean }[];
  indexes: { key: string; type: string; columns: string[] }[];
};
const tables = JSON.parse(readFileSync("appwrite/tables.json", "utf8")) as Table[];
const table = (id: string) => tables.find((t) => t.$id === id);
const rowId = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;

describe("starter awards", () => {
  it("has two categories with four nominees each", () => {
    expect(STARTER_AWARDS).toHaveLength(2);
    expect(STARTER_AWARDS.map((c) => c.nominees.length)).toEqual([4, 4]);
  });
  it("uses ids Appwrite accepts as row IDs, all unique", () => {
    const ids = STARTER_AWARDS.flatMap((c) => [c.id, ...c.nominees.map((n) => n.id)]);
    expect(ids.every((id) => rowId.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("only uses known accent colours", () => {
    const accents = STARTER_AWARDS.flatMap((c) => [c.accent, ...c.nominees.map((n) => n.accent)]);
    expect(accents.every(isAccent)).toBe(true);
  });
});

describe("appwrite/tables.json matches the code", () => {
  it("defines every table the server uses, in the right database", () => {
    for (const id of [CATEGORIES_TABLE_ID, NOMINEES_TABLE_ID, VOTES_TABLE_ID, SETTINGS_TABLE_ID]) {
      expect(table(id)?.databaseId).toBe(DATABASE_ID);
    }
  });
  it("has the columns the server reads and writes", () => {
    const keys = (id: string) =>
      table(id)
        ?.columns.map((c) => c.key)
        .sort();
    expect(keys(CATEGORIES_TABLE_ID)).toEqual(["accent", "blurb", "position", "title"]);
    expect(keys(NOMINEES_TABLE_ID)).toEqual([
      "accent",
      "categoryId",
      "name",
      "position",
      "tagline",
    ]);
    expect(keys(VOTES_TABLE_ID)).toEqual(["categoryId", "nomineeId", "userId"]);
    expect(keys(SETTINGS_TABLE_ID)).toEqual(["votingEndsAt", "votingOpen"]);
    expect(keys(PROFILES_TABLE_ID)).toEqual(["email", "facebookId", "name", "pictureUrl"]);
  });
  it("allows one vote per person per category", () => {
    const unique = table(VOTES_TABLE_ID)?.indexes.find((i) => i.type === "unique");
    expect(unique?.columns).toEqual(["userId", "categoryId"]);
  });
  it("saves each Facebook account once, and email stays optional", () => {
    const profiles = table(PROFILES_TABLE_ID);
    expect(profiles?.indexes.find((i) => i.type === "unique")?.columns).toEqual(["facebookId"]);
    expect(profiles?.columns.find((c) => c.key === "email")?.required).toBe(false);
  });
  it("keeps profiles unreadable from the browser", () => {
    expect(
      (table(PROFILES_TABLE_ID) as unknown as { $permissions: string[] }).$permissions,
    ).toEqual([]);
  });
  it("keeps votes unreadable from the browser", () => {
    expect((table(VOTES_TABLE_ID) as unknown as { $permissions: string[] }).$permissions).toEqual(
      [],
    );
  });
});
