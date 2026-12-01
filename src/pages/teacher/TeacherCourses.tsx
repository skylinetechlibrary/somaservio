import { useNavigationState } from '@/hooks/useNavigationState';
import { useMemo, useState } from "react";
import { BookOpen, Pencil, Plus, Sparkles, Users } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import CourseBuilder from "@/components/courses/CourseBuilder";
import { formatUGX, useMyCourses, useRecommendedCourses, type Course } from "@/hooks/useCourses";
import { useTeacherContext } from "@/hooks/useTeacherContext";

/** Teacher portal: personal and school courses, created and edited in-page. */
export default function TeacherCourses() {
  const { userId, activeSchoolId, workspace } = useTeacherContext();
  const { data: courses = [], isLoading, refetch } = useMyCourses("all", activeSchoolId);
  const navigate = useNavigate();
  const [tab, setTab] = useNavigationState<"all" | "mine" | "school" | "recommended">("pages/teacher/TeacherCourses.tsx.tab", "all");
  const recommended = useRecommendedCourses(24, tab === "recommended");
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
          <TabsList className="flex h-9 w-full rounded-xl sm:inline-flex sm:w-auto">
            <TabsTrigger value="all" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">All</TabsTrigger>
            <TabsTrigger value="mine" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">My courses</TabsTrigger>
            {activeSchoolId && (
              <TabsTrigger value="school" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">
                School<span className="hidden sm:inline">&nbsp;courses</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="recommended" className="flex-1 gap-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">
              <Sparkles className="hidden h-3.5 w-3.5 min-[400px]:block" />Recommended
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === "recommended" ? (
          recommended.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
            </div>
          ) : !(recommended.data || []).length ? (
            <EmptyState icon={Sparkles} title="No recommended courses yet" hint="Published courses for your country, curriculum and level appear here." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(recommended.data || []).map((c) => {
                const owner = [c.owner?.first_name, c.owner?.last_name].filter(Boolean).join(" ") || c.school?.name || "Creator";
                return (
                  <div key={c.id} className="flex min-w-0 gap-3 rounded-xl border border-border/60 p-3 transition-colors hover:bg-muted/40">
                    <button type="button" onClick={() => navigate(`/courses/${c.id}`)} className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-muted" aria-label={`Open ${c.title}`}>
                      {c.cover_url && <img src={c.cover_url} alt={c.title} className="h-full w-full object-cover" loading="lazy" />}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <button type="button" onClick={() => navigate(`/courses/${c.id}`)} className="block w-full text-left">
                        <p className="line-clamp-2 break-words text-sm font-semibold">{c.title}</p>
                      </button>
                      {c.owner_id ? (
                        <Link to={`/profile/${c.owner_id}`} className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-foreground/80 hover:text-primary">
                          <Avatar className="h-5 w-5 shrink-0">
                            {c.owner?.avatar_url && <AvatarImage src={c.owner.avatar_url} alt={owner} />}
                            <AvatarFallback className="text-[9px]">{owner.slice(0, 1).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <span className="truncate">{owner}</span>
                        </Link>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold">{formatUGX(c.price, c.currency)}</span>
                        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Users className="h-3 w-3" />{c.enrollment_count} enrolled
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : isLoading ? (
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
                <div key={c.id} className="flex min-w-0 gap-3 rounded-xl border border-border/60 p-3">
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {c.cover_url && <img src={c.cover_url} alt={c.title} className="h-full w-full object-cover" loading="lazy" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="line-clamp-2 break-words text-sm font-semibold">{c.title}</p>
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
