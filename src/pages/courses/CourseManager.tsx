import { useNavigationState } from '@/hooks/useNavigationState';
import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Pencil, Plus, Users } from "lucide-react";
import Seo from "@/components/seo/Seo";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CourseBuilder from "@/components/courses/CourseBuilder";
import { formatUGX, useMyCourses, type Course } from "@/hooks/useCourses";
import { usePublishTargets } from "@/hooks/usePublishTargets";

/** Creator / teacher / school workspace for building and managing courses. */
const CourseManager = () => {
  const { targets } = usePublishTargets();
  const [scope, setScope] = useNavigationState<string>("pages/courses/CourseManager.tsx.scope", "personal");
  const schoolId = scope === "personal" ? null : scope;
  const { data: courses = [], isLoading, refetch } = useMyCourses(schoolId ? "school" : "personal", schoolId);
  const [editing, setEditing] = useState<Course | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <div className="min-h-screen bg-background pb-20 lg:pb-0">
      <Seo title="Manage Courses" noindex path="/courses/manage" />

      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-lg font-bold">My Courses</h1>
            <p className="text-xs text-muted-foreground">Build curriculum-aligned or skills-based courses</p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm"><Link to="/courses">Browse courses</Link></Button>
            <Button size="sm" onClick={() => { setEditing(null); setCreating(true); }}>
              <Plus className="mr-1 h-4 w-4" /> New course
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-5">
        {targets.length > 1 && (
          <Tabs value={scope} onValueChange={setScope}>
            <TabsList className="flex w-full overflow-x-auto">
              {targets.map((t) => (
                <TabsTrigger key={t.schoolId ?? "personal"} value={t.schoolId ?? "personal"}>{t.name}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}

        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
        ) : courses.length === 0 ? (
          <div className="rounded-xl border border-dashed p-10 text-center">
            <BookOpen className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="mb-3 text-sm text-muted-foreground">No courses here yet.</p>
            <Button size="sm" onClick={() => { setEditing(null); setCreating(true); }}>Create your first course</Button>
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
                  <Button variant="ghost" size="icon" onClick={() => { setEditing(c); setCreating(true); }} aria-label="Edit course">
                    <Pencil className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <CourseBuilder
        open={creating}
        course={editing}
        defaultSchoolId={schoolId}
        onOpenChange={(o) => { setCreating(o); if (!o) { setEditing(null); void refetch(); } }}
      />
      <Navigation />
    </div>
  );
};

export default CourseManager;
