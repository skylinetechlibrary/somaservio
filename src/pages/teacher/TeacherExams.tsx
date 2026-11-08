import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, Plus } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Button } from "@/components/ui/button";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";
import CreateAssessmentDialog from "@/components/teacher/CreateAssessmentDialog";
import AssessmentList from "@/components/teacher/AssessmentList";

const TeacherExams = () => {
  const qc = useQueryClient();
  const { workspace, activeSchoolId } = useTeacherContext();
  const { assignments } = useTeacherDashboard();
  const [creating, setCreating] = useState(false);
  const exams = ((assignments.data?.quizzes as any[]) || []).filter((q) => q.quiz_type === "exam");

  return (
    <div>
      <PageHeading
        title="Exams"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={
          activeSchoolId ? (
            <Button size="sm" className="rounded-xl" onClick={() => setCreating(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Create Exam
            </Button>
          ) : undefined
        }
      />
      <SectionCard>
        {!activeSchoolId ? (
          <EmptyState icon={FileText} title="Choose a school" hint="Switch to a school workspace to set exams." />
        ) : (
          <AssessmentList
            rows={exams}
            loading={assignments.isLoading}
            emptyTitle="No exams yet"
            emptyHint="Type the questions, generate them with AI, or upload a question paper."
          />
        )}
      </SectionCard>

      <CreateAssessmentDialog
        open={creating}
        onOpenChange={setCreating}
        mode="exam"
        onCreated={() => void qc.invalidateQueries({ queryKey: ["teacher-assignments"] })}
      />
    </div>
  );
};

export default TeacherExams;
