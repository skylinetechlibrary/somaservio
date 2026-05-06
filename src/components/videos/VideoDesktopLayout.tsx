import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  Plus,
  Volume2,
  VolumeX,
  Search,
  ChevronUp,
  ChevronDown,
  Send,
  Radio,
  GraduationCap,
  School,
  Sparkles,
  Smile,
  PartyPopper,
  Calendar,
  Briefcase,
  Home,
  Copy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import VerifiedBadge from "@/components/VerifiedBadge";
import { toast } from "sonner";
import type { VideoTab } from "./VideoTabs";

interface DesktopProps {
  videos: any[];
  currentUser: any;
  likedVideos: Set<string>;
  savedVideos: Set<string>;
  followingUsers: Set<string>;
  onLike: (id: string) => void;
  onSave: (id: string) => void;
  onShare: (v: any) => void;
  onFollow: (uid: string) => void;
  onUpload: () => void;
  activeTab: VideoTab;
  onTabChange: (t: VideoTab) => void;
  searchQuery: string;
  onSearchChange: (s: string) => void;
  liveCounts: number;
}

const SIDEBAR_TABS: { id: VideoTab; label: string; icon: any }[] = [
  { id: "fy", label: "For You", icon: Home },
  { id: "educ", label: "Educational", icon: GraduationCap },
  { id: "schools", label: "Schools", icon: School },
];

const MORE_CATS = [
  { label: "Wisdom Videos", icon: Sparkles },
  { label: "Motivation", icon: PartyPopper },
  { label: "Entertainment", icon: Smile },
  { label: "Events", icon: Calendar },
  { label: "Services", icon: Briefcase },
];

const fmt = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${n || 0}`;
};

const detectPlatform = (url: string) => {
  if (!url) return "direct";
  if (url.includes("youtube.com") || url.includes("youtu.be")) return "youtube";
  if (url.includes("vimeo.com")) return "vimeo";
  if (url.includes("tiktok.com")) return "tiktok";
  if (url.includes("facebook.com") || url.includes("fb.watch")) return "facebook";
  if (url.includes("dailymotion.com") || url.includes("dai.ly")) return "dailymotion";
  if (url.includes("drive.google.com")) return "drive";
  return "direct";
};

const getEmbedUrl = (url: string, isMuted: boolean): string => {
  const p = detectPlatform(url);
  switch (p) {
    case "youtube": {
      let id: string | null | undefined = null;
      if (url.includes("youtu.be")) id = url.split("/").pop()?.split("?")[0];
      else if (url.includes("/shorts/")) id = url.match(/\/shorts\/([a-zA-Z0-9_-]+)/)?.[1];
      else if (url.includes("/embed/")) id = url.match(/\/embed\/([^?/]+)/)?.[1];
      else {
        try {
          id = new URL(url).searchParams.get("v");
        } catch {
          id = url.match(/[?&]v=([a-zA-Z0-9_-]+)/)?.[1];
        }
      }
      return `https://www.youtube.com/embed/${id}?autoplay=1&mute=${isMuted ? 1 : 0}&loop=1&playlist=${id}&controls=1&modestbranding=1&playsinline=1`;
    }
    case "vimeo": {
      const id = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1];
      return `https://player.vimeo.com/video/${id}?autoplay=1&muted=${isMuted ? 1 : 0}&loop=1`;
    }
    case "tiktok": {
      const id = url.match(/\/video\/(\d+)/)?.[1];
      return `https://www.tiktok.com/embed/v2/${id}`;
    }
    case "facebook":
      return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&autoplay=1&mute=${isMuted ? 1 : 0}`;
    case "dailymotion": {
      const id = url.includes("dai.ly")
        ? url.split("dai.ly/")[1]?.split("?")[0]
        : url.match(/dailymotion\.com\/video\/([a-zA-Z0-9]+)/)?.[1];
      return `https://www.dailymotion.com/embed/video/${id}?autoplay=1&mute=${isMuted ? 1 : 0}`;
    }
    case "drive": {
      const id = url.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1];
      return `https://drive.google.com/file/d/${id}/preview`;
    }
    default:
      return url;
  }
};

// Detects portrait vs landscape orientation by loading metadata
function useOrientation(url: string, thumbnail?: string | null) {
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("landscape");

  useEffect(() => {
    if (!url) return;
    const platform = detectPlatform(url);
    // For TikTok / shorts, treat portrait
    if (platform === "tiktok" || url.includes("/shorts/")) {
      setOrientation("portrait");
      return;
    }
    if (platform === "direct") {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.src = url;
      const handler = () => {
        if (v.videoHeight > v.videoWidth) setOrientation("portrait");
        else setOrientation("landscape");
      };
      v.addEventListener("loadedmetadata", handler);
      return () => v.removeEventListener("loadedmetadata", handler);
    }
    // Try thumbnail
    if (thumbnail) {
      const img = new Image();
      img.onload = () => {
        if (img.naturalHeight > img.naturalWidth) setOrientation("portrait");
        else setOrientation("landscape");
      };
      img.src = thumbnail;
    }
  }, [url, thumbnail]);

  return orientation;
}

// ---- Comments Panel ----
const CommentsPanel = ({
  videoId,
  currentUser,
  onCommentAdded,
}: {
  videoId: string;
  currentUser: any;
  onCommentAdded?: () => void;
}) => {
  const [comments, setComments] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchComments = useCallback(async () => {
    if (!videoId) return;
    setLoading(true);
    const { data } = await supabase
      .from("video_comments")
      .select("*")
      .eq("video_id", videoId)
      .order("created_at", { ascending: false });
    const userIds = [...new Set((data || []).map((c) => c.user_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, first_name, last_name, avatar_url")
      .in("id", userIds.length ? userIds : ["__none__"]);
    const map = new Map((profiles || []).map((p) => [p.id, p]));
    setComments((data || []).map((c) => ({ ...c, user: map.get(c.user_id) })));
    setLoading(false);
  }, [videoId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const submit = async () => {
    if (!currentUser) {
      toast.error("Please login to comment");
      return;
    }
    if (!text.trim()) return;
    const { error } = await supabase.from("video_comments").insert({
      video_id: videoId,
      user_id: currentUser.id,
      content: text.trim(),
    });
    if (error) {
      toast.error("Failed");
      return;
    }
    setText("");
    onCommentAdded?.();
    fetchComments();
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="font-semibold text-sm">Comments ({comments.length})</h3>
      </div>
      <ScrollArea className="flex-1 px-4 py-3">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center text-xs text-muted-foreground py-8">
            No comments yet. Be the first!
          </div>
        ) : (
          <div className="space-y-4">
            {comments.map((c) => (
              <div key={c.id} className="flex gap-2">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={c.user?.avatar_url || ""} />
                  <AvatarFallback>{c.user?.first_name?.[0] || "U"}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold">
                      @{c.user?.first_name?.toLowerCase()}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-xs mt-0.5 break-words">{c.content}</p>
                  <div className="flex items-center gap-3 mt-1 text-[10px] text-muted-foreground">
                    <button className="hover:text-foreground flex items-center gap-1">
                      <Heart className="h-3 w-3" />
                      {c.likes_count || 0}
                    </button>
                    <button className="hover:text-foreground">Reply</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
      <div className="p-3 border-t border-border flex items-center gap-2">
        <Input
          value={text}
          placeholder={currentUser ? "Add a comment..." : "Login to comment"}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          disabled={!currentUser}
          className="text-xs"
        />
        <Button size="icon" onClick={submit} disabled={!text.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

// ---- Player ----
const Player = ({
  video,
  isMuted,
  setIsMuted,
  className,
  controls = false,
}: {
  video: any;
  isMuted: boolean;
  setIsMuted: (b: boolean) => void;
  className?: string;
  controls?: boolean;
}) => {
  const platform = detectPlatform(video.video_url);
  const isEmbeddable = platform !== "direct";
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }, [video.id]);

  return (
    <div className={cn("relative bg-black overflow-hidden", className)}>
      {isEmbeddable ? (
        <iframe
          src={getEmbedUrl(video.video_url, isMuted)}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <video
          ref={videoRef}
          src={video.video_url}
          poster={video.thumbnail_url || undefined}
          className="w-full h-full object-contain"
          loop
          muted={isMuted}
          playsInline
          autoPlay
          controls={controls}
        />
      )}
      {!isEmbeddable && !controls && (
        <button
          onClick={() => setIsMuted(!isMuted)}
          className="absolute top-3 right-3 z-10 bg-black/60 rounded-full p-2 hover:bg-black/80"
        >
          {isMuted ? (
            <VolumeX className="h-4 w-4 text-white" />
          ) : (
            <Volume2 className="h-4 w-4 text-white" />
          )}
        </button>
      )}
    </div>
  );
};

// ---- Action Bar (vertical for portrait) ----
const VerticalActions = ({
  video,
  isLiked,
  isSaved,
  isFollowing,
  currentUser,
  onLike,
  onSave,
  onShare,
  onFollow,
  onUpload,
  onComment,
}: any) => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative">
        <button onClick={() => video.uploader && navigate(`/profile/${video.uploader.id}`)}>
          <Avatar className="h-14 w-14 border-2 border-white shadow-lg">
            <AvatarImage src={video.uploader?.avatar_url || ""} />
            <AvatarFallback className="bg-primary text-primary-foreground">
              {video.uploader?.first_name?.[0] || "U"}
            </AvatarFallback>
          </Avatar>
        </button>
        {!isFollowing && video.user_id !== currentUser?.id && video.user_id && (
          <button
            onClick={() => onFollow(video.user_id)}
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-primary rounded-full p-0.5 shadow-md"
          >
            <Plus className="h-4 w-4 text-primary-foreground" />
          </button>
        )}
      </div>
      <button onClick={() => onLike(video.id)} className="flex flex-col items-center gap-1 group">
        <div
          className={cn(
            "p-3 rounded-full bg-white/10 backdrop-blur group-hover:bg-white/20 transition",
            isLiked && "text-red-500"
          )}
        >
          <Heart className={cn("h-6 w-6 text-white", isLiked && "fill-current text-red-500")} />
        </div>
        <span className="text-white text-xs font-semibold">{fmt(video.likes_count)}</span>
      </button>
      <button onClick={onComment} className="flex flex-col items-center gap-1 group">
        <div className="p-3 rounded-full bg-white/10 backdrop-blur group-hover:bg-white/20 transition">
          <MessageCircle className="h-6 w-6 text-white" />
        </div>
        <span className="text-white text-xs font-semibold">{fmt(video.comments_count)}</span>
      </button>
      <button onClick={() => onSave(video.id)} className="flex flex-col items-center gap-1 group">
        <div
          className={cn(
            "p-3 rounded-full bg-white/10 backdrop-blur group-hover:bg-white/20 transition",
            isSaved && "text-yellow-400"
          )}
        >
          <Bookmark className={cn("h-6 w-6 text-white", isSaved && "fill-current text-yellow-400")} />
        </div>
        <span className="text-white text-xs font-semibold">{fmt(video.bookmarks_count || 0)}</span>
      </button>
      <button onClick={() => onShare(video)} className="flex flex-col items-center gap-1 group">
        <div className="p-3 rounded-full bg-white/10 backdrop-blur group-hover:bg-white/20 transition">
          <Share2 className="h-6 w-6 text-white" />
        </div>
        <span className="text-white text-xs font-semibold">{fmt(video.shares_count || 0)}</span>
      </button>
      <button onClick={onUpload} className="flex flex-col items-center gap-1 group">
        <div className="p-3 rounded-full bg-primary group-hover:bg-primary/90 transition shadow-lg">
          <Plus className="h-6 w-6 text-primary-foreground" />
        </div>
      </button>
    </div>
  );
};

// ---- Sidebar ----
const Sidebar = ({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  liveCounts,
}: {
  activeTab: VideoTab;
  onTabChange: (t: VideoTab) => void;
  searchQuery: string;
  onSearchChange: (s: string) => void;
  liveCounts: number;
}) => {
  return (
    <aside className="w-60 shrink-0 bg-background/40 backdrop-blur-xl border-r border-white/10 flex flex-col">
      <div className="p-4 border-b border-white/10 flex items-center gap-2">
        <img src="/soma-logo-new.png" alt="SOMA" className="h-10 w-10 rounded-full" />
        <div className="text-white">
          <div className="text-sm font-bold leading-none">SOMA</div>
          <div className="text-[10px] text-white/60 tracking-widest">KONNECT</div>
        </div>
      </div>
      <div className="p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search videos..."
            className="pl-9 bg-white/10 border-white/10 text-white placeholder:text-white/50 h-9"
          />
        </div>
      </div>
      <ScrollArea className="flex-1 px-2">
        <div className="space-y-1">
          {SIDEBAR_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onTabChange(t.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition",
                  active
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "text-white/80 hover:bg-white/10"
                )}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
          <div className="h-px bg-white/10 my-2" />
          {MORE_CATS.map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.label}
                onClick={() => onTabChange("more")}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/80 hover:bg-white/10"
              >
                <Icon className="h-4 w-4" />
                {c.label}
              </button>
            );
          })}
        </div>
      </ScrollArea>
      <div className="p-3 border-t border-white/10">
        <button
          onClick={() => onTabChange("live")}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold",
            activeTab === "live"
              ? "bg-red-500 text-white"
              : "bg-red-500/20 text-red-400 hover:bg-red-500/30"
          )}
        >
          <Radio className="h-4 w-4" />
          LIVE
          {liveCounts > 0 && (
            <Badge className="ml-auto bg-white text-red-500">{liveCounts}</Badge>
          )}
        </button>
      </div>
    </aside>
  );
};

// ---- Landscape layout ----
const LandscapeLayout = ({
  video,
  videos,
  currentUser,
  isLiked,
  isSaved,
  isFollowing,
  isMuted,
  setIsMuted,
  onLike,
  onSave,
  onShare,
  onFollow,
  onUpload,
  onSelectVideo,
  onCommentAdded,
}: any) => {
  const navigate = useNavigate();
  const shareUrl = `${window.location.origin}/videos?v=${video.id}`;
  const related = videos.filter((v: any) => v.id !== video.id).slice(0, 8);

  return (
    <div className="flex-1 overflow-y-auto bg-background">
      <div className="max-w-[1600px] mx-auto p-6 grid grid-cols-[1fr_360px] gap-6">
        <div className="min-w-0 space-y-4">
          {/* Creator header */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => video.uploader && navigate(`/profile/${video.uploader.id}`)}
              className="flex items-center gap-3"
            >
              <Avatar className="h-10 w-10">
                <AvatarImage src={video.uploader?.avatar_url || ""} />
                <AvatarFallback>{video.uploader?.first_name?.[0] || "U"}</AvatarFallback>
              </Avatar>
              <div className="text-left">
                <div className="font-semibold text-sm flex items-center gap-1">
                  {video.uploader?.first_name} {video.uploader?.last_name}
                  {video.uploader?.is_verified && <VerifiedBadge isVerified className="h-4 w-4" />}
                </div>
                <div className="text-xs text-muted-foreground">@{video.uploader?.first_name?.toLowerCase()}</div>
              </div>
            </button>
            {video.user_id !== currentUser?.id && video.user_id && (
              <Button
                size="sm"
                variant={isFollowing ? "secondary" : "default"}
                onClick={() => onFollow(video.user_id)}
              >
                {isFollowing ? "Following" : "Follow"}
              </Button>
            )}
          </div>

          {/* 16:9 player */}
          <div className="rounded-2xl overflow-hidden shadow-xl">
            <Player
              key={video.id}
              video={video}
              isMuted={isMuted}
              setIsMuted={setIsMuted}
              className="aspect-video w-full"
              controls
            />
          </div>

          {/* Title + meta */}
          <div>
            <h1 className="text-xl font-bold">{video.title}</h1>
            <div className="text-xs text-muted-foreground mt-1">
              {fmt(video.views_count)} views ·{" "}
              {formatDistanceToNow(new Date(video.created_at), { addSuffix: true })}
            </div>
            {video.description && (
              <p className="text-sm mt-3 whitespace-pre-wrap">{video.description}</p>
            )}
          </div>

          {/* Action row */}
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onLike(video.id)}
              className={cn(isLiked && "text-red-500")}
            >
              <Heart className={cn("h-4 w-4 mr-2", isLiked && "fill-current")} />
              {fmt(video.likes_count)}
            </Button>
            <Button variant="secondary" size="sm">
              <MessageCircle className="h-4 w-4 mr-2" />
              {fmt(video.comments_count)}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onSave(video.id)}
              className={cn(isSaved && "text-yellow-500")}
            >
              <Bookmark className={cn("h-4 w-4 mr-2", isSaved && "fill-current")} />
              {fmt(video.bookmarks_count || 0)}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onShare(video)}>
              <Share2 className="h-4 w-4 mr-2" />
              {fmt(video.shares_count || 0)}
            </Button>
            <Button size="sm" onClick={onUpload}>
              <Plus className="h-4 w-4 mr-2" />
              Upload
            </Button>
          </div>

          {/* Share section */}
          <div className="rounded-xl border border-border p-4 bg-card">
            <h3 className="text-sm font-semibold mb-3">Share this video</h3>
            <div className="flex items-center gap-3 mb-3">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(video.title + " " + shareUrl)}`}
                target="_blank"
                rel="noreferrer"
                className="bg-green-500 hover:bg-green-600 text-white p-2.5 rounded-full"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noreferrer"
                className="bg-blue-600 hover:bg-blue-700 text-white p-2.5 rounded-full"
              >
                <Share2 className="h-4 w-4" />
              </a>
              <a
                href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(video.title)}`}
                target="_blank"
                rel="noreferrer"
                className="bg-black hover:bg-gray-800 text-white p-2.5 rounded-full"
              >
                <Share2 className="h-4 w-4" />
              </a>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl);
                  toast.success("Link copied!");
                }}
              >
                <Copy className="h-4 w-4 mr-1" />
                Copy link
              </Button>
            </div>
            <div className="bg-muted text-xs px-3 py-2 rounded-lg truncate">{shareUrl}</div>
          </div>

          {/* Comments */}
          <div className="rounded-xl border border-border bg-card h-[500px]">
            <CommentsPanel
              videoId={video.id}
              currentUser={currentUser}
              onCommentAdded={onCommentAdded}
            />
          </div>
        </div>

        {/* Right rail: related videos */}
        <aside className="space-y-3">
          <h3 className="text-sm font-semibold">Creator videos</h3>
          {related.map((v: any) => (
            <button
              key={v.id}
              onClick={() => onSelectVideo(v)}
              className="w-full flex gap-2 group text-left"
            >
              <div className="w-40 aspect-video bg-muted rounded-lg overflow-hidden flex-shrink-0 relative">
                {v.thumbnail_url ? (
                  <img src={v.thumbnail_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">
                    No thumb
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold line-clamp-2 group-hover:text-primary">
                  {v.title}
                </div>
                <div className="text-[10px] text-muted-foreground mt-1">
                  {v.uploader?.first_name} {v.uploader?.last_name}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {fmt(v.views_count)} views
                </div>
              </div>
            </button>
          ))}
        </aside>
      </div>
    </div>
  );
};

// ---- Portrait layout ----
const PortraitLayout = ({
  video,
  currentUser,
  isLiked,
  isSaved,
  isFollowing,
  isMuted,
  setIsMuted,
  onLike,
  onSave,
  onShare,
  onFollow,
  onUpload,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  onCommentAdded,
}: any) => {
  const navigate = useNavigate();
  return (
    <div className="flex-1 flex bg-black min-h-0">
      {/* Center: video stage */}
      <div className="flex-1 relative flex items-center justify-center min-w-0">
        <div className="relative h-[calc(100vh-80px)] aspect-[9/16] max-h-[900px] rounded-2xl overflow-hidden shadow-2xl">
          <Player
            key={video.id}
            video={video}
            isMuted={isMuted}
            setIsMuted={setIsMuted}
            className="w-full h-full"
          />
          {/* Bottom info overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent text-white">
            <button
              onClick={() => video.uploader && navigate(`/profile/${video.uploader.id}`)}
              className="font-bold text-sm flex items-center gap-1"
            >
              @{video.uploader?.first_name}
              {video.uploader?.is_verified && <VerifiedBadge isVerified className="h-4 w-4" />}
            </button>
            <div className="text-sm font-semibold mt-1 line-clamp-1">{video.title}</div>
            {video.description && (
              <div className="text-xs text-white/80 mt-1 line-clamp-2">{video.description}</div>
            )}
          </div>
        </div>

        {/* Prev / Next vertical nav */}
        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-3">
          <button
            disabled={!hasPrev}
            onClick={onPrev}
            className="bg-white/10 hover:bg-white/20 disabled:opacity-30 backdrop-blur p-2 rounded-full"
          >
            <ChevronUp className="h-5 w-5 text-white" />
          </button>
          <button
            disabled={!hasNext}
            onClick={onNext}
            className="bg-white/10 hover:bg-white/20 disabled:opacity-30 backdrop-blur p-2 rounded-full"
          >
            <ChevronDown className="h-5 w-5 text-white" />
          </button>
        </div>
      </div>

      {/* Right action bar */}
      <div className="w-20 flex items-center justify-center px-2">
        <VerticalActions
          video={video}
          isLiked={isLiked}
          isSaved={isSaved}
          isFollowing={isFollowing}
          currentUser={currentUser}
          onLike={onLike}
          onSave={onSave}
          onShare={onShare}
          onFollow={onFollow}
          onUpload={onUpload}
          onComment={() => {}}
        />
      </div>

      {/* Far right comments */}
      <div className="w-[360px] shrink-0 bg-background border-l border-border">
        <CommentsPanel
          videoId={video.id}
          currentUser={currentUser}
          onCommentAdded={onCommentAdded}
        />
      </div>
    </div>
  );
};

// ---- Main ----
const VideoDesktopLayout = (props: DesktopProps) => {
  const {
    videos,
    currentUser,
    likedVideos,
    savedVideos,
    followingUsers,
    onLike,
    onSave,
    onShare,
    onFollow,
    onUpload,
    activeTab,
    onTabChange,
    searchQuery,
    onSearchChange,
    liveCounts,
  } = props;

  const [index, setIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const current = videos[index];

  useEffect(() => {
    setIndex(0);
  }, [activeTab]);

  const orientation = useOrientation(current?.video_url || "", current?.thumbnail_url);

  // Track view
  useEffect(() => {
    if (!current) return;
    supabase
      .from("video_views")
      .insert({ video_id: current.id, user_id: currentUser?.id || null })
      .then(() => {});
  }, [current?.id, currentUser?.id]);

  // Keyboard nav for portrait
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (orientation !== "portrait") return;
      if (e.key === "ArrowDown") setIndex((i) => Math.min(videos.length - 1, i + 1));
      else if (e.key === "ArrowUp") setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [orientation, videos.length]);

  if (!current) {
    return (
      <div className="flex-1 flex bg-black">
        <Sidebar
          activeTab={activeTab}
          onTabChange={onTabChange}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          liveCounts={liveCounts}
        />
        <div className="flex-1 flex items-center justify-center text-white">
          <div className="text-center">
            <p className="mb-4">No videos found</p>
            <Button onClick={onUpload}>Upload a video</Button>
          </div>
        </div>
      </div>
    );
  }

  const sharedActionProps = {
    video: current,
    currentUser,
    isLiked: likedVideos.has(current.id),
    isSaved: savedVideos.has(current.id),
    isFollowing: current.user_id ? followingUsers.has(current.user_id) : false,
    isMuted,
    setIsMuted,
    onLike,
    onSave,
    onShare,
    onFollow,
    onUpload,
    onCommentAdded: () => {},
  };

  return (
    <div className="flex h-[calc(100vh-56px)] bg-black overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onTabChange={onTabChange}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        liveCounts={liveCounts}
      />
      {orientation === "portrait" ? (
        <PortraitLayout
          {...sharedActionProps}
          onPrev={() => setIndex((i) => Math.max(0, i - 1))}
          onNext={() => setIndex((i) => Math.min(videos.length - 1, i + 1))}
          hasPrev={index > 0}
          hasNext={index < videos.length - 1}
        />
      ) : (
        <LandscapeLayout
          {...sharedActionProps}
          videos={videos}
          onSelectVideo={(v: any) => {
            const i = videos.findIndex((x) => x.id === v.id);
            if (i >= 0) setIndex(i);
          }}
        />
      )}
    </div>
  );
};

export default VideoDesktopLayout;
