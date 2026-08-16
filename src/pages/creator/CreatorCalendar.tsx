import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarDays } from "lucide-react";
import { useCurrentUserId } from "@/hooks/useCreatorDashboard";

const CreatorCalendar = () => {
  const userId = useCurrentUserId();
  const { data, isLoading } = useQuery({
    queryKey: ["creator-calendar", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [scheduled, lives] = await Promise.all([
        supabase
          .from("scheduled_sessions")
          .select("id, title, subject, scheduled_for")
          .eq("teacher_id", userId!)
          .order("scheduled_for")
          .limit(50),
        supabase
          .from("live_sessions")
          .select("id, title, subject, created_at")
          .eq("teacher_id", userId!)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);
      return [
        ...(((scheduled.data as any[]) || []).map((s) => ({ id: s.id, title: s.title, subject: s.subject, at: s.scheduled_for, kind: "Scheduled" }))),
        ...(((lives.data as any[]) || []).map((s) => ({ id: s.id, title: s.title, subject: s.subject, at: s.created_at, kind: "Live lesson" }))),
      ].sort((a, b) => (b.at || "").localeCompare(a.at || ""));
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold tracking-tight">Calendar</h1>
      <div className="rounded-2xl border border-border/70 bg-background">
        {isLoading ? (
          <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : !data?.length ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center">
            <CalendarDays className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium">Nothing scheduled</p>
            <p className="text-xs text-muted-foreground">Your live lessons and sessions will show up here.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {data.map((e) => (
              <li key={`${e.kind}-${e.id}`} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{e.title}</p>
                  <p className="text-xs text-muted-foreground">{e.subject} · {e.kind}</p>
                </div>
                <span className="ml-auto text-xs text-muted-foreground">{e.at ? new Date(e.at).toLocaleString() : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default CreatorCalendar;
