import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Award, CheckCircle2, FileText, Lock, PlayCircle } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/seo/Seo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { r2PublicUrl } from "@/lib/r2";
import { useCourse, useCourseActions, type CourseLesson } from "@/hooks/useCourses";

const lessonUrl = (l: CourseLesson) => (l.file_path ? r2PublicUrl("library-resources", l.file_path) : l.video_url || "");

/** Enrolled learning experience: lesson player, progress tracking, certificate. */
const CourseLearn = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { data, isLoading } = useCourse(courseId);
  const { setProgress, issueCertificate } = useCourseActions(courseId);
  const [activeId, setActiveId] = useState<string | null>(null);

  const lessons = data?.lessons ?? [];
  const enrollment = data?.enrollment;
  const enrolled = !!enrollment && enrollment.status !== "revoked";
  const completedIds = useMemo(
    () => new Set((data?.progress || []).filter((p: any) => p.completed).map((p: any) => p.lesson_id)),
    [data],
  );

  useEffect(() => {
    if (!activeId && lessons.length) setActiveId(lessons[0].id);
  }, [lessons, activeId]);

  if (isLoading) return <div className="space-y-3 p-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-72 w-full" /></div>;
  if (!data?.course) return <div className="p-10 text-center text-sm text-muted-foreground">Course not found.</div>;
  if (!enrolled) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <Lock className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="mb-3 text-sm text-muted-foreground">Enroll in this course to access the lessons.</p>
        <Button onClick={() => navigate(`/courses/${courseId}`)}>View course</Button>
      </div>
    );
  }

  const active = lessons.find((l) => l.id === activeId) ?? null;
  const percent = enrollment?.progress_percent ?? 0;
  const canCertify = percent >= (data.course.completion_threshold ?? 80);

  const markComplete = async () => {
    if (!active) return;
    try {
      await setProgress.mutateAsync({ lessonId: active.id, completed: true });
      const idx = lessons.findIndex((l) => l.id === active.id);
      if (idx >= 0 && idx < lessons.length - 1) setActiveId(lessons[idx + 1].id);
    } catch (e: any) { toast.error(e?.message ?? "Could not save progress"); }
  };

  return (
    <div className="min-h-screen bg-background">
      <Seo title={`Learning: ${data.course.title}`} noindex path={`/courses/${courseId}/learn`} />

      <header className="flex items-center gap-3 border-b bg-card px-4 py-3">
        <Button variant="ghost" size="sm" onClick={() => navigate(`/courses/${courseId}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">{data.course.title}</h1>
        <div className="hidden w-40 items-center gap-2 sm:flex">
          <Progress value={percent} className="h-2" />
          <span className="text-xs text-muted-foreground">{percent}%</span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 p-4 lg:grid-cols-[1.7fr_1fr]">
        <section className="space-y-3">
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              {!active ? (
                <div className="p-10 text-center text-sm text-muted-foreground">Select a lesson to begin.</div>
              ) : active.lesson_type === "video" ? (
                lessonUrl(active).includes("youtube") || lessonUrl(active).includes("vimeo") ? (
                  <iframe src={lessonUrl(active)} title={active.title} className="aspect-video w-full" allowFullScreen />
                ) : (
                  <video src={lessonUrl(active)} controls className="aspect-video w-full bg-black" />
                )
              ) : active.lesson_type === "audio" ? (
                <div className="p-4"><audio src={lessonUrl(active)} controls className="w-full" /></div>
              ) : active.lesson_type === "pdf" || active.lesson_type === "resource" ? (
                <iframe src={lessonUrl(active)} title={active.title} className="h-[70vh] w-full" />
              ) : (
                <div className="whitespace-pre-wrap p-4 text-sm leading-relaxed">{active.content_text || "No content yet."}</div>
              )}
            </CardContent>
          </Card>

          {active && (
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{active.title}</h2>
              <Button size="sm" onClick={markComplete} disabled={setProgress.isPending}>
                <CheckCircle2 className="mr-1 h-4 w-4" />
                {completedIds.has(active.id) ? "Completed" : "Mark complete"}
              </Button>
            </div>
          )}

          {canCertify && (
            <Card className="border-primary/40 bg-primary/5">
              <CardContent className="flex flex-wrap items-center gap-3 p-4">
                <Award className="h-6 w-6 text-primary" />
                <p className="min-w-0 flex-1 text-sm">You reached {percent}% — your certificate is ready.</p>
                <Button
                  size="sm"
                  onClick={async () => {
                    try {
                      await issueCertificate.mutateAsync();
                      toast.success("Certificate issued. Find it in My Learning.");
                    } catch (e: any) { toast.error(e?.message ?? "Could not issue certificate"); }
                  }}
                >
                  Get certificate
                </Button>
              </CardContent>
            </Card>
          )}
        </section>

        <aside className="space-y-2">
          {(data.modules || []).map((m) => (
            <Card key={m.id}>
              <CardContent className="space-y-1 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{m.title}</p>
                {lessons.filter((l) => l.module_id === m.id).map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setActiveId(l.id)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
                      activeId === l.id ? "bg-primary/10 text-foreground" : "hover:bg-muted"
                    }`}
                  >
                    {completedIds.has(l.id) ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    ) : l.lesson_type === "video" ? (
                      <PlayCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="min-w-0 flex-1 truncate">{l.title}</span>
                    <Badge variant="outline" className="text-[10px] capitalize">{l.lesson_type}</Badge>
                  </button>
                ))}
              </CardContent>
            </Card>
          ))}
        </aside>
      </main>
    </div>
  );
};

export default CourseLearn;
