import { normalizeClassLabel } from "@/lib/class-labels";

/** Minimal shape of a school class used by the assignment helpers. */
export interface ClassLike {
  id: string;
  name: string;
  class_level?: string | null;
  streams?: string[] | null;
  stream?: string | null;
  subject_ids?: string[] | null;
}

/**
 * True when a curriculum class already exists in this school — matched by its curriculum id
 * or by name in any spelling ("S1", "Senior One"). Mirrors the database's unique class rule.
 */
export function isClassTaken(
  option: { id: string; name: string },
  existing: ClassLike[],
  exceptClassId?: string | null,
): boolean {
  const key = normalizeClassLabel(option.name);
  return existing.some(
    (c) => c.id !== exceptClassId && (c.class_level === option.id || (key !== "" && normalizeClassLabel(c.name) === key)),
  );
}

/** Streams of a class, splitting legacy comma-joined values ("East, West") and de-duplicating. */
export function classStreams(cls?: ClassLike | null): string[] {
  if (!cls) return [];
  const raw = cls.streams?.length ? cls.streams : cls.stream ? [cls.stream] : [];
  const seen = new Map<string, string>();
  for (const part of raw.flatMap((s) => (s ?? "").split(","))) {
    const t = part.trim();
    if (t && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
  }
  return Array.from(seen.values());
}

/** Subjects a learner takes: their own list, or their class's list when they follow the class. */
export function effectiveSubjectIds(learnerSubjectIds?: string[] | null, classSubjectIds?: string[] | null): string[] {
  return learnerSubjectIds && learnerSubjectIds.length > 0 ? learnerSubjectIds : classSubjectIds ?? [];
}

export const sameIdSet = (a: string[], b: string[]) => {
  const x = new Set(a);
  const y = new Set(b);
  return x.size === y.size && [...x].every((v) => y.has(v));
};
