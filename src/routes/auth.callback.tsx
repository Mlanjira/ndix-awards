import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { Loading, Logo } from "@/components/awards/shared";
import { Button } from "@/components/ui/button";
import { account } from "@/lib/appwrite";
import { describeAuthError, type AuthErrorInfo } from "@/lib/auth-errors";
import { consumeOAuthState, SignInStateError, signInWithToken } from "@/lib/session";

type CallbackSearch = {
  userId?: string | undefined;
  secret?: string | undefined;
  state?: string | undefined;
};

const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);

// A sign-in token can be used once. Remember the ones already handled so a
// double render (React strict mode, a re-mount) can't burn it twice.
const handled = new Set<string>();

export const Route = createFileRoute("/auth/callback")({
  validateSearch: (search: Record<string, unknown>): CallbackSearch => ({
    userId: text(search["userId"]),
    secret: text(search["secret"]),
    state: text(search["state"]),
  }),
  head: () => ({ meta: [{ title: "Signing you in · Ndirande Awards" }] }),
  component: Callback,
});

function Callback() {
  const { userId, secret, state } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<AuthErrorInfo | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!userId || !secret) {
      void navigate({ to: "/login", search: { auth: "failed" }, replace: true });
      return;
    }
    if (handled.has(secret)) return;
    handled.add(secret);

    void (async () => {
      try {
        if (!consumeOAuthState(state)) throw new SignInStateError();
        await signInWithToken(userId, secret);
        queryClient.setQueryData(["account"], await account.get());
        await navigate({ to: "/", replace: true });
      } catch (err) {
        console.error(err);
        setError(describeAuthError(err));
      }
    })();
  }, [userId, secret, state, navigate, queryClient]);

  if (!error) return <Loading />;

  return (
    <main className="empty-page">
      <Logo />
      <h1>{error.title}</h1>
      <p>{error.message}</p>
      <Button asChild>
        <Link to="/login">Back to login</Link>
      </Button>
    </main>
  );
}
