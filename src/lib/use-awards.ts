import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { adminGetSummary } from "@/lib/admin.functions";
import { castVote, getCatalog, getCategoryResults, getMyBallot } from "@/lib/awards.functions";
import { getJwt } from "@/lib/jwt";

// All of these wait for `enabled` (the sign-in check finishing) before they
// talk to the server, so nothing fires while the session is still unknown.

export function useCatalog(enabled: boolean) {
  return useQuery({
    queryKey: ["catalog"],
    queryFn: async () => getCatalog({ data: { jwt: await getJwt() } }),
    enabled,
    staleTime: 30_000,
  });
}

export function useBallot(enabled: boolean) {
  return useQuery({
    queryKey: ["ballot"],
    queryFn: async () => getMyBallot({ data: { jwt: await getJwt() } }),
    enabled,
    staleTime: 30_000,
  });
}

/** Counts for one category. Comes back `locked` until the voter has voted in it. */
export function useCategoryResults(categoryId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["results", categoryId],
    queryFn: async () => getCategoryResults({ data: { jwt: await getJwt(), categoryId } }),
    enabled,
    staleTime: 10_000,
    refetchInterval: 20_000,
  });
}

export function useCastVote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { categoryId: string; nomineeId: string }) =>
      castVote({ data: { jwt: await getJwt(), ...input } }),
    onSuccess: (result) => {
      if (!result.ok) return;
      void queryClient.invalidateQueries({ queryKey: ["ballot"] });
      void queryClient.invalidateQueries({ queryKey: ["results"] });
    },
  });
}

export function useAdminSummary(enabled: boolean) {
  return useQuery({
    queryKey: ["admin-summary"],
    queryFn: async () => adminGetSummary({ data: { jwt: await getJwt() } }),
    enabled,
    staleTime: 10_000,
  });
}

/** Call after an admin change so every screen picks up the new lineup. */
export function useRefreshAwards() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-summary"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["ballot"] });
    void queryClient.invalidateQueries({ queryKey: ["results"] });
  };
}
