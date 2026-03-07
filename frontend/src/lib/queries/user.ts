import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./keys";
import { api } from "./api";

export function useCurrentUser() {
  return useQuery({
    queryKey: queryKeys.user.current,
    queryFn: api.getCurrentUser,
    staleTime: Infinity,
  });
}

export function useTransactions() {
  return useQuery({
    queryKey: queryKeys.user.transactions,
    queryFn: api.getTransactions,
    staleTime: Infinity,
  });
}
