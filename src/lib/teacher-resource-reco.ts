import { normalizeClassLabel } from "@/lib/class-labels";

export interface RecoCandidate {
  id: string;
  title: string;
  subject: string | null;
  class_level: string | null;
  download_count?: number | null;
  owner_id?: string | null;
}

export interface TeacherRecoSignals {
  userId: string | null;
  /** Subjects the teacher is assigned to teach. */
  subjects: string[];
  /** Class labels/levels the teacher teaches. */
  classes: string[];
  /** Subjects of resources the teacher recently saved or downloaded. */
  activitySubjects: string[];
  /** Resources already saved/downloaded/uploaded — never recommended again. */
  seenIds: Set<string>;
}

const norm = (s?: string | null) => (s ?? "").trim().toLowerCase();

/**
 * Ranks library resources for a teacher: subjects taught weigh most, then
 * classes taught, then subjects from recent activity, then popularity.
 */
export function scoreResource(r: RecoCandidate, s: TeacherRecoSignals) {
  if (s.seenIds.has(r.id) || (s.userId && r.owner_id === s.userId)) return { score: -1, reason: "" };
  const subj = norm(r.subject);
  const taught = new Set(s.subjects.map(norm));
  const active = new Set(s.activitySubjects.map(norm));
  const classes = new Set(s.classes.map((c) => normalizeClassLabel(c)));
  let score = 0;
  let reason = "Popular with teachers";
  if (subj && active.has(subj)) { score += 2; reason = "Based on your activity"; }
  if (r.class_level && classes.has(normalizeClassLabel(r.class_level))) { score += 2; reason = "For a class you teach"; }
  if (subj && taught.has(subj)) { score += 3; reason = `You teach ${r.subject}`; }
  score += Math.log10(1 + Math.max(0, r.download_count ?? 0));
  return { score, reason };
}

export function rankResources<T extends RecoCandidate>(rows: T[], s: TeacherRecoSignals, limit = 12) {
  return rows
    .map((r) => ({ ...r, ...scoreResource(r, s) }))
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
