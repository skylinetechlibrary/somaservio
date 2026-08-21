import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import VideoCard from "./VideoCard";
import VideoComments from "./VideoComments";
import { Button } from "@/components/ui/button";
import { dedupeById } from "@/lib/stability";

const viewedVideosInSession = new Set<string>();

interface Video {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  user_id: string | null;
  views_count: number;
  likes_count: number;
  comments_count: number;
  bookmarks_count?: number;
  shares_count?: number;
  level: string | null;
  class: string | null;
  subject: string | null;
  category: string | null;
  subcategory: string | null;
  school_id: string | null;
  created_at: string;
  uploader?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url: string | null;
    is_verified: boolean;
  };
  school?: {
    id: string;
    name: string;
    logo_url: string | null;
    category: string;
  } | null;
}

interface VideoFeedProps {
  videos: Video[];
  currentUser: any;
  likedVideos: Set<string>;
  savedVideos: Set<string>;
  onLike: (videoId: string) => Promise<void>;
  onSave: (videoId: string) => Promise<void>;
  onShare: (video: Video) => void;
  onFollow: (userId: string) => Promise<void>;
  onUpload: () => void;
  followingUsers: Set<string>;
  loading: boolean;
  /** For You feed shows video content directly instead of thumbnails. */
  showPoster?: boolean;
  setVideos?: React.Dispatch<React.SetStateAction<Video[]>>;
  setLikedVideos?: React.Dispatch<React.SetStateAction<Set<string>>>;
  setSavedVideos?: React.Dispatch<React.SetStateAction<Set<string>>>;
}

const VideoFeed = ({
  videos,
  currentUser,
  likedVideos,
  savedVideos,
  onLike,
  onSave,
  onShare,
  onFollow,
  onUpload,
  followingUsers,
  loading,
  showPoster = true,
  setVideos,
  setLikedVideos,
  setSavedVideos,
}: VideoFeedProps) => {
  const [localVideos, setLocalVideos] = useState(() => dedupeById(videos));
  const [localLiked, setLocalLiked] = useState(likedVideos);
  const [localSaved, setLocalSaved] = useState(savedVideos);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const viewedVideos = useRef<Set<string>>(new Set());
  const scrollRafRef = useRef<number | null>(null);

  // Sync with props
  useEffect(() => {
    setLocalVideos(dedupeById(videos));
    setCurrentIndex((index) => Math.min(index, Math.max(0, videos.length - 1)));
  }, [videos]);

  useEffect(() => {
    setLocalLiked(likedVideos);
  }, [likedVideos]);

  useEffect(() => {
    setLocalSaved(savedVideos);
  }, [savedVideos]);

  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;
    if (scrollRafRef.current !== null) return;

    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      if (!containerRef.current) return;
      const container = containerRef.current;
      const scrollTop = container.scrollTop;
      const viewportHeight = container.clientHeight;
      const newIndex = Math.round(scrollTop / viewportHeight);

      setCurrentIndex((current) =>
        newIndex !== current && newIndex >= 0 && newIndex < localVideos.length ? newIndex : current
      );
    });
  }, [localVideos.length]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener("scroll", handleScroll);
    return () => {
      container.removeEventListener("scroll", handleScroll);
      if (scrollRafRef.current !== null) window.cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    };
  }, [handleScroll]);

  // Track view when video changes
  useEffect(() => {
    const video = localVideos[currentIndex];
    if (video && !viewedVideos.current.has(video.id) && !viewedVideosInSession.has(video.id)) {
      viewedVideos.current.add(video.id);
      viewedVideosInSession.add(video.id);
      trackView(video.id);
    }
  }, [currentIndex, localVideos]);

  const trackView = async (videoId: string) => {
    try {
      await supabase.from("video_views").insert({
        video_id: videoId,
        user_id: currentUser?.id || null,
      });
      // Trigger will handle view count update
    } catch (error) {
      console.error("Error tracking view:", error);
    }
  };

  // Optimistic like handler with instant UI update
  const handleOptimisticLike = async (videoId: string) => {
    if (!currentUser) {
      toast.error("Please login to like videos");
      return;
    }

    const isCurrentlyLiked = localLiked.has(videoId);

    // Instant UI update
    setLocalLiked(prev => {
      const newSet = new Set(prev);
      if (isCurrentlyLiked) {
        newSet.delete(videoId);
      } else {
        newSet.add(videoId);
      }
      return newSet;
    });

    setLocalVideos(prev => dedupeById(prev.map(v =>
      v.id === videoId
        ? { ...v, likes_count: v.likes_count + (isCurrentlyLiked ? -1 : 1) }
        : v
    )));

    // Also update parent state if available
    if (setLikedVideos) {
      setLikedVideos(prev => {
        const newSet = new Set(prev);
        if (isCurrentlyLiked) {
          newSet.delete(videoId);
        } else {
          newSet.add(videoId);
        }
        return newSet;
      });
    }

    if (setVideos) {
      setVideos(prev => dedupeById(prev.map(v =>
        v.id === videoId
          ? { ...v, likes_count: v.likes_count + (isCurrentlyLiked ? -1 : 1) }
          : v
      )));
    }

    // Database operation (triggers handle count)
    try {
      if (isCurrentlyLiked) {
        await supabase.from("video_likes").delete()
          .eq("video_id", videoId)
          .eq("user_id", currentUser.id);
      } else {
        await supabase.from("video_likes").insert({
          video_id: videoId,
          user_id: currentUser.id
        });
      }
    } catch (err) {
      // Revert on error
      setLocalLiked(prev => {
        const newSet = new Set(prev);
        if (isCurrentlyLiked) {
          newSet.add(videoId);
        } else {
          newSet.delete(videoId);
        }
        return newSet;
      });
      setLocalVideos(prev => dedupeById(prev.map(v =>
        v.id === videoId
          ? { ...v, likes_count: v.likes_count + (isCurrentlyLiked ? 1 : -1) }
          : v
      )));
      toast.error("Failed to update like");
    }
  };

  // Optimistic save handler with instant UI update
  const handleOptimisticSave = async (videoId: string) => {
    if (!currentUser) {
      toast.error("Please login to save videos");
      return;
    }

    const isCurrentlySaved = localSaved.has(videoId);

    // Instant UI update
    setLocalSaved(prev => {
      const newSet = new Set(prev);
      if (isCurrentlySaved) {
        newSet.delete(videoId);
      } else {
        newSet.add(videoId);
      }
      return newSet;
    });

    setLocalVideos(prev => dedupeById(prev.map(v =>
      v.id === videoId
        ? { ...v, bookmarks_count: (v.bookmarks_count || 0) + (isCurrentlySaved ? -1 : 1) }
        : v
    )));

    // Also update parent state if available
    if (setSavedVideos) {
      setSavedVideos(prev => {
        const newSet = new Set(prev);
        if (isCurrentlySaved) {
          newSet.delete(videoId);
        } else {
          newSet.add(videoId);
        }
        return newSet;
      });
    }

    if (setVideos) {
      setVideos(prev => dedupeById(prev.map(v =>
        v.id === videoId
          ? { ...v, bookmarks_count: (v.bookmarks_count || 0) + (isCurrentlySaved ? -1 : 1) }
          : v
      )));
    }

    toast.success(isCurrentlySaved ? "Removed from saved" : "Saved!");

    // Database operation (triggers handle count)
    try {
      if (isCurrentlySaved) {
        await supabase.from("saved_videos").delete()
          .eq("video_id", videoId)
          .eq("user_id", currentUser.id);
      } else {
        await supabase.from("saved_videos").insert({
          video_id: videoId,
          user_id: currentUser.id
        });
      }
    } catch (err) {
      // Revert on error
      setLocalSaved(prev => {
        const newSet = new Set(prev);
        if (isCurrentlySaved) {
          newSet.add(videoId);
        } else {
          newSet.delete(videoId);
        }
        return newSet;
      });
      setLocalVideos(prev => dedupeById(prev.map(v =>
        v.id === videoId
          ? { ...v, bookmarks_count: (v.bookmarks_count || 0) + (isCurrentlySaved ? 1 : -1) }
          : v
      )));
      toast.error("Failed to update save");
    }
  };

  const openComments = (videoId: string) => {
    setSelectedVideoId(videoId);
    setCommentsOpen(true);
  };

  const handleCommentAdded = () => {
    if (selectedVideoId) {
      setLocalVideos(prev => dedupeById(prev.map(v =>
        v.id === selectedVideoId
          ? { ...v, comments_count: v.comments_count + 1 }
          : v
      )));
      if (setVideos) {
        setVideos(prev => dedupeById(prev.map(v =>
          v.id === selectedVideoId
            ? { ...v, comments_count: v.comments_count + 1 }
            : v
        )));
      }
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-black">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
      </div>
    );
  }

  if (localVideos.length === 0) {
    return (
      <div className="h-full flex items-center justify-center bg-black text-white">
        <div className="text-center p-8">
          <p className="text-lg mb-2">No videos found</p>
          <p className="text-sm text-gray-400">Try a different category or filter</p>
          <Button className="mt-4" onClick={onUpload}>
            Upload a video
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        ref={containerRef}
        className="h-full overflow-y-auto overscroll-contain snap-y snap-mandatory scrollbar-hide video-feed-scroll"
        style={{ scrollBehavior: "smooth" }}
      >
        {localVideos.map((video, index) => {
          // Only mount videos within ±1 of current index — huge perf win
          // for long feeds (no 100 iframes/<video> elements at once).
          const shouldMount = Math.abs(index - currentIndex) <= 1;
          return (
            <div
              key={video.id}
              ref={(el) => {
                if (el) videoRefs.current.set(index, el);
              }}
              className="h-full w-full snap-start snap-always"
            >
              {shouldMount ? (
                <VideoCard
                  video={video}
                  isActive={index === currentIndex}
                  isLiked={localLiked.has(video.id)}
                  isSaved={localSaved.has(video.id)}
                  isFollowing={video.user_id ? followingUsers.has(video.user_id) : false}
                  currentUser={currentUser}
                  onLike={() => handleOptimisticLike(video.id)}
                  onSave={() => handleOptimisticSave(video.id)}
                  onComment={() => openComments(video.id)}
                  onShare={() => onShare(video)}
                  onFollow={() => video.user_id && onFollow(video.user_id)}
                  onUpload={onUpload}
                  showPoster={showPoster}
                />
              ) : (
                // Lightweight placeholder (poster only) for off-screen videos
                <div className="relative h-full w-full bg-black flex items-center justify-center">
                  {showPoster && video.thumbnail_url && (
                    <img
                      src={video.thumbnail_url}
                      alt=""
                      className="absolute inset-0 w-full h-full object-cover opacity-60"
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <VideoComments
        isOpen={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        videoId={selectedVideoId}
        currentUser={currentUser}
        onCommentAdded={handleCommentAdded}
      />
    </>
  );
};

export default VideoFeed;
