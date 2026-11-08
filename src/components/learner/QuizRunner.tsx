import { useCallback, useEffect, useState } from "react";
import { Clock, CheckCircle2, Paperclip, Hourglass } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { autoScore, kindOf, type AnswerValue, type AssessmentQuestion } from "@/lib/assessments";
import { downloadResourceFile } from "@/lib/library-download";
import { toast } from "sonner";

export type QuizQuestion = AssessmentQuestion;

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
  assessment_format?: string | null;
  instructions?: string | null;
  attachment_path?: string | null;
  attachment_name?: string | null;
  due_at?: string | null;
}

const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

type Result = { score: number; total: number; percentage: number | null };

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
  const [answers, setAnswers] = useState<AnswerValue[]>([]);
  const [fileAnswer, setFileAnswer] = useState("");
  const [timeLeft, setTimeLeft] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [saving, setSaving] = useState(false);

  const questions = quiz?.questions || [];
  const uploadOnly = questions.length === 0;

  useEffect(() => {
    if (!quiz) return;
    setAnswers(quiz.questions.map((q) => (kindOf(q) === "mcq" ? -1 : "")));
    setFileAnswer("");
    setTimeLeft((quiz.time_limit_minutes || 0) * 60);
    setResult(null);
  }, [quiz]);

  const submit = useCallback(async () => {
    if (!quiz || !learnerId || result || saving) return;
    setSaving(true);
    const r = uploadOnly
      ? { score: 0, total: quiz.total_marks || 0, needsMarking: true, percentage: null }
      : autoScore(quiz.questions, answers);
    const payload = uploadOnly ? [fileAnswer] : answers;
    const { error } = await supabase.from("school_quiz_attempts").insert({
      quiz_id: quiz.id,
      learner_id: learnerId,
      answers: payload as any,
      score: r.score,
      total_marks: r.total,
      percentage: r.percentage,
      completed_at: new Date().toISOString(),
      time_spent_seconds: Math.max(0, (quiz.time_limit_minutes || 0) * 60 - timeLeft),
    });
    setSaving(false);
    if (error) { toast.error("Could not submit. Please try again."); return; }
    setResult({ score: r.score, total: r.total, percentage: r.percentage });
    onCompleted?.(quiz.id);
  }, [quiz, learnerId, answers, fileAnswer, timeLeft, result, saving, uploadOnly, onCompleted]);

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

  const answered = answers.filter((a) => (typeof a === "number" ? a >= 0 : !!a && String(a).trim())).length;

  return (
    <Dialog open={!!quiz} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 pr-6">
            <span className="truncate">{quiz?.title}</span>
            {!result && (quiz?.time_limit_minutes || 0) > 0 && (
              <Badge variant={timeLeft < 60 ? "destructive" : "outline"} className="font-mono">
                <Clock className="mr-1 h-3 w-3" />{formatTime(timeLeft)}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {[quiz?.subject, quiz?.class_name, quiz?.total_marks ? `${quiz.total_marks} marks` : null].filter(Boolean).join(" • ")}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4 py-4 text-center">
            {result.percentage === null ? (
              <>
                <Hourglass className="mx-auto h-14 w-14 text-primary" />
                <h3 className="text-lg font-bold">Submitted</h3>
                <p className="text-sm text-muted-foreground">
                  {result.score > 0 ? `${result.score} marks from multiple choice so far. ` : ""}
                  Your teacher will mark the written answers.
                </p>
              </>
            ) : (
              <>
                <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
                <h3 className="text-2xl font-bold">{result.score}/{result.total}</h3>
                <Progress value={result.percentage} className="h-3" />
                <p className="text-lg font-medium">{result.percentage}%</p>
              </>
            )}
            <Button onClick={onClose}>Close</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {(quiz?.instructions || quiz?.description) && (
              <p className="whitespace-pre-line rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">{quiz?.instructions || quiz?.description}</p>
            )}
            {quiz?.attachment_path && (
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start rounded-xl"
                onClick={() => void downloadResourceFile({ id: quiz.id, title: quiz.attachment_name || quiz.title, file_path: quiz.attachment_path }, "school_resources")}
              >
                <Paperclip className="mr-2 h-4 w-4" />
                <span className="truncate">{quiz.attachment_name || "Download question paper"}</span>
              </Button>
            )}

            {uploadOnly ? (
              <Textarea
                value={fileAnswer}
                onChange={(e) => setFileAnswer(e.target.value)}
                placeholder="Type your answers here…"
                className="min-h-[160px]"
              />
            ) : (
              questions.map((q, qi) => (
                <Card key={qi} className="rounded-xl">
                  <CardContent className="space-y-2 pb-3 pt-4">
                    <p className="whitespace-pre-line text-sm font-medium">
                      <span className="mr-1 text-muted-foreground">Q{qi + 1}.</span>
                      {q.question}
                      <span className="ml-1 text-xs text-muted-foreground">({q.marks} marks)</span>
                    </p>
                    {kindOf(q) === "mcq" ? (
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
                    ) : (
                      <Textarea
                        value={String(answers[qi] ?? "")}
                        onChange={(e) => setAnswers((prev) => { const next = [...prev]; next[qi] = e.target.value; return next; })}
                        placeholder="Type your answer…"
                        className={kindOf(q) === "typed" ? "min-h-[120px]" : "min-h-[72px]"}
                      />
                    )}
                  </CardContent>
                </Card>
              ))
            )}
            <Button onClick={submit} className="w-full" disabled={saving || (uploadOnly && !fileAnswer.trim())}>
              {saving ? "Submitting…" : uploadOnly ? "Submit answers" : `Submit (${answered}/${questions.length} answered)`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default QuizRunner;
