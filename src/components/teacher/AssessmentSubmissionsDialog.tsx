import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ClipboardList, Hourglass } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/learner/shared";
import { supabase } from "@/integrations/supabase/client";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";
import { kindOf, markedPercentage, type AssessmentQuestion } from "@/lib/assessments";
import { toast } from "sonner";

interface Quiz {
  id: string;
  title: string;
  total_marks: number | null;
  questions: AssessmentQuestion[] | null;
}

/** Lists learner submissions for one assessment and lets the teacher mark written answers. */
export default function AssessmentSubmissionsDialog({ quiz, onClose }: { quiz: Quiz | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { learners } = useTeacherDashboard();
  const [openId, setOpenId] = useState<string | null>(null);
  const [score, setScore] = useState("");
  const [saving, setSaving] = useState(false);

  const names = useMemo(() => new Map((learners.data || []).map((l) => [l.id, l])), [learners.data]);

  const attempts = useQuery({
    queryKey: ["teacher-attempts", quiz?.id],
    enabled: !!quiz,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("school_quiz_attempts")
        .select("id, learner_id, answers, score, total_marks, percentage, completed_at, created_at")
        .eq("quiz_id", quiz!.id)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data as any[]) || [];
    },
  });

  useEffect(() => { setOpenId(null); }, [quiz?.id]);

  const total = quiz?.total_marks ?? 0;
  const questions = quiz?.questions || [];

  const saveMark = async (attemptId: string) => {
    const value = Math.min(Math.max(Math.round(Number(score)), 0), total);
    if (!Number.isFinite(value)) { toast.error("Enter a valid score"); return; }
    setSaving(true);
    const { error } = await (supabase as any)
      .from("school_quiz_attempts")
      .update({ score: value, percentage: markedPercentage(value, total) })
      .eq("id", attemptId);
    setSaving(false);
    if (error) { toast.error("Could not save the mark"); return; }
    toast.success("Mark saved");
    void qc.invalidateQueries({ queryKey: ["teacher-attempts", quiz?.id] });
    void qc.invalidateQueries({ queryKey: ["teacher-performance"] });
    setOpenId(null);
  };

  const rows = attempts.data || [];

  return (
    <Dialog open={!!quiz} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="truncate pr-6">{quiz?.title}</DialogTitle>
          <DialogDescription>{rows.length} submission{rows.length === 1 ? "" : "s"} · {total} marks</DialogDescription>
        </DialogHeader>

        {attempts.isLoading ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No submissions yet" />
        ) : (
          <ul className="space-y-2">
            {rows.map((a) => {
              const learner = names.get(a.learner_id);
              const needsMarking = a.percentage === null;
              const expanded = openId === a.id;
              const answers: any[] = Array.isArray(a.answers) ? a.answers : [];
              return (
                <li key={a.id} className="rounded-xl border border-border/60 p-3">
                  <div className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{learner?.full_name || "Learner"}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[learner?.class_name, new Date(a.completed_at || a.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" • ")}
                      </span>
                    </span>
                    {needsMarking ? (
                      <Badge variant="outline" className="gap-1 text-[10px]"><Hourglass className="h-3 w-3" />To mark</Badge>
                    ) : (
                      <Badge variant="secondary" className="gap-1 text-[10px]"><CheckCircle2 className="h-3 w-3" />{a.score}/{a.total_marks || total} · {Math.round(Number(a.percentage))}%</Badge>
                    )}
                    <Button size="sm" variant="ghost" className="h-8" onClick={() => { setOpenId(expanded ? null : a.id); setScore(String(a.score ?? 0)); }}>
                      {expanded ? "Hide" : needsMarking ? "Mark" : "View"}
                    </Button>
                  </div>

                  {expanded && (
                    <div className="mt-3 space-y-2 border-t border-border/60 pt-3">
                      {questions.length === 0 ? (
                        <p className="whitespace-pre-line rounded-lg bg-muted/60 p-2 text-sm">{String(answers[0] ?? "") || "No answer typed."}</p>
                      ) : (
                        questions.map((q, i) => {
                          const ans = answers[i];
                          const mcq = kindOf(q) === "mcq";
                          const correct = mcq && ans === q.correct_answer;
                          return (
                            <div key={i} className="rounded-lg bg-muted/40 p-2 text-xs">
                              <p className="font-medium">Q{i + 1}. {q.question} <span className="text-muted-foreground">({q.marks})</span></p>
                              {mcq ? (
                                <p className={correct ? "text-emerald-600" : "text-destructive"}>
                                  {typeof ans === "number" && ans >= 0 ? `${String.fromCharCode(65 + ans)}. ${q.options[ans] ?? ""}` : "No answer"}
                                  {correct ? " ✓" : ` ✗ (correct: ${String.fromCharCode(65 + q.correct_answer)})`}
                                </p>
                              ) : (
                                <>
                                  <p className="whitespace-pre-line">{String(ans ?? "") || "No answer"}</p>
                                  {q.answer && <p className="mt-1 whitespace-pre-line text-muted-foreground">Guide: {q.answer}</p>}
                                </>
                              )}
                            </div>
                          );
                        })
                      )}
                      <div className="flex items-center gap-2">
                        <Input type="number" min={0} max={total} value={score} onChange={(e) => setScore(e.target.value)} className="h-8 w-24" aria-label="Total score" />
                        <span className="text-xs text-muted-foreground">/ {total}</span>
                        <Button size="sm" className="ml-auto h-8" disabled={saving} onClick={() => saveMark(a.id)}>Save mark</Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
