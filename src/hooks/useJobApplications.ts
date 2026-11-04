import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** One shared, user-scoped application lookup for listings, saved jobs and details. */
export function useJobApplications() {
  const [identity, setIdentity] = useState<{ id: string | null; ready: boolean }>({ id: null, ready: false });
  const queryClient = useQueryClient();
  useEffect(() => {
    let active = true;
    let authChanged = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authChanged = true;
      if (active) setIdentity({ id: session?.user.id ?? null, ready: true });
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (active && !authChanged && !error) setIdentity({ id: data.session?.user.id ?? null, ready: true });
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const query = useQuery({
    queryKey: ["my-job-applications", "v2", identity.id],
    enabled: identity.ready && !!identity.id,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const ids: string[] = [];
      if (!identity.id) return ids;
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.from("job_applications")
          .select("job_id").eq("user_id", identity.id).order("id").range(offset, offset + 999);
        if (error) throw error;
        data.forEach(application => ids.push(application.job_id));
        if (data.length < 1000) return ids;
      }
    },
  });
  const appliedJobIds = useMemo(
    () => new Set<string>(Array.isArray(query.data) ? query.data : []),
    [query.data],
  );
  return {
    userId: identity.id,
    appliedJobIds,
    checking: !identity.ready || (!!identity.id && (query.isPending || query.isError)),
    refresh: () => queryClient.invalidateQueries({ queryKey: ["my-job-applications", "v2", identity.id] }),
  };
}