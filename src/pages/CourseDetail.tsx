import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, CheckCircle2, Clock, Lock, PlayCircle, Star, Users } from "lucide-react";
import { toast } from "sonner";
import Seo from "@/components/seo/Seo";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { formatUGX, useCourse, useCourseActions } from "@/hooks/useCourses";

/** Public course landing page: outline, instructor, reviews and enrollment. */
const CourseDetail = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { data, isLoading } = useCourse(courseId);
  const { enrollFree, demoPurchase, submitReview } = useCourseActions(courseId);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");

  const course = data?.course;
  const lessonsByModule = useMemo(() => {
    const map = new Map<string, typeof data.lessons>();
    (data?.lessons || []).forEach((l) => {
      const key = l.module_id ?? "unsorted";
      map.set(key, [...(map.get(key) || []), l]);
    });
    return map;
  }, [data]);

  if (isLoading) return <div className="min-h-screen bg-background pb-20 lg:pb-0"><div className="mx-auto max-w-5xl space-y-4 p-4"><Skeleton className="h-56 w-full rounded-xl" /><Skeleton className="h-40 w-full" /></div><Navigation /></div>;
  if (!course) return <div className="min-h-screen bg-background pb-20 lg:pb-0"><div className="p-10 text-center text-sm text-muted-foreground">Course not found or not published.</div><Navigation /></div>;

  const enrolled = !!data?.enrollment && data.enrollment.status !== "revoked";
  const instructor = course.school?.name ?? `${course.owner?.first_name ?? ""} ${course.owner?.last_name ?? ""}`.trim();
  const totalLessons = data?.lessons.length ?? 0;

  const handleEnroll = async () => {
    try {
      if (course.price > 0) {
        await demoPurchase.mutateAsync();
        toast.success("Order placed. You'll get access once the course team confirms your payment.");
        return;
      }
      await enrollFree.mutateAsync();
      toast.success("You are enrolled. Happy learning!");
      navigate(`/courses/${course.id}/learn`);
    } catch (e: any) {
      toast.error(e?.message ?? "Could not complete enrollment");
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20 lg:pb-0">
      <Seo
        title={course.title}
        description={course.subtitle ?? course.description ?? undefined}
        path={`/courses/${course.id}`}
        image={course.cover_url}
        type="article"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Course",
          name: course.title,
          description: course.description ?? course.subtitle ?? "",
          provider: { "@type": "Organization", name: instructor || "SOMA KONNECT" },
        }}
      />

      <div className="border-b bg-gradient-to-br from-primary/10 via-background to-secondary/10">
        <div className="mx-auto max-w-6xl px-4 py-5">
          <Button variant="ghost" size="sm" className="mb-3" onClick={() => navigate("/courses")}>
            <ArrowLeft className="mr-1 h-4 w-4" /> All courses
          </Button>
          <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <Badge className="capitalize">{course.course_type}</Badge>
                {course.curriculum?.name && <Badge variant="outline">{course.curriculum.name}</Badge>}
                {course.klass?.name && <Badge variant="outline">{course.klass.name}</Badge>}
                {course.subject?.name && <Badge variant="outline">{course.subject.name}</Badge>}
                {course.industry && <Badge variant="outline">{course.industry}</Badge>}
                {course.skill && <Badge variant="outline">{course.skill}</Badge>}
                {course.difficulty && <Badge variant="secondary" className="capitalize">{course.difficulty}</Badge>}
              </div>
              <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{course.title}</h1>
              {course.subtitle && <p className="text-sm text-muted-foreground">{course.subtitle}</p>}
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{Number(course.rating_avg || 0).toFixed(1)} ({course.rating_count} reviews)</span>
                <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{course.enrollment_count} enrolled</span>
                <span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" />{totalLessons} lessons</span>
              </div>
              <p className="text-xs text-muted-foreground">
                By{" "}
                {course.school ? (
                  <Link className="font-medium text-foreground hover:underline" to={`/schools/${course.school.slug}`}>{course.school.name}</Link>
                ) : (
                  <span className="font-medium text-foreground">{instructor || "SOMA Creator"}</span>
                )}
              </p>
            </div>

            <Card className="h-fit overflow-hidden">
              {course.cover_url && <img src={course.cover_url} alt={course.title} className="aspect-video w-full object-cover" loading="lazy" />}
              <CardContent className="space-y-3 p-4">
                <p className="text-2xl font-bold">{formatUGX(course.price, course.currency)}</p>
                {enrolled ? (
                  <Button className="w-full" onClick={() => navigate(`/courses/${course.id}/learn`)}>
                    <PlayCircle className="mr-1 h-4 w-4" /> Continue learning
                  </Button>
                ) : (
                  <Button className="w-full" onClick={handleEnroll} disabled={enrollFree.isPending || demoPurchase.isPending}>
                    {course.price > 0 ? "Buy course (demo payment)" : "Enroll for free"}
                  </Button>
                )}
                {course.price > 0 && !enrolled && (
                  <p className="text-[11px] text-muted-foreground">Payments are in demo mode — no money is charged. Access opens once the course team confirms your order.</p>
                )}
                <ul className="space-y-1 pt-1 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-primary" />Lifetime access to all lessons</li>
                  <li className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 text-primary" />Learn at your own pace</li>
                  <li className="flex items-center gap-2"><Star className="h-3.5 w-3.5 text-primary" />Certificate at {course.completion_threshold}% completion</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <main className="mx-auto grid max-w-6xl gap-5 px-4 py-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          {course.description && (
            <section className="space-y-2">
              <h2 className="text-base font-semibold">About this course</h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{course.description}</p>
            </section>
          )}

          <section className="space-y-2">
            <h2 className="text-base font-semibold">Course content</h2>
            <Accordion type="multiple" className="rounded-lg border">
              {(data?.modules || []).map((m) => (
                <AccordionItem key={m.id} value={m.id} className="px-3">
                  <AccordionTrigger className="text-sm font-medium">
                    {m.title}
                    <span className="ml-auto mr-2 text-xs font-normal text-muted-foreground">
                      {(lessonsByModule.get(m.id) || []).length} lessons
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-1.5 pb-3">
                    {(lessonsByModule.get(m.id) || []).map((l) => (
                      <div key={l.id} className="flex items-center gap-2 text-sm">
                        {enrolled || l.is_preview ? <PlayCircle className="h-4 w-4 text-primary" /> : <Lock className="h-4 w-4 text-muted-foreground" />}
                        <span className="min-w-0 flex-1 truncate">{l.title}</span>
                        <Badge variant="outline" className="text-[10px] capitalize">{l.lesson_type}</Badge>
                        {l.is_preview && <Badge className="text-[10px]">Preview</Badge>}
                      </div>
                    ))}
                  </AccordionContent>
                </AccordionItem>
              ))}
              {(data?.modules || []).length === 0 && (
                <p className="p-4 text-sm text-muted-foreground">The instructor is still adding lessons.</p>
              )}
            </Accordion>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold">Reviews</h2>
            {enrolled && (
              <Card>
                <CardContent className="space-y-2 p-3">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" onClick={() => setRating(n)} aria-label={`Rate ${n}`}>
                        <Star className={`h-5 w-5 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                      </button>
                    ))}
                  </div>
                  <Textarea value={review} onChange={(e) => setReview(e.target.value)} placeholder="Share what you learned" maxLength={1000} />
                  <Button
                    size="sm"
                    onClick={async () => {
                      try {
                        await submitReview.mutateAsync({ rating, review: review.trim() });
                        setReview("");
                        toast.success("Thanks for your review");
                      } catch (e: any) { toast.error(e?.message ?? "Could not save review"); }
                    }}
                  >
                    Submit review
                  </Button>
                </CardContent>
              </Card>
            )}
            {(data?.reviews || []).map((r: any) => (
              <Card key={r.id}><CardContent className="space-y-1 p-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{`${r.reviewer?.first_name ?? "Learner"} ${r.reviewer?.last_name ?? ""}`.trim()}</span>
                  <span className="flex items-center gap-0.5 text-xs text-amber-500">
                    {Array.from({ length: r.rating }).map((_, i) => <Star key={i} className="h-3 w-3 fill-current" />)}
                  </span>
                </div>
                {r.review && <p className="text-sm text-muted-foreground">{r.review}</p>}
              </CardContent></Card>
            ))}
            {(data?.reviews || []).length === 0 && <p className="text-sm text-muted-foreground">No reviews yet.</p>}
          </section>
        </div>

        <aside className="space-y-3">
          <Card><CardContent className="space-y-2 p-4">
            <h3 className="text-sm font-semibold">Who is this for?</h3>
            <p className="text-sm text-muted-foreground">{course.target_audience || "Learners who want practical, curriculum-aligned knowledge."}</p>
            {course.language && <p className="text-xs text-muted-foreground">Language: {course.language}</p>}
            {course.country?.name && <p className="text-xs text-muted-foreground">Country: {course.country.flag_emoji} {course.country.name}</p>}
          </CardContent></Card>
        </aside>
      </main>
      <Navigation />
    </div>
  );
};

export default CourseDetail;
