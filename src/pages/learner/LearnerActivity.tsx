import { useEffect, useState } from "react";
import { Bell, Download, ClipboardCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { PageHeading, SectionCard, EmptyState, timeAgo } from "@/components/learner/shared";

interface ActivityItem {
  id: string;
  icon: any;
  title: string;
  detail?: string | null;
  at: string | null;
}

const LearnerActivity = () => {
  const { userId, enrollment } = useLearnerContext();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      setLoading(true);
      const [notifRes, dlRes, attemptRes] = await Promise.all<any>([
        (supabase as any).from("notifications").select("id, type, message, created_at")
          .eq("user_id", userId).order("created_at", { ascending: false }).limit(30),
        (supabase as any).from("downloads")
          .select("id, downloaded_at, resources:resource_id (title)")
          .eq("user_id", userId).order("downloaded_at", { ascending: false }).limit(20),
        enrollment
          ? (supabase as any).from("school_quiz_attempts")
              .select("id, percentage, completed_at, school_quizzes:quiz_id (title)")
              .eq("learner_id", enrollment.id).order("completed_at", { ascending: false }).limit(20)
          : Promise.resolve({ data: [] }),
      ]);
      if (!alive) return;

      const merged: ActivityItem[] = [
        ...(((notifRes.data as any[]) || []).map((n) => ({
          id: `n-${n.id}`, icon: Bell, title: n.message || "Notification", detail: undefined, at: n.created_at,
        }))),
        ...(((dlRes.data as any[]) || []).map((d) => ({
          id: `d-${d.id}`, icon: Download, title: `Downloaded ${d.resources?.title || "a resource"}`, at: d.downloaded_at,
        }))),
        ...(((attemptRes.data as any[]) || []).map((a) => ({
          id: `a-${a.id}`, icon: ClipboardCheck,
          title: `Completed ${a.school_quizzes?.title || "a quiz"}`,
          detail: `Scored ${a.percentage ?? 0}%`, at: a.completed_at,
        }))),
      ].sort((x, y) => new Date(y.at || 0).getTime() - new Date(x.at || 0).getTime());

      setItems(merged);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [userId, enrollment]);

  return (
    <div>
      <PageHeading title="Activity" subtitle="Everything that happened in your learning space" />
      <SectionCard>
        {loading ? (
          <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-muted" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState icon={Bell} title="No activity yet" />
        ) : (
          <ul className="divide-y divide-border/60">
            {items.map((item) => (
              <li key={item.id} className="flex gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <item.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  {item.detail && <p className="line-clamp-2 text-xs text-muted-foreground">{item.detail}</p>}
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground">{timeAgo(item.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
};

export default LearnerActivity;
