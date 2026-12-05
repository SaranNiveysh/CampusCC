"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getProductivityWorkspace } from "@/lib/repositories/productivity/repository";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export const PRODUCTIVITY_WORKSPACE_QUERY_KEY = [
  "productivity-workspace",
] as const;

export function useProductivityWorkspace(userId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [...PRODUCTIVITY_WORKSPACE_QUERY_KEY, userId],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        throw new Error(
          "Supabase is not configured. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
        );
      }
      return getProductivityWorkspace(supabase, userId);
    },
    enabled: Boolean(userId),
  });

  function invalidate() {
    return queryClient.invalidateQueries({
      queryKey: [...PRODUCTIVITY_WORKSPACE_QUERY_KEY, userId],
    });
  }

  return {
    ...query,
    invalidate,
  };
}
