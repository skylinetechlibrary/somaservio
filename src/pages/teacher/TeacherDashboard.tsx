import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Users, GraduationCap, BookOpen, Clapperboard, Radio, ClipboardList,
  Upload, Video, ChevronRight, CalendarDays, Megaphone, Activity, BarChart3, FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionCard, EmptyState, StatCard } from "@/components/learner/shared";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";
import RecommendationRail from "@/components/recommendations/RecommendationRail";
import LiveRecommendations from "@/components/recommendations/LiveRecommendations";
import { normalizeClassLabel } from "@/lib/class-labels";
import { useCreatorUpload } from "@/components/creator/CreatorUploadProvider";

const fmtDate = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

const timeAgo = (v?: string | null) => {
  if (!v) return "";
  const diff = Date.now() - new Date(v).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
};

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const upload = useCreatorUpload();
  const { fullName, workspace, activeSchoolId, myClasses, subjects } = useTeacherContext();
  const { learners, resources, videos, liveSessions, assignments, announcements, activity, performance } =
    useTeacherDashboard();

  const upcomingLive = useMemo(
    () => (liveSessions.data || []).filter((s: any) => s.is_active || !s.ended_at),
    [liveSessions.data],
  );

  const pendingAssignments = useMemo(() => {
    const q = assignments.data?.quizzes?.filter((x: any) => x.is_active).length ?? 0;
    const h = assignments.data?.homework?.length ?? 0;
    return q + h;
  }, [assignments.data]);

  const learnersByClass = useMemo(() => {
    const map: Record<string, number> = {};
    (learners.data || []).forEach((l) => {
      const k = normalizeClassLabel(l.class_name);
      map[k] = (map[k] || 0) + 1;
    });
    return map;
  }, [learners.data]);

  const schedule = useMemo(() => {
    const items: Array<{ id: string; date: string; title: string; meta: string; type: string; status: string }> = [];
    upcomingLive.forEach((s: any) =>
      items.push({
        id: `live-${s.id}`,
        date: s.started_at || s.created_at,
        title: s.title,
        meta: [s.class_level, s.subject].filter(Boolean).join(" • "),
        type: "Live lesson",
        status: s.is_active ? "Live" : "Scheduled",
      }),
    );
    (assignments.data?.quizzes || []).forEach((q: any) =>
      items.push({
        id: `quiz-${q.id}`,
        date: q.created_at,
        title: q.title,
        meta: [q.class_name, q.subject].filter(Boolean).join(" • "),
        type: q.quiz_type === "exam" ? "Exam" : "Quiz",
        status: q.is_active ? "Active" : "Closed",
      }),
    );
    (announcements.data || [])
      .filter((a: any) => a.event_date)
      .forEach((a: any) =>
        items.push({
          id: `event-${a.id}`,
          date: a.event_date,
          title: a.title,
          meta: workspace?.school?.name || "School event",
          type: "School event",
          status: "Upcoming",
        }),
      );
    return items.sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 6);
  }, [upcomingLive, assignments.data, announcements.data, workspace]);

  const recentResources = (resources.data || []).slice(0, 6);
  const recentVideos = (videos.data || []).slice(0, 4);

  return (
    <div className="space-y-5">
      {/* Welcome header */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Welcome back, {fullName.split(" ")[0]} 👋</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Here's what's happening with your teaching activities.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary" className="font-medium">
              {activeSchoolId ? workspace?.school?.name ?? "School" : "Personal Profile"}
            </Badge>
            {subjects.length > 0 && <span className="truncate">{subjects.slice(0, 3).join(" • ")}</span>}
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => upload?.open("resource")}>
            <Upload className="mr-1.5 h-4 w-4" /> Upload Resource
          </Button>
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => upload?.open("video")}>
            <Video className="mr-1.5 h-4 w-4" /> Upload Video
          </Button>
          <Button size="sm" className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => upload?.open("live")}>
            <Radio className="mr-1.5 h-4 w-4" /> Go Live
          </Button>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={Users} value={learners.isLoading ? "—" : learners.data?.length ?? 0} label="Learners" />
        <StatCard icon={GraduationCap} value={myClasses.length} label="Classes" tone="accent" />
        <StatCard icon={BookOpen} value={resources.isLoading ? "—" : resources.data?.length ?? 0} label="Resources" tone="success" />
        <StatCard icon={Clapperboard} value={videos.isLoading ? "—" : videos.data?.length ?? 0} label="Video Lessons" tone="warning" />
        <StatCard icon={Radio} value={upcomingLive.length} label="Live Lessons" />
        <StatCard icon={ClipboardList} value={pendingAssignments} label="Assignments" tone="accent" />
      </div>

      {/* Classes + Schedule */}
      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="My Classes"
          action={<Link to="/teacher-dashboard/classes" className="text-xs font-medium text-primary">View all classes</Link>}
        >
          {myClasses.length === 0 ? (
            <EmptyState icon={GraduationCap} title="No classes assigned yet" hint="Your school administrator assigns classes to your account." />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {myClasses.slice(0, 6).map((c) => (
                <Link
                  key={c.id}
                  to={`/teacher-dashboard/learners?class=${encodeURIComponent(c.name)}`}
                  className="flex items-center gap-3 rounded-xl border border-border/60 p-3 transition-colors hover:bg-muted/60"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                    {c.name.split(" ").map((w) => w[0]).join("").slice(0, 3).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{c.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[c.level, (c.streams || []).join("/") || c.stream, subjects[0]].filter(Boolean).join(" • ") || "—"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold">{learnersByClass[normalizeClassLabel(c.name)] ?? 0}</span>
                    <span className="block text-[11px] text-muted-foreground">Learners</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Upcoming Schedule"
          action={<Link to="/teacher-dashboard/calendar" className="text-xs font-medium text-primary">View calendar</Link>}
        >
          {schedule.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Nothing scheduled" hint="Live lessons, quizzes and school events appear here." />
          ) : (
            <ul className="space-y-2">
              {schedule.map((s) => (
                <li key={s.id} className="flex gap-3 rounded-xl border border-border/60 p-2.5">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-muted text-center">
                    <span className="text-[10px] uppercase text-muted-foreground">
                      {new Date(s.date).toLocaleDateString(undefined, { month: "short" })}
                    </span>
                    <span className="text-sm font-bold leading-none">{new Date(s.date).getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{s.meta || s.type}</p>
                  </div>
                  <Badge variant={s.status === "Live" ? "destructive" : "secondary"} className="h-fit text-[10px]">
                    {s.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Resources + Videos */}
      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard
          title="Recent Resources"
          action={<Link to="/teacher-dashboard/resources" className="text-xs font-medium text-primary">View all</Link>}
        >
          {resources.isLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
          ) : recentResources.length === 0 ? (
            <EmptyState icon={BookOpen} title="No resources uploaded yet" />
          ) : (
            <ul className="space-y-2">
              {recentResources.map((r) => (
                <li key={`${r.source}-${r.id}`} className="flex items-center gap-3 rounded-xl border border-border/60 p-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <FileText className="h-4 w-4 text-primary" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[r.class_name, r.subject, r.resource_type].filter(Boolean).join(" • ")} · {fmtDate(r.created_at)}
                    </span>
                  </span>
                  <Badge variant={r.ownership === "school" ? "default" : "outline"} className="h-fit text-[10px]">
                    {r.ownership === "school" ? "School" : "My Profile"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Recent Video Lessons"
          action={<Link to="/teacher-dashboard/videos" className="text-xs font-medium text-primary">View all videos</Link>}
        >
          {videos.isLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}</div>
          ) : recentVideos.length === 0 ? (
            <EmptyState icon={Clapperboard} title="No videos uploaded yet" />
          ) : (
            <ul className="space-y-2">
              {recentVideos.map((v) => (
                <li key={v.id} className="flex items-center gap-3 rounded-xl border border-border/60 p-2.5">
                  <span className="h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {v.thumbnail_url ? (
                      <img src={v.thumbnail_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center">
                        <Clapperboard className="h-4 w-4 text-muted-foreground" />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{v.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[v.class, v.subject].filter(Boolean).join(" • ")} · {v.views_count ?? 0} views · {fmtDate(v.created_at)}
                    </span>
                  </span>
                  <Badge variant={v.ownership === "school" ? "default" : "outline"} className="h-fit text-[10px]">
                    {v.ownership === "school" ? "School" : "My Profile"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Activity + Performance */}
      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Recent Learner Activity">
          {activity.isLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full rounded-xl" />)}</div>
          ) : (activity.data || []).length === 0 ? (
            <EmptyState icon={Activity} title="No learner activity yet" hint="Submissions, scores and comments will appear here." />
          ) : (
            <ul className="divide-y divide-border/60">
              {(activity.data || []).map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">
                    {a.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">
                      <span className="font-medium">{a.name}</span> {a.detail}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[a.context, timeAgo(a.at)].filter(Boolean).join(" • ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Performance Overview">
          {performance.isLoading ? (
            <Skeleton className="h-32 w-full rounded-xl" />
          ) : !performance.data?.average ? (
            <EmptyState icon={BarChart3} title="Not enough data yet" hint="Performance appears once learners attempt your quizzes." />
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-3xl font-bold">{performance.data.average}%</p>
                <p className="text-xs text-muted-foreground">
                  Average score across {performance.data.attempts} attempts
                </p>
              </div>
              <div className="space-y-2">
                {performance.data.buckets.map((b: any) => {
                  const pct = performance.data!.attempts ? Math.round((b.count / performance.data!.attempts) * 100) : 0;
                  return (
                    <div key={b.label}>
                      <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                        <span>{b.label}</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div className={`h-full ${b.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Announcements */}
      <SectionCard
        title="Announcements"
        action={
          workspace?.school?.slug ? (
            <Link to={`/schools/${workspace.school.slug}`} className="text-xs font-medium text-primary">View all</Link>
          ) : undefined
        }
      >
        {(announcements.data || []).length === 0 ? (
          <EmptyState icon={Megaphone} title="No announcements" hint="School announcements will appear here." />
        ) : (
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {(announcements.data || []).slice(0, 6).map((a: any) => (
              <div key={a.id} className="rounded-xl border border-border/60 p-3">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <Badge variant="secondary" className="text-[10px] capitalize">{a.update_type || "news"}</Badge>
                  <span className="text-[11px] text-muted-foreground">{fmtDate(a.created_at)}</span>
                </div>
                <p className="truncate text-sm font-medium">{a.title}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{a.content}</p>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">{workspace?.school?.name}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* Recommendations */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <RecommendationRail
            title="Teaching resources for your subjects"
            surface="subjects"
            schoolId={activeSchoolId}
            emptyHint="Lessons matching the subjects and classes you teach will show up here."
          />
          <RecommendationRail
            title="Discover from other educators"
            surface="discovery"
            schoolId={activeSchoolId}
            limit={10}
            hideWhenEmpty
          />
        </div>
        <LiveRecommendations schoolId={activeSchoolId} limit={5} title="Live lessons to join" />
      </div>
    </div>
  );
};

export default TeacherDashboard;
