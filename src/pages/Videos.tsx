import Seo from "@/components/seo/Seo";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate, useSearchParams } from "react-router-dom";
import VideoFeed from "@/components/videos/VideoFeed";
import EducVideoFeed from "@/components/videos/EducVideoFeed";
import VideoTabs, { VideoTab } from "@/components/videos/VideoTabs";
import VideoShareDialog from "@/components/videos/VideoShareDialog";
import VideoDesktopLayout from "@/components/videos/VideoDesktopLayout";
import EducDesktopLayout from "@/components/videos/EducDesktopLayout";
import EducFiltersBar, { EducFilters } from "@/components/videos/EducFiltersBar";
import { LiveProfileCard } from "@/components/live/LiveProfileCard";
import Navigation from "@/components/Navigation";
import { useIsMobile } from "@/hooks/use-mobile";
import { dedupeById } from "@/lib/stability";
import { useStableAsync } from "@/hooks/useStableAsync";
import { useSchoolApprovalGate } from "@/components/schools/SchoolApprovalGate";

const VideosPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Deep link support: /videos?v=<videoId>&u=<creatorId> opens a specific
  // video (shared links and profile video cards) and, when `u` is present,
  // keeps prev/next within that creator's accessible videos.
  const startVideoId = searchParams.get("v");
  const profileUserId = searchParams.get("u");
  const isMobile = useIsMobile();
  const { requireApproval, dialog: approvalDialog } = useSchoolApprovalGate();
  const [videos, setVideos] = useState<any[]>([]);
  const [liveSessions, setLiveSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<VideoTab>("fy");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [likedVideos, setLikedVideos] = useState<Set<string>>(new Set());
  const [savedVideos, setSavedVideos] = useState<Set<string>>(new Set());
  const [followingUsers, setFollowingUsers] = useState<Set<string>>(new Set());
  const [shareVideo, setShareVideo] = useState<any>(null);
  const [educFilters, setEducFilters] = useState<EducFilters>({
    search: "",
    level: null,
    class: "all",
    subject: "all",
    term: "all",
    topic: "all",
  });
  const { run } = useStableAsync();

  // The Videos page is a fixed, non-scrollable surface — only the feed scrolls.
  useEffect(() => {
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, []);


  const checkUser = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    setUser(session?.user || null);
  }, []);

  const fetchVideos = useCallback(async () => {
    await run(async (signal) => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from("videos")
        .select("id, title, description, video_url, thumbnail_url, user_id, views_count, likes_count, comments_count, bookmarks_count, shares_count, level, class, subject, topic, subtopic, category, subcategory, school_id, created_at")
        .eq("deleted", false)
        .eq("is_draft", false)
        .neq("status", "scheduled")
        .neq("visibility", "private")
        .or(`scheduled_at.is.null,scheduled_at.lte.${nowIso}`)
        .order("created_at", { ascending: false })
        .abortSignal(signal);
      if (error) throw error;
      const uniqueVideos = dedupeById(data || []);

      // Fetch uploader profiles
      const userIds = [
        ...new Set(uniqueVideos.map((v) => v.user_id).filter(Boolean)),
      ];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, avatar_url, is_verified")
        .in("id", userIds.length > 0 ? userIds : ['__none__'])
        .abortSignal(signal);

      const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

      // Fetch school data for videos with school_id
      const schoolIds = [
        ...new Set(uniqueVideos.map((v) => v.school_id).filter(Boolean)),
      ];
      let schoolMap = new Map();
      if (schoolIds.length > 0) {
        const { data: schools } = await supabase
          .from("schools")
          .select("id, name, logo_url, category")
          .in("id", schoolIds)
          .abortSignal(signal);
        schoolMap = new Map((schools || []).map((s) => [s.id, s]));
      }

      const videosWithUploaders = uniqueVideos.map((v) => ({
        ...v,
        uploader: profileMap.get(v.user_id),
        school: v.school_id ? schoolMap.get(v.school_id) || null : null,
      }));

      setVideos(videosWithUploaders);
      // Only clear loading once fresh data is actually applied. Doing this in
      // `finally` also fires for superseded/aborted runs, which caused the
      // "No videos found" flash on first paint.
      setLoading(false);
    }, { key: "videos:list", cancelPrevious: true }).catch((error) => {
      console.error("Error fetching videos:", error);
      if (error?.name !== "AbortError") setLoading(false);
    });
  }, [run]);


  // Deep-linked video missing from the feed list (e.g. filtered out): load it
  // directly by ID — preserving its real owner, school and metadata — and
  // prepend it so the player opens on it. No duplicate records are created.
  const deepLinkAttempted = useRef<string | null>(null);
  useEffect(() => {
    if (!startVideoId || loading) return;
    if (videos.some((v) => v.id === startVideoId)) return;
    // Only attempt the direct fetch once per video ID — otherwise every
    // `videos` change re-fires a query that already returned nothing.
    if (deepLinkAttempted.current === startVideoId) return;
    deepLinkAttempted.current = startVideoId;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("videos")
        .select("id, title, description, video_url, thumbnail_url, user_id, views_count, likes_count, comments_count, bookmarks_count, shares_count, level, class, subject, topic, subtopic, category, subcategory, school_id, created_at")
        .eq("id", startVideoId)
        .eq("deleted", false)
        .eq("is_draft", false)
        .maybeSingle();
      if (cancelled || error || !data) return;
      const [uploaderRes, schoolRes] = await Promise.all([
        data.user_id
          ? supabase.from("profiles").select("id, first_name, last_name, avatar_url, is_verified").eq("id", data.user_id).maybeSingle()
          : Promise.resolve({ data: null }),
        data.school_id
          ? supabase.from("schools").select("id, name, logo_url, category").eq("id", data.school_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (cancelled) return;
      setVideos((prev) =>
        prev.some((v) => v.id === data.id)
          ? prev
          : [{ ...data, uploader: uploaderRes.data, school: schoolRes.data || null }, ...prev]
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [startVideoId, loading, videos]);

  const fetchLiveSessions = useCallback(async () => {
    await run(async (signal) => {
      const { data, error } = await supabase
        .from("live_sessions")
        .select(
          "*, teacher:profiles!live_sessions_teacher_id_fkey(id, first_name, last_name, avatar_url, is_verified)"
        )
        .eq("is_active", true)
        .abortSignal(signal);
      if (error) throw error;
      setLiveSessions(dedupeById(data || []));
    }, { key: "videos:live", cancelPrevious: true }).catch((error) => {
      console.error("Error fetching live sessions:", error);
    });
  }, [run]);

  const fetchLikedVideos = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("video_likes")
      .select("video_id")
      .eq("user_id", user.id);
    setLikedVideos(new Set((data || []).map((l) => l.video_id)));
  }, [user]);

  const fetchSavedVideos = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("saved_videos")
      .select("video_id")
      .eq("user_id", user.id);
    setSavedVideos(new Set((data || []).map((s) => s.video_id)));
  }, [user]);

  const fetchFollowing = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("followers")
      .select("following_id")
      .eq("follower_id", user.id);
    setFollowingUsers(new Set((data || []).map((f) => f.following_id)));
  }, [user]);

  useEffect(() => {
    checkUser();
    fetchVideos();
    fetchLiveSessions();
  }, [checkUser, fetchVideos, fetchLiveSessions]);

  useEffect(() => {
    if (user) {
      fetchLikedVideos();
      fetchSavedVideos();
      fetchFollowing();
    }
  }, [user, fetchLikedVideos, fetchSavedVideos, fetchFollowing]);

  const handleLike = async (videoId: string) => {
    if (!user) {
      toast.error("Please login");
      navigate("/auth");
      return;
    }
    const isLiked = likedVideos.has(videoId);
    try {
      if (isLiked) {
        await supabase
          .from("video_likes")
          .delete()
          .eq("video_id", videoId)
          .eq("user_id", user.id);
        setLikedVideos((prev) => {
          const n = new Set(prev);
          n.delete(videoId);
          return n;
        });
      } else {
        await supabase
          .from("video_likes")
          .insert({ video_id: videoId, user_id: user.id });
        setLikedVideos((prev) => new Set(prev).add(videoId));
      }
      const video = videos.find((v) => v.id === videoId);
      await supabase
        .from("videos")
        .update({
          likes_count: isLiked
            ? Math.max(0, (video?.likes_count || 1) - 1)
            : (video?.likes_count || 0) + 1,
        })
        .eq("id", videoId);
      fetchVideos();
    } catch (error) {
      console.error(error);
    }
  };

  const handleSave = async (videoId: string) => {
    if (!user) {
      toast.error("Please login");
      navigate("/auth");
      return;
    }
    const isSaved = savedVideos.has(videoId);
    try {
      if (isSaved) {
        await supabase
          .from("saved_videos")
          .delete()
          .eq("video_id", videoId)
          .eq("user_id", user.id);
        setSavedVideos((prev) => {
          const n = new Set(prev);
          n.delete(videoId);
          return n;
        });
        toast.success("Removed from saved");
      } else {
        await supabase
          .from("saved_videos")
          .insert({ video_id: videoId, user_id: user.id });
        setSavedVideos((prev) => new Set(prev).add(videoId));
        toast.success("Saved!");
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleFollow = async (userId: string) => {
    if (!user) {
      toast.error("Please login");
      navigate("/auth");
      return;
    }
    try {
      await supabase
        .from("followers")
        .insert({ follower_id: user.id, following_id: userId });
      setFollowingUsers((prev) => new Set(prev).add(userId));
      toast.success("Following!");
    } catch (error) {
      console.error(error);
    }
  };

  const handleUpload = () => {
    if (!user) {
      toast.error("Please login to upload videos");
      navigate("/auth");
      return;
    }
    if (!requireApproval()) return;
    // Single source of truth: all uploads go through Studio
    navigate("/studio/videos/upload");
  };

  const filteredVideos = useMemo(() => {
    let filtered = [...videos];

    if (activeTab === "educ") {
      filtered = filtered.filter((v) => v.level && v.subject);
    } else if (activeTab === "schools") {
      // Schools tab now shows videos from school_media (handled separately)
      // For now filter videos that have school_id 
      filtered = filtered.filter((v) => v.school_id);
    } else if (activeTab === "more" && selectedCategory) {
      filtered = filtered.filter(
        (v) => v.category === selectedCategory || v.subcategory === selectedCategory
      );
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (v) =>
          v.title?.toLowerCase().includes(q) ||
          v.description?.toLowerCase().includes(q) ||
          v.subject?.toLowerCase().includes(q) ||
          v.category?.toLowerCase().includes(q)
      );
    }

    return dedupeById(filtered);
  }, [videos, activeTab, selectedCategory, searchQuery]);

  // When opened from a profile or share link (?v=<id>&u=<creatorId>), start on
  // that video and keep prev/next within that creator's accessible videos.
  const feedVideos = useMemo(() => {
    let list = filteredVideos;
    if (profileUserId) {
      list = list.filter((v) => v.user_id === profileUserId || v.id === startVideoId);
    }
    if (startVideoId) {
      const idx = list.findIndex((v) => v.id === startVideoId);
      if (idx > 0) list = [list[idx], ...list.slice(0, idx), ...list.slice(idx + 1)];
    }
    return list;
  }, [filteredVideos, profileUserId, startVideoId]);


  if (activeTab === "live") {
    return (
      <div className="min-h-screen bg-background flex flex-col pb-14">
        <VideoTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedCategory={selectedCategory}
          onCategorySelect={setSelectedCategory}
          liveCounts={liveSessions.length}
        />
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {liveSessions.length === 0 ? (
            <div className="flex items-center justify-center py-20 text-muted-foreground">
              <p>No live sessions right now</p>
            </div>
          ) : (
            liveSessions.map((session) => (
              <LiveProfileCard
                key={session.id}
                teacherName={`${session.teacher?.first_name} ${session.teacher?.last_name}`}
                avatarUrl={session.teacher?.avatar_url}
                classLevel={session.class_level.replace("_", " ").toUpperCase()}
                subject={session.subject}
                title={session.title}
                viewerCount={session.viewer_count}
                onClick={() => navigate(`/join-live/${session.id}`)}
              />
            ))
          )}
        </div>
        <Navigation />
      </div>
    );
  }

  if (activeTab === "educ") {
    // Desktop / tablet → premium cinematic educational layout
    if (!isMobile) {
      return (
        <div className="h-[100dvh] bg-black flex flex-col">
          <EducDesktopLayout
            videos={videos}
            currentUser={user}
            likedVideos={likedVideos}
            savedVideos={savedVideos}
            followingUsers={followingUsers}
            onLike={handleLike}
            onSave={handleSave}
            onShare={(video) => setShareVideo(video)}
            onFollow={handleFollow}
            onUpload={handleUpload}
            onTabChange={setActiveTab}
          />
          <VideoShareDialog
            isOpen={!!shareVideo}
            onClose={() => setShareVideo(null)}
            video={shareVideo}
          />
        </div>
      );
    }

    // Mobile educational videos → use the same in-app vertical TikTok-style
    // feed as other tabs, filtered to educational content. Search bar and
    // category filters stay pinned above the feed and remain visible while
    // any video is playing.
    // Apply educational filters (class, subject, term, topic + search)
    const educFiltered = videos.filter((v) => {
      if (!v.level || !v.subject) return false;
      if (educFilters.level && v.level !== educFilters.level) return false;
      if (educFilters.class !== "all" && v.class !== educFilters.class) return false;
      if (educFilters.subject !== "all" && v.subject !== educFilters.subject) return false;
      if (educFilters.term !== "all" && v.topic !== educFilters.term) return false;
      if (educFilters.topic !== "all" && v.subtopic !== educFilters.topic) return false;
      if (educFilters.search.trim()) {
        const q = educFilters.search.toLowerCase();
        const hay = `${v.title || ""} ${v.description || ""} ${v.subject || ""} ${v.topic || ""} ${v.subtopic || ""} ${v.class || ""} ${v.uploader?.first_name || ""} ${v.uploader?.last_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return (
      <div className="h-[100dvh] bg-black flex flex-col pb-14">
        <VideoTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedCategory={selectedCategory}
          onCategorySelect={setSelectedCategory}
          liveCounts={liveSessions.length}
        />
        <EducFiltersBar
          filters={educFilters}
          onChange={setEducFilters}
          count={educFiltered.length}
        />
        <div className="flex-1 overflow-hidden">
          <VideoFeed
            videos={educFiltered}
            currentUser={user}
            likedVideos={likedVideos}
            savedVideos={savedVideos}
            onLike={handleLike}
            onSave={handleSave}
            onShare={(video) => setShareVideo(video)}
            onFollow={handleFollow}
            onUpload={handleUpload}
            followingUsers={followingUsers}
            loading={loading}
            setVideos={setVideos}
            setLikedVideos={setLikedVideos}
            setSavedVideos={setSavedVideos}
          />
        </div>
        <VideoShareDialog
          isOpen={!!shareVideo}
          onClose={() => setShareVideo(null)}
          video={shareVideo}
        />
        <Navigation />
      </div>
    );
  }

  // Desktop / tablet (>=768px) → premium multi-panel layout for fy/schools/more
  if (!isMobile) {
    return (
      <div className="h-[100dvh] bg-black flex flex-col">
        <VideoDesktopLayout
            videos={feedVideos}
          currentUser={user}
          likedVideos={likedVideos}
          savedVideos={savedVideos}
          followingUsers={followingUsers}
          onLike={handleLike}
          onSave={handleSave}
          onShare={(video) => setShareVideo(video)}
          onFollow={handleFollow}
          onUpload={handleUpload}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          liveCounts={liveSessions.length}
          loading={loading}
        />

        <VideoShareDialog
          isOpen={!!shareVideo}
          onClose={() => setShareVideo(null)}
          video={shareVideo}
        />
      </div>
    );
  }

  return (
    <div className="relative h-[100dvh] overflow-hidden bg-black">
      {approvalDialog}
      {/* Tabs float over the full-bleed feed so videos cover the entire screen */}
      <div className="absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-black/50 via-black/20 to-transparent pointer-events-none [&_button]:pointer-events-auto [&_input]:pointer-events-auto">
        <VideoTabs
          overlay
          activeTab={activeTab}
          onTabChange={setActiveTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedCategory={selectedCategory}
          onCategorySelect={setSelectedCategory}
          liveCounts={liveSessions.length}
        />
      </div>
      <div className="absolute inset-0">
        <VideoFeed
           videos={feedVideos}
          currentUser={user}
          likedVideos={likedVideos}
          savedVideos={savedVideos}
          onLike={handleLike}
          onSave={handleSave}
          onShare={(video) => setShareVideo(video)}
          onFollow={handleFollow}
          onUpload={handleUpload}
          followingUsers={followingUsers}
          loading={loading}
          showPoster={activeTab !== "fy"}
        />

      </div>

      <VideoShareDialog
        isOpen={!!shareVideo}
        onClose={() => setShareVideo(null)}
        video={shareVideo}
      />
      <Navigation />
    </div>
  );
};

const Videos = () => (
  <>
    <Seo title="Video Lessons & Educational Videos" description="Watch curriculum-aligned video lessons, teacher motivation and school videos on SOMA KONNECT." path="/videos" />
    <VideosPage />
  </>
);

export default Videos;
