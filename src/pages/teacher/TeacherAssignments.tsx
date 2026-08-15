import { ClipboardList } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";

const fmt = (v: string) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const TeacherAssignments = () => {
  const { workspace } = useTeacherContext();
  const { assignments } = useTeacherDashboard();
  const quizzes = (assignments.data?.quizzes as any[]) || [];
  const homework = (assignments.data?.homework as any[]) || [];

  return (
    <div className="space-y-4">
      <PageHeading title="Assignments" subtitle={workspace?.school?.name || "Personal workspace"} />

      <SectionCard title="Quizzes & tests">
        {assignments.isLoading ? (
          <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
        ) : quizzes.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No quizzes created yet" />
        ) : (
          <ul className="space-y-2">
            {quizzes.map((q) => (
              <li key={q.id} className="flex items-center gap-3 rounded-xl border border-border/60 p-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{q.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[q.class_name, q.subject].filter(Boolean).join(" • ")} · {q.total_marks ?? 0} marks · {fmt(q.created_at)}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{q.attempt_count ?? 0} attempts</span>
                <Badge variant={q.is_active ? "default" : "secondary"} className="text-[10px]">
                  {q.is_active ? "Active" : "Closed"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="Homework & tasks">
        {homework.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No homework posted yet" />
        ) : (
          <ul className="space-y-2">
            {homework.map((h) => (
              <li key={h.id} className="rounded-xl border border-border/60 p-3">
                <p className="truncate text-sm font-medium">{h.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {[h.class_name, h.subject].filter(Boolean).join(" • ")} · {fmt(h.created_at)}
                </p>
                {h.description && <p className="line-clamp-2 text-xs text-muted-foreground">{h.description}</p>}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherAssignments;
