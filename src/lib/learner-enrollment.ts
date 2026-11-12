/**
 * Shared presentation rules for school learner enrollments.
 * The database (school_learners + RPCs + RLS) is the source of truth;
 * these helpers only group and label rows for display.
 */
export type LearningMode = "physical" | "online";
export type EnrollmentGroup = "physical" | "online" | "pending" | "former" | "hidden";

export interface EnrollmentLike {
  status: string;
  learning_mode?: string | null;
  requested_mode?: string | null;
}

export const PENDING_STATUSES = ["pending_request", "pending_invite"];
export const FORMER_STATUSES = ["ended", "left", "graduated"];
export const CURRENT_STATUSES = ["active", "suspended"];

export const modeOf = (row: EnrollmentLike): LearningMode =>
  row.learning_mode === "online" ? "online" : "physical";

/** Which tab a learner row belongs to in school learner management. */
export function enrollmentGroup(row: EnrollmentLike): EnrollmentGroup {
  if (PENDING_STATUSES.includes(row.status)) return "pending";
  if (FORMER_STATUSES.includes(row.status)) return "former";
  if (CURRENT_STATUSES.includes(row.status)) return modeOf(row);
  return "hidden"; // rejected requests are not learners
}

/** Current learners with a waiting type-change request also show under Pending. */
export const hasPendingChange = (row: EnrollmentLike) =>
  CURRENT_STATUSES.includes(row.status) && !!row.requested_mode && row.requested_mode !== row.learning_mode;

export const modeLabel = (mode?: string | null) =>
  mode === "online" ? "Online Learner" : "Physical Learner";

/** e.g. "Physical Learner — S4" / "Online Learner". */
export function relationshipLabel(row: EnrollmentLike & { class_name?: string | null }) {
  const base = modeLabel(row.learning_mode);
  return row.class_name ? `${base} — ${row.class_name}` : base;
}

export function statusLabel(row: EnrollmentLike) {
  if (row.status === "pending_request" && row.requested_mode === "online" && row.learning_mode === "physical") {
    return "Online continuation pending";
  }
  if (hasPendingChange(row)) return `${modeLabel(row.requested_mode)} request pending`;
  switch (row.status) {
    case "pending_request": return "Awaiting school approval";
    case "pending_invite": return "Invitation pending";
    case "active": return "Active";
    case "suspended": return "Suspended";
    case "graduated": return "Graduated";
    case "left": return "Left";
    case "ended": return "Ended";
    case "rejected": return "Declined";
    default: return row.status;
  }
}

/** A learner can open a school workspace only while that enrollment is active. */
export const canOpenSchool = (row: EnrollmentLike) => row.status === "active";

const EVENT_LABELS: Record<string, string> = {
  enrolled: "Enrolled",
  requested: "Requested to join",
  approved: "Approved",
  rejected: "Declined",
  mode_changed: "Enrollment type changed",
  mode_change_requested: "Change requested",
  mode_change_declined: "Change declined",
  status_changed: "Status changed",
  class_changed: "Class changed",
  subjects_changed: "Subjects changed",
  removed: "Removed from records",
};
export const eventLabel = (type: string) => EVENT_LABELS[type] ?? type.replace(/_/g, " ");
