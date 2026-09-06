import { useCallback, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * SOMA KONNECT recommendation layer.
 *
 * All ranking, eligibility and privacy enforcement happens server side in the
 * `recommend_videos` / `recommend_live_sessions` database functions, which are
 * built on the Country -> Curriculum -> Education Level -> Class -> Subject
 * hierarchy and existing RLS. This hook only fetches, hydrates and reports
 * feedback/impressions.
 */

export type RecoSurface =
  | "for_you"
  | "class"
  | "subjects"
  | "teachers"
  | "school"
  | "following"
  | "continue"
  | "discovery";

export interface RecommendedVideo {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  subject: string | null;
  topic: string | null;
  level: string | null;
  class: string | null;
  duration_seconds: number | null;
  views_count: number;
  likes_count: number;
  comments_count: number;
  created_at: string;
  user_id: string | null;
  published_school_id: string | null;
  uploader_name: string;
  uploader_avatar: string | null;
  score: number;
  relevant: boolean;
  reason: string;
  reason_code: string;
}

export interface RecommendedLive {
  session_id: string;
  kind: "live" | "scheduled";
  status_label: "LIVE NOW" | "STARTING SOON" | "UPCOMING";
  title: string | null;
  subject: string | null;
  class_level: string | null;
  teacher_id: string | null;
  school_id: string | null;
  room_name: string | null;
  starts_at: string;
  score: number;
  reason: string;
  teacher_name?: string;
}

const nameOf = (p: any) =>
  p ? [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || "SOMA KONNECT" : "SOMA KONNECT";

export const useRecommendedVideos = (
  surface: RecoSurface = "for_you",
  opts: { schoolId?: string | null; limit?: number; enabled?: boolean } = {},
) => {
  const { schoolId = null, limit = 12, enabled = true } = opts;

  return useQuery({
    queryKey: ["recommendations", "videos", surface, schoolId, limit],
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<RecommendedVideo[]> => {
      const { data, error } = await (supabase as any).rpc("recommend_videos", {
        _surface: surface,
        _school_id: schoolId,
        _limit: limit,
        _offset: 0,
      });
      if (error) throw error;
      const rows = (data as any[]) || [];
      if (!rows.length) return [];

      const ids = rows.map((r) => r.video_id);
      const { data: videos } = await supabase
        .from("videos")
        .select(
          "id, title, description, video_url, thumbnail_url, subject, topic, level, class, duration_seconds, views_count, likes_count, comments_count, created_at, user_id, owner_user_id, published_school_id",
        )
        .in("id", ids);

      const byId = new Map((videos || []).map((v: any) => [v.id, v]));
      const ownerIds = Array.from(
        new Set((videos || []).map((v: any) => v.owner_user_id || v.user_id).filter(Boolean)),
      ) as string[];

      let profiles = new Map<string, any>();
      if (ownerIds.length) {
        const { data: p } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, avatar_url")
          .in("id", ownerIds);
        profiles = new Map((p || []).map((x: any) => [x.id, x]));
      }

      return rows
        .map((r) => {
          const v = byId.get(r.video_id);
          if (!v) return null;
          const ownerId = v.owner_user_id || v.user_id;
          const prof = ownerId ? profiles.get(ownerId) : null;
          return {
            ...v,
            user_id: ownerId ?? null,
            views_count: Number(v.views_count || 0),
            likes_count: Number(v.likes_count || 0),
            comments_count: Number(v.comments_count || 0),
            uploader_name: nameOf(prof),
            uploader_avatar: prof?.avatar_url ?? null,
            score: Number(r.score),
            relevant: !!r.relevant,
            reason: r.reason,
            reason_code: r.reason_code,
          } as RecommendedVideo;
        })
        .filter(Boolean) as RecommendedVideo[];
    },
  });
};

export const useRecommendedLive = (
  opts: { schoolId?: string | null; limit?: number; enabled?: boolean } = {},
) => {
  const { schoolId = null, limit = 6, enabled = true } = opts;

  return useQuery({
    queryKey: ["recommendations", "live", schoolId, limit],
    enabled,
    staleTime: 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<RecommendedLive[]> => {
      const { data, error } = await (supabase as any).rpc("recommend_live_sessions", {
        _school_id: schoolId,
        _limit: limit,
      });
      if (error) throw error;
      const rows = ((data as any[]) || []).map((r) => ({ ...r, score: Number(r.score) }));
      const teacherIds = Array.from(new Set(rows.map((r) => r.teacher_id).filter(Boolean))) as string[];
      if (teacherIds.length) {
        const { data: p } = await supabase
          .from("profiles")
          .select("id, first_name, last_name")
          .in("id", teacherIds);
        const map = new Map((p || []).map((x: any) => [x.id, nameOf(x)]));
        rows.forEach((r) => { r.teacher_name = (r.teacher_id && map.get(r.teacher_id)) || "Teacher"; });
      }
      return rows as RecommendedLive[];
    },
  });
};

/** Logs which recommendations were actually shown so the feed does not repeat itself. */
export const useImpressionLogger = (surface: string, contentType: "video" | "live" = "video") => {
  const logged = useRef<Set<string>>(new Set());

  return useCallback(
    async (items: Array<{ id: string; score?: number }>) => {
      const fresh = items.filter((i) => i.id && !logged.current.has(i.id));
      if (!fresh.length) return;
      fresh.forEach((i) => logged.current.add(i.id));
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await (supabase as any).from("recommendation_impressions").insert(
        fresh.map((i) => ({
          user_id: user.id,
          content_type: contentType,
          content_id: i.id,
          surface,
          score: i.score ?? null,
        })),
      );
    },
    [surface, contentType],
  );
};

/** Explicit negative feedback — weighted far more heavily than a skip. */
export const useContentFeedback = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      contentType: "video" | "live" | "resource";
      contentId: string;
      creatorId?: string | null;
      feedback?: "not_interested" | "hide_creator" | "reported";
      reason?: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in to personalise your recommendations");
      const { error } = await (supabase as any).from("content_feedback").upsert(
        {
          user_id: user.id,
          content_type: input.contentType,
          content_id: input.contentId,
          creator_id: input.creatorId ?? null,
          feedback: input.feedback ?? "not_interested",
          reason: input.reason ?? null,
        },
        { onConflict: "user_id,content_type,content_id,feedback" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recommendations"] });
    },
  });
};

/** Clears a user's negative feedback so recommendations can start over. */
export const useResetRecommendations = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await (supabase as any).from("content_feedback").delete().eq("user_id", user.id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recommendations"] }),
  });
};

/** Auto-logs impressions whenever a rail's items change. */
export const useLogImpressions = (
  surface: string,
  items: Array<{ id: string; score?: number }> | undefined,
  contentType: "video" | "live" = "video",
) => {
  const log = useImpressionLogger(surface, contentType);
  useEffect(() => {
    if (items?.length) void log(items);
  }, [items, log]);
};
