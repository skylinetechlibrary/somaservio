import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTeacherCalendarEvents, parseCalendarDay, parseLeadingTime, splitCalendarEvents } from "./portal-calendar";

const UPLOADED = "2026-01-02T09:15:00Z";

test("places a school event on its event date and time, not its upload date", () => {
  const [e] = buildTeacherCalendarEvents({
    updates: [{ id: "u1", title: "Sports day", update_type: "event", event_date: "2026-11-20T00:00:00+00:00", event_time: "8:00 AM – 1:00 PM", created_at: UPLOADED }],
  });
  assert.deepEqual([e.at.getFullYear(), e.at.getMonth(), e.at.getDate()], [2026, 10, 20]);
  assert.deepEqual([e.at.getHours(), e.at.getMinutes()], [8, 0]);
  assert.equal(e.timeLabel, "8:00 AM – 1:00 PM");
});

test("places an assignment on its due date", () => {
  const [e] = buildTeacherCalendarEvents({
    quizzes: [{ id: "q1", title: "Algebra", due_at: "2026-11-25T14:30:00Z", created_at: UPLOADED }],
  });
  assert.equal(e.at.getTime(), new Date("2026-11-25T14:30:00Z").getTime());
  assert.equal(e.timeLabel?.startsWith("Due "), true);
});

test("leaves out items that only have an upload date", () => {
  const events = buildTeacherCalendarEvents({
    quizzes: [{ id: "q2", title: "No due date", due_at: null, created_at: UPLOADED }],
    updates: [{ id: "u2", title: "News", update_type: "news", event_date: null, created_at: UPLOADED }],
    live: [{ id: "l1", title: "Not started", started_at: null, created_at: UPLOADED }],
  });
  assert.deepEqual(events, []);
});

test("keeps full event details for the details view", () => {
  const [e] = buildTeacherCalendarEvents({
    schoolName: "Skavio Tech School",
    updates: [{ id: "u3", title: "Open day", update_type: "event", event_date: "2026-12-01", event_location: "Main hall", content: "Parents welcome.\nBring IDs.", image_url: "https://x/y.jpg" }],
  });
  assert.equal(e.location, "Main hall");
  assert.equal(e.description, "Parents welcome.\nBring IDs.");
  assert.equal(e.imageUrl, "https://x/y.jpg");
  assert.equal(e.schoolName, "Skavio Tech School");
});

test("splits upcoming (soonest first) from past (latest first)", () => {
  const events = buildTeacherCalendarEvents({
    updates: [
      { id: "a", title: "A", event_date: "2026-11-30" },
      { id: "b", title: "B", event_date: "2026-11-12" },
      { id: "c", title: "C", event_date: "2026-11-01" },
      { id: "d", title: "D", event_date: "2026-10-01" },
    ],
  });
  const { upcoming, past } = splitCalendarEvents(events, new Date(2026, 10, 11, 15, 0));
  assert.deepEqual(upcoming.map((e) => e.title), ["B", "A"]);
  assert.deepEqual(past.map((e) => e.title), ["C", "D"]);
});

test("reads a date-only value as that local day", () => {
  const d = parseCalendarDay("2026-11-20")!;
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate()], [2026, 10, 20]);
});

test("reads 12-hour and 24-hour start times", () => {
  assert.deepEqual(parseLeadingTime("2:30 PM"), { hours: 14, minutes: 30 });
  assert.deepEqual(parseLeadingTime("14:05"), { hours: 14, minutes: 5 });
  assert.equal(parseLeadingTime("Morning"), null);
});
