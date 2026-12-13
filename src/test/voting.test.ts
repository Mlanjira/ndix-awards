import { describe, expect, it } from "vitest";

import { isVotingOpen, votingStatus } from "@/lib/voting";

const now = new Date("2026-12-13T12:00:00Z");
const inDays = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString();

describe("voting window", () => {
  it("is open with no deadline", () => {
    expect(isVotingOpen({ open: true, endsAt: null }, now)).toBe(true);
    expect(votingStatus({ open: true, endsAt: null }, now)).toBe("Voting open");
  });
  it("counts the days left", () => {
    expect(votingStatus({ open: true, endsAt: inDays(25) }, now)).toBe(
      "Voting open · 25 days left",
    );
    expect(votingStatus({ open: true, endsAt: inDays(1.5) }, now)).toBe(
      "Voting open · 2 days left",
    );
  });
  it("says last day inside the final 24 hours", () => {
    expect(votingStatus({ open: true, endsAt: inDays(0.5) }, now)).toBe("Voting open · last day");
  });
  it("closes at the deadline", () => {
    expect(isVotingOpen({ open: true, endsAt: inDays(-1) }, now)).toBe(false);
    expect(votingStatus({ open: true, endsAt: inDays(-1) }, now)).toBe("Voting closed");
  });
  it("the master switch beats the deadline", () => {
    expect(isVotingOpen({ open: false, endsAt: inDays(10) }, now)).toBe(false);
  });
  it("treats an unreadable deadline as no deadline", () => {
    expect(isVotingOpen({ open: true, endsAt: "garbage" }, now)).toBe(true);
  });
});
