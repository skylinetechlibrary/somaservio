import { useEffect, useMemo, useState } from "react";
import { Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import QuizRunner, { type LearnerQuiz } from "@/components/learner/QuizRunner";
import { PageHeading, EmptyState } from "@/components/learner/shared";

const COMPETITION_TYPES = ["competition", "challenge", "contest"];

const LearnerCompetitions = () => {
  const { activeSchoolId, enrollment } = useLearnerContext();
  const [quizzes, setQuizzes] = useState<LearnerQuiz[]>([]);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<LearnerQuiz | null>(null);

  useEffect(() => {
    if (!activeSchoolId || !enrollment) return;
    let alive = true;
    (async () => {
      const [quizRes, attemptRes] = await Promise.all<any>([
        (supabase as any).from("school_quizzes")
          .select("id, title, description, subject, class_name, quiz_type, questions, time_limit_minutes, total_marks")
          .eq("school_id", activeSchoolId).eq("is_active", true).in("quiz_type", COMPETITION_TYPES),
        (supabase as any).from("school_quiz_attempts").select("quiz_id").eq("learner_id", enrollment.id),
      ]);
      if (!alive) return;
      setQuizzes((quizRes.data as LearnerQuiz[]) || []);
      setDone(new Set(((attemptRes.data as any[]) || []).map((a) => a.quiz_id)));
    })();
    return () => { alive = false; };
  }, [activeSchoolId, enrollment]);

  const items = useMemo(() => quizzes, [quizzes]);

  return (
    <div>
      <PageHeading title="Competitions" subtitle="School challenges and contests you can enter" />

      {items.length === 0 ? (
        <EmptyState icon={Trophy} title="No competitions running" hint="Your school will publish contests here." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((quiz) => (
            <Card key={quiz.id} className="rounded-2xl border-border/60 shadow-sm">
              <CardContent className="flex items-center gap-3 p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                  <Trophy className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{quiz.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[quiz.subject, `${quiz.questions?.length || 0} questions`].filter(Boolean).join(" • ")}
                  </p>
                </div>
                {done.has(quiz.id) ? (
                  <Badge variant="secondary" className="text-[10px]">Entered</Badge>
                ) : (
                  <Button size="sm" className="rounded-full" onClick={() => setActive(quiz)}>Enter</Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <QuizRunner
        quiz={active}
        learnerId={enrollment?.id ?? null}
        onClose={() => setActive(null)}
        onCompleted={(id) => setDone((prev) => new Set(prev).add(id))}
      />
    </div>
  );
};

export default LearnerCompetitions;
