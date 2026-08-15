import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTeacherContext } from "@/hooks/useTeacherContext";

const TeacherNotifications = () => {
  const { userId } = useTeacherContext();

  const { data, isLoading } = useQuery({
    queryKey: ["teacher-notifications", userId],
    enabled: !!userId,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("notifications")
        .select("id, message, type, is_read, created_at")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(50);
      return (data as any[]) || [];
    },
  });

  return (
    <div>
      <PageHeading title="Notifications" subtitle="Everything addressed to your account" />
      <SectionCard>
        {isLoading ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
        ) : (data || []).length === 0 ? (
          <EmptyState icon={Bell} title="No notifications yet" />
        ) : (
          <ul className="space-y-2">
            {(data || []).map((n) => (
              <li key={n.id} className="flex items-start gap-3 rounded-xl border border-border/60 p-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium capitalize">{(n.type || "notification").replace(/_/g, " ")}</span>
                  <span className="block text-xs text-muted-foreground">{n.message}</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                </span>
                {!n.is_read && <Badge className="text-[10px]">New</Badge>}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherNotifications;
