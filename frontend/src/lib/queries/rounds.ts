import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";

export function useRounds() {
  return useQuery({
    queryKey: queryKeys.rounds.all,
    queryFn: api.getRounds,
    staleTime: Infinity,
  });
}

export function useRound(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.rounds.byId(id!),
    queryFn: () => api.getRound(id!),
    staleTime: Infinity,
    enabled: !!id,
  });
}

export function useActiveRounds() {
  return useQuery({
    queryKey: queryKeys.rounds.active,
    queryFn: api.getActiveRounds,
    staleTime: Infinity,
  });
}

export function useSettledRounds() {
  return useQuery({
    queryKey: queryKeys.rounds.settled,
    queryFn: api.getSettledRounds,
    staleTime: Infinity,
  });
}

export function useRoundForArticle(articleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.rounds.forArticle(articleId!),
    queryFn: () => api.getRoundForArticle(articleId!),
    staleTime: Infinity,
    enabled: !!articleId,
  });
}
