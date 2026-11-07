import { useState } from "react";
import { BookOpen, Pencil, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import CourseBuilder from "@/components/courses/CourseBuilder";
import { formatUGX, useMyCourses, type Course } from "@/hooks/useCourses";

/** Creator portal: every personal course owned by the signed-in creator, built in-page. */
export default function CreatorCourses() {
  const { data: courses = [], isLoading, refetch } = useMyCourses("personal", null);
  const [editing, setEditing] = useState<Course | null>(null);
  const [open, setOpen] = useState(false);

  const startNew = () => { setEditing(null); setOpen(true); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Courses</h1>
          <p className="text-sm text-muted-foreground">All courses you have created.</p>
        </div>
        <Button onClick={startNew}><Plus className="mr-1 h-4 w-4" />Create course</Button>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : courses.length === 0 ? (
        <Card className="p-10 text-center">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <div className="font-medium">No courses yet</div>
          <div className="mb-4 text-sm text-muted-foreground">Create your first course without leaving this page.</div>
          <Button onClick={startNew}><Plus className="mr-1 h-4 w-4" />Create course</Button>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
                <Button variant="ghost" size="icon" onClick={() => { setEditing(c); setOpen(true); }} aria-label="Edit course">
                  <Pencil className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CourseBuilder
        open={open}
        course={editing}
        defaultSchoolId={null}
        onOpenChange={(o) => { setOpen(o); if (!o) { setEditing(null); void refetch(); } }}
      />
    </div>
  );
}
