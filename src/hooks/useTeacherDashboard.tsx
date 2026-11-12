import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTeacherContext } from "@/hooks/useTeacherContext";

export interface TeacherLearner {
  id: string;
  full_name: string;
  learner_uid: string | null;
  class_name: string | null;
  stream: string | null;
  status: string | null;
  auth_user_id: string | null;
  user_id: string | null;
  class_id?: string | null;
  gender?: string | null;
  avatar_url?: string | null;
  /** physical = attends the school; online = studies online with the school. */
  learning_mode?: "physical" | "online" | string | null;
  mode_started_at?: string | null;
  /** Subjects the learner takes (their own list, else their class's). */
  subject_ids?: string[] | null;
  subject_names?: string[] | null;
  /** True when this teacher is the class teacher of the learner's class. */
  is_class_teacher?: boolean | null;
}

export interface TeacherResourceRow {
  id: string;
  title: string;
  subject: string | null;
  class_name: string | null;
  resource_type: string | null;
  created_at: string;
  ownership: "personal" | "school";
  source: "school_resources" | "resources";
  /** True when this teacher uploaded it; false for other staff's school uploads. */
  mine: boolean;
  file_path?: string | null;
  thumbnail_path?: string | null;
  file_type?: string | null;
  file_size?: number | null;
  download_count?: number | null;
  like_count?: number | null;
  preview_count?: number | null;
  share_count?: number | null;
  is_free?: boolean | null;
  price?: number | null;
  uploader_id?: string | null;
}

export interface TeacherVideoRow {
  id: string;
  title: string;
  subject: string | null;
  class: string | null;
  thumbnail_url: string | null;
  views_count: number | null;
  created_at: string;
  ownership: "personal" | "school";
  /** Full row for opening the in-portal player. */
  raw: any;
}

export interface TeacherActivityItem {
  id: string;
  kind: "quiz_attempt" | "comment" | "live_join";
  name: string;
  detail: string;
  context: string | null;
  at: string;
}

const nameFromProfile = (p: any) =>
  `${p?.first_name ?? ""} ${p?.last_name ?? ""}`.trim() || "Learner";

/**
 * All teacher dashboard data, strictly scoped to the active school workspace
 * (or personal-only when no school is selected).
 */
export function useTeacherDashboard() {
  const { userId, activeSchoolId, workspace, myClasses } = useTeacherContext();
  const teacherRecordId = workspace?.teacher_record_id ?? null;
  const classNames = myClasses.map((c) => c.name);
  const key = [userId, activeSchoolId, classNames.join("|")].join("::");

  // Learners of the teacher's own responsibilities only: their class-teacher class,
  // plus learners taking their subjects in their assigned classes. Resolved
  // server-side so learner secrets and other classes stay hidden. Refreshed
  // regularly so class moves by the school show up without reloading.
  const learners = useQuery({
    queryKey: ["teacher-learners", userId, activeSchoolId],
    enabled: !!userId && !!activeSchoolId,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<TeacherLearner[]> => {
      const { data, error } = await (supabase.rpc as any)("get_teacher_learners", { _school_id: activeSchoolId });
      if (error) throw error;
      return ((data as any[]) || []) as TeacherLearner[];
    },
  });

  const resources = useQuery({
    queryKey: ["teacher-resources", key],
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<TeacherResourceRow[]> => {
      const personalReq = supabase
        .from("resources")
        .select("id, title, subject, class_level, resource_type, created_at, file_path, thumbnail_path, uploader_id, uploaded_by_user_id, file_type, file_size, download_count, like_count, preview_count, share_count, is_free, price")
        .is("published_school_id", null)
        .or(`uploader_id.eq.${userId},uploaded_by_user_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(50);

      // Everything published for the school — by this teacher or other staff.
      const schoolLibReq = activeSchoolId
        ? supabase
            .from("resources")
            .select("id, title, subject, class_level, resource_type, created_at, file_path, thumbnail_path, uploader_id, uploaded_by_user_id, file_type, file_size, download_count, like_count, preview_count, share_count, is_free, price")
            .eq("published_school_id", activeSchoolId)
            .order("created_at", { ascending: false })
            .limit(200)
        : Promise.resolve({ data: [] } as any);

      const schoolReq = activeSchoolId
        ? supabase
            .from("school_resources")
            .select("id, title, subject, class_name, resource_type, created_at, file_path, teacher_id, uploaded_by, thumbnail_path, file_type, file_size, download_count, preview_count, share_count, is_free, price")
            .eq("school_id", activeSchoolId)
            .neq("resource_type", "assignment")
            .order("created_at", { ascending: false })
            .limit(200)
        : Promise.resolve({ data: [] } as any);

      const [personal, schoolLib, school] = (await Promise.all([
        personalReq,
        schoolLibReq,
        schoolReq,
      ])) as any[];

      const rows: TeacherResourceRow[] = [];
      for (const r of (personal.data as any[]) || []) {
        rows.push({
          id: r.id,
          title: r.title,
          subject: r.subject,
          class_name: r.class_level,
          resource_type: r.resource_type,
          created_at: r.created_at,
          ownership: "personal",
          source: "resources",
          mine: true,
          file_path: r.file_path,
          thumbnail_path: r.thumbnail_path,
          file_type: r.file_type,
          file_size: r.file_size,
          download_count: r.download_count,
          like_count: r.like_count,
          preview_count: r.preview_count,
          share_count: r.share_count,
          is_free: r.is_free,
          price: r.price,
          uploader_id: r.uploader_id || r.uploaded_by_user_id || null,
        });
      }
      for (const r of (schoolLib.data as any[]) || []) {
        rows.push({
          id: r.id,
          title: r.title,
          subject: r.subject,
          class_name: r.class_level,
          resource_type: r.resource_type,
          created_at: r.created_at,
          ownership: "school",
          source: "resources",
          mine: r.uploader_id === userId || r.uploaded_by_user_id === userId,
          file_path: r.file_path,
          thumbnail_path: r.thumbnail_path,
          file_type: r.file_type,
          file_size: r.file_size,
          download_count: r.download_count,
          like_count: r.like_count,
          preview_count: r.preview_count,
          share_count: r.share_count,
          is_free: r.is_free,
          price: r.price,
          uploader_id: r.uploader_id || r.uploaded_by_user_id || null,
        });
      }
      for (const r of (school.data as any[]) || []) {
        rows.push({
          id: r.id,
          title: r.title,
          subject: r.subject,
          class_name: r.class_name,
          resource_type: r.resource_type,
          created_at: r.created_at,
          ownership: "school",
          source: "school_resources",
          mine: r.uploaded_by === userId || (!!teacherRecordId && r.teacher_id === teacherRecordId),
          file_path: r.file_path,
          thumbnail_path: r.thumbnail_path,
          file_type: r.file_type,
          file_size: r.file_size,
          download_count: r.download_count,
          preview_count: r.preview_count,
          share_count: r.share_count,
          is_free: r.is_free,
          price: r.price,
          uploader_id: r.uploaded_by || null,
        });
      }
      return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
  });

  const videos = useQuery({
    queryKey: ["teacher-videos", key],
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<TeacherVideoRow[]> => {
      const { data } = await supabase
        .from("videos")
        .select("id, user_id, title, description, subject, class, topic, thumbnail_url, video_url, duration_seconds, views_count, likes_count, bookmarks_count, shares_count, created_at, published_school_id, deleted")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(60);
      return ((data as any[]) || [])
        .filter((v) => !v.deleted)
        .filter((v) => !v.published_school_id || v.published_school_id === activeSchoolId)
        .map((v) => ({
          id: v.id,
          title: v.title,
          subject: v.subject,
          class: v.class,
          thumbnail_url: v.thumbnail_url,
          views_count: v.views_count,
          created_at: v.created_at,
          ownership: v.published_school_id ? "school" : "personal",
          raw: v,
        }));
    },
  });

  const liveSessions = useQuery({
    queryKey: ["teacher-live", key],
    enabled: !!userId,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("live_sessions")
        .select("id, title, subject, class_level, is_active, started_at, ended_at, created_at, school_id, viewer_count")
        .eq("teacher_id", userId!)
        .order("created_at", { ascending: false })
        .limit(30);
      return ((data as any[]) || []).filter(
        (s) => !s.school_id || s.school_id === activeSchoolId,
      );
    },
  });

  const assignments = useQuery({
    queryKey: ["teacher-assignments", key],
    enabled: !!userId && !!activeSchoolId,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const [quizRes, homeworkRes] = (await Promise.all([
        supabase
          .from("school_quizzes")
          .select("id, title, description, subject, class_name, quiz_type, is_active, total_marks, attempt_count, created_at, assessment_format, instructions, attachment_path, attachment_name, due_at, topic, term, time_limit_minutes, questions, target_audience")
          .eq("school_id", activeSchoolId!)
          .eq("teacher_id", userId!)
          .order("created_at", { ascending: false })
          .limit(30),
        teacherRecordId
          ? supabase
              .from("school_resources")
              .select("id, title, subject, class_name, description, created_at")
              .eq("school_id", activeSchoolId!)
              .eq("teacher_id", teacherRecordId)
              .eq("resource_type", "assignment")
              .order("created_at", { ascending: false })
              .limit(30)
          : Promise.resolve({ data: [] } as any),
      ])) as any[];
      return {
        quizzes: ((quizRes.data as any[]) || []),
        homework: ((homeworkRes.data as any[]) || []),
      };
    },
  });

  const announcements = useQuery({
    queryKey: ["teacher-announcements", activeSchoolId],
    enabled: !!activeSchoolId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("school_updates")
        .select("id, title, content, update_type, event_date, event_time, event_end_date, event_location, created_at, image_url")
        .eq("school_id", activeSchoolId!)
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(60);
      return (data as any[]) || [];
    },
  });

  const activity = useQuery({
    queryKey: ["teacher-activity", key],
    enabled: !!userId && !!activeSchoolId,
    staleTime: 60 * 1000,
    queryFn: async (): Promise<TeacherActivityItem[]> => {
      const items: TeacherActivityItem[] = [];

      const { data: quizzes } = await supabase
        .from("school_quizzes")
        .select("id, title, class_name")
        .eq("school_id", activeSchoolId!)
        .eq("teacher_id", userId!);
      const quizIds = ((quizzes as any[]) || []).map((q) => q.id);
      const quizById = new Map(((quizzes as any[]) || []).map((q) => [q.id, q]));

      if (quizIds.length > 0) {
        const { data: attempts } = await supabase
          .from("school_quiz_attempts")
          .select("id, quiz_id, learner_id, percentage, completed_at, created_at")
          .in("quiz_id", quizIds)
          .order("created_at", { ascending: false })
          .limit(15);
        const learnerIds = Array.from(new Set(((attempts as any[]) || []).map((a) => a.learner_id).filter(Boolean)));
        let learnerNames: Record<string, string> = {};
        if (learnerIds.length > 0) {
          const { data: ls } = await (supabase.rpc as any)("get_teacher_learners", { _school_id: activeSchoolId });
          ((ls as any[]) || []).forEach((l: any) => { learnerNames[l.id] = l.full_name; });
        }
        for (const a of ((attempts as any[]) || [])) {
          const quiz = quizById.get(a.quiz_id);
          items.push({
            id: `attempt-${a.id}`,
            kind: "quiz_attempt",
            name: learnerNames[a.learner_id] || "Learner",
            detail:
              a.percentage != null
                ? `scored ${Math.round(Number(a.percentage))}% in ${quiz?.title ?? "a quiz"}`
                : `submitted ${quiz?.title ?? "a quiz"}`,
            context: quiz?.class_name ?? null,
            at: a.completed_at || a.created_at,
          });
        }
      }

      // Comments on this teacher's videos
      const { data: myVideos } = await supabase
        .from("videos")
        .select("id, title")
        .eq("user_id", userId!)
        .limit(50);
      const videoIds = ((myVideos as any[]) || []).map((v) => v.id);
      const videoById = new Map(((myVideos as any[]) || []).map((v) => [v.id, v]));
      if (videoIds.length > 0) {
        const { data: comments } = await supabase
          .from("video_comments")
          .select("id, video_id, user_id, content, created_at")
          .in("video_id", videoIds)
          .order("created_at", { ascending: false })
          .limit(10);
        const userIds = Array.from(new Set(((comments as any[]) || []).map((c) => c.user_id)));
        let names: Record<string, string> = {};
        if (userIds.length > 0) {
          const { data: profs } = await supabase
            .from("profiles")
            .select("id, first_name, last_name")
            .in("id", userIds);
          ((profs as any[]) || []).forEach((p) => { names[p.id] = nameFromProfile(p); });
        }
        for (const c of ((comments as any[]) || [])) {
          items.push({
            id: `comment-${c.id}`,
            kind: "comment",
            name: names[c.user_id] || "Learner",
            detail: `commented on ${videoById.get(c.video_id)?.title ?? "your video"}`,
            context: null,
            at: c.created_at,
          });
        }
      }

      return items.sort((a, b) => (b.at || "").localeCompare(a.at || "")).slice(0, 12);
    },
  });

  const performance = useQuery({
    queryKey: ["teacher-performance", key],
    enabled: !!userId && !!activeSchoolId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data: quizzes } = await supabase
        .from("school_quizzes")
        .select("id")
        .eq("school_id", activeSchoolId!)
        .eq("teacher_id", userId!);
      const quizIds = ((quizzes as any[]) || []).map((q) => q.id);
      if (quizIds.length === 0) return { attempts: 0, average: null as number | null, buckets: [] as any[] };
      const { data: attempts } = await supabase
        .from("school_quiz_attempts")
        .select("percentage")
        .in("quiz_id", quizIds)
        .not("percentage", "is", null)
        .limit(1000);
      const values = ((attempts as any[]) || []).map((a) => Number(a.percentage));
      if (values.length === 0) return { attempts: 0, average: null, buckets: [] };
      const bucket = (min: number, max: number) => values.filter((v) => v >= min && v <= max).length;
      return {
        attempts: values.length,
        average: Math.round(values.reduce((s, v) => s + v, 0) / values.length),
        buckets: [
          { label: "Excellent (80-100%)", count: bucket(80, 100), color: "bg-emerald-500" },
          { label: "Good (60-79%)", count: bucket(60, 79.99), color: "bg-primary" },
          { label: "Average (40-59%)", count: bucket(40, 59.99), color: "bg-amber-500" },
          { label: "Below average (<40%)", count: bucket(0, 39.99), color: "bg-destructive" },
        ],
      };
    },
  });

  return { learners, resources, videos, liveSessions, assignments, announcements, activity, performance };
}
