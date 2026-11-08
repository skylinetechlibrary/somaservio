import { useEffect, useMemo, useState } from "react";
import { ClipboardList, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { useLearnerContent } from "@/hooks/useLearnerContent";
import QuizRunner, { type LearnerQuiz } from "@/components/learner/QuizRunner";
import LearnerResourceGrid from "@/components/learner/LearnerResourceGrid";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { visibleToLearner } from "@/lib/assessments";
import { normalizeClassLabel } from "@/lib/class-labels";

const COMPETITION_TYPES = ["competition", "challenge", "contest"];

const LearnerAssignments = () => {
  const { activeSchoolId, enrollment } = useLearnerContext();
  const { resources, loading: resourcesLoading } = useLearnerContent();
  const [quizzes, setQuizzes] = useState<LearnerQuiz[]>([]);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<LearnerQuiz | null>(null);

  useEffect(() => {
    if (!activeSchoolId || !enrollment) return;
    let alive = true;
    (async () => {
      const [quizRes, attemptRes] = await Promise.all<any>([
        (supabase as any).from("school_quizzes")
          .select("id, title, description, subject, class_name, quiz_type, questions, time_limit_minutes, total_marks, assessment_format, instructions, attachment_path, attachment_name, due_at")
          .eq("school_id", activeSchoolId).eq("is_active", true),
        (supabase as any).from("school_quiz_attempts").select("quiz_id").eq("learner_id", enrollment.id),
      ]);
      if (!alive) return;
      // Only assessments for the learner's own class (or set for the whole school).
      setQuizzes(((quizRes.data as LearnerQuiz[]) || []).filter((q) => visibleToLearner(q, enrollment.class_name, normalizeClassLabel)));
      setDone(new Set(((attemptRes.data as any[]) || []).map((a) => a.quiz_id)));
    })();
    return () => { alive = false; };
  }, [activeSchoolId, enrollment]);

  const tasks = useMemo(
    () => quizzes.filter((q) => !COMPETITION_TYPES.includes(q.quiz_type)),
    [quizzes],
  );
  const homework = useMemo(
    () => resources.filter((r) => ["homework", "holiday_package", "assignment"].includes(r.resource_type)),
    [resources],
  );

  return (
    <div className="space-y-4">
      <PageHeading title="Assignments" subtitle="Quizzes, exams and homework set by your teachers" />

      <Tabs defaultValue="quizzes">
        <TabsList className="mb-4 rounded-xl">
          <TabsTrigger value="quizzes">Quizzes & exams</TabsTrigger>
          <TabsTrigger value="homework">Homework files</TabsTrigger>
        </TabsList>

        <TabsContent value="quizzes">
          {tasks.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No assignments right now" hint="New quizzes from your teachers will show up here." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {tasks.map((quiz) => (
                <Card key={quiz.id} className="rounded-2xl border-border/60 shadow-sm">
                  <CardContent className="flex items-center gap-3 p-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <ClipboardList className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{quiz.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[
                          quiz.quiz_type === "exam" ? "Exam" : null,
                          quiz.subject,
                          quiz.questions?.length ? `${quiz.questions.length} questions` : quiz.attachment_path ? "Question paper" : null,
                          quiz.time_limit_minutes ? `${quiz.time_limit_minutes}min` : null,
                          quiz.due_at ? `Due ${new Date(quiz.due_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : null,
                        ].filter(Boolean).join(" • ")}
                      </p>
                    </div>
                    {done.has(quiz.id) ? (
                      <Badge variant="secondary" className="gap-1 text-[10px]"><CheckCircle2 className="h-3 w-3" /> Done</Badge>
                    ) : (
                      <Button size="sm" className="rounded-full" onClick={() => setActive(quiz)}>Start</Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="homework">
          <SectionCard>
            <LearnerResourceGrid items={homework} loading={resourcesLoading} emptyTitle="No homework files" />
          </SectionCard>
        </TabsContent>
      </Tabs>

      <QuizRunner
        quiz={active}
        learnerId={enrollment?.id ?? null}
        onClose={() => setActive(null)}
        onCompleted={(id) => setDone((prev) => new Set(prev).add(id))}
      />
    </div>
  );
};

export default LearnerAssignments;
