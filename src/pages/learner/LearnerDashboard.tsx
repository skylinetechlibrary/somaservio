import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen, Radio, ClipboardList, Trophy, ArrowRight, CalendarDays, Bell, PlayCircle, Megaphone, GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { useLearnerContent } from "@/hooks/useLearnerContent";
import { PageHeading, SectionCard, StatCard, EmptyState, formatDate, timeAgo } from "@/components/learner/shared";
import LearnerResourceGrid from "@/components/learner/LearnerResourceGrid";
import RecommendationRail from "@/components/recommendations/RecommendationRail";
import LiveRecommendations from "@/components/recommendations/LiveRecommendations";

const LearnerDashboard = () => {
  const { enrollment, activeSchoolId, mySubjects, assignedSubjects } = useLearnerContext();
  const { loading, resources, videos, recommended } = useLearnerContent();

  const [liveCount, setLiveCount] = useState(0);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [calendar, setCalendar] = useState<any[]>([]);
  const [updates, setUpdates] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [bestScore, setBestScore] = useState<number | null>(null);

  useEffect(() => {
    if (!activeSchoolId || !enrollment) return;
    let active = true;
    (async () => {
      const [liveRes, quizRes, calRes, updRes, notifRes, attemptRes] = await Promise.all([
        supabase.from("live_sessions").select("id").eq("school_id", activeSchoolId).eq("is_active", true),
        supabase.from("school_quizzes").select("id, title, subject, quiz_type, class_name, created_at")
          .eq("school_id", activeSchoolId).eq("is_active", true).order("created_at", { ascending: false }).limit(5),
        supabase.from("school_academic_calendar").select("*").eq("school_id", activeSchoolId)
          .order("event_date", { ascending: true }).limit(5),
        supabase.from("school_updates").select("id, title, content, created_at, update_type")
          .eq("school_id", activeSchoolId).eq("is_published", true).order("created_at", { ascending: false }).limit(4),
        supabase.from("notifications").select("id, message, created_at, type")
          .order("created_at", { ascending: false }).limit(5),
        supabase.from("school_quiz_attempts").select("percentage").eq("learner_id", enrollment.id)
          .order("percentage", { ascending: false }).limit(1),
      ]);
      if (!active) return;
      setLiveCount((liveRes.data || []).length);
      setAssignments((quizRes.data as any[]) || []);
      setCalendar((calRes.data as any[]) || []);
      setUpdates((updRes.data as any[]) || []);
      setNotifications((notifRes.data as any[]) || []);
      setBestScore((attemptRes.data as any[])?.[0]?.percentage ?? null);
    })();
    return () => { active = false; };
  }, [activeSchoolId, enrollment?.id]);

  const continueLearning = useMemo(() => resources.filter((r) => r.source !== "library").slice(0, 6), [resources]);
  const firstName = (enrollment?.full_name || "Learner").split(" ")[0];

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-secondary p-5 text-primary-foreground sm:p-7">
        <p className="text-xs font-medium uppercase tracking-wide opacity-80">{formatDate(new Date().toISOString())}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Welcome back, {firstName} 👋</h1>
        <p className="mt-1 text-sm opacity-90">
          {[enrollment?.school?.name, enrollment?.class_name, enrollment?.stream].filter(Boolean).join(" • ")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild size="sm" variant="secondary" className="rounded-full">
            <Link to="/learner-portal/resources">Browse resources <ArrowRight className="ml-1 h-4 w-4" /></Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="rounded-full border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10">
            <Link to="/learner-portal/live-lessons">Join a live lesson</Link>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={BookOpen} value={resources.length} label="Resources available" />
        <StatCard icon={PlayCircle} value={videos.length} label="Video lessons" tone="accent" />
        <StatCard icon={Radio} value={liveCount} label="Live now" tone="warning" />
        <StatCard icon={Trophy} value={bestScore !== null ? `${bestScore}%` : "—"} label="Best score" tone="success" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionCard
            title="Continue learning"
            action={<Button asChild variant="ghost" size="sm"><Link to="/learner-portal/resources">View all</Link></Button>}
          >
            <LearnerResourceGrid
              items={continueLearning}
              loading={loading}
              emptyTitle="Nothing from your school yet"
              emptyHint="Resources shared with your class will appear here."
            />
          </SectionCard>

          <SectionCard
            title="Recommended for you"
            action={<Button asChild variant="ghost" size="sm"><Link to="/learner-portal/resources">More</Link></Button>}
          >
            <LearnerResourceGrid
              items={recommended.slice(0, 6)}
              loading={loading}
              emptyTitle="No recommendations yet"
              emptyHint={`Based on ${mySubjects.slice(0, 3).join(", ") || "your subjects"}. Add more in Settings.`}
            />
          </SectionCard>

          <RecommendationRail
            title="Recommended video lessons"
            surface="for_you"
            schoolId={activeSchoolId}
            emptyHint="Watch a few lessons and we'll tailor this to your class and subjects."
          />

          <RecommendationRail
            title="For your class"
            surface="class"
            schoolId={activeSchoolId}
            limit={10}
            hideWhenEmpty
          />

          <RecommendationRail
            title="From your teachers & school"
            surface="teachers"
            schoolId={activeSchoolId}
            limit={10}
            hideWhenEmpty
          />


          <SectionCard title="Assignments & quizzes" action={<Button asChild variant="ghost" size="sm"><Link to="/learner-portal/assignments">View all</Link></Button>}>
            {assignments.length === 0 ? (
              <EmptyState icon={ClipboardList} title="No assignments right now" />
            ) : (
              <ul className="divide-y divide-border/60">
                {assignments.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                      <ClipboardList className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{a.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{[a.subject, a.class_name].filter(Boolean).join(" • ")}</p>
                    </div>
                    <Badge variant="secondary" className="text-[10px] capitalize">{a.quiz_type}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        {/* Right rail */}
        <div className="space-y-4">
          <SectionCard title="My class">
            {!enrollment?.class_name ? (
              <EmptyState icon={GraduationCap} title="No class assigned yet" />
            ) : (
              <div className="space-y-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{enrollment.class_name}</span>
                  {enrollment.stream && <Badge variant="outline" className="text-[10px]">Stream: {enrollment.stream}</Badge>}
                  <Badge variant="secondary" className="text-[10px]">{enrollment.learning_mode === "online" ? "Online learner" : "Physical learner"}</Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">My subjects</p>
                  {assignedSubjects.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Your school hasn't assigned subjects yet.</p>
                  ) : (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {assignedSubjects.map((s) => <Badge key={s.id} variant="outline" className="text-[10px]">{s.name}</Badge>)}
                    </div>
                  )}
                </div>
              </div>
            )}
          </SectionCard>

          <LiveRecommendations schoolId={activeSchoolId} limit={5} />

          <SectionCard title="School calendar">
            {calendar.length === 0 ? (
              <EmptyState icon={CalendarDays} title="No calendar entries" />
            ) : (
              <ul className="space-y-3">
                {calendar.map((c) => (
                  <li key={c.id} className="flex gap-3">
                    <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <CalendarDays className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{c.event_title || c.term_name || c.entry_type}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(c.event_date || c.start_date)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="School announcements">
            {updates.length === 0 ? (
              <EmptyState icon={Megaphone} title="No announcements" />
            ) : (
              <ul className="space-y-3">
                {updates.map((u) => (
                  <li key={u.id}>
                    <p className="truncate text-sm font-medium">{u.title}</p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{u.content}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground/80">{timeAgo(u.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Recent activity" action={<Button asChild variant="ghost" size="sm"><Link to="/learner-portal/activity">All</Link></Button>}>
            {notifications.length === 0 ? (
              <EmptyState icon={Bell} title="No activity yet" />
            ) : (
              <ul className="space-y-3">
                {notifications.map((n) => (
                  <li key={n.id} className="flex gap-2">
                    <Bell className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-medium">{n.message}</p>
                      <p className="text-[11px] text-muted-foreground">{timeAgo(n.created_at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
};

export default LearnerDashboard;
