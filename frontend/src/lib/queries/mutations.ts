import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { queryKeys } from "./keys";

export function usePlaceVote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.placeVote,
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: queryKeys.rounds.all });
      qc.invalidateQueries({ queryKey: queryKeys.user.current });
      qc.invalidateQueries({ queryKey: queryKeys.user.transactions });
      qc.invalidateQueries({ queryKey: queryKeys.user.stats });
    },
  });
}

export function usePostComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.postComment,
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({
        queryKey: queryKeys.comments.forArticle(variables.articleId),
      });
    },
  });
}

export function useUpvoteComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.upvoteComment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comments"] });
    },
  });
}
