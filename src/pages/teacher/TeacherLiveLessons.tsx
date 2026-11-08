import { useNavigate } from "react-router-dom";
import { Radio } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";
import { useCreatorUpload } from "@/components/creator/CreatorUploadProvider";

const fmt = (v?: string | null) =>
  v ? new Date(v).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

const TeacherLiveLessons = () => {
  const navigate = useNavigate();
  const upload = useCreatorUpload();
  const { workspace } = useTeacherContext();
  const { liveSessions } = useTeacherDashboard();
  const rows = (liveSessions.data as any[]) || [];

  return (
    <div>
      <PageHeading
        title="Live Lessons"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={
          <Button size="sm" className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => upload?.open("live")}>
            <Radio className="mr-1.5 h-4 w-4" /> Go Live
          </Button>
        }
      />
      <SectionCard>
        {liveSessions.isLoading ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Radio} title="No live lessons yet" hint="Sessions you host appear here." />
        ) : (
          <ul className="space-y-2">
            {rows.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl border border-border/60 p-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{s.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[s.class_level, s.subject].filter(Boolean).join(" • ")} · {fmt(s.started_at || s.created_at)}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{s.viewer_count ?? 0} viewers</span>
                {s.is_active ? (
                  <Button size="sm" className="rounded-xl" onClick={() => navigate(`/teacher-dashboard/live/${s.id}`)}>Rejoin</Button>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">Ended</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherLiveLessons;
