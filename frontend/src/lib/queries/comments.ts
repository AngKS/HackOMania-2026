import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";

export function useCommentsForArticle(articleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.comments.forArticle(articleId!),
    queryFn: () => api.getCommentsForArticle(articleId!),
    staleTime: 30_000,
    enabled: !!articleId,
  });
}

export function useRecentComments(limit: number = 5) {
  return useQuery({
    queryKey: queryKeys.comments.recent(limit),
    queryFn: () => api.getRecentComments(limit),
    staleTime: 30_000,
  });
}
