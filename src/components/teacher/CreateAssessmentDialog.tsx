import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Monitor, School, Users, Plus, Sparkles, Trash2, Upload, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useAIRouter } from "@/hooks/useAIRouter";
import { uploadToR2 } from "@/lib/r2";
import { SUBJECTS } from "@/lib/constants";
import { useAssessmentScope } from "@/hooks/useAssessmentScope";
import { groupByName, singleId, topicText } from "@/lib/assessment-scope";
import AssessmentScopeFields, { emptyScope, termName, type ScopeValue } from "@/components/teacher/AssessmentScopeFields";
import {
  ASSESSMENT_FORMATS, assessmentClassTargets, blankQuestion, kindOf, questionsFromAiExam, totalMarks, validateQuestions,
  type AssessmentFormat, type AssessmentQuestion, type QuestionKind,
} from "@/lib/assessments";
import { AUDIENCE_OPTIONS, audienceCounts, type AssessmentAudience } from "@/lib/assessment-audience";
import type { TeacherLearner } from "@/hooks/useTeacherDashboard";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const KIND_LABEL: Record<QuestionKind, string> = { mcq: "Multiple choice", structured: "Structured", typed: "Typed answer" };
const MAX_FILE = 25 * 1024 * 1024;
const WHOLE_SCHOOL = "__all";
const AUDIENCE_ICON = { all: Users, physical: School, online: Monitor } as const;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "assignment" | "exam";
  onCreated?: () => void;
}

/**
 * One form for teacher assignments and exams: multiple choice, structured,
 * typed, AI-generated (editable before saving) or an uploaded paper.
 */
export default function CreateAssessmentDialog({ open, onOpenChange, mode, onCreated }: Props) {
  const { userId, activeSchoolId, myClasses, subjects: taught } = useTeacherContext();
  const { callAI, isLoading: generating } = useAIRouter();
  const isExam = mode === "exam";

  const [title, setTitle] = useState("");
  const [classId, setClassId] = useState("");
  const [scope, setScope] = useState<ScopeValue>(emptyScope());
  const [instructions, setInstructions] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [duration, setDuration] = useState(isExam ? "60" : "0");
  const [format, setFormat] = useState<AssessmentFormat>("mcq");
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([blankQuestion("mcq")]);
  const [file, setFile] = useState<File | null>(null);
  const [uploadMarks, setUploadMarks] = useState("100");
  const [publish, setPublish] = useState(true);
  const [audience, setAudience] = useState<AssessmentAudience>("all");
  const [aiCounts, setAiCounts] = useState({ mcq: isExam ? 10 : 5, structured: isExam ? 4 : 2, typed: isExam ? 2 : 0 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(""); setClassId(""); setScope(emptyScope()); setInstructions("");
    setDueAt(""); setDuration(isExam ? "60" : "0"); setFormat("mcq"); setQuestions([blankQuestion("mcq")]);
    setFile(null); setUploadMarks("100"); setPublish(true); setAudience("all");
  }, [open, isExam]);

  const selectedClass = myClasses.find((c) => c.id === classId) ?? null;

  // Same cached query as the teacher Learners page: the teacher's own learners only.
  const learners = useQuery({
    queryKey: ["teacher-learners", userId, activeSchoolId],
    enabled: open && !!userId && !!activeSchoolId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<TeacherLearner[]> => {
      const { data, error } = await (supabase.rpc as any)("get_teacher_learners", { _school_id: activeSchoolId });
      if (error) throw error;
      return ((data as any[]) || []) as TeacherLearner[];
    },
  });
  const reach = useMemo(
    () => audienceCounts(learners.data || [], selectedClass ? [selectedClass.name] : myClasses.map((c) => c.name)),
    [learners.data, selectedClass, myClasses],
  );
  const scopeClasses = useMemo(() => (selectedClass ? [selectedClass] : myClasses), [selectedClass, myClasses]);
  const curriculum = useAssessmentScope({
    schoolId: activeSchoolId,
    classes: scopeClasses,
    subject: scope.subject,
    term: scope.term,
    theme: scope.theme,
  });

  // Subjects come from the class's curriculum; subjects the teacher teaches
  // are listed first. Without any configured curriculum, fall back to the
  // teacher's subjects (then the general list) so the form is never empty.
  const subjectOptions = useMemo(() => {
    const taughtSet = new Set(taught.map((s) => s.trim().toLowerCase()));
    const list = curriculum.subjects.length
      ? curriculum.subjects
      : curriculum.loadingSubjects
        ? []
        : groupByName((taught.length ? taught : [...SUBJECTS]).map((name, i) => ({ name, order: i })));
    return [...list].sort((a, b) => Number(taughtSet.has(b.name.toLowerCase())) - Number(taughtSet.has(a.name.toLowerCase())));
  }, [curriculum.subjects, curriculum.loadingSubjects, taught]);

  // Keep the chosen subject valid for the selected class; preselect a taught one.
  useEffect(() => {
    if (!open || curriculum.loadingSubjects) return;
    if (scope.subject && subjectOptions.some((s) => s.name === scope.subject)) return;
    const taughtSet = new Set(taught.map((s) => s.trim().toLowerCase()));
    const preferred = subjectOptions.find((s) => taughtSet.has(s.name.toLowerCase()))?.name ?? "";
    if (preferred !== scope.subject) setScope((s) => ({ ...emptyScope(preferred), term: s.term }));
  }, [open, subjectOptions, curriculum.loadingSubjects, scope.subject, taught]);

  const subject = scope.subject;
  const term = termName(scope.term);
  const topicNames = scope.topics.length ? scope.topics : scope.customTopic.trim() ? [scope.customTopic.trim()] : [];
  const topic = topicText(scope.topics, scope.customTopic);
  const defaultKind: QuestionKind = format === "structured" ? "structured" : format === "typed" ? "typed" : "mcq";
  const marks = format === "upload" ? Number(uploadMarks) || 0 : totalMarks(questions);

  const chooseFormat = (f: AssessmentFormat) => {
    setFormat(f);
    if (f === "mcq" || f === "structured" || f === "typed") {
      // Re-seed an untouched builder with the chosen question type.
      const untouched = questions.every((q) => !q.question.trim());
      if (untouched) setQuestions([blankQuestion(f)]);
    }
  };

  const updateQ = (i: number, patch: Partial<AssessmentQuestion>) =>
    setQuestions((qs) => qs.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));

  const generate = async () => {
    if (!subject) { toast.error("Choose a subject first"); return; }
    const raw = await callAI({
      task: "school_exam",
      messages: [{ role: "user", content: `Create a ${isExam ? "exam" : "class assignment"} for ${selectedClass?.name || "my class"} on ${topic || subject}.` }],
      context: {
        subject,
        classLevel: selectedClass?.name,
        term,
        theme: scope.theme || undefined,
        topics: topicNames,
        duration: `${duration || 60} minutes`,
        mcqCount: aiCounts.mcq,
        structuredCount: aiCounts.structured,
        essayCount: aiCounts.typed,
      },
    });
    if (!raw) return;
    const parsed = questionsFromAiExam(raw);
    // Respect the requested counts per question type.
    const take = (k: QuestionKind, n: number) => parsed.filter((q) => kindOf(q) === k).slice(0, n);
    const picked = [...take("mcq", aiCounts.mcq), ...take("structured", aiCounts.structured), ...take("typed", aiCounts.typed)];
    if (!picked.length) { toast.error("The AI reply couldn't be read. Please try again."); return; }
    setQuestions(picked);
    const topicLabel = topicNames.length === 1 ? ` — ${topicNames[0]}` : topicNames.length > 1 ? ` — ${topicNames.length} topics` : "";
    if (!title.trim()) setTitle(`${subject}${topicLabel} ${isExam ? "Exam" : "Assignment"}`);
    toast.success(`${picked.length} questions generated. Review and edit before saving.`);
  };

  const save = async () => {
    if (!userId || !activeSchoolId) { toast.error("Switch to your school workspace first"); return; }
    if (!title.trim()) { toast.error("Add a title"); return; }
    if (!subject) { toast.error("Choose a subject"); return; }
    if (format === "upload") {
      if (!file) { toast.error("Attach the question paper"); return; }
      if (!(Number(uploadMarks) > 0)) { toast.error("Enter the total marks"); return; }
    } else {
      if (!questions.length) { toast.error("Add at least one question"); return; }
      const errors = validateQuestions(questions);
      if (errors.length) { toast.error(errors[0]); return; }
    }

    setSaving(true);
    try {
      let attachment_path: string | null = null;
      let attachment_name: string | null = null;
      if (file) {
        const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80);
        const path = `assessments/${activeSchoolId}/${userId}/${Date.now()}-${safe}`;
        await uploadToR2("school-resources", path, file, file.type || "application/octet-stream");
        attachment_path = path;
        attachment_name = file.name;
      }
      const base = {
        school_id: activeSchoolId,
        teacher_id: userId,
        title: title.trim(),
        description: instructions.trim() || null,
        instructions: instructions.trim() || null,
        subject,
        subject_id: curriculum.subjectIds.length === 1 ? curriculum.subjectIds[0] : null,
        theme: scope.theme || null,
        theme_id: scope.theme ? singleId(curriculum.themes, [scope.theme]) : null,
        topic,
        topic_id: singleId(curriculum.topics, scope.topics),
        term,
        quiz_type: isExam ? "exam" : "quiz",
        assessment_format: format,
        questions: format === "upload" ? [] : questions.map((q) => ({ ...q, kind: kindOf(q) })),
        total_marks: marks,
        time_limit_minutes: Math.max(0, Number(duration) || 0),
        due_at: dueAt ? new Date(dueAt).toISOString() : null,
        attachment_path,
        attachment_name,
        is_active: publish,
        target_audience: audience,
      };
      // "All my classes" means each class the teacher is assigned to, never the
      // whole school; only teachers without assigned classes set school-wide work.
      const targets = assessmentClassTargets(selectedClass, myClasses);
      const { error } = await (supabase as any)
        .from("school_quizzes")
        .insert(targets.map((c) => ({ ...base, class_id: c?.id ?? null, class_name: c?.name ?? null })));
      if (error) throw error;
      toast.success(isExam ? "Exam created" : "Assignment created");
      onCreated?.();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message?.includes("row-level security") ? "Your school must be approved before you can set work." : "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const formats = isExam
    ? ASSESSMENT_FORMATS.filter((f) => f.id !== "structured" && f.id !== "typed").map((f) =>
        f.id === "mcq" ? { ...f, label: "Type questions", hint: "Mix multiple choice, structured and typed questions." } : f,
      )
    : ASSESSMENT_FORMATS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-3xl overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{isExam ? "Create exam" : "Create assignment"}</DialogTitle>
          <DialogDescription>Only the learners you choose in the selected class see it once published.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid min-w-0 gap-3 sm:grid-cols-6">
            <div className="min-w-0 space-y-1.5 sm:col-span-6">
              <Label htmlFor="as-title">Title</Label>
              <Input id="as-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isExam ? "e.g. End of Term 1 Mathematics" : "e.g. Fractions practice"} />
            </div>
            <div className="min-w-0 space-y-1.5 sm:col-span-2">
              <Label>Class</Label>
              <Select value={classId || WHOLE_SCHOOL} onValueChange={(v) => { setClassId(v === WHOLE_SCHOOL ? "" : v); setScope((s) => ({ ...s, theme: "", topics: [] })); }}>
                <SelectTrigger className="min-w-0"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={WHOLE_SCHOOL}>{myClasses.length ? "All my classes" : "Whole school"}</SelectItem>
                  {myClasses.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <AssessmentScopeFields
              value={scope}
              onChange={setScope}
              subjects={subjectOptions}
              themes={curriculum.themes}
              topics={curriculum.topics}
              loadingSubjects={curriculum.loadingSubjects}
              loadingTopics={curriculum.loadingTopics}
            />
            <div className="min-w-0 space-y-1.5 sm:col-span-6">
              <Label id="as-audience">Who receives it?</Label>
              <div role="radiogroup" aria-labelledby="as-audience" className="grid grid-cols-3 gap-2">
                {AUDIENCE_OPTIONS.map((o) => {
                  const Icon = AUDIENCE_ICON[o.id];
                  const on = audience === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setAudience(o.id)}
                      className={cn(
                        "min-w-0 rounded-xl border p-2 text-left transition-colors",
                        on ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-semibold">
                        <Icon className={cn("h-3.5 w-3.5 shrink-0", on ? "text-primary" : "text-muted-foreground")} />
                        <span className="truncate">{o.label}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                        {learners.isLoading ? o.hint : `${reach[o.id]} learner${reach[o.id] === 1 ? "" : "s"}`}
                      </span>
                    </button>
                  );
                })}
              </div>
              {!learners.isLoading && reach[audience] === 0 && (
                <p className="text-[11px] text-muted-foreground">
                  No {audience === "all" ? "" : `${audience} `}learners in {selectedClass ? selectedClass.name : "your classes"} yet — learners who join later will still receive it.
                </p>
              )}
            </div>
            <div className="min-w-0 space-y-1.5 sm:col-span-3">
              <Label htmlFor="as-duration">{isExam ? "Duration (minutes)" : "Time limit (minutes, 0 = none)"}</Label>
              <Input id="as-duration" type="number" min={0} value={duration} onChange={(e) => setDuration(e.target.value)} />
            </div>
            <div className="min-w-0 space-y-1.5 sm:col-span-3">
              <Label htmlFor="as-due">{isExam ? "Exam date" : "Due date"}</Label>
              <Input id="as-due" type="datetime-local" className="min-w-0" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
            </div>
            <div className="min-w-0 space-y-1.5 sm:col-span-6">
              <Label htmlFor="as-instr">Instructions</Label>
              <Textarea id="as-instr" value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Instructions for learners" className="min-h-[64px]" />
            </div>
          </div>

          <div className="space-y-2">
            <Label>How will you set it?</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {formats.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => chooseFormat(f.id)}
                  aria-pressed={format === f.id}
                  className={cn(
                    "rounded-xl border p-2.5 text-left transition-colors",
                    format === f.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
                  )}
                >
                  <span className="block text-xs font-semibold">{f.label}</span>
                  <span className="block text-[11px] leading-snug text-muted-foreground">{f.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {format === "ai" && (
            <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
              <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-3">
                {(["mcq", "structured", "typed"] as QuestionKind[]).map((k) => (
                  <div key={k} className="space-y-1">
                    <Label className="text-[11px]">{KIND_LABEL[k]}</Label>
                    <Input
                      type="number" min={0} max={30} className="h-8"
                      value={aiCounts[k]}
                      onChange={(e) => setAiCounts((c) => ({ ...c, [k]: Math.min(30, Math.max(0, Number(e.target.value) || 0)) }))}
                    />
                  </div>
                ))}
              </div>
              <Button type="button" size="sm" onClick={generate} disabled={generating || aiCounts.mcq + aiCounts.structured + aiCounts.typed === 0}>
                {generating ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
                {generating ? "Generating…" : "Generate questions"}
              </Button>
              <p className="text-[11px] text-muted-foreground">AI drafts can contain mistakes — check every question and answer before publishing.</p>
            </div>
          )}

          {format === "upload" ? (
            <div className="space-y-3 rounded-xl border border-dashed border-border p-3">
              <Label htmlFor="as-file" className="flex cursor-pointer items-center gap-2 text-sm">
                <Upload className="h-4 w-4 text-primary" />
                {file ? <span className="truncate">{file.name}</span> : "Choose question paper (PDF, Word, image)"}
              </Label>
              <input
                id="as-file"
                type="file"
                className="sr-only"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  if (f && f.size > MAX_FILE) { toast.error("File must be 25 MB or smaller"); return; }
                  setFile(f);
                }}
              />
              <div className="flex items-center gap-2">
                <Label htmlFor="as-marks" className="text-xs">Total marks</Label>
                <Input id="as-marks" type="number" min={1} className="h-8 w-24" value={uploadMarks} onChange={(e) => setUploadMarks(e.target.value)} />
              </div>
              <p className="text-[11px] text-muted-foreground">Learners download the paper and type their answers; you mark them under Submissions.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {questions.map((q, i) => (
                <div key={i} className="space-y-2 rounded-xl border border-border/60 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">Q{i + 1}</span>
                    <Select value={kindOf(q)} onValueChange={(v) => updateQ(i, { ...blankQuestion(v as QuestionKind), question: q.question, marks: q.marks })}>
                      <SelectTrigger className="h-8 w-36 text-xs sm:w-40"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(["mcq", "structured", "typed"] as QuestionKind[]).map((k) => <SelectItem key={k} value={k}>{KIND_LABEL[k]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number" min={1} className="ml-auto h-8 w-20 text-xs" aria-label="Marks"
                      value={q.marks}
                      onChange={(e) => updateQ(i, { marks: Number(e.target.value) || 0 })}
                    />
                    <span className="text-[11px] text-muted-foreground">marks</span>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Remove question"
                      onClick={() => setQuestions((qs) => qs.filter((_, idx) => idx !== i))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <Textarea value={q.question} onChange={(e) => updateQ(i, { question: e.target.value })} placeholder="Question" className="min-h-[56px]" />
                  {kindOf(q) === "mcq" ? (
                    <div className="space-y-1.5">
                      {q.options.map((opt, oi) => (
                        <div key={oi} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${i}`}
                            checked={q.correct_answer === oi}
                            onChange={() => updateQ(i, { correct_answer: oi })}
                            className="accent-primary"
                            aria-label={`Mark option ${String.fromCharCode(65 + oi)} correct`}
                          />
                          <Input
                            value={opt}
                            className="h-8 text-sm"
                            placeholder={`Option ${String.fromCharCode(65 + oi)}`}
                            onChange={(e) => updateQ(i, { options: q.options.map((o, idx) => (idx === oi ? e.target.value : o)) })}
                          />
                          {q.options.length > 2 && (
                            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Remove option"
                              onClick={() => updateQ(i, {
                                options: q.options.filter((_, idx) => idx !== oi),
                                correct_answer: q.correct_answer === oi ? 0 : q.correct_answer > oi ? q.correct_answer - 1 : q.correct_answer,
                              })}>
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      ))}
                      {q.options.length < 6 && (
                        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => updateQ(i, { options: [...q.options, ""] })}>
                          <Plus className="mr-1 h-3 w-3" /> Option
                        </Button>
                      )}
                      <p className="text-[11px] text-muted-foreground">Select the circle beside the correct answer.</p>
                    </div>
                  ) : (
                    <Textarea
                      value={q.answer ?? ""}
                      onChange={(e) => updateQ(i, { answer: e.target.value })}
                      placeholder="Marking guide / model answer (for your marking)"
                      className="min-h-[48px] text-xs"
                    />
                  )}
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={() => setQuestions((qs) => [...qs, blankQuestion(defaultKind)])}>
                <Plus className="mr-1.5 h-4 w-4" /> Add question
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={publish} onCheckedChange={setPublish} /> Publish to learners now
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{marks} marks</span>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {isExam ? "Create exam" : "Create assignment"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
