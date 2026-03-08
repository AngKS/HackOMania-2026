import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";
import type { Topic } from "@/lib/schemas";

export function useArticles() {
  return useQuery({
    queryKey: queryKeys.articles.all,
    queryFn: api.getArticles,
    staleTime: 30_000,
  });
}

export function useArticle(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.articles.byId(id!),
    queryFn: () => api.getArticle(id!),
    staleTime: 30_000,
    enabled: !!id,
  });
}

export function useArticlesByTopic(topic: Topic) {
  return useQuery({
    queryKey: queryKeys.articles.byTopic(topic),
    queryFn: () => api.getArticlesByTopic(topic),
    staleTime: 30_000,
  });
}

export function useSearchArticles(query: string, topic?: Topic) {
  return useQuery({
    queryKey: queryKeys.articles.search(query, topic),
    queryFn: () => api.searchArticles(query, topic),
    staleTime: 15_000,
    enabled: query.length > 0,
  });
}

export function useArticleBackSources(articleId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.articles.backSources(articleId!),
    queryFn: () => api.getArticleBackSources(articleId!),
    staleTime: 60_000,
    enabled: !!articleId,
  });
}
