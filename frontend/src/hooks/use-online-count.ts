import { useQuery } from "@tanstack/react-query";
import { queryKeys, api } from "@/lib/queries";

export function useOnlineCount() {
  return useQuery({
    queryKey: queryKeys.activity.online,
    queryFn: () => api.getOnlineCount(),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
}
