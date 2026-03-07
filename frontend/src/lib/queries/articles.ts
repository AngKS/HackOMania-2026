import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";
import type { Topic } from "@/lib/schemas";

export function useArticles() {
  return useQuery({
    queryKey: queryKeys.articles.all,
    queryFn: api.getArticles,
    staleTime: Infinity,
  });
}

export function useArticle(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.articles.byId(id!),
    queryFn: () => api.getArticle(id!),
    staleTime: Infinity,
    enabled: !!id,
  });
}

export function useArticlesByTopic(topic: Topic) {
  return useQuery({
    queryKey: queryKeys.articles.byTopic(topic),
    queryFn: () => api.getArticlesByTopic(topic),
    staleTime: Infinity,
  });
}
