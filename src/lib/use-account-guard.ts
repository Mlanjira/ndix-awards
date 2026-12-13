import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { AppwriteException, type Models } from "appwrite";

import { account, isAppwriteConfigured } from "@/lib/appwrite";

export type AccountUser = Models.User<Models.Preferences>;

export type AccountGuard =
  // VITE_APPWRITE_* is missing, so there is nobody to ask.
  | { status: "unconfigured"; user: null; retry: () => void }
  | { status: "loading"; user: null; retry: () => void }
  // Couldn't reach Appwrite (offline, server down). NOT the same as signed out,
  // so the person is kept on the page with a retry instead of being bounced.
  | { status: "error"; user: null; retry: () => void }
  | { status: "ready"; user: AccountUser; retry: () => void };

// Every guarded page used to re-ask Appwrite "who am I?" on mount. Cached for a
// few minutes, hopping between pages reads from memory (no network call, no
// blank screen) while a background refetch keeps it fresh.
const STALE_TIME = 5 * 60 * 1000;

/** The one shared "who is signed in?" query. Reuse it instead of calling account.get(). */
export const accountQueryOptions = queryOptions({
  queryKey: ["account"],
  queryFn: () => account.get(),
  enabled: isAppwriteConfigured,
  staleTime: STALE_TIME,
  retry: false,
});

export function isSignedOutError(err: unknown) {
  return err instanceof AppwriteException && err.code === 401;
}

/**
 * Client-side gate for every page that needs a signed-in voter.
 * No session -> "/login". Real enforcement of anything sensitive still has to
 * happen on the server; this only decides what the browser shows.
 */
export function useAccountGuard(): AccountGuard {
  const navigate = useNavigate();
  const query = useQuery(accountQueryOptions);

  const signedOut = query.isError && isSignedOutError(query.error);

  useEffect(() => {
    if (signedOut) void navigate({ to: "/login", replace: true });
  }, [signedOut, navigate]);

  const retry = () => void query.refetch();

  if (!isAppwriteConfigured) return { status: "unconfigured", user: null, retry };
  if (query.isSuccess) return { status: "ready", user: query.data, retry };
  if (query.isError && !signedOut) return { status: "error", user: null, retry };
  return { status: "loading", user: null, retry };
}
