import { describe, expect, it } from "vitest";

import type { Category } from "@/lib/awards";
import { firstName, initials } from "@/lib/awards";
import { ballotProgress, resultsFor, sanitizeBallot, totalVotes } from "@/lib/ballot";

const nominee = (id: string, categoryId: string) => ({
  id,
  categoryId,
  name: id,
  tagline: "",
  accent: "coral" as const,
  position: 0,
});

const gospel: Category = {
  id: "gospel",
  title: "Gospel",
  blurb: "",
  accent: "coral",
  position: 0,
  nominees: [nominee("a", "gospel"), nominee("b", "gospel"), nominee("c", "gospel")],
};
const artist: Category = {
  id: "artist",
  title: "Artist",
  blurb: "",
  accent: "mustard",
  position: 1,
  nominees: [nominee("x", "artist"), nominee("y", "artist")],
};
const catalog = [gospel, artist];

describe("sanitizeBallot", () => {
  it("keeps valid picks", () => {
    expect(sanitizeBallot({ gospel: "a", artist: "y" }, catalog)).toEqual({
      gospel: "a",
      artist: "y",
    });
  });
  it("drops picks from the wrong category, unknown categories and wrong types", () => {
    expect(sanitizeBallot({ gospel: "x", unknown: "a", artist: 7 }, catalog)).toEqual({});
  });
  it("copes with junk input", () => {
    expect(sanitizeBallot(null, catalog)).toEqual({});
    expect(sanitizeBallot("nope", catalog)).toEqual({});
  });
});

describe("resultsFor", () => {
  it("turns counts into percentages that add up to 100", () => {
    const rows = resultsFor(gospel, { a: 3, b: 1 });
    expect(rows.map((r) => r.count)).toEqual([3, 1, 0]);
    expect(rows.map((r) => r.percentage)).toEqual([75, 25, 0]);
    expect(totalVotes(rows)).toBe(4);
  });
  it("shows zero, not NaN, when nobody has voted", () => {
    expect(resultsFor(gospel, {}).map((r) => r.percentage)).toEqual([0, 0, 0]);
  });
  it("ignores negative counts", () => {
    expect(resultsFor(gospel, { a: -5 })[0]?.count).toBe(0);
  });
});

describe("ballotProgress", () => {
  it("counts picks and knows when the ballot is complete", () => {
    expect(ballotProgress({ gospel: "a" }, catalog)).toEqual({
      voted: 1,
      total: 2,
      complete: false,
    });
    expect(ballotProgress({ gospel: "a", artist: "x" }, catalog).complete).toBe(true);
  });
  it("never calls an empty ballot complete", () => {
    expect(ballotProgress({}, []).complete).toBe(false);
  });
});

describe("name helpers", () => {
  it("makes badges", () => {
    expect(initials("The Redeemed Singers")).toBe("RS");
    expect(initials("Chikondi Moyo")).toBe("CM");
    expect(initials("Tadala")).toBe("T");
  });
  it("picks a first name, with a fallback", () => {
    expect(firstName("Chikondi Moyo")).toBe("Chikondi");
    expect(firstName("  ")).toBe("friend");
    expect(firstName(null)).toBe("friend");
  });
});
