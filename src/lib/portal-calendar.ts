/**
 * Portal calendar entries are placed on the day (and time) the thing happens:
 * an event's date/time, an assessment's due date, a live lesson's start.
 * Upload/creation dates are never used — items without one are left out.
 */
export type CalendarEventKind = "live" | "assessment" | "event";

export interface PortalCalendarEvent {
  id: string;
  kind: CalendarEventKind;
  typeLabel: string;
  title: string;
  meta: string;
  /** When it happens (local time; midnight when only the day is known). */
  at: Date;
  /** Time text to show, or null when only the day is known. */
  timeLabel: string | null;
  endAt: Date | null;
  location: string | null;
  description: string | null;
  imageUrl: string | null;
  status: string | null;
  schoolName: string | null;
}

const DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ]00:00(?::00(?:\.0+)?)?(?:Z|[+-]00(?::?00)?)?$)/;

/**
 * A day-only value ("2026-11-20", or the same day stored as midnight UTC) is
 * read as that calendar day locally, so it never shifts a day across time zones.
 */
export function parseCalendarDay(value?: string | null): Date | null {
  if (!value) return null;
  const m = DATE_PREFIX.exec(value.trim());
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

const isDayOnly = (value: string) => DATE_PREFIX.test(value.trim());

/** First clock time in free text such as "8:00 AM – 1:00 PM" or "14:30". */
export function parseLeadingTime(text?: string | null): { hours: number; minutes: number } | null {
  if (!text) return null;
  const m = /^\s*(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/i.exec(text);
  if (!m || (!m[2] && !m[3])) return null;
  let hours = Number(m[1]);
  const minutes = m[2] ? Number(m[2]) : 0;
  const suffix = m[3]?.toLowerCase().replace(/\./g, "");
  if (suffix === "pm" && hours < 12) hours += 12;
  if (suffix === "am" && hours === 12) hours = 0;
  if (hours > 23 || minutes > 59) return null;
  return { hours, minutes };
}

export const formatClockTime = (d: Date) =>
  d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export const formatEventDay = (d: Date) =>
  d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export const formatEventDayLong = (d: Date) =>
  d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const titleCase = (v?: string | null) =>
  v ? v.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "";

interface Sources {
  live?: any[];
  quizzes?: any[];
  updates?: any[];
  schoolName?: string | null;
}

export function buildTeacherCalendarEvents({ live = [], quizzes = [], updates = [], schoolName = null }: Sources) {
  const list: PortalCalendarEvent[] = [];

  for (const s of live) {
    const at = parseCalendarDay(s.started_at);
    if (!at) continue;
    list.push({
      id: `live-${s.id}`,
      kind: "live",
      typeLabel: "Live lesson",
      title: s.title,
      meta: [s.class_level, s.subject].filter(Boolean).join(" • "),
      at,
      timeLabel: formatClockTime(at),
      endAt: parseCalendarDay(s.ended_at),
      location: null,
      description: null,
      imageUrl: null,
      status: s.is_active ? "Live" : s.ended_at ? "Ended" : "Scheduled",
      schoolName,
    });
  }

  for (const q of quizzes) {
    const at = parseCalendarDay(q.due_at);
    if (!at) continue;
    list.push({
      id: `quiz-${q.id}`,
      kind: "assessment",
      typeLabel: q.quiz_type === "exam" ? "Exam" : "Assignment",
      title: q.title,
      meta: [q.class_name, q.subject].filter(Boolean).join(" • "),
      at,
      timeLabel: isDayOnly(q.due_at) ? "Due" : `Due ${formatClockTime(at)}`,
      endAt: null,
      location: null,
      description: q.instructions || q.description || null,
      imageUrl: null,
      status: q.is_active ? "Open" : "Closed",
      schoolName,
    });
  }

  for (const u of updates) {
    const day = parseCalendarDay(u.event_date);
    if (!day) continue;
    const at = new Date(day);
    const dayOnly = isDayOnly(u.event_date);
    const clock = dayOnly ? parseLeadingTime(u.event_time) : null;
    if (clock) at.setHours(clock.hours, clock.minutes, 0, 0);
    list.push({
      id: `event-${u.id}`,
      kind: "event",
      typeLabel: titleCase(u.update_type) || "School event",
      title: u.title,
      meta: schoolName || "School event",
      at,
      timeLabel: u.event_time?.trim() || (dayOnly ? null : formatClockTime(at)),
      endAt: parseCalendarDay(u.event_end_date),
      location: u.event_location?.trim() || null,
      description: u.content || null,
      imageUrl: u.image_url || null,
      status: null,
      schoolName,
    });
  }

  return list;
}

/** Upcoming (from the start of today, soonest first) and past (latest first). */
export function splitCalendarEvents(events: PortalCalendarEvent[], now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const upcoming = events
    .filter((e) => (e.endAt ?? e.at).getTime() >= today)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const past = events
    .filter((e) => (e.endAt ?? e.at).getTime() < today)
    .sort((a, b) => b.at.getTime() - a.at.getTime());
  return { upcoming, past };
}
