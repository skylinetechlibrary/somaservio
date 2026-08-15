import { useCallback, useEffect, useState } from "react";
import { Clock, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";

export interface QuizQuestion {
  question: string;
  options: string[];
  correct_answer: number;
  marks: number;
}

export interface LearnerQuiz {
  id: string;
  title: string;
  description: string | null;
  subject: string | null;
  class_name: string | null;
  quiz_type: string;
  questions: QuizQuestion[];
  time_limit_minutes: number;
  total_marks: number;
}

const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

const QuizRunner = ({
  quiz,
  learnerId,
  onClose,
  onCompleted,
}: {
  quiz: LearnerQuiz | null;
  learnerId: string | null;
  onClose: () => void;
  onCompleted?: (quizId: string) => void;
}) => {
  const [answers, setAnswers] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [result, setResult] = useState<{ score: number; total: number; percentage: number } | null>(null);

  useEffect(() => {
    if (!quiz) return;
    setAnswers(new Array(quiz.questions.length).fill(-1));
    setTimeLeft((quiz.time_limit_minutes || 0) * 60);
    setResult(null);
  }, [quiz]);

  const submit = useCallback(async () => {
    if (!quiz || !learnerId || result) return;
    let score = 0;
    quiz.questions.forEach((q, i) => { if (answers[i] === q.correct_answer) score += q.marks; });
    const percentage = quiz.total_marks > 0 ? Math.round((score / quiz.total_marks) * 100) : 0;

    await supabase.from("school_quiz_attempts").insert({
      quiz_id: quiz.id,
      learner_id: learnerId,
      answers: answers as any,
      score,
      total_marks: quiz.total_marks,
      percentage,
      completed_at: new Date().toISOString(),
      time_spent_seconds: (quiz.time_limit_minutes || 0) * 60 - timeLeft,
    });

    setResult({ score, total: quiz.total_marks, percentage });
    onCompleted?.(quiz.id);
  }, [quiz, learnerId, answers, timeLeft, result, onCompleted]);

  useEffect(() => {
    if (!quiz || timeLeft <= 0 || result) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) { clearInterval(timer); void submit(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [quiz, timeLeft, result, submit]);

  return (
    <Dialog open={!!quiz} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 pr-6">
            <span className="truncate">{quiz?.title}</span>
            {!result && (
              <Badge variant={timeLeft < 60 ? "destructive" : "outline"} className="font-mono">
                <Clock className="mr-1 h-3 w-3" />{formatTime(timeLeft)}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-4 py-4 text-center">
            <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
            <h3 className="text-2xl font-bold">{result.score}/{result.total}</h3>
            <Progress value={result.percentage} className="h-3" />
            <p className="text-lg font-medium">{result.percentage}%</p>
            <p className="text-sm text-muted-foreground">
              {result.percentage >= 50 ? "Well done! 🎉" : "Keep practicing! 💪"}
            </p>
            <Button onClick={onClose}>Close</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {quiz?.questions.map((q, qi) => (
              <Card key={qi} className="rounded-xl">
                <CardContent className="space-y-2 pb-3 pt-4">
                  <p className="text-sm font-medium">
                    <span className="mr-1 text-muted-foreground">Q{qi + 1}.</span>
                    {q.question}
                    <span className="ml-1 text-xs text-muted-foreground">({q.marks} marks)</span>
                  </p>
                  <div className="space-y-1.5">
                    {q.options.map((opt, oi) => (
                      <label
                        key={oi}
                        className={`flex cursor-pointer items-center gap-2 rounded-md border p-2 text-sm transition-colors ${
                          answers[qi] === oi ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${qi}`}
                          checked={answers[qi] === oi}
                          onChange={() => setAnswers((prev) => { const next = [...prev]; next[qi] = oi; return next; })}
                          className="accent-primary"
                        />
                        <span>{String.fromCharCode(65 + oi)}. {opt}</span>
                      </label>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
            <Button onClick={submit} className="w-full">
              Submit ({answers.filter((a) => a >= 0).length}/{quiz?.questions.length || 0} answered)
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default QuizRunner;
