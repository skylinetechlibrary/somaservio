import { normalizeClassLabel } from "@/lib/class-labels";

/**
 * Who receives a teacher's assignment or exam. The database enforces it
 * (school_quizzes.target_audience + learner RLS); this only labels and counts.
 */
export type AssessmentAudience = "all" | "physical" | "online";

export const AUDIENCE_OPTIONS: Array<{ id: AssessmentAudience; label: string; hint: string }> = [
  { id: "all", label: "Both", hint: "Physical and online learners" },
  { id: "physical", label: "Physical", hint: "Learners who attend the school" },
  { id: "online", label: "Online", hint: "Learners studying online" },
];

export const normalizeAudience = (v?: string | null): AssessmentAudience =>
  v === "physical" || v === "online" ? v : "all";

export const audienceLabel = (v?: string | null) => {
  const a = normalizeAudience(v);
  return a === "all" ? "Physical & online" : a === "physical" ? "Physical learners" : "Online learners";
};

interface LearnerLike {
  status?: string | null;
  learning_mode?: string | null;
  class_name?: string | null;
}

/**
 * Active learners an assessment would reach, per audience, for the chosen
 * classes (null/empty = every learner the teacher can see).
 */
export function audienceCounts(learners: LearnerLike[], classNames: string[] | null) {
  const keys = classNames?.length ? new Set(classNames.map((c) => normalizeClassLabel(c))) : null;
  let physical = 0;
  let online = 0;
  for (const l of learners) {
    if ((l.status ?? "active") !== "active") continue;
    if (keys && !keys.has(normalizeClassLabel(l.class_name))) continue;
    if (l.learning_mode === "online") online++;
    else physical++;
  }
  return { all: physical + online, physical, online } as Record<AssessmentAudience, number>;
}
