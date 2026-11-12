import { classStreams, type ClassLike } from "@/lib/school-assignments";
import { sameClass } from "@/lib/class-labels";

/** One class a teacher teaches, with the streams (empty = whole class) and subjects they teach there. */
export interface TeacherClassAssignment {
  class_id: string;
  class_name?: string;
  streams: string[];
  subject_ids: string[];
  subjects?: string[];
}

/** Another teacher's (or pending invitation's) assignments, used to spot clashes before saving. */
export interface OtherTeacherAssignments {
  key: string;
  user_id?: string | null;
  who: string;
  assignments: TeacherClassAssignment[];
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Reads stored assignments defensively (database JSON). */
export function parseAssignments(raw: unknown): TeacherClassAssignment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && typeof (x as any).class_id === "string")
    .map((x) => ({
      class_id: x.class_id as string,
      class_name: typeof x.class_name === "string" ? x.class_name : undefined,
      streams: strings(x.streams),
      subject_ids: strings(x.subject_ids),
      subjects: strings(x.subjects),
    }));
}

/** Streams overlap when either side covers the whole class (no streams) or they share a stream. */
export function streamsOverlap(a: string[], b: string[]): boolean {
  if (a.length === 0 || b.length === 0) return true;
  const set = new Set(a.map((s) => s.toLowerCase()));
  return b.some((s) => set.has(s.toLowerCase()));
}

/** Who already teaches this subject in this class on overlapping streams, or null. Mirrors the database rule. */
export function subjectTakenBy(
  classId: string,
  subjectId: string,
  streams: string[],
  others: OtherTeacherAssignments[],
): string | null {
  for (const o of others) {
    for (const a of o.assignments) {
      if (a.class_id === classId && a.subject_ids.includes(subjectId) && streamsOverlap(streams, a.streams)) return o.who;
    }
  }
  return null;
}

/** Adds a class assignment, replacing the same class instead of duplicating it. */
export function upsertAssignment(list: TeacherClassAssignment[], next: TeacherClassAssignment): TeacherClassAssignment[] {
  const i = list.findIndex((a) => a.class_id === next.class_id);
  if (i === -1) return [...list, next];
  const copy = [...list];
  copy[i] = next;
  return copy;
}

export const removeAssignment = (list: TeacherClassAssignment[], classId: string) =>
  list.filter((a) => a.class_id !== classId);

/**
 * Builds per-class assignments from older flat lists (class names, streams, subject names),
 * keeping only streams and subjects that belong to each matched class.
 */
export function assignmentsFromLegacy(
  classNames: string[],
  streams: string[],
  subjectNames: string[],
  classes: Array<ClassLike & { name: string }>,
  schoolSubjects: Array<{ id: string; name: string }>,
): TeacherClassAssignment[] {
  const out: TeacherClassAssignment[] = [];
  const wanted = new Set(subjectNames.map((s) => s.trim().toLowerCase()));
  const wantedStreams = new Set(streams.map((s) => s.trim().toLowerCase()));
  for (const name of classNames) {
    const cls = classes.find((c) => sameClass(c.name, name));
    if (!cls || out.some((a) => a.class_id === cls.id)) continue;
    const classSubjectIds = cls.subject_ids ?? [];
    const pool = classSubjectIds.length > 0 ? schoolSubjects.filter((s) => classSubjectIds.includes(s.id)) : schoolSubjects;
    out.push({
      class_id: cls.id,
      class_name: cls.name,
      streams: classStreams(cls).filter((s) => wantedStreams.has(s.toLowerCase())),
      subject_ids: pool.filter((s) => wanted.has(s.name.trim().toLowerCase())).map((s) => s.id),
    });
  }
  return out;
}

/** Short label such as "Primary Five (East, West)". */
export const assignmentLabel = (a: TeacherClassAssignment, className?: string) =>
  `${className ?? a.class_name ?? "Class"}${a.streams.length ? ` (${a.streams.join(", ")})` : ""}`;
