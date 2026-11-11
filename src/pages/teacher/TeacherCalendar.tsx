import { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";
import CalendarEventDialog from "@/components/portal/CalendarEventDialog";
import CalendarEventRow from "@/components/portal/CalendarEventRow";
import {
  buildTeacherCalendarEvents,
  splitCalendarEvents,
  type PortalCalendarEvent,
} from "@/lib/portal-calendar";

const TeacherCalendar = () => {
  const { workspace } = useTeacherContext();
  const { liveSessions, assignments, announcements } = useTeacherDashboard();
  const [open, setOpen] = useState<PortalCalendarEvent | null>(null);

  const { upcoming, past } = useMemo(
    () =>
      splitCalendarEvents(
        buildTeacherCalendarEvents({
          live: (liveSessions.data as any[]) || [],
          quizzes: (assignments.data?.quizzes as any[]) || [],
          updates: (announcements.data as any[]) || [],
          schoolName: workspace?.school?.name ?? null,
        }),
      ),
    [liveSessions.data, assignments.data, announcements.data, workspace],
  );

  return (
    <div className="space-y-4">
      <PageHeading title="Calendar" subtitle={workspace?.school?.name || "Personal workspace"} />
      {upcoming.length === 0 && past.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={CalendarDays}
            title="Nothing scheduled"
            hint="School events, assignment and exam due dates, and live lessons appear here on the day they happen."
          />
        </SectionCard>
      ) : (
        <>
          <SectionCard title="Upcoming">
            {upcoming.length === 0 ? (
              <EmptyState icon={CalendarDays} title="Nothing coming up" />
            ) : (
              <ul className="grid gap-2 md:grid-cols-2">
                {upcoming.map((e) => <CalendarEventRow key={e.id} event={e} onOpen={() => setOpen(e)} />)}
              </ul>
            )}
          </SectionCard>
          {past.length > 0 && (
            <SectionCard title="Past">
              <ul className="grid gap-2 md:grid-cols-2">
                {past.map((e) => <CalendarEventRow key={e.id} event={e} onOpen={() => setOpen(e)} />)}
              </ul>
            </SectionCard>
          )}
        </>
      )}
      <CalendarEventDialog event={open} onClose={() => setOpen(null)} />
    </div>
  );
};

export default TeacherCalendar;
