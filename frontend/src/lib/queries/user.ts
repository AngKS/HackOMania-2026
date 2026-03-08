import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";
import { getToken } from "@/lib/auth";

export function useCurrentUser() {
  return useQuery({
    queryKey: queryKeys.user.current,
    queryFn: api.getCurrentUser,
    staleTime: 60_000,
    enabled: !!getToken(),
  });
}

export function useTransactions() {
  return useQuery({
    queryKey: queryKeys.user.transactions,
    queryFn: api.getTransactions,
    staleTime: 30_000,
    enabled: !!getToken(),
  });
}

export function useUserStats() {
  return useQuery({
    queryKey: queryKeys.user.stats,
    queryFn: api.getUserStats,
    staleTime: 60_000,
    enabled: !!getToken(),
  });
}
