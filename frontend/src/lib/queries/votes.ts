import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";

export function useUserVote(roundId: string | undefined, userId?: string) {
  return useQuery({
    queryKey: queryKeys.votes.forRound(roundId!),
    queryFn: () => api.getUserVote(roundId!, userId),
    staleTime: 30_000,
    enabled: !!roundId,
  });
}

export function useRoundVotesDetailed(roundId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.votes.detailedForRound(roundId!),
    queryFn: () => api.getRoundVotesDetailed(roundId!),
    staleTime: 60_000,
    enabled: !!roundId,
  });
}
