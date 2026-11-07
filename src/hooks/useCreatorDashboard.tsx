import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Spark {
  points: number[];
}

const dayKey = (d: string | null | undefined) => (d ? d.slice(0, 10) : "");

/** Build a 14-point daily series from a list of ISO timestamps. */
const buildSeries = (dates: (string | null | undefined)[], days = 14): number[] => {
  const buckets: Record<string, number> = {};
  const today = new Date();
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const k = d.toISOString().slice(0, 10);
    keys.push(k);
    buckets[k] = 0;
  }
  for (const raw of dates) {
    const k = dayKey(raw);
    if (k in buckets) buckets[k] += 1;
  }
  return keys.map((k) => buckets[k]);
};

export function useCurrentUserId() {
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user?.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUserId(s?.user?.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return userId;
}

export function useCreatorProfile() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ["creator-profile", userId],
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, avatar_url, account_type, is_verified, school_or_workplace")
        .eq("id", userId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export interface CreatorStats {
  followers: number;
  newFollowers: number;
  followersTrend: number | null;
  contentViews: number;
  videoViews: number;
  downloads: number;
  engagementRate: number;
  series: {
    followers: number[];
    contentViews: number[];
    videoViews: number[];
    downloads: number[];
    engagement: number[];
    newFollowers: number[];
  };
}

export interface CreatorEngagement {
  video_views: number;
  video_bookmarks: number;
  resource_views: number;
  resource_bookmarks: number;
  videos: Record<string, { views: number; bookmarks: number }>;
  resources: Record<string, { views: number; bookmarks: number }>;
}

export function useCreatorDashboard() {
  const userId = useCurrentUserId();

  const overview = useQuery({
    queryKey: ["creator-overview", userId],
    enabled: !!userId,
    staleTime: 30 * 1000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    retry: 1,
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 864e5).toISOString();

      const [videosRes, resourcesRes, followersRes, liveRes] = await Promise.all([
        supabase
          .from("videos")
          .select(
            "id, title, subject, class, thumbnail_url, views_count, likes_count, comments_count, bookmarks_count, duration_seconds, created_at, deleted",
          )
          .eq("user_id", userId!)
          .order("views_count", { ascending: false })
          .limit(200),
        supabase
          .from("resources")
          .select(
            "id, title, subject, class_level, resource_type, download_count, preview_count, like_count, thumbnail_path, created_at",
          )
          .or(`uploader_id.eq.${userId},uploaded_by_user_id.eq.${userId}`)
          .order("download_count", { ascending: false })
          .limit(200),
        supabase
          .from("followers")
          .select("follower_id, created_at")
          .eq("following_id", userId!)
          .limit(5000),
        supabase
          .from("live_sessions")
          .select("id, title, subject, class_level, viewer_count, started_at, ended_at, is_active, created_at")
          .eq("teacher_id", userId!)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      const videos = ((videosRes.data as any[]) || []).filter((v) => !v.deleted);
      const resources = (resourcesRes.data as any[]) || [];
      const followers = (followersRes.data as any[]) || [];
      const lives = (liveRes.data as any[]) || [];

      const videoIds = videos.map((v) => v.id).slice(0, 100);
      const resourceIds = resources.map((r) => r.id).slice(0, 100);

      const [viewsRes, dlRes] = await Promise.all([
        videoIds.length
          ? supabase.from("video_views").select("viewed_at").in("video_id", videoIds).gte("viewed_at", since).limit(2000)
          : Promise.resolve({ data: [] } as any),
        resourceIds.length
          ? supabase
              .from("downloads")
              .select("downloaded_at")
              .in("resource_id", resourceIds)
              .gte("downloaded_at", since)
              .limit(2000)
          : Promise.resolve({ data: [] } as any),
      ]);

      const sum = (arr: any[], k: string) => arr.reduce((s, x) => s + (Number(x[k]) || 0), 0);

      const videoViews = sum(videos, "views_count");
      const resourceViews = sum(resources, "preview_count");
      const downloads = sum(resources, "download_count");
      const likes = sum(videos, "likes_count") + sum(resources, "like_count");
      const comments = sum(videos, "comments_count");
      const saves = sum(videos, "bookmarks_count");
      const contentViews = videoViews + resourceViews;
      const engagementRate = contentViews > 0 ? ((likes + comments + saves) / contentViews) * 100 : 0;

      const newFollowers = followers.filter((f) => f.created_at && f.created_at >= since).length;
      const prevWindow = new Date(Date.now() - 60 * 864e5).toISOString();
      const prevFollowers = followers.filter(
        (f) => f.created_at && f.created_at >= prevWindow && f.created_at < since,
      ).length;

      const viewSeries = buildSeries(((viewsRes.data as any[]) || []).map((v) => v.viewed_at));
      const dlSeries = buildSeries(((dlRes.data as any[]) || []).map((d) => d.downloaded_at));
      const followerSeries = buildSeries(followers.map((f) => f.created_at));

      const stats: CreatorStats = {
        followers: followers.length,
        newFollowers,
        followersTrend:
          prevFollowers > 0 ? ((newFollowers - prevFollowers) / prevFollowers) * 100 : newFollowers > 0 ? 100 : null,
        contentViews,
        videoViews,
        downloads,
        engagementRate,
        series: {
          followers: followerSeries,
          contentViews: viewSeries.map((v, i) => v + dlSeries[i]),
          videoViews: viewSeries,
          downloads: dlSeries,
          engagement: viewSeries,
          newFollowers: followerSeries,
        },
      };

      // Audience composition from follower profiles
      const followerIds = followers.map((f) => f.follower_id).filter(Boolean).slice(0, 500);
      let audienceType: { label: string; value: number }[] = [];
      let audienceLevels: { label: string; value: number }[] = [];
      if (followerIds.length) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("account_type, education_level")
          .in("id", followerIds);
        const rows = (profs as any[]) || [];
        const tally = (key: string, fallback: string) => {
          const map: Record<string, number> = {};
          rows.forEach((r) => {
            const k = (r[key] || fallback) as string;
            map[k] = (map[k] || 0) + 1;
          });
          return Object.entries(map)
            .map(([label, value]) => ({ label, value }))
            .sort((a, b) => b.value - a.value);
        };
        audienceType = tally("account_type", "other");
        audienceLevels = tally("education_level", "Unspecified").slice(0, 6);
      }

      const topVideo = videos[0] ?? null;
      const topResource = resources[0] ?? null;
      const topLive = [...lives].sort((a, b) => (b.viewer_count || 0) - (a.viewer_count || 0))[0] ?? null;

      const last30Lives = lives.filter((l) => (l.created_at || "") >= since);

      return {
        stats,
        videos,
        resources,
        lives,
        audienceType,
        audienceLevels,
        topVideo,
        topResource,
        topLive,
        liveSummary: {
          total: last30Lives.length,
          views: last30Lives.reduce((s, l) => s + (Number(l.viewer_count) || 0), 0),
          peak: last30Lives.reduce((m, l) => Math.max(m, Number(l.viewer_count) || 0), 0),
        },
      };
    },
  });

  const upcomingLive = useQuery({
    queryKey: ["creator-upcoming-live", userId],
    enabled: !!userId,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("scheduled_sessions")
        .select("id, title, subject, class_level, scheduled_for, duration_minutes, is_cancelled, is_started")
        .eq("teacher_id", userId!)
        .gte("scheduled_for", new Date().toISOString())
        .order("scheduled_for")
        .limit(1);
      return ((data as any[]) || [])[0] ?? null;
    },
  });

  // Live views/bookmarks counted from real records server-side (bookmarks of
  // other users are private, so the creator can only read these totals).
  const engagement = useQuery({
    queryKey: ["creator-engagement", userId],
    enabled: !!userId,
    staleTime: 0,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_creator_engagement");
      if (error) throw error;
      return (data ?? null) as CreatorEngagement | null;
    },
  });

  return { overview, upcomingLive, engagement, userId };
}
