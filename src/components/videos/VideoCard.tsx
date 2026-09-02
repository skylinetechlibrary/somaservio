import { useState, useRef, useEffect } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Heart, MessageCircle, Bookmark, Share2, Plus, Check, Volume2, VolumeX, Play, Pause } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import VerifiedBadge from "@/components/VerifiedBadge";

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

interface VideoCardProps {
  video: Video;
  isActive: boolean;
  isLiked: boolean;
  isSaved: boolean;
  isFollowing: boolean;
  currentUser: any;
  onLike: () => void;
  onSave: () => void;
  onComment: () => void;
  onShare: () => void;
  onFollow: () => void;
  onUpload: () => void;
  /** When false (For You feed), never show a thumbnail/poster — play the video directly. */
  showPoster?: boolean;
}

const VideoCard = ({
  video,
  isActive,
  isLiked,
  isSaved,
  isFollowing,
  currentUser,
  onLike,
  onSave,
  onComment,
  onShare,
  onFollow,
  onUpload,
  showPoster = true
}: VideoCardProps) => {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  // Portrait/square videos fill the screen (TikTok style); wide videos stay letterboxed.
  const [fillScreen, setFillScreen] = useState(true);

  // User preference persisted across the session; default unmuted
  const [isMuted, setIsMuted] = useState(() => {
    if (typeof window === "undefined") return false;
    return sessionStorage.getItem("sk_video_muted") === "1";
  });
  const [showMore, setShowMore] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);

  const detectPlatform = (url: string): 'youtube' | 'vimeo' | 'tiktok' | 'facebook' | 'dailymotion' | 'drive' | 'direct' => {
    if (!url) return 'direct';
    if (url.includes("youtube.com") || url.includes("youtu.be")) return 'youtube';
    if (url.includes("vimeo.com")) return 'vimeo';
    if (url.includes("tiktok.com")) return 'tiktok';
    if (url.includes("facebook.com") || url.includes("fb.watch")) return 'facebook';
    if (url.includes("dailymotion.com") || url.includes("dai.ly")) return 'dailymotion';
    if (url.includes("drive.google.com")) return 'drive';
    return 'direct';
  };

  const platform = detectPlatform(video.video_url);
  const isEmbeddable = platform !== 'direct';

  const getEmbedUrl = (url: string): string => {
    switch (platform) {
      case 'youtube': {
        let videoId: string | null | undefined = null;
        if (url.includes("youtu.be")) {
          videoId = url.split("/").pop()?.split("?")[0];
        } else if (url.includes("/shorts/")) {
          videoId = url.match(/\/shorts\/([a-zA-Z0-9_-]+)/)?.[1];
        } else if (url.includes("/embed/")) {
          videoId = url.match(/\/embed\/([^?/]+)/)?.[1];
        } else if (url.includes("/live/")) {
          videoId = url.match(/\/live\/([^?/]+)/)?.[1];
        } else {
          try {
            videoId = new URL(url).searchParams.get("v");
          } catch {
            videoId = url.match(/[?&]v=([a-zA-Z0-9_-]+)/)?.[1];
          }
        }
        return `https://www.youtube.com/embed/${videoId}?autoplay=${isActive ? 1 : 0}&mute=${isMuted ? 1 : 0}&loop=1&playlist=${videoId}&controls=1&modestbranding=1&playsinline=1`;
      }
      case 'vimeo': {
        const vimeoId = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1];
        return `https://player.vimeo.com/video/${vimeoId}?autoplay=${isActive ? 1 : 0}&muted=${isMuted ? 1 : 0}&loop=1&background=0`;
      }
      case 'tiktok': {
        const tiktokId = url.match(/\/video\/(\d+)/)?.[1];
        return `https://www.tiktok.com/embed/v2/${tiktokId}`;
      }
      case 'facebook': {
        return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&autoplay=${isActive}&mute=${isMuted ? 1 : 0}`;
      }
      case 'dailymotion': {
        const dmId = url.includes("dai.ly")
          ? url.split("dai.ly/")[1]?.split("?")[0]
          : url.match(/dailymotion\.com\/video\/([a-zA-Z0-9]+)/)?.[1];
        return `https://www.dailymotion.com/embed/video/${dmId}?autoplay=${isActive ? 1 : 0}&mute=${isMuted ? 1 : 0}`;
      }
      case 'drive': {
        const fileId = url.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1];
        return `https://drive.google.com/file/d/${fileId}/preview`;
      }
      default:
        return url;
    }
  };

  useEffect(() => {
    if (isEmbeddable || !videoRef.current) return;
    const el = videoRef.current;
    if (isActive) {
      el.muted = isMuted;
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          // Browser blocked autoplay-with-sound: fall back to muted, restore on first user interaction
          el.muted = true;
          setIsMuted(true);
          el.play().then(() => setIsPlaying(true)).catch(() => {});
          const restore = () => {
            const wantMuted = sessionStorage.getItem("sk_video_muted") === "1";
            if (!wantMuted && videoRef.current) {
              videoRef.current.muted = false;
              setIsMuted(false);
            }
            window.removeEventListener("pointerdown", restore);
            window.removeEventListener("keydown", restore);
            window.removeEventListener("touchstart", restore);
          };
          window.addEventListener("pointerdown", restore, { once: true });
          window.addEventListener("keydown", restore, { once: true });
          window.addEventListener("touchstart", restore, { once: true });
        });
    } else {
      el.pause();
      el.currentTime = 0;
      setIsPlaying(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, isEmbeddable]);

  const togglePlay = () => {
    if (!isEmbeddable && videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    if (!isEmbeddable && videoRef.current) {
      videoRef.current.muted = next;
    }
    setIsMuted(next);
    try { sessionStorage.setItem("sk_video_muted", next ? "1" : "0"); } catch {}
  };

  const formatCount = (count: number) => {
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  const truncateDescription = (text: string | null, maxLength: number = 80) => {
    if (!text) return "";
    if (text.length <= maxLength || showMore) return text;
    return text.substring(0, maxLength) + "...";
  };

  return (
    <div className="relative h-full w-full bg-black flex items-center justify-center">
      {/* Video/Thumbnail */}
      <div className="absolute inset-0" onClick={togglePlay}>
        {isEmbeddable ? (
          <iframe
            ref={iframeRef}
            src={getEmbedUrl(video.video_url)}
            className="w-full h-full object-cover"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <>
            {showPoster && video.thumbnail_url && !isActive && (
              <img
                src={video.thumbnail_url}
                alt={video.title}
                className="absolute inset-0 w-full h-full object-cover"
                loading="lazy"
                decoding="async"
              />
            )}
            <video
              ref={videoRef}
              src={isActive || !showPoster ? video.video_url : undefined}
              preload={isActive ? "auto" : "metadata"}
              className={cn(
                "w-full h-full",
                fillScreen ? "object-cover" : "object-contain",
                showPoster && !isActive && video.thumbnail_url && "opacity-0"
              )}
              loop
              muted={isMuted}
              playsInline
              poster={showPoster ? video.thumbnail_url || undefined : undefined}
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                if (el.videoWidth && el.videoHeight) {
                  setFillScreen(el.videoWidth / el.videoHeight <= 1.1);
                }
              }}
              onWaiting={() => setIsBuffering(true)}
              onPlaying={() => setIsBuffering(false)}
            />
          </>
        )}

        {/* Buffering indicator */}
        {isBuffering && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
          </div>
        )}

        {/* Play/Pause overlay */}
        {!isEmbeddable && !isPlaying && isActive && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
            <Play className="h-16 w-16 text-white/80" fill="white" />
          </div>
        )}
      </div>

      {/* Mute button */}
      <button
        onClick={(e) => { e.stopPropagation(); toggleMute(); }}
        className="absolute top-20 right-4 z-20 bg-black/50 rounded-full p-2"
      >
        {isMuted ? <VolumeX className="h-5 w-5 text-white" /> : <Volume2 className="h-5 w-5 text-white" />}
      </button>

      {/* Right side action icons */}
      <div className="absolute right-2 bottom-32 flex flex-col items-center gap-4 z-20">
        {/* Profile */}
        <div className="relative">
          <button
            onClick={() => video.uploader && navigate(`/profile/${video.uploader.id}`)}
            className="block"
          >
            <Avatar className="h-12 w-12 border-2 border-white">
              <AvatarImage src={video.uploader?.avatar_url || ""} />
              <AvatarFallback className="bg-primary text-primary-foreground">
                {video.uploader?.first_name?.[0] || "U"}
              </AvatarFallback>
            </Avatar>
          </button>
          {!isFollowing && video.user_id !== currentUser?.id && (
            <button
              onClick={(e) => { e.stopPropagation(); onFollow(); }}
              className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-primary rounded-full p-0.5"
            >
              <Plus className="h-4 w-4 text-primary-foreground" />
            </button>
          )}
        </div>

        {/* Like */}
        <button onClick={onLike} className="flex flex-col items-center">
          <div className={cn(
            "p-2 rounded-full",
            isLiked ? "text-red-500" : "text-white"
          )}>
            <Heart className={cn("h-7 w-7", isLiked && "fill-current")} />
          </div>
          <span className="text-white text-xs font-semibold">{formatCount(video.likes_count || 0)}</span>
        </button>

        {/* Comment */}
        <button onClick={onComment} className="flex flex-col items-center">
          <div className="p-2 rounded-full text-white">
            <MessageCircle className="h-7 w-7" />
          </div>
          <span className="text-white text-xs font-semibold">{formatCount(video.comments_count || 0)}</span>
        </button>

        {/* Bookmark */}
        <button onClick={onSave} className="flex flex-col items-center">
          <div className={cn(
            "p-2 rounded-full",
            isSaved ? "text-yellow-400" : "text-white"
          )}>
            <Bookmark className={cn("h-7 w-7", isSaved && "fill-current")} />
          </div>
        </button>

        {/* Share */}
        <button onClick={onShare} className="flex flex-col items-center">
          <div className="p-2 rounded-full text-white">
            <Share2 className="h-7 w-7" />
          </div>
        </button>

        {/* Upload */}
        <button onClick={onUpload} className="flex flex-col items-center">
          <div className="p-2 rounded-full bg-primary text-primary-foreground">
            <Plus className="h-7 w-7" />
          </div>
        </button>
      </div>

      {/* Bottom info */}
      <div className="absolute bottom-20 left-4 right-16 z-20">
        {/* Uploader name */}
        <div className="flex items-center gap-2 mb-2">
          <button
            onClick={() => video.uploader && navigate(`/profile/${video.uploader.id}`)}
            className="font-bold text-white text-base flex items-center gap-1"
          >
            @{video.uploader?.first_name} {video.uploader?.last_name}
            {video.uploader?.is_verified && <VerifiedBadge isVerified className="h-4 w-4" />}
          </button>
        </div>

        {/* Title */}
        <h3 className="text-white font-semibold text-sm mb-1 line-clamp-1">{video.title}</h3>

        {/* Description */}
        {video.description && (
          <div className="text-white/80 text-xs mb-2">
            {truncateDescription(video.description)}
            {video.description.length > 80 && (
              <button
                onClick={() => setShowMore(!showMore)}
                className="ml-1 font-semibold"
              >
                {showMore ? "less" : "more"}
              </button>
            )}
          </div>
        )}

        {/* Tags */}
        <div className="flex flex-wrap gap-1">
          {video.subject && (
            <Badge variant="secondary" className="text-[10px] bg-white/20 text-white border-0">
              {video.subject}
            </Badge>
          )}
          {video.class && (
            <Badge variant="secondary" className="text-[10px] bg-white/20 text-white border-0">
              {video.class.replace("_", " ")}
            </Badge>
          )}
          {video.category && (
            <Badge variant="secondary" className="text-[10px] bg-white/20 text-white border-0">
              {video.category}
            </Badge>
          )}
        </div>

        {/* School info */}
        {video.school && (
          <button
            onClick={() => navigate(`/schools/${video.school?.id}`)}
            className="flex items-center gap-2 mt-2 bg-black/30 rounded-full px-2 py-1"
          >
            <Avatar className="h-5 w-5">
              <AvatarImage src={video.school.logo_url || ""} />
              <AvatarFallback className="text-[8px]">{video.school.name[0]}</AvatarFallback>
            </Avatar>
            <span className="text-white text-xs">{video.school.name}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default VideoCard;
