import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { uploadToR2 } from "@/lib/r2";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CourseClassification, { type ClassificationValue } from "@/components/courses/CourseClassification";
import { COURSE_TYPES, type Course, type CourseType, type LessonType } from "@/hooks/useCourses";

const db = supabase as any;

const LESSON_TYPES: { value: LessonType; label: string }[] = [
  { value: "video", label: "Video" },
  { value: "pdf", label: "PDF / Notes" },
  { value: "audio", label: "Audio" },
  { value: "text", label: "Text lesson" },
  { value: "quiz", label: "Quiz" },
  { value: "assignment", label: "Assignment" },
  { value: "live", label: "Live session" },
  { value: "resource", label: "Downloadable resource" },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course?: Course | null;
  /** null = personal course, otherwise the school the course belongs to. */
  defaultSchoolId?: string | null;
}

const emptyClassification: ClassificationValue = {
  country_id: null, curriculum_id: null, education_level: null, curriculum_class_id: null,
  curriculum_subject_id: null, industry: null, skill: null, outcome: null, difficulty: "beginner",
};

/** Course creation + editing: details, classification, curriculum outline, pricing. */
const CourseBuilder = ({ open, onOpenChange, course, defaultSchoolId = null }: Props) => {
  const [tab, setTab] = useState("details");
  const [saving, setSaving] = useState(false);
  const [courseId, setCourseId] = useState<string | null>(null);

  const [courseType, setCourseType] = useState<CourseType>("academic");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState("");
  const [language, setLanguage] = useState("English");
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [price, setPrice] = useState(0);
  const [threshold, setThreshold] = useState(80);
  const [status, setStatus] = useState<Course["status"]>("draft");
  const [classification, setClassification] = useState<ClassificationValue>(emptyClassification);

  const [modules, setModules] = useState<any[]>([]);
  const [lessons, setLessons] = useState<any[]>([]);

  useEffect(() => {
    if (!open) return;
    setTab("details");
    if (course) {
      setCourseId(course.id);
      setCourseType(course.course_type);
      setTitle(course.title);
      setSubtitle(course.subtitle ?? "");
      setDescription(course.description ?? "");
      setAudience(course.target_audience ?? "");
      setLanguage(course.language ?? "English");
      setCoverUrl(course.cover_url);
      setPrice(Number(course.price ?? 0));
      setThreshold(course.completion_threshold ?? 80);
      setStatus(course.status);
      setClassification({
        country_id: course.country_id, curriculum_id: course.curriculum_id, education_level: course.education_level,
        curriculum_class_id: course.curriculum_class_id, curriculum_subject_id: course.curriculum_subject_id,
        industry: course.industry, skill: course.skill, outcome: course.outcome, difficulty: course.difficulty ?? "beginner",
      });
    } else {
      setCourseId(null); setCourseType("academic"); setTitle(""); setSubtitle(""); setDescription("");
      setAudience(""); setLanguage("English"); setCoverUrl(null); setPrice(0); setThreshold(80);
      setStatus("draft"); setClassification(emptyClassification); setModules([]); setLessons([]);
    }
  }, [open, course]);

  const loadOutline = async (id: string) => {
    const [m, l] = await Promise.all([
      db.from("course_modules").select("*").eq("course_id", id).order("position"),
      db.from("course_lessons").select("*").eq("course_id", id).order("position"),
    ]);
    setModules(m.data || []);
    setLessons(l.data || []);
  };

  useEffect(() => { if (open && courseId) void loadOutline(courseId); }, [open, courseId]);

  const uploadCover = async (file: File) => {
    try {
      const path = `courses/${Date.now()}-${file.name.replace(/\s+/g, "_")}`;
      const { publicUrl } = await uploadToR2("thumbnails", path, file, file.type);
      setCoverUrl(publicUrl);
      toast.success("Cover uploaded");
    } catch (e: any) { toast.error(e?.message ?? "Upload failed"); }
  };

  const saveCourse = async (nextStatus?: Course["status"]) => {
    if (!title.trim()) { toast.error("Course title is required"); return null; }
    setSaving(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id;
      const payload: Record<string, unknown> = {
        owner_id: uid,
        school_id: defaultSchoolId,
        course_type: courseType,
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        description: description.trim() || null,
        target_audience: audience.trim() || null,
        language,
        cover_url: coverUrl,
        price,
        completion_threshold: threshold,
        status: nextStatus ?? status,
        ...classification,
      };

      if (courseId) {
        const { error } = await db.from("courses").update(payload).eq("id", courseId);
        if (error) throw error;
        if (nextStatus) setStatus(nextStatus);
        toast.success("Course saved");
        return courseId;
      }
      const { data, error } = await db.from("courses").insert(payload).select("id").single();
      if (error) throw error;
      setCourseId(data.id);
      if (nextStatus) setStatus(nextStatus);
      toast.success("Course created — now add your modules and lessons");
      return data.id as string;
    } catch (e: any) {
      toast.error(e?.message ?? "Could not save course");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const addModule = async () => {
    const id = courseId ?? (await saveCourse());
    if (!id) return;
    const { error } = await db.from("course_modules").insert({
      course_id: id, title: `Module ${modules.length + 1}`, position: modules.length,
    });
    if (error) return toast.error(error.message);
    void loadOutline(id);
  };

  const updateModule = async (moduleId: string, patch: Record<string, unknown>) => {
    setModules((ms) => ms.map((m) => (m.id === moduleId ? { ...m, ...patch } : m)));
    await db.from("course_modules").update(patch).eq("id", moduleId);
  };

  const deleteModule = async (moduleId: string) => {
    await db.from("course_modules").delete().eq("id", moduleId);
    if (courseId) void loadOutline(courseId);
  };

  const addLesson = async (moduleId: string) => {
    if (!courseId) return;
    const count = lessons.filter((l) => l.module_id === moduleId).length;
    const { error } = await db.from("course_lessons").insert({
      course_id: courseId, module_id: moduleId, title: `Lesson ${count + 1}`,
      lesson_type: "video", position: lessons.length,
    });
    if (error) return toast.error(error.message);
    void loadOutline(courseId);
  };

  const updateLesson = async (lessonId: string, patch: Record<string, unknown>) => {
    setLessons((ls) => ls.map((l) => (l.id === lessonId ? { ...l, ...patch } : l)));
    await db.from("course_lessons").update(patch).eq("id", lessonId);
  };

  const deleteLesson = async (lessonId: string) => {
    await db.from("course_lessons").delete().eq("id", lessonId);
    if (courseId) void loadOutline(courseId);
  };

  const uploadLessonFile = async (lessonId: string, file: File) => {
    try {
      const path = `courses/${courseId}/${lessonId}-${file.name.replace(/\s+/g, "_")}`;
      await uploadToR2("library-resources", path, file, file.type);
      await updateLesson(lessonId, { file_path: path, file_type: file.type });
      toast.success("Lesson file uploaded");
    } catch (e: any) { toast.error(e?.message ?? "Upload failed"); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{courseId ? "Edit course" : "Create a course"}</DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="classification">Classification</TabsTrigger>
            <TabsTrigger value="outline">Curriculum</TabsTrigger>
            <TabsTrigger value="pricing">Pricing</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Course type *</Label>
              <Select value={courseType} onValueChange={(v) => setCourseType(v as CourseType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover">
                  {COURSE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Title *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder="e.g. Senior 4 Chemistry — Organic Reactions" />
            </div>
            <div className="space-y-2">
              <Label>Subtitle</Label>
              <Input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={200} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={4000} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Target audience</Label>
                <Input value={audience} onChange={(e) => setAudience(e.target.value)} maxLength={200} />
              </div>
              <div className="space-y-2">
                <Label>Language</Label>
                <Input value={language} onChange={(e) => setLanguage(e.target.value)} maxLength={40} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Cover image</Label>
              <div className="flex items-center gap-3">
                {coverUrl && <img src={coverUrl} alt="Course cover" className="h-16 w-28 rounded-lg object-cover" />}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted">
                  <Upload className="h-4 w-4" /> Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])} />
                </label>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="classification" className="pt-4">
            <CourseClassification
              courseType={courseType}
              value={classification}
              onChange={(patch) => setClassification((c) => ({ ...c, ...patch }))}
            />
          </TabsContent>

          <TabsContent value="outline" className="space-y-3 pt-4">
            {!courseId && <p className="text-sm text-muted-foreground">Save the course details first to start adding modules.</p>}
            {modules.map((m) => (
              <Card key={m.id}>
                <CardContent className="space-y-2 p-3">
                  <div className="flex items-center gap-2">
                    <Input value={m.title} onChange={(e) => updateModule(m.id, { title: e.target.value })} className="h-8" />
                    <Button variant="ghost" size="icon" onClick={() => deleteModule(m.id)} aria-label="Delete module">
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>

                  {lessons.filter((l) => l.module_id === m.id).map((l) => (
                    <div key={l.id} className="space-y-2 rounded-lg border p-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Input value={l.title} onChange={(e) => updateLesson(l.id, { title: e.target.value })} className="h-8 min-w-[160px] flex-1" />
                        <Select value={l.lesson_type} onValueChange={(v) => updateLesson(l.id, { lesson_type: v })}>
                          <SelectTrigger className="h-8 w-[150px]"><SelectValue /></SelectTrigger>
                          <SelectContent className="bg-popover">
                            {LESSON_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Button variant="ghost" size="icon" onClick={() => deleteLesson(l.id)} aria-label="Delete lesson">
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>

                      {l.lesson_type === "text" ? (
                        <Textarea
                          value={l.content_text ?? ""}
                          onChange={(e) => updateLesson(l.id, { content_text: e.target.value })}
                          rows={3}
                          placeholder="Lesson content"
                        />
                      ) : l.lesson_type === "video" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            value={l.video_url ?? ""}
                            onChange={(e) => updateLesson(l.id, { video_url: e.target.value })}
                            placeholder="Paste a video link (YouTube, Vimeo…)"
                            className="h-8 min-w-[180px] flex-1"
                          />
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs hover:bg-muted">
                            <Upload className="h-3.5 w-3.5" /> Upload
                            <input type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadLessonFile(l.id, e.target.files[0])} />
                          </label>
                        </div>
                      ) : (
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs hover:bg-muted">
                          <Upload className="h-3.5 w-3.5" /> {l.file_path ? "Replace file" : "Upload file"}
                          <input type="file" className="hidden" onChange={(e) => e.target.files?.[0] && uploadLessonFile(l.id, e.target.files[0])} />
                        </label>
                      )}

                      <div className="flex items-center gap-2">
                        <Switch checked={!!l.is_preview} onCheckedChange={(v) => updateLesson(l.id, { is_preview: v })} id={`preview-${l.id}`} />
                        <Label htmlFor={`preview-${l.id}`} className="text-xs">Free preview lesson</Label>
                        {l.file_path && <Badge variant="outline" className="text-[10px]">File attached</Badge>}
                      </div>
                    </div>
                  ))}

                  <Button variant="outline" size="sm" onClick={() => addLesson(m.id)}>
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add lesson
                  </Button>
                </CardContent>
              </Card>
            ))}
            <Button variant="secondary" size="sm" onClick={addModule}>
              <Plus className="mr-1 h-4 w-4" /> Add module
            </Button>
          </TabsContent>

          <TabsContent value="pricing" className="space-y-4 pt-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Price (UGX) — 0 for free</Label>
                <Input type="number" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value))} />
              </div>
              <div className="space-y-2">
                <Label>Certificate threshold (%)</Label>
                <Input type="number" min={1} max={100} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Payments run in demo mode: learners complete a simulated checkout and are enrolled instantly.
            </p>
            <div className="flex items-center gap-2">
              <Badge variant={status === "published" ? "default" : "secondary"} className="capitalize">{status.replace("_", " ")}</Badge>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button variant="secondary" onClick={() => saveCourse("draft")} disabled={saving}>
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Save draft
          </Button>
          <Button onClick={() => saveCourse("published")} disabled={saving}>Publish</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CourseBuilder;
