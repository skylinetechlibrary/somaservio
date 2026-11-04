import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { loadEmployerApplications } from "@/lib/employer-applications";

export function useEmployerApplications() {
  const [identity, setIdentity] = useState<{ id: string | null; ready: boolean }>({ id: null, ready: false });
  const queryClient = useQueryClient();
  useEffect(() => {
    let active = true;
    let authChanged = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authChanged = true;
      if (active) setIdentity({ id: session?.user.id ?? null, ready: true });
    });
    supabase.auth.getSession().then(({ data }) => {
      if (active && !authChanged) setIdentity({ id: data.session?.user.id ?? null, ready: true });
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const applications = useQuery({
    queryKey: ["employer-applications", identity.id],
    enabled: identity.ready && !!identity.id,
    queryFn: () => loadEmployerApplications(supabase, identity.id ?? ""),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
    // Reconcile missed events, including reconnects and unavailable Realtime.
    refetchInterval: 5000,
  });
  const jobs = useQuery({
    queryKey: ["employer-jobs", identity.id],
    enabled: identity.ready && !!identity.id,
    queryFn: async () => {
      const rows = [];
      if (!identity.id) return rows;
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.from("jobs").select("id, job_title, created_at")
          .eq("user_id", identity.id).order("created_at", { ascending: false }).order("id").range(offset, offset + 999);
        if (error) throw error;
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) return rows;
      }
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
  });
  useEffect(() => {
    if (!identity.id) return;
    const refresh = () => { void queryClient.invalidateQueries({ queryKey: ["employer-applications", identity.id] }); };
    const channel = supabase.channel(`employer-applications-${identity.id}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "job_applications" }, refresh)
      .subscribe(status => { if (status === "SUBSCRIBED") refresh(); });
    return () => { void supabase.removeChannel(channel); };
  }, [identity.id, queryClient]);
  return {
    userId: identity.id,
    ready: identity.ready,
    jobs: identity.id ? jobs.data ?? [] : [],
    applications: identity.id ? applications.data ?? [] : [],
    loading: !identity.ready || (!!identity.id && (jobs.isPending || applications.isPending)),
    error: jobs.error || applications.error,
    refresh: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["employer-applications", identity.id] }),
      queryClient.invalidateQueries({ queryKey: ["employer-jobs", identity.id] }),
    ]),
  };
}