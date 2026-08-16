import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell } from "lucide-react";
import { useCurrentUserId } from "@/hooks/useCreatorDashboard";

const CreatorActivity = () => {
  const userId = useCurrentUserId();
  const { data, isLoading } = useQuery({
    queryKey: ["creator-activity", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase
        .from("notifications")
        .select("id, title, message, created_at, is_read")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(40);
      return (data as any[]) || [];
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold tracking-tight">Activity</h1>
      <div className="rounded-2xl border border-border/70 bg-background">
        {isLoading ? (
          <div className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : !data?.length ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center">
            <Bell className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium">No activity yet</p>
            <p className="text-xs text-muted-foreground">Interactions with your content will appear here.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {data.map((n) => (
              <li key={n.id} className="px-4 py-3">
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-xs text-muted-foreground">{n.message}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default CreatorActivity;
