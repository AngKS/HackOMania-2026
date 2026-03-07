import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";

export function useUserVote(roundId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.votes.forRound(roundId!),
    queryFn: () => api.getUserVote(roundId!),
    staleTime: 30_000,
    enabled: !!roundId,
  });
}
