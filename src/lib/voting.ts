import type { VotingSettings } from "@/lib/awards";

const DAY_MS = 86_400_000;

function deadline(voting: VotingSettings): number | null {
  if (!voting.endsAt) return null;
  const time = Date.parse(voting.endsAt);
  return Number.isNaN(time) ? null : time;
}

/** True while people can cast or change a vote. The server checks this too. */
export function isVotingOpen(voting: VotingSettings, now: Date = new Date()): boolean {
  if (!voting.open) return false;
  const end = deadline(voting);
  return end === null || now.getTime() < end;
}

/** The little status pill: "Voting open · 25 days left". */
export function votingStatus(voting: VotingSettings, now: Date = new Date()): string {
  if (!isVotingOpen(voting, now)) return "Voting closed";
  const end = deadline(voting);
  if (end === null) return "Voting open";
  const days = Math.ceil((end - now.getTime()) / DAY_MS);
  return days <= 1 ? "Voting open · last day" : `Voting open · ${days} days left`;
}
