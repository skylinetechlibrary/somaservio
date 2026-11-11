import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList, MoreVertical, Paperclip } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/learner/shared";
import AssessmentSubmissionsDialog from "@/components/teacher/AssessmentSubmissionsDialog";
import { ASSESSMENT_FORMATS } from "@/lib/assessments";
import { audienceLabel } from "@/lib/assessment-audience";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const fmt = (v: string) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const formatLabel = (f?: string | null) => ASSESSMENT_FORMATS.find((x) => x.id === f)?.label ?? "Quiz";

/** Teacher-owned assignments/exams with publish, delete and submissions actions. */
export default function AssessmentList({ rows, loading, emptyTitle, emptyHint }: { rows: any[]; loading: boolean; emptyTitle: string; emptyHint?: string }) {
  const qc = useQueryClient();
  const [viewing, setViewing] = useState<any | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["teacher-assignments"] });

  const setActive = async (q: any, is_active: boolean) => {
    const { error } = await (supabase as any).from("school_quizzes").update({ is_active }).eq("id", q.id);
    if (error) { toast.error("Could not update"); return; }
    toast.success(is_active ? "Published to learners" : "Closed");
    refresh();
  };
  const remove = async (q: any) => {
    if (!window.confirm(`Delete "${q.title}"? Learner submissions will remain stored.`)) return;
    const { error } = await (supabase as any).from("school_quizzes").delete().eq("id", q.id);
    if (error) { toast.error("Could not delete — learners may already have submitted."); return; }
    toast.success("Deleted");
    refresh();
  };

  if (loading) return <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}</div>;
  if (!rows.length) return <EmptyState icon={ClipboardList} title={emptyTitle} hint={emptyHint} />;

  return (
    <>
      <ul className="space-y-2">
        {rows.map((q) => (
          <li key={q.id} className="flex items-center gap-3 rounded-xl border border-border/60 p-3">
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-sm font-medium">{q.title}</span>
                {q.attachment_path && <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {[q.class_name || "Whole school", audienceLabel(q.target_audience), q.subject, q.topic, q.term].filter(Boolean).join(" • ")}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {formatLabel(q.assessment_format)} · {q.total_marks ?? 0} marks
                {q.due_at ? ` · Due ${fmt(q.due_at)}` : ` · ${fmt(q.created_at)}`}
              </span>
            </span>
            <Button size="sm" variant="outline" className="hidden h-8 rounded-lg sm:inline-flex" onClick={() => setViewing(q)}>Submissions</Button>
            <Badge variant={q.is_active ? "default" : "secondary"} className="shrink-0 text-[10px]">{q.is_active ? "Active" : "Draft"}</Badge>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="More actions"><MoreVertical className="h-4 w-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setViewing(q)}>Submissions</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setActive(q, !q.is_active)}>{q.is_active ? "Close" : "Publish"}</DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onClick={() => remove(q)}>Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
      <AssessmentSubmissionsDialog quiz={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
