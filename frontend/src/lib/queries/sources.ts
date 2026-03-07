import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";

export function useSources() {
  return useQuery({
    queryKey: queryKeys.sources.all,
    queryFn: api.getSources,
    staleTime: Infinity,
  });
}

export function useSource(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.sources.byId(id!),
    queryFn: () => api.getSource(id!),
    staleTime: Infinity,
    enabled: !!id,
  });
}
