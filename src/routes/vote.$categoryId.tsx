import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Check, Lock } from "lucide-react";

import {
  BallotProgress,
  Footer,
  GuardScreen,
  Header,
  LoadError,
  Loading,
  ShareButton,
  Status,
} from "@/components/awards/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { initials, type Nominee } from "@/lib/awards";
import { ballotProgress, resultsFor, sanitizeBallot } from "@/lib/ballot";
import { useAccountGuard } from "@/lib/use-account-guard";
import { useBallot, useCastVote, useCatalog, useCategoryResults } from "@/lib/use-awards";
import { isVotingOpen } from "@/lib/voting";

export const Route = createFileRoute("/vote/$categoryId")({
  head: () => ({
    meta: [
      { title: "Vote · Ndirande Awards" },
      {
        name: "description",
        content: "Find your favourite Ndirande talent on the Ndirande Awards ballot.",
      },
      { property: "og:title", content: "Vote · Ndirande Awards" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Vote,
});

function Vote() {
  const { categoryId } = Route.useParams();
  const guard = useAccountGuard();
  const ready = guard.status === "ready";
  const catalog = useCatalog(ready);
  const ballot = useBallot(ready);
  const castVote = useCastVote();
  const [pending, setPending] = useState<Nominee | null>(null);
  const [success, setSuccess] = useState<{ category: string; name: string } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const category = catalog.data?.categories.find((c) => c.id === categoryId);
  const pickId = ballot.data?.[categoryId];
  // Counts stay locked on the server until this voter has voted here.
  const results = useCategoryResults(categoryId, ready && Boolean(category) && Boolean(pickId));

  if (guard.status !== "ready") return <GuardScreen guard={guard} />;
  if (catalog.isError || ballot.isError) {
    return (
      <LoadError
        retry={() => {
          void catalog.refetch();
          void ballot.refetch();
        }}
      />
    );
  }
  if (!catalog.data || !ballot.data) return <Loading />;

  const { categories, voting } = catalog.data;
  if (!category) {
    return (
      <>
        <Header back />
        <main className="empty-page">
          <h1>CATEGORY NOT FOUND</h1>
          <p>That category isn't on this year's ballot.</p>
          <Button asChild>
            <Link to="/">Back to Home</Link>
          </Button>
        </main>
        <Footer />
      </>
    );
  }

  const picks = sanitizeBallot(ballot.data, categories);
  const pick = category.nominees.find((n) => n.id === picks[category.id]);
  const open = isVotingOpen(voting);
  const index = categories.findIndex((c) => c.id === category.id);
  const other = categories.length > 1 ? categories[(index + 1) % categories.length] : undefined;
  const counts = results.data && !results.data.locked ? results.data.counts : null;
  const rows = resultsFor(category, counts ?? {});
  const { complete } = ballotProgress(picks, categories);

  let hint = "Tap Vote on your favourite. You'll be asked to confirm.";
  if (failure) hint = failure;
  else if (success?.category === category.id) hint = `Vote counted for ${success.name}. Thank you!`;
  else if (!open) hint = "Voting has closed. Thank you for taking part!";
  else if (pick) hint = `You picked ${pick.name}. You can switch until voting closes.`;

  function confirmVote() {
    if (!pending || !category) return;
    const nominee = pending;
    setPending(null);
    setFailure(null);
    castVote.mutate(
      { categoryId: category.id, nomineeId: nominee.id },
      {
        onSuccess: (result) => {
          if (result.ok) setSuccess({ category: category.id, name: nominee.name });
          else setFailure(result.message);
        },
        onError: (err) => {
          console.error(err);
          setFailure("We couldn't save your vote. Check your connection and try again.");
        },
      },
    );
  }

  return (
    <>
      <Header back />
      <main className="page-container vote-page page-enter">
        <section className="vote-intro">
          <Status voting={voting} />
          <p className="eyebrow">THE PEOPLE'S CHOICE</p>
          <h1>{category.title}</h1>
          <p>{category.blurb}</p>
        </section>
        <div className={`hint-bar ${pick ? "is-voted" : ""}`} aria-live="polite">
          {pick && <Check size={19} />}
          <span>{hint}</span>
        </div>
        <div className="nominee-list">
          {rows.map((n) => {
            const selected = n.id === pick?.id;
            return (
              <article key={n.id} className={`nominee-card ${selected ? "selected" : ""}`}>
                <div className="nominee-main">
                  <div className={`nominee-avatar accent-${n.accent}`} aria-hidden="true">
                    {initials(n.name)}
                  </div>
                  <div className="nominee-text">
                    <h2>{n.name}</h2>
                    <p>{n.tagline}</p>
                  </div>
                  <Button
                    variant={selected ? "outline" : "default"}
                    disabled={selected || !open || castVote.isPending}
                    onClick={() => setPending(n)}
                    aria-label={
                      selected
                        ? `Your pick: ${n.name}`
                        : `${pick ? "Switch to" : "Vote:"} ${n.name}`
                    }
                  >
                    {selected ? (
                      <>
                        <Check />
                        Your pick
                      </>
                    ) : (
                      <>
                        {pick ? "Switch" : "Vote"}
                        <ArrowRight />
                      </>
                    )}
                  </Button>
                </div>
                {pick && counts && (
                  <div className="nominee-results">
                    <div className="result-track">
                      <svg width="100%" height="6" aria-hidden="true">
                        <rect
                          className="progress-fill"
                          width={`${n.percentage}%`}
                          height="6"
                          rx="3"
                        />
                      </svg>
                    </div>
                    <div className="result-label">
                      <span>{n.count} votes</span>
                      <strong>{n.percentage.toFixed(1)}%</strong>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        {!pick && (
          <p className="locked-results">
            <Lock size={15} />
            Results unlock after you vote.
          </p>
        )}
        <BallotProgress ballot={picks} categories={categories} />
        <div className="vote-navigation">
          <Button variant="outline" asChild>
            <Link to="/">All categories</Link>
          </Button>
          {other && (
            <Button variant={pick ? "default" : "outline"} asChild>
              <Link to="/vote/$categoryId" params={{ categoryId: other.id }}>
                Next: {other.title}
                <ArrowRight />
              </Link>
            </Button>
          )}
        </div>
        {complete && (
          <div className="complete-message">
            <Check />
            <p>Your ballot is complete. Tell your friends to vote too.</p>
            <ShareButton />
          </div>
        )}
      </main>
      <Footer />
      <AlertDialog
        open={!!pending}
        onOpenChange={(next) => {
          if (!next) setPending(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="confirm-icon">
              <Check />
            </div>
            <AlertDialogTitle>{pick ? "Change your vote?" : "Confirm your vote"}</AlertDialogTitle>
            <AlertDialogDescription>
              Vote for <strong>{pending?.name}</strong> in {category.title}? You can change this
              until voting closes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <AlertDialogAction onClick={confirmVote}>
              Yes, vote
              <Check />
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
