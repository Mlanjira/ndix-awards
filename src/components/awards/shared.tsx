import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  LogOut,
  Settings2,
  Share2,
  ShieldAlert,
  Trophy,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Category, VotingSettings } from "@/lib/awards";
import { ballotProgress } from "@/lib/ballot";
import { logout } from "@/lib/logout";
import { isAdmin } from "@/lib/roles";
import { accountQueryOptions, type AccountGuard } from "@/lib/use-account-guard";
import { votingStatus } from "@/lib/voting";

export function Logo({ large = false }: { large?: boolean }) {
  return (
    <Link
      to="/"
      aria-label="Ndirande Awards home"
      className={`brand ${large ? "brand-large" : ""}`}
    >
      <span className="brand-symbol">
        <Trophy strokeWidth={1.7} />
      </span>
      <span className="brand-wordmark">
        NDIRANDE<span>AWARDS</span>
      </span>
    </Link>
  );
}

export function Header({ back = false }: { back?: boolean }) {
  // Same cached query the sign-in guard uses, so this costs no extra request.
  const { data: user } = useQuery(accountQueryOptions);
  return (
    <header className="site-header">
      <div className="header-inner">
        <Logo />
        <div className="flex gap-2">
          {isAdmin(user) && (
            <Button variant="ghost" asChild>
              <Link to="/admin">
                <Settings2 />
                Admin
              </Link>
            </Button>
          )}
          <Button variant="outline" onClick={() => void logout()}>
            <LogOut />
            Logout
          </Button>
        </div>
      </div>
      {back && (
        <div className="back-row">
          <Link to="/" className="back-link">
            <ArrowLeft size={17} /> Back to categories
          </Link>
        </div>
      )}
    </header>
  );
}

export function Status({ voting }: { voting: VotingSettings | undefined }) {
  if (!voting) return null;
  return (
    <div className="status">
      <span className="status-dot" />
      {votingStatus(voting)}
    </div>
  );
}

export function ShareButton() {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = new URL("/", window.location.origin).href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Ndirande Awards",
          text: "Celebrate Ndirande. Vote for your favourites.",
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") setCopied(false);
    }
  }
  return (
    <Button variant="outline" onClick={share}>
      <Share2 />
      {copied ? "Link copied" : "Share"}
      <span className="sr-only" aria-live="polite">
        {copied ? "Link copied" : ""}
      </span>
    </Button>
  );
}

export function BallotProgress({
  ballot,
  categories,
}: {
  ballot: Record<string, string>;
  categories: Category[];
}) {
  const { voted: count, total, complete } = ballotProgress(ballot, categories);
  return (
    <section className="ballot-panel" aria-label="Your ballot">
      <div className="ballot-top">
        <div className="ballot-label">
          <span className="small-icon">
            <Check size={18} />
          </span>
          <h2>Your ballot</h2>
        </div>
        <span className="ballot-count">
          <strong>{count}</strong> of {total} voted
        </span>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Ballot progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={count}
      >
        <svg className="progress-svg" width="100%" height="8" aria-hidden="true">
          <rect
            className="progress-fill"
            width={`${total ? (count / total) * 100 : 0}%`}
            height="8"
            rx="4"
          />
        </svg>
      </div>
      <div className="ballot-bottom">
        {complete ? (
          <>
            <span>
              <Check size={15} /> Ballot complete. Thank you for voting!
            </span>
            <ShareButton />
          </>
        ) : (
          <>
            <p>
              {count === 0
                ? "Your voice matters. Make it count."
                : "Keep going. Your community is counting on you."}
            </p>
            <span>
              {total - count} to go <ArrowUpRight size={15} />
            </span>
          </>
        )}
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <span>NDIRANDE. OUR PEOPLE. OUR PRIDE.</span>
      <span>Ndirande Awards</span>
    </footer>
  );
}

export function Loading() {
  return (
    <div className="loading-screen">
      <Trophy className="animate-pulse" />
      <span>NDIRANDE AWARDS</span>
    </div>
  );
}

/** What a guarded page shows until the sign-in check says it's safe to render. */
export function GuardScreen({ guard }: { guard: AccountGuard }) {
  if (guard.status === "unconfigured") {
    return (
      <main className="empty-page">
        <Logo />
        <h1>NOT CONNECTED YET</h1>
        <p>
          Ndirande Awards isn't connected to its database yet. The site owner needs to finish
          SETUP.md.
        </p>
      </main>
    );
  }
  if (guard.status === "error") {
    return <LoadError retry={guard.retry} />;
  }
  return <Loading />;
}

/** Shown when the ballot couldn't be loaded. The real error is in the console. */
export function LoadError({ retry }: { retry: () => void }) {
  return (
    <main className="empty-page">
      <Logo />
      <h1>COULDN'T LOAD</h1>
      <p>We couldn't reach the server. Check your connection and try again.</p>
      <Button onClick={retry}>Try again</Button>
    </main>
  );
}

/**
 * Shown instead of a page the signed-in voter isn't allowed to open.
 * `onRecheck` re-asks Appwrite for the account, so someone who was just made an
 * admin can get in without logging out and back in.
 */
export function AccessDenied({ onRecheck }: { onRecheck?: () => void }) {
  return (
    <main className="empty-page">
      <Logo />
      <ShieldAlert size={44} aria-hidden="true" />
      <h1>ACCESS DENIED</h1>
      <p>This area is for the Ndirande Awards team only. Your account doesn't have access.</p>
      <Button asChild>
        <Link to="/">Back to the ballot</Link>
      </Button>
      {onRecheck && (
        <button
          type="button"
          onClick={onRecheck}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          I was just given access — check again
        </button>
      )}
    </main>
  );
}
