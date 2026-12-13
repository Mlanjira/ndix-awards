import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Facebook, LoaderCircle } from "lucide-react";

import { Footer, Loading, Logo } from "@/components/awards/shared";
import { Button } from "@/components/ui/button";
import { isAppwriteConfigured } from "@/lib/appwrite";
import { describeAuthError } from "@/lib/auth-errors";
import { startFacebookLogin } from "@/lib/session";
import { accountQueryOptions } from "@/lib/use-account-guard";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { auth?: "failed" | undefined } => ({
    auth: search["auth"] === "failed" ? "failed" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Welcome · Ndirande Awards" },
      {
        name: "description",
        content: "Log in with Facebook and vote for your Ndirande favourites.",
      },
      { property: "og:title", content: "Welcome · Ndirande Awards" },
      {
        property: "og:description",
        content: "Celebrate Ndirande. Log in and make your voice count.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Login,
});

function Login() {
  const { auth } = Route.useSearch();
  const navigate = useNavigate();
  const account = useQuery(accountQueryOptions);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(
    auth === "failed"
      ? "Facebook sign-in didn't finish. Please try again, and allow Ndirande Awards to see your name and email."
      : null,
  );

  // Already signed in: nothing to do here.
  useEffect(() => {
    if (account.isSuccess) void navigate({ to: "/", replace: true });
  }, [account.isSuccess, navigate]);

  function continueWithFacebook() {
    setProblem(null);
    setBusy(true);
    try {
      // Leaves the page for Facebook. Only an error brings us back here.
      startFacebookLogin();
    } catch (err) {
      setBusy(false);
      setProblem(
        err instanceof Error && err.message.includes("storage")
          ? err.message
          : describeAuthError(err).message,
      );
    }
  }

  if (isAppwriteConfigured && (account.isPending || account.isSuccess)) return <Loading />;

  return (
    <div className="login-page">
      <div className="login-top">
        <span>NDIRANDE'S OWN.</span>
        <span>THE PEOPLE'S CHOICE.</span>
      </div>
      <main className="login-main page-enter">
        <Logo large />
        <div className="login-intro">
          <p className="eyebrow">YOUR COMMUNITY. YOUR CHOICE.</p>
          <h1>WELCOME</h1>
        </div>
        <div className="login-form">
          <Button
            disabled={busy || !isAppwriteConfigured}
            onClick={continueWithFacebook}
            className="w-full"
          >
            {busy ? (
              <>
                <LoaderCircle className="animate-spin" />
                Just a moment…
              </>
            ) : (
              <>
                <Facebook />
                Continue with Facebook
              </>
            )}
          </Button>
          <div aria-live="polite">
            {problem && (
              <p role="alert" className="login-helper text-destructive">
                {problem}
              </p>
            )}
            {!isAppwriteConfigured && (
              <p role="alert" className="login-helper">
                Sign-in isn't connected yet. The site owner needs to finish SETUP.md.
              </p>
            )}
          </div>
        </div>
        <div className="login-note">
          <span className="note-line" />
          <span>A little love for local talent.</span>
          <span className="note-line" />
        </div>
      </main>
      <Footer />
    </div>
  );
}
