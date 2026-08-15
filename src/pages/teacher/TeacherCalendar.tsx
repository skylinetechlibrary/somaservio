import { useMemo } from "react";
import { CalendarDays } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Badge } from "@/components/ui/badge";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";

const TeacherCalendar = () => {
  const { workspace } = useTeacherContext();
  const { liveSessions, assignments, announcements } = useTeacherDashboard();

  const items = useMemo(() => {
    const list: Array<{ id: string; date: string; title: string; meta: string; type: string }> = [];
    ((liveSessions.data as any[]) || []).forEach((s) =>
      list.push({
        id: `live-${s.id}`,
        date: s.started_at || s.created_at,
        title: s.title,
        meta: [s.class_level, s.subject].filter(Boolean).join(" • "),
        type: "Live lesson",
      }),
    );
    ((assignments.data?.quizzes as any[]) || []).forEach((q) =>
      list.push({
        id: `quiz-${q.id}`,
        date: q.created_at,
        title: q.title,
        meta: [q.class_name, q.subject].filter(Boolean).join(" • "),
        type: q.quiz_type === "exam" ? "Exam" : "Quiz",
      }),
    );
    ((announcements.data as any[]) || []).forEach((a) =>
      list.push({
        id: `event-${a.id}`,
        date: a.event_date || a.created_at,
        title: a.title,
        meta: workspace?.school?.name || "School",
        type: a.update_type || "School event",
      }),
    );
    return list.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [liveSessions.data, assignments.data, announcements.data, workspace]);

  return (
    <div>
      <PageHeading title="Calendar" subtitle={workspace?.school?.name || "Personal workspace"} />
      <SectionCard>
        {items.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Nothing scheduled" hint="Live lessons, quizzes and school events appear here." />
        ) : (
          <ul className="space-y-2">
            {items.map((i) => (
              <li key={i.id} className="flex gap-3 rounded-xl border border-border/60 p-3">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-muted text-center">
                  <span className="text-[10px] uppercase text-muted-foreground">
                    {new Date(i.date).toLocaleDateString(undefined, { month: "short" })}
                  </span>
                  <span className="text-base font-bold leading-none">{new Date(i.date).getDate()}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{i.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{i.meta}</p>
                </div>
                <Badge variant="secondary" className="h-fit text-[10px] capitalize">{i.type}</Badge>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
};

export default TeacherCalendar;
