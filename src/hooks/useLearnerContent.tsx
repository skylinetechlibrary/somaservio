import { sameClass } from "@/lib/class-labels";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLearnerContext } from "@/hooks/useLearnerContext";
import { matchClassLevelId } from "@/lib/school-taxonomy";

export type LearnerResourceSource = "school" | "teacher" | "library";

export interface LearnerResourceItem {
  id: string;
  title: string;
  subject: string | null;
  resource_type: string;
  class_name: string | null;
  class_level: string | null;
  term: string | null;
  topic: string | null;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  download_count: number;
  created_at: string;
  uploader_id: string | null;
  uploader_name: string;
  bucket: "library-resources" | "school-resources";
  source: LearnerResourceSource;
  source_name?: string | null;
  thumbnail_path?: string | null;
  like_count?: number;
  preview_count?: number;
  share_count?: number;
  is_free?: boolean | null;
  price?: number | null;
}

export interface LearnerVideoItem {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  subject: string | null;
  topic: string | null;
  level: string | null;
  class: string | null;
  views_count: number;
  likes_count: number;
  comments_count: number;
  created_at: string;
  user_id: string | null;
  uploader_name: string;
  uploader_avatar?: string | null;
  source: LearnerResourceSource;
}

const nameOf = (p: any) =>
  p ? [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || p.username || "Unknown" : "Unknown";

/** Resources + videos scoped to the learner's active school and personal profile. */
export const useLearnerContent = () => {
  const { activeSchoolId, enrollment, adminUserIds, mySubjects, preferences } = useLearnerContext();
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<LearnerResourceItem[]>([]);
  const [videos, setVideos] = useState<LearnerVideoItem[]>([]);

  const myClassLevel = useMemo(
    () => matchClassLevelId(enrollment?.class_name) ?? enrollment?.level ?? null,
    [enrollment],
  );

  const classLevels = useMemo(
    () => Array.from(new Set([myClassLevel, ...preferences.additional_class_ids].filter(Boolean))) as string[],
    [myClassLevel, preferences.additional_class_ids],
  );

  const load = useCallback(async () => {
    if (!activeSchoolId) { setResources([]); setVideos([]); setLoading(false); return; }
    setLoading(true);

    const stream = enrollment?.stream ?? null;
    const classId = enrollment?.class_id ?? null;
    const className = enrollment?.class_name ?? null;

    const [schoolRes, schoolLibRes, libRes, schoolVidRes, libVidRes] = await Promise.all([
      supabase
        .from("school_resources")
        .select("*")
        .eq("school_id", activeSchoolId)
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("resources")
        .select("*")
        .eq("published_school_id", activeSchoolId)
        .order("created_at", { ascending: false })
        .limit(300),
      classLevels.length
        ? supabase
            .from("resources")
            .select("*")
            .eq("public_library", true)
            .in("class_level", classLevels as any)
            .order("created_at", { ascending: false })
            .limit(150)
        : Promise.resolve({ data: [] } as any),
      supabase
        .from("videos")
        .select("*")
        .or(`school_id.eq.${activeSchoolId},published_school_id.eq.${activeSchoolId}`)
        .eq("deleted", false)
        .eq("is_draft", false)
        .order("created_at", { ascending: false })
        .limit(200),
      classLevels.length
        ? supabase
            .from("videos")
            .select("*")
            .is("published_school_id", null)
            .eq("deleted", false)
            .eq("is_draft", false)
            .in("level", classLevels as any)
            .order("created_at", { ascending: false })
            .limit(100)
        : Promise.resolve({ data: [] } as any),
    ]);

    const matchesClass = (r: any) => {
      // school_resources shape
      if ("teacher_id" in r) {
        const classOk = !r.class_id && !r.class_name
          ? true
          : (classId && r.class_id === classId) || sameClass(r.class_name, className);
        const streamOk = !r.stream || r.stream === "All" || (stream && r.stream === stream);
        return classOk && streamOk;
      }
      // resources shape (school scoped)
      const ids: string[] = r.school_class_ids || [];
      const streams: string[] = r.streams || [];
      const classOk = ids.length === 0 || (classId ? ids.includes(classId) : false);
      const streamOk = streams.length === 0 || streams.includes("All") || (stream ? streams.includes(stream) : false);
      return classOk && streamOk;
    };

    const adminSet = new Set(adminUserIds);

    const schoolItems: LearnerResourceItem[] = ((schoolRes.data as any[]) || [])
      .filter(matchesClass)
      .map((r) => ({
        id: r.id,
        title: r.title,
        subject: r.subject,
        resource_type: r.resource_type,
        class_name: r.class_name,
        class_level: r.education_level ?? null,
        term: r.term,
        topic: r.topic,
        file_path: r.file_path || "",
        file_type: r.file_type ?? null,
        file_size: r.file_size,
        download_count: r.download_count || 0,
        thumbnail_path: r.thumbnail_path ?? null,
        like_count: r.like_count || 0,
        preview_count: r.preview_count || 0,
        share_count: r.share_count || 0,
        is_free: r.is_free ?? null,
        price: r.price ?? null,
        created_at: r.created_at,
        uploader_id: r.teacher_id,
        uploader_name: "",
        bucket: "school-resources" as const,
        source: (r.teacher_id && adminSet.has(r.teacher_id) ? "school" : "teacher") as LearnerResourceSource,
      }));

    const schoolLibItems: LearnerResourceItem[] = ((schoolLibRes.data as any[]) || [])
      .filter(matchesClass)
      .map((r) => ({
        id: r.id,
        title: r.title,
        subject: r.subject,
        resource_type: r.resource_type,
        class_name: null,
        class_level: r.class_level,
        term: r.term,
        topic: r.topic,
        file_path: r.file_path,
        file_type: r.file_type,
        file_size: r.file_size,
        download_count: r.download_count || 0,
        thumbnail_path: r.thumbnail_path ?? null,
        like_count: r.like_count || 0,
        preview_count: r.preview_count || 0,
        share_count: r.share_count || 0,
        is_free: r.is_free ?? null,
        price: r.price ?? null,
        created_at: r.created_at,
        uploader_id: r.owner_user_id || r.uploaded_by_user_id || r.uploader_id,
        uploader_name: "",
        bucket: "library-resources" as const,
        source: ((r.owner_user_id && adminSet.has(r.owner_user_id)) ? "school" : "teacher") as LearnerResourceSource,
        source_name: r.source_name,
      }));

    const libItems: LearnerResourceItem[] = ((libRes as any).data || []).map((r: any) => ({
      id: r.id,
      title: r.title,
      subject: r.subject,
      resource_type: r.resource_type,
      class_name: null,
      class_level: r.class_level,
      term: r.term,
      topic: r.topic,
      file_path: r.file_path,
      file_type: r.file_type,
      file_size: r.file_size,
      download_count: r.download_count || 0,
      thumbnail_path: r.thumbnail_path ?? null,
      like_count: r.like_count || 0,
      preview_count: r.preview_count || 0,
      share_count: r.share_count || 0,
      is_free: r.is_free ?? null,
      price: r.price ?? null,
      created_at: r.created_at,
      uploader_id: r.owner_user_id || r.uploaded_by_user_id || r.uploader_id,
      uploader_name: "",
      bucket: "library-resources" as const,
      source: "library" as LearnerResourceSource,
      source_name: r.source_name,
    }));

    const vidMap = (rows: any[], source: LearnerResourceSource): LearnerVideoItem[] =>
      rows.map((v) => ({
        id: v.id,
        title: v.title,
        description: v.description,
        video_url: v.video_url,
        thumbnail_url: v.thumbnail_url,
        subject: v.subject,
        topic: v.topic,
        level: v.level,
        class: v.class,
        views_count: v.views_count || 0,
        likes_count: v.likes_count || 0,
        comments_count: v.comments_count || 0,
        created_at: v.created_at,
        user_id: v.user_id || v.owner_user_id || null,
        uploader_name: "",
        source:
          source === "library"
            ? "library"
            : ((v.owner_user_id || v.user_id) && adminSet.has(v.owner_user_id || v.user_id) ? "school" : "teacher"),
      }));

    const allResources = [...schoolItems, ...schoolLibItems, ...libItems];
    const allVideos = [
      ...vidMap(((schoolVidRes.data as any[]) || []), "school"),
      ...vidMap(((libVidRes as any).data || []), "library"),
    ];

    // Resolve uploader names in one round trip
    const ids = Array.from(new Set([
      ...allResources.map((r) => r.uploader_id),
      ...allVideos.map((v) => v.user_id),
    ].filter(Boolean))) as string[];

    if (ids.length) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, username, avatar_url")
        .in("id", ids);
      const map = new Map((profiles || []).map((p: any) => [p.id, nameOf(p)]));
      const avatars = new Map((profiles || []).map((p: any) => [p.id, p.avatar_url as string | null]));
      allResources.forEach((r) => { r.uploader_name = (r.uploader_id && map.get(r.uploader_id)) || "School"; });
      allVideos.forEach((v) => {
        v.uploader_name = (v.user_id && map.get(v.user_id)) || "School";
        v.uploader_avatar = (v.user_id && avatars.get(v.user_id)) || null;
      });
    }

    setResources(allResources);
    setVideos(allVideos);
    setLoading(false);
  }, [activeSchoolId, enrollment, adminUserIds, classLevels]);

  useEffect(() => { void load(); }, [load]);

  const recommended = useMemo(() => {
    const subjects = new Set(mySubjects.map((s) => s.toLowerCase()));
    return resources.filter((r) => r.source === "library" && (!r.subject || subjects.size === 0 || subjects.has(r.subject.toLowerCase())));
  }, [resources, mySubjects]);

  return {
    loading,
    resources,
    videos,
    schoolResources: resources.filter((r) => r.source === "school"),
    teacherResources: resources.filter((r) => r.source === "teacher"),
    recommended,
    schoolVideos: videos.filter((v) => v.source !== "library"),
    libraryVideos: videos.filter((v) => v.source === "library"),
    reload: load,
  };
};
