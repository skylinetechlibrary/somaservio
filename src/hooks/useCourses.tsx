import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchPublicProfileMap } from "@/lib/public-profiles";

const db = supabase as any;

export type CourseType = "academic" | "professional" | "vocational" | "creative" | "career";
export type CourseStatus = "draft" | "pending_review" | "published" | "archived";
export type LessonType = "video" | "pdf" | "audio" | "text" | "quiz" | "assignment" | "live" | "resource";

export const COURSE_TYPES: { value: CourseType; label: string }[] = [
  { value: "academic", label: "Academic" },
  { value: "professional", label: "Professional" },
  { value: "vocational", label: "Vocational" },
  { value: "creative", label: "Creative" },
  { value: "career", label: "Career / Skills" },
];

export const DIFFICULTIES = ["beginner", "intermediate", "advanced"];

export interface Course {
  id: string;
  owner_id: string;
  school_id: string | null;
  course_type: CourseType;
  country_id: string | null;
  curriculum_id: string | null;
  education_level: string | null;
  curriculum_class_id: string | null;
  curriculum_subject_id: string | null;
  industry: string | null;
  skill: string | null;
  outcome: string | null;
  difficulty: string | null;
  title: string;
  subtitle: string | null;
  description: string | null;
  cover_url: string | null;
  promo_video_url: string | null;
  language: string | null;
  target_audience: string | null;
  price: number;
  currency: string;
  status: CourseStatus;
  completion_threshold: number;
  rating_avg: number;
  rating_count: number;
  enrollment_count: number;
  view_count: number;
  created_at: string;
  updated_at: string;
  school?: { id: string; name: string; slug: string; logo_url: string | null } | null;
  owner?: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    avatar_url: string | null;
    country?: { name: string; flag_emoji: string | null } | null;
  } | null;
  curriculum?: { name: string } | null;
  klass?: { name: string } | null;
  subject?: { name: string } | null;
  country?: { name: string; flag_emoji: string | null } | null;
}

const COURSE_SELECT = `
  *,
  school:school_id ( id, name, slug, logo_url ),
  curriculum:curriculum_id ( name ),
  klass:curriculum_class_id ( name ),
  subject:curriculum_subject_id ( name ),
  country:country_id ( name, flag_emoji )
`;

/**
 * Owner names/photos come from the public profile lookup (direct profile rows
 * are private to their owner), so attach them after loading courses.
 */
async function withOwners<T extends { owner_id?: string | null }>(rows: T[]): Promise<T[]> {
  if (!rows.length) return rows;
  const owners = await fetchPublicProfileMap(rows.map((r) => r.owner_id));
  return rows.map((r) => {
    const o = r.owner_id ? owners.get(r.owner_id) : undefined;
    return { ...r, owner: o ? { id: o.id, first_name: o.first_name, last_name: o.last_name, avatar_url: o.avatar_url } : null };
  });
}

export interface CourseFilters {
  search?: string;
  courseType?: CourseType | "all";
  countryId?: string | null;
  curriculumId?: string | null;
  educationLevel?: string | null;
  classId?: string | null;
  subjectId?: string | null;
  industry?: string | null;
  difficulty?: string | null;
  pricing?: "all" | "free" | "paid";
  sort?: "new" | "popular" | "rating";
}

/** Public course discovery. RLS decides what is visible. */
export const useCourseDiscovery = (filters: CourseFilters) =>
  useQuery({
    queryKey: ["courses", "discovery", filters],
    queryFn: async () => {
      let q = db.from("courses").select(COURSE_SELECT).eq("status", "published");

      if (filters.search) q = q.ilike("title", `%${filters.search}%`);
      if (filters.courseType && filters.courseType !== "all") q = q.eq("course_type", filters.courseType);
      if (filters.countryId) q = q.eq("country_id", filters.countryId);
      if (filters.curriculumId) q = q.eq("curriculum_id", filters.curriculumId);
      if (filters.educationLevel) q = q.eq("education_level", filters.educationLevel);
      if (filters.classId) q = q.eq("curriculum_class_id", filters.classId);
      if (filters.subjectId) q = q.eq("curriculum_subject_id", filters.subjectId);
      if (filters.industry) q = q.ilike("industry", `%${filters.industry}%`);
      if (filters.difficulty) q = q.eq("difficulty", filters.difficulty);
      if (filters.pricing === "free") q = q.eq("price", 0);
      if (filters.pricing === "paid") q = q.gt("price", 0);

      if (filters.sort === "popular") q = q.order("enrollment_count", { ascending: false });
      else if (filters.sort === "rating") q = q.order("rating_avg", { ascending: false });
      else q = q.order("created_at", { ascending: false });

      const { data, error } = await q.limit(60);
      if (error) throw error;
      return withOwners((data || []) as Course[]);
    },
  });

/**
 * Courses recommended for the signed-in learner: same country + curriculum +
 * education level + class come first, then the rest of their curriculum.
 */
export const useRecommendedCourses = (limit = 8, enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["courses", "recommended", limit],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id;
      if (!uid) return [] as Course[];

      const { data: profile } = await db
        .from("profiles")
        .select("country_id, curriculum_id, education_level")
        .eq("id", uid)
        .maybeSingle();

      let q = db.from("courses").select(COURSE_SELECT).eq("status", "published");
      if (profile?.country_id) q = q.eq("country_id", profile.country_id);
      if (profile?.curriculum_id) q = q.eq("curriculum_id", profile.curriculum_id);
      if (profile?.education_level) q = q.eq("education_level", profile.education_level);

      const { data } = await q.order("enrollment_count", { ascending: false }).limit(limit);
      if (data?.length) return withOwners(data as Course[]);

      // fall back to the learner's country only — never cross into other countries
      let fb = db.from("courses").select(COURSE_SELECT).eq("status", "published");
      if (profile?.country_id) fb = fb.eq("country_id", profile.country_id);
      const { data: fallback } = await fb.order("enrollment_count", { ascending: false }).limit(limit);
      return withOwners((fallback || []) as Course[]);
    },
  });

/** Courses the signed-in user owns / manages, scoped by publishing context. */
export const useMyCourses = (scope: "personal" | "school" | "all" = "all", schoolId?: string | null) =>
  useQuery({
    queryKey: ["courses", "mine", scope, schoolId],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id;
      if (!uid) return [] as Course[];

      let q = db.from("courses").select(COURSE_SELECT);
      if (scope === "personal") q = q.is("school_id", null).eq("owner_id", uid);
      else if (scope === "school" && schoolId) q = q.eq("school_id", schoolId);
      else q = q.or(`owner_id.eq.${uid}${schoolId ? `,school_id.eq.${schoolId}` : ""}`);

      const { data, error } = await q.order("updated_at", { ascending: false });
      if (error) throw error;
      return withOwners((data || []) as Course[]);
    },
  });

export interface CourseModule {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  position: number;
}

export interface CourseLesson {
  id: string;
  course_id: string;
  module_id: string | null;
  title: string;
  lesson_type: LessonType;
  content_text: string | null;
  file_path: string | null;
  file_type: string | null;
  video_url: string | null;
  duration_seconds: number | null;
  is_preview: boolean;
  is_required: boolean;
  position: number;
}

/** One course with its curriculum, modules, lessons and the viewer's enrollment. */
export const useCourse = (courseId?: string) =>
  useQuery({
    enabled: !!courseId,
    queryKey: ["course", courseId],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id ?? null;

      const [courseRes, modulesRes, lessonsRes, enrollRes, progressRes, reviewsRes] = await Promise.all([
        db.from("courses").select(COURSE_SELECT).eq("id", courseId).maybeSingle(),
        db.from("course_modules").select("*").eq("course_id", courseId).order("position"),
        db.from("course_lessons").select("*").eq("course_id", courseId).order("position"),
        uid
          ? db.from("course_enrollments").select("*").eq("course_id", courseId).eq("learner_id", uid).maybeSingle()
          : Promise.resolve({ data: null }),
        uid
          ? db.from("course_progress").select("*").eq("course_id", courseId).eq("learner_id", uid)
          : Promise.resolve({ data: [] }),
        db
          .from("course_reviews")
          .select("*, reviewer:learner_id ( first_name, last_name, avatar_url )")
          .eq("course_id", courseId)
          .order("created_at", { ascending: false }),
      ]);

      const loadedCourse = (courseRes as any)?.data as Course | null;
      return {
        course: loadedCourse ? (await withOwners([loadedCourse]))[0] : null,
        modules: ((modulesRes as any)?.data || []) as CourseModule[],
        lessons: ((lessonsRes as any)?.data || []) as CourseLesson[],
        enrollment: (enrollRes as any)?.data as any,
        progress: ((progressRes as any)?.data || []) as any[],
        reviews: ((reviewsRes as any)?.data || []) as any[],
        userId: uid,
      };
    },
  });

/** Learner: enrolled courses with progress. */
export const useMyEnrollments = () =>
  useQuery({
    queryKey: ["courses", "enrollments"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id;
      if (!uid) return [] as any[];
      const { data } = await db
        .from("course_enrollments")
        .select(`*, course:course_id ( ${COURSE_SELECT} )`)
        .eq("learner_id", uid)
        .neq("status", "revoked")
        .order("updated_at", { ascending: false });
      const rows = (data || []) as any[];
      const courses = await withOwners(rows.map((r) => r.course).filter(Boolean));
      const byId = new Map(courses.map((c: any) => [c.id, c]));
      return rows.map((r) => (r.course ? { ...r, course: byId.get(r.course.id) ?? r.course } : r));
    },
  });

export const useMyCertificates = () =>
  useQuery({
    queryKey: ["courses", "certificates"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id;
      if (!uid) return [] as any[];
      const { data } = await db
        .from("course_certificates")
        .select("*")
        .eq("learner_id", uid)
        .order("issued_at", { ascending: false });
      return (data || []) as any[];
    },
  });

/** Course actions — enrollment, demo checkout, progress, certificate, review. */
export const useCourseActions = (courseId?: string) => {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["course", courseId] });
    qc.invalidateQueries({ queryKey: ["courses"] });
  };

  const enrollFree = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id;
      if (!uid) throw new Error("Please sign in to enroll.");
      const { error } = await db.from("course_enrollments").insert({ course_id: courseId, learner_id: uid });
      if (error && !String(error.message).includes("duplicate")) throw error;
    },
    onSuccess: invalidate,
  });

  /** Demo checkout: order -> server-verified simulated payment -> enrollment. */
  const demoPurchase = useMutation({
    mutationFn: async () => {
      const { data: orderId, error } = await db.rpc("create_course_order", { _course_id: courseId });
      if (error) throw error;
      const { error: payError } = await db.rpc("confirm_demo_course_payment", { _order_id: orderId });
      if (payError) throw payError;
    },
    onSuccess: invalidate,
  });

  const setProgress = useMutation({
    mutationFn: async (v: { lessonId: string; watchedSeconds?: number; completed?: boolean }) => {
      const { data, error } = await db.rpc("set_course_lesson_progress", {
        _lesson_id: v.lessonId,
        _watched_seconds: v.watchedSeconds ?? 0,
        _completed: v.completed ?? false,
      });
      if (error) throw error;
      return data as number;
    },
    onSuccess: invalidate,
  });

  const issueCertificate = useMutation({
    mutationFn: async () => {
      const { data, error } = await db.rpc("issue_course_certificate", { _course_id: courseId });
      if (error) throw error;
      return data as string;
    },
    onSuccess: invalidate,
  });

  const submitReview = useMutation({
    mutationFn: async (v: { rating: number; review: string }) => {
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id;
      if (!uid) throw new Error("Please sign in.");
      const { error } = await db
        .from("course_reviews")
        .upsert({ course_id: courseId, learner_id: uid, rating: v.rating, review: v.review }, { onConflict: "course_id,learner_id" });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  return { enrollFree, demoPurchase, setProgress, issueCertificate, submitReview };
};

export const formatUGX = (amount: number, currency = "UGX") =>
  amount === 0 ? "Free" : `${currency} ${Number(amount).toLocaleString()}/=`;
