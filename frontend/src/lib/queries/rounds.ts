import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";

export function useRounds() {
  return useQuery({
    queryKey: queryKeys.rounds.all,
    queryFn: api.getRounds,
    staleTime: 30_000,
  });
}

export function useRound(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.rounds.byId(id!),
    queryFn: () => api.getRound(id!),
    staleTime: 30_000,
    enabled: !!id,
  });
}

export function useActiveRounds() {
  return useQuery({
    queryKey: queryKeys.rounds.active,
    queryFn: api.getActiveRounds,
    staleTime: 5_000,
    refetchInterval: 10_000,
  });
}

export function useSettledRounds() {
  return useQuery({
    queryKey: queryKeys.rounds.settled,
    queryFn: api.getSettledRounds,
    staleTime: 60_000,
  });
}

export function useRoundForArticle(articleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.rounds.forArticle(articleId!),
    queryFn: () => api.getRoundForArticle(articleId!),
    staleTime: 5_000,
    refetchInterval: 10_000,
    enabled: !!articleId,
  });
}

export function useRoundInsight(roundId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.rounds.insight(roundId!),
    queryFn: () => api.getRoundInsight(roundId!),
    staleTime: 60_000,
    enabled: !!roundId,
  });
}
