import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Plus } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Button } from "@/components/ui/button";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";
import CreateAssessmentDialog from "@/components/teacher/CreateAssessmentDialog";
import AssessmentList from "@/components/teacher/AssessmentList";

const fmt = (v: string) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const TeacherAssignments = () => {
  const qc = useQueryClient();
  const { workspace, activeSchoolId } = useTeacherContext();
  const { assignments } = useTeacherDashboard();
  const [creating, setCreating] = useState(false);
  const quizzes = ((assignments.data?.quizzes as any[]) || []).filter((q) => q.quiz_type !== "exam");
  const homework = (assignments.data?.homework as any[]) || [];

  return (
    <div className="space-y-4">
      <PageHeading
        title="Assignments"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={
          activeSchoolId ? (
            <Button size="sm" className="rounded-xl" onClick={() => setCreating(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Create Assignment
            </Button>
          ) : undefined
        }
      />

      <SectionCard title="Assignments & quizzes">
        {!activeSchoolId ? (
          <EmptyState icon={ClipboardList} title="Choose a school" hint="Switch to a school workspace to set work for its learners." />
        ) : (
          <AssessmentList
            rows={quizzes}
            loading={assignments.isLoading}
            emptyTitle="No assignments yet"
            emptyHint="Create a multiple choice, structured, typed, AI-generated or uploaded assignment."
          />
        )}
      </SectionCard>

      {homework.length > 0 && (
        <SectionCard title="Homework files">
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
        </SectionCard>
      )}

      <CreateAssessmentDialog
        open={creating}
        onOpenChange={setCreating}
        mode="assignment"
        onCreated={() => void qc.invalidateQueries({ queryKey: ["teacher-assignments"] })}
      />
    </div>
  );
};

export default TeacherAssignments;
