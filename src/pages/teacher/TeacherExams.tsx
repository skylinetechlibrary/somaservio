import { FileText } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";

const fmt = (v: string) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const TeacherExams = () => {
  const { workspace } = useTeacherContext();
  const { assignments } = useTeacherDashboard();
  const exams = ((assignments.data?.quizzes as any[]) || []).filter((q) => q.quiz_type === "exam");

  return (
    <div>
      <PageHeading title="Exams" subtitle={workspace?.school?.name || "Personal workspace"} />
      <SectionCard>
        {assignments.isLoading ? (
          <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
        ) : exams.length === 0 ? (
          <EmptyState icon={FileText} title="No exams yet" hint="Exams you set for your classes appear here." />
        ) : (
          <ul className="space-y-2">
            {exams.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-xl border border-border/60 p-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{e.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[e.class_name, e.subject].filter(Boolean).join(" • ")} · {e.total_marks ?? 0} marks · {fmt(e.created_at)}
                  </span>
                </span>
                <Badge variant={e.is_active ? "default" : "secondary"} className="text-[10px]">
                  {e.is_active ? "Active" : "Closed"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherExams;
