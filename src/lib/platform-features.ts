export interface FeatureConfiguration {
  key: string;
  enabled: boolean;
  depends_on?: string[] | null;
}

/** Resolves stored dependencies without treating a missing optional row as off. */
export const isFeatureEnabled = (
  features: FeatureConfiguration[],
  key: string,
  visiting = new Set<string>(),
): boolean => {
  if (visiting.has(key)) return true;
  const row = features.find((feature) => feature.key === key);
  if (row && !row.enabled) return false;
  const nextVisiting = new Set(visiting).add(key);
  return (row?.depends_on ?? []).every((dependency) =>
    isFeatureEnabled(features, dependency, nextVisiting),
  );
};

const ROUTE_FEATURES: Record<string, string[]> = {
  "/library": ["library"],
  "/courses": ["courses"],
  "/my-learning": ["courses"],
  "/schools": ["schools"],
  "/my-schools": ["schools"],
  "/school-dashboard": ["schools"],
  "/school-owner": ["schools"],
  "/register-school": ["schools"],
  "/invite": ["schools"],
  "/videos": ["videos"],
  "/anthems": ["anthems"],
  "/ai-tutor": ["ai_tutor"],
  "/messages": ["messages"],
  "/exams": ["exams"],
  "/exam-board": ["exams"],
  "/exam-board-dashboard": ["exams"],
  "/exam-board-register": ["exams"],
  "/services": ["services"],
  "/provider-dashboard": ["services"],
  "/jobs": ["jobs"],
  "/saved-jobs": ["jobs"],
  "/my-applications": ["jobs"],
  "/employer-dashboard": ["jobs"],
  "/job-seekers": ["job_seekers"],
  "/job-seeker": ["job_seekers"],
  "/job-seeker-profile": ["job_seekers"],
  "/live-now": ["live"],
  "/go-live": ["live"],
  "/host-live": ["live"],
  "/join-live": ["live"],
  "/teacher-dashboard/resources": ["schools", "library"],
  "/teacher-dashboard/live-lessons": ["schools", "live"],
  "/teacher-dashboard/live": ["schools", "live"],
  "/teacher-dashboard/videos": ["schools", "videos"],
  "/teacher-dashboard/exams": ["schools", "exams"],
  "/teacher-dashboard/assignments": ["schools", "assignments"],
  "/teacher-dashboard/courses": ["schools", "courses"],
  "/teacher-dashboard/messages": ["schools", "messages"],
  "/teacher-dashboard": ["schools"],
  "/learner-portal/resources": ["schools", "library"],
  "/learner-portal/downloads": ["schools", "library"],
  "/learner-portal/bookmarks": ["schools", "library"],
  "/learner-portal/live-lessons": ["schools", "live"],
  "/learner-portal/video-lessons": ["schools", "videos"],
  "/learner-portal/assignments": ["schools", "assignments"],
  "/learner-portal/competitions": ["schools", "assignments"],
  "/learner-portal": ["schools"],
  "/creator/videos": ["studio", "videos"],
  "/creator/resources": ["studio", "library"],
  "/creator/live": ["studio", "live"],
  "/creator/courses": ["studio", "courses"],
  "/creator": ["studio"],
  "/studio/videos": ["studio", "videos"],
  "/studio/resources": ["studio", "library"],
  "/studio/live": ["studio", "live"],
  "/studio/school": ["studio", "schools"],
  "/studio/announcements": ["studio", "schools"],
  "/studio/orders": ["studio", "exams"],
  "/studio": ["studio"],
};

/** Longest-prefix matching covers detail, upload and nested portal URLs. */
export const featuresForPath = (path: string): string[] => {
  const pathname = path.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  const prefix = Object.keys(ROUTE_FEATURES)
    .filter((candidate) => pathname === candidate || pathname.startsWith(`${candidate}/`))
    .sort((a, b) => b.length - a.length)[0];
  return prefix ? ROUTE_FEATURES[prefix] : [];
};

export const pathAllowedByFeatures = (features: FeatureConfiguration[], path: string) =>
  featuresForPath(path).every((key) => isFeatureEnabled(features, key));

/** Notification categories mirror the server-side restrictive policy. */
export const notificationFeatureKey = (relatedType?: string | null): string | null => {
  switch ((relatedType ?? "").toLowerCase()) {
    case "resource": case "resources": return "library";
    case "video": case "videos": return "videos";
    case "job": case "jobs": case "job_application": case "application": return "jobs";
    case "job_seeker": return "job_seekers";
    case "exam": case "exam_order": return "exams";
    case "service": case "provider_service": case "service_provider": return "services";
    case "school": case "school_update": case "school_review": case "organization_invitation": return "schools";
    case "message": case "chat": case "conversation": return "messages";
    case "anthem": return "anthems";
    case "live": case "live_session": return "live";
    case "course": case "course_order": return "courses";
    default: return null;
  }
};
