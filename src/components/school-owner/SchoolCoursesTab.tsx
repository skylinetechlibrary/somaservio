import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, BarChart3, Eye, Pencil, Plus, Star, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CourseBuilder from "@/components/courses/CourseBuilder";
import { FeatureUnavailable } from "@/components/features/FeatureGate";
import { useCoursesEnabled } from "@/hooks/usePlatformFeatures";
import { formatUGX, useMyCourses, type Course } from "@/hooks/useCourses";

/**
 * School Dashboard → Courses.
 * Reuses the platform Courses architecture (courses table, RLS, CourseBuilder);
 * only the school scope differs.
 */
export const SchoolCoursesTab = ({ schoolId }: { schoolId: string }) => {
  const { enabled, loading: featureLoading } = useCoursesEnabled();
  const { data: courses = [], isLoading, refetch } = useMyCourses("school", schoolId);
  const [editing, setEditing] = useState<Course | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);

  const stats = useMemo(() => {
    const published = courses.filter((c) => c.status === "published");
    const enrollments = courses.reduce((s, c) => s + (c.enrollment_count || 0), 0);
    const rated = courses.filter((c) => c.rating_count > 0);
    const rating = rated.length
      ? rated.reduce((s, c) => s + Number(c.rating_avg || 0), 0) / rated.length
      : 0;
    return {
      total: courses.length,
      published: published.length,
      drafts: courses.length - published.length,
      enrollments,
      rating,
    };
  }, [courses]);

  if (featureLoading) return <div className="p-4"><Skeleton className="h-40 w-full rounded-xl" /></div>;
  if (!enabled) {
    return (
      <div className="container mx-auto px-4 py-10">
        <div className="rounded-2xl border border-dashed p-10 text-center">
          <BookOpen className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Courses are currently unavailable. Please check back later.</p>
        </div>
      </div>
    );
  }

  const openBuilder = (course: Course | null) => { setEditing(course); setBuilderOpen(true); };

  return (
    <div className="container mx-auto space-y-4 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Courses</h2>
          <p className="text-xs text-muted-foreground">Create and manage courses published under this school</p>
        </div>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="outline"><Link to="/courses">Browse courses</Link></Button>
          <Button size="sm" onClick={() => openBuilder(null)}><Plus className="mr-1 h-4 w-4" />Create Course</Button>
        </div>
      </div>

      <Tabs defaultValue="courses">
        <TabsList className="flex w-full overflow-x-auto">
          <TabsTrigger value="courses">School Courses</TabsTrigger>
          <TabsTrigger value="manage">Manage Courses</TabsTrigger>
          <TabsTrigger value="analytics">Course Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="courses" className="pt-3">
          {isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
          ) : courses.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10 text-center">
              <BookOpen className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
              <p className="mb-3 text-sm text-muted-foreground">This school has no courses yet.</p>
              <Button size="sm" onClick={() => openBuilder(null)}>Create your first course</Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {courses.map((c) => (
                <Card key={c.id}>
                  <CardContent className="flex gap-3 p-3">
                    <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-muted">
                      {c.cover_url && <img src={c.cover_url} alt={c.title} className="h-full w-full object-cover" loading="lazy" />}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-sm font-semibold">{c.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={c.status === "published" ? "default" : "secondary"} className="text-[10px] capitalize">{c.status.replace("_", " ")}</Badge>
                        <Badge variant="outline" className="text-[10px] capitalize">{c.course_type}</Badge>
                        <span className="text-[11px] text-muted-foreground">{formatUGX(c.price, c.currency)}</span>
                      </div>
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Users className="h-3 w-3" />{c.enrollment_count} enrolled
                      </p>
                    </div>
                    <div className="flex flex-col gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openBuilder(c)} aria-label="Edit course">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button asChild variant="ghost" size="icon" aria-label="View course">
                        <Link to={`/courses/${c.id}`}><Eye className="h-4 w-4" /></Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="manage" className="space-y-2 pt-3">
          {courses.length === 0 ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Nothing to manage yet.</p>
          ) : (
            courses.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl border p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.title}</p>
                  <p className="text-[11px] text-muted-foreground capitalize">
                    {c.status.replace("_", " ")} · {c.enrollment_count} enrolled · {formatUGX(c.price, c.currency)}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => openBuilder(c)}>Edit</Button>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="analytics" className="pt-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { label: "Total courses", value: stats.total, icon: BookOpen },
              { label: "Published", value: stats.published, icon: BarChart3 },
              { label: "Drafts", value: stats.drafts, icon: Pencil },
              { label: "Enrollments", value: stats.enrollments, icon: Users },
              { label: "Avg rating", value: stats.rating ? stats.rating.toFixed(1) : "—", icon: Star },
            ].map((s) => (
              <Card key={s.label}>
                <CardContent className="space-y-1 p-3">
                  <s.icon className="h-4 w-4 text-primary" />
                  <p className="text-lg font-bold leading-none">{s.value}</p>
                  <p className="text-[11px] text-muted-foreground">{s.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-3 space-y-2">
            {courses.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border p-3">
                <p className="min-w-0 flex-1 truncate text-sm">{c.title}</p>
                <span className="text-[11px] text-muted-foreground">{c.enrollment_count} enrolled</span>
                <span className="text-[11px] text-muted-foreground">
                  {c.rating_count > 0 ? `${Number(c.rating_avg).toFixed(1)}★ (${c.rating_count})` : "No ratings"}
                </span>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <CourseBuilder
        open={builderOpen}
        course={editing}
        defaultSchoolId={schoolId}
        onOpenChange={(o) => { setBuilderOpen(o); if (!o) { setEditing(null); void refetch(); } }}
      />
    </div>
  );
};

export default SchoolCoursesTab;
