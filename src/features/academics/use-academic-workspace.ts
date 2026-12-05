"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getAcademicWorkspace } from "@/lib/repositories/academics/repository";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export const ACADEMIC_WORKSPACE_QUERY_KEY = ["academic-workspace"] as const;

export function useAcademicWorkspace(userId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [...ACADEMIC_WORKSPACE_QUERY_KEY, userId],
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        throw new Error(
          "Supabase is not configured. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
        );
      }
      return getAcademicWorkspace(supabase, userId);
    },
    enabled: Boolean(userId),
  });

  function invalidate() {
    return queryClient.invalidateQueries({
      queryKey: [...ACADEMIC_WORKSPACE_QUERY_KEY, userId],
    });
  }

  return {
    ...query,
    invalidate,
  };
}
