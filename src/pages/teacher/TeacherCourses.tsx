import { useMemo, useState } from "react";
import { BookOpen, Pencil, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import CourseBuilder from "@/components/courses/CourseBuilder";
import { formatUGX, useMyCourses, type Course } from "@/hooks/useCourses";
import { useTeacherContext } from "@/hooks/useTeacherContext";

/** Teacher portal: personal and school courses, created and edited in-page. */
export default function TeacherCourses() {
  const { userId, activeSchoolId, workspace } = useTeacherContext();
  const { data: courses = [], isLoading, refetch } = useMyCourses("all", activeSchoolId);
  const [tab, setTab] = useState<"all" | "mine" | "school">("all");
  const [editing, setEditing] = useState<Course | null>(null);
  const [open, setOpen] = useState(false);

  const rows = useMemo(
    () =>
      courses.filter((c) => {
        if (activeSchoolId === null && c.school_id) return false;
        if (activeSchoolId && c.school_id && c.school_id !== activeSchoolId) return false;
        if (tab === "mine") return c.owner_id === userId;
        if (tab === "school") return !!c.school_id;
        return true;
      }),
    [courses, tab, userId, activeSchoolId],
  );

  const startNew = () => { setEditing(null); setOpen(true); };

  return (
    <div>
      <PageHeading
        title="Courses"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={<Button size="sm" className="rounded-xl" onClick={startNew}><Plus className="mr-1.5 h-4 w-4" />Create course</Button>}
      />
      <SectionCard>
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mb-3">
          <TabsList className="h-9 rounded-xl">
            <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
            <TabsTrigger value="mine" className="text-xs">My courses</TabsTrigger>
            {activeSchoolId && <TabsTrigger value="school" className="text-xs">School courses</TabsTrigger>}
          </TabsList>
        </Tabs>

        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="text-center">
            <EmptyState icon={BookOpen} title="No courses yet" hint="Create a course without leaving your portal." />
            <Button size="sm" className="rounded-xl" onClick={startNew}><Plus className="mr-1.5 h-4 w-4" />Create course</Button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((c) => {
              const mine = c.owner_id === userId;
              return (
                <div key={c.id} className="flex gap-3 rounded-xl border border-border/60 p-3">
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {c.cover_url && <img src={c.cover_url} alt={c.title} className="h-full w-full object-cover" loading="lazy" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="line-clamp-2 text-sm font-semibold">{c.title}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={c.status === "published" ? "default" : "secondary"} className="text-[10px] capitalize">{c.status.replace("_", " ")}</Badge>
                      {c.school_id && <Badge variant="outline" className="text-[10px]">School</Badge>}
                      <span className="text-[11px] text-muted-foreground">{formatUGX(c.price, c.currency)}</span>
                    </div>
                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Users className="h-3 w-3" />{c.enrollment_count} enrolled
                    </p>
                  </div>
                  {mine && (
                    <Button variant="ghost" size="icon" onClick={() => { setEditing(c); setOpen(true); }} aria-label="Edit course">
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      <CourseBuilder
        open={open}
        course={editing}
        defaultSchoolId={editing ? editing.school_id : activeSchoolId}
        onOpenChange={(o) => { setOpen(o); if (!o) { setEditing(null); void refetch(); } }}
      />
    </div>
  );
}
