import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";

export function usePublishers() {
  return useQuery({
    queryKey: queryKeys.reference.publishers,
    queryFn: api.getPublishers,
    staleTime: Infinity,
  });
}

export function useLanguages() {
  return useQuery({
    queryKey: queryKeys.reference.languages,
    queryFn: api.getLanguages,
    staleTime: Infinity,
  });
}

export function useMapPublishers() {
  return useQuery({
    queryKey: queryKeys.reference.mapPublishers,
    queryFn: api.getMapPublishers,
    staleTime: Infinity,
  });
}

export function useSectorConfig() {
  return useQuery({
    queryKey: queryKeys.reference.sectorConfig,
    queryFn: api.getSectorConfig,
    staleTime: Infinity,
  });
}
