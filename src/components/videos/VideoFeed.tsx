import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import VideoCard from "./VideoCard";
import VideoComments from "./VideoComments";
import { Button } from "@/components/ui/button";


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
}: VideoFeedProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const scrollTop = container.scrollTop;
    const viewportHeight = container.clientHeight;
    const newIndex = Math.round(scrollTop / viewportHeight);

    if (newIndex !== currentIndex && newIndex >= 0 && newIndex < videos.length) {
      setCurrentIndex(newIndex);
    }
  }, [currentIndex, videos.length]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  // Track view when video changes
  useEffect(() => {
    if (videos[currentIndex]) {
      trackView(videos[currentIndex].id);
    }
  }, [currentIndex, videos]);

  const trackView = async (videoId: string) => {
    try {
      await supabase.from("video_views").insert({
        video_id: videoId,
        user_id: currentUser?.id || null,
      });

      // Update views count
      const video = videos.find((v) => v.id === videoId);
      if (video) {
        await supabase
          .from("videos")
          .update({
            views_count: (video.views_count || 0) + 1,
          })
          .eq("id", videoId);
      }
    } catch (error) {
      console.error("Error tracking view:", error);
    }
  };

  const openComments = (videoId: string) => {
    setSelectedVideoId(videoId);
    setCommentsOpen(true);
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-black">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
      </div>
    );
  }

  if (videos.length === 0) {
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
        className="h-full overflow-y-scroll snap-y snap-mandatory scrollbar-hide"
        style={{ scrollBehavior: "smooth" }}
      >
        {videos.map((video, index) => (
          <div
            key={video.id}
            ref={(el) => {
              if (el) videoRefs.current.set(index, el);
            }}
            className="h-full w-full snap-start snap-always"
          >
            <VideoCard
              video={video}
              isActive={index === currentIndex}
              isLiked={likedVideos.has(video.id)}
              isSaved={savedVideos.has(video.id)}
              isFollowing={video.user_id ? followingUsers.has(video.user_id) : false}
              currentUser={currentUser}
              onLike={() => onLike(video.id)}
              onSave={() => onSave(video.id)}
              onComment={() => openComments(video.id)}
              onShare={() => onShare(video)}
              onFollow={() => video.user_id && onFollow(video.user_id)}
              onUpload={onUpload}
            />
          </div>
        ))}
      </div>

      <VideoComments
        isOpen={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        videoId={selectedVideoId}
        currentUser={currentUser}
      />
    </>
  );
};

export default VideoFeed;

