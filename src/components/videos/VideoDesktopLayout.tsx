import { useState, useEffect, useRef, useCallback, useMemo } from "react";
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
  ChevronLeft,
  ChevronRight,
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
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import VerifiedBadge from "@/components/VerifiedBadge";
import { toast } from "sonner";
import type { VideoTab } from "./VideoTabs";
import { useVideoSound } from "@/hooks/useVideoSound";
import { autoplayWithSoundFallback } from "@/lib/video-playback";
import { dedupeById } from "@/lib/stability";

const desktopViewedVideos = new Set<string>();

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
  loading?: boolean;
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

export const fmt = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${n || 0}`;
};

export const detectPlatform = (url: string) => {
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

export function useOrientation(url: string, thumbnail?: string | null) {
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("landscape");

  useEffect(() => {
    if (!url) return;
    const platform = detectPlatform(url);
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
export const CommentsPanel = ({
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
  const [replyTo, setReplyTo] = useState<any | null>(null);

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
    const all = (data || []).map((c) => ({ ...c, user: map.get(c.user_id) }));
    // Build parent/reply tree
    const parents = all.filter((c) => !c.parent_id);
    const replies = all.filter((c) => c.parent_id);
    const tree = parents.map((p) => ({
      ...p,
      replies: replies.filter((r) => r.parent_id === p.id),
    }));
    setComments(tree);
    setLoading(false);
  }, [videoId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  // Live updates
  useEffect(() => {
    if (!videoId) return;
    const channel = supabase
      .channel(`video-comments-${videoId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "video_comments", filter: `video_id=eq.${videoId}` },
        () => fetchComments()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [videoId, fetchComments]);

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
      parent_id: replyTo?.id || null,
    });
    if (error) {
      toast.error("Failed");
      return;
    }
    setText("");
    setReplyTo(null);
    onCommentAdded?.();
    fetchComments();
  };

  const renderComment = (c: any, isReply = false) => (
    <div key={c.id} className={cn("flex gap-2", isReply && "ml-8 mt-2")}>
      <Avatar className="h-8 w-8">
        <AvatarImage src={c.user?.avatar_url || ""} />
        <AvatarFallback>{c.user?.first_name?.[0] || "U"}</AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold">
            @{c.user?.first_name?.toLowerCase()}
          </span>
          <span className="text-[10px] text-white/40">
            {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
          </span>
        </div>
        <p className="text-xs mt-0.5 break-words text-white/90">{c.content}</p>
        <div className="flex items-center gap-3 mt-1 text-[10px] text-white/50">
          <button className="hover:text-white flex items-center gap-1">
            <Heart className="h-3 w-3" />
            {c.likes_count || 0}
          </button>
          {!isReply && (
            <button
              className="hover:text-white"
              onClick={() => setReplyTo(c)}
            >
              Reply
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-zinc-950 text-white">
      <ScrollArea className="flex-1 px-4 py-3">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white/60" />
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center text-xs text-white/50 py-8">
            No comments yet. Be the first!
          </div>
        ) : (
          <div className="space-y-4">
            {comments.map((c) => (
              <div key={c.id}>
                {renderComment(c)}
                {c.replies?.map((r: any) => renderComment(r, true))}
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
      {replyTo && (
        <div className="flex items-center justify-between bg-white/5 px-3 py-1.5 text-xs">
          <span className="text-white/60">
            Replying to @{replyTo.user?.first_name?.toLowerCase()}
          </span>
          <button onClick={() => setReplyTo(null)} className="text-primary">
            Cancel
          </button>
        </div>
      )}
      <div className="p-3 border-t border-white/10 flex items-center gap-2">
        <Input
          value={text}
          placeholder={
            currentUser
              ? replyTo
                ? "Write a reply..."
                : "Add a comment..."
              : "Login to comment"
          }
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          disabled={!currentUser}
          className="text-xs bg-white/5 border-white/10 text-white placeholder:text-white/40"
        />
        <Button size="icon" onClick={submit} disabled={!text.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

// ---- Creator Videos Panel ----
const CreatorVideosPanel = ({
  videos,
  currentVideoId,
  onSelect,
}: {
  videos: any[];
  currentVideoId: string;
  onSelect: (v: any) => void;
}) => {
  const list = videos.filter((v) => v.id !== currentVideoId);
  return (
    <ScrollArea className="h-full bg-zinc-950 [&_[data-radix-scroll-area-viewport]>div]:!block">
      <div className="p-3 space-y-3">
        {list.length === 0 && (
          <div className="text-xs text-white/50 text-center py-8">No related videos</div>
        )}
        {list.map((v) => (
          <button
            key={v.id}
            onClick={() => onSelect(v)}
            className="w-full flex gap-2 group text-left hover:bg-white/5 rounded-lg p-1 transition"
          >
            <div className="w-32 aspect-video bg-zinc-900 rounded-lg overflow-hidden flex-shrink-0 relative">
              {v.thumbnail_url ? (
                <img src={v.thumbnail_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white/30 text-[10px]">
                  No thumb
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold line-clamp-2 break-words [overflow-wrap:anywhere] text-white group-hover:text-primary" title={v.title}>
                {v.title}
              </div>
              <div className="text-[10px] text-white/50 mt-1">
                {v.uploader?.first_name} {v.uploader?.last_name}
              </div>
              <div className="text-[10px] text-white/40">
                {fmt(v.views_count)} views
              </div>
            </div>
          </button>
        ))}
      </div>
    </ScrollArea>
  );
};

// ---- Right Panel with Tabs ----
export const RightPanel = ({
  videoId,
  videos,
  currentUser,
  onSelectVideo,
  onCommentAdded,
  commentsCount,
}: {
  videoId: string;
  videos: any[];
  currentUser: any;
  onSelectVideo: (v: any) => void;
  onCommentAdded?: () => void;
  commentsCount: number;
}) => {
  const [tab, setTab] = useState<"comments" | "creator">("comments");
  return (
    <div data-scrollable className="flex flex-col h-full bg-zinc-950 border-l border-white/10">
      <div className="flex border-b border-white/10 shrink-0">
        <button
          onClick={() => setTab("comments")}
          className={cn(
            "flex-1 py-3 text-sm font-semibold transition",
            tab === "comments"
              ? "text-white border-b-2 border-primary"
              : "text-white/50 hover:text-white/80"
          )}
        >
          Comments ({fmt(commentsCount)})
        </button>
        <button
          onClick={() => setTab("creator")}
          className={cn(
            "flex-1 py-3 text-sm font-semibold transition",
            tab === "creator"
              ? "text-white border-b-2 border-primary"
              : "text-white/50 hover:text-white/80"
          )}
        >
          Creator videos
        </button>
      </div>
      <div className="flex-1 min-h-0">
        {tab === "comments" ? (
          <CommentsPanel
            videoId={videoId}
            currentUser={currentUser}
            onCommentAdded={onCommentAdded}
          />
        ) : (
          <CreatorVideosPanel
            videos={videos}
            currentVideoId={videoId}
            onSelect={onSelectVideo}
          />
        )}
      </div>
    </div>
  );
};

// ---- Player ----
export const Player = ({
  video,
  isMuted,
  setIsMuted,
  className,
  controls = false,
  showPoster = true,
}: {
  video: any;
  isMuted: boolean;
  setIsMuted: (b: boolean) => void;
  className?: string;
  controls?: boolean;
  showPoster?: boolean;
}) => {
  const platform = detectPlatform(video.video_url);
  const isEmbeddable = platform !== "direct";
  const videoRef = useRef<HTMLVideoElement>(null);
  const [actualMuted, setActualMuted] = useState(isMuted);
  const actualMutedRef = useRef(isMuted);
  const { rememberWatched } = useVideoSound();

  useEffect(() => {
    if (videoRef.current) {
      return autoplayWithSoundFallback(videoRef.current, isMuted, muted => {
        actualMutedRef.current = muted;
        setActualMuted(muted);
      }, () => {}, () => {});
    }
  }, [video.id, video.video_url, isMuted]);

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
          poster={showPoster ? video.thumbnail_url || undefined : undefined}
          className="w-full h-full object-contain"
          loop
          muted={actualMuted}
          playsInline
          autoPlay
          controls={controls}
          onPlaying={rememberWatched}
          onVolumeChange={event => {
            if (controls && event.currentTarget.muted !== actualMutedRef.current) {
              actualMutedRef.current = event.currentTarget.muted;
              setIsMuted(event.currentTarget.muted);
            }
          }}
        />
      )}

      {!isEmbeddable && !controls && (
        <button
          onClick={() => setIsMuted(!actualMuted)}
          className="absolute top-3 right-3 z-10 bg-black/60 rounded-full p-2 hover:bg-black/80"
        >
          {actualMuted ? (
            <VolumeX className="h-4 w-4 text-white" />
          ) : (
            <Volume2 className="h-4 w-4 text-white" />
          )}
        </button>
      )}
    </div>
  );
};

// ---- Vertical action bar (portrait) ----
export const VerticalActions = ({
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
}: any) => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <button onClick={() => video.uploader && navigate(`/profile/${video.uploader.id}`)}>
          <Avatar className="h-12 w-12 border-2 border-white shadow-lg">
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
            <Plus className="h-3 w-3 text-primary-foreground" />
          </button>
        )}
      </div>
      <button onClick={() => onLike(video.id)} className="flex flex-col items-center gap-1 group">
        <div
          className={cn(
            "p-3 rounded-full bg-white/10 backdrop-blur group-hover:bg-white/20 transition",
            isLiked && "bg-red-500/20"
          )}
        >
          <Heart className={cn("h-5 w-5 text-white", isLiked && "fill-red-500 text-red-500")} />
        </div>
        <span className="text-white text-[11px] font-semibold">{fmt(video.likes_count)}</span>
      </button>
      <div className="flex flex-col items-center gap-1">
        <div className="p-3 rounded-full bg-white/10 backdrop-blur">
          <MessageCircle className="h-5 w-5 text-white" />
        </div>
        <span className="text-white text-[11px] font-semibold">{fmt(video.comments_count)}</span>
      </div>
      <button onClick={() => onSave(video.id)} className="flex flex-col items-center gap-1 group">
        <div
          className={cn(
            "p-3 rounded-full bg-white/10 backdrop-blur group-hover:bg-white/20 transition",
            isSaved && "bg-yellow-400/20"
          )}
        >
          <Bookmark className={cn("h-5 w-5 text-white", isSaved && "fill-yellow-400 text-yellow-400")} />
        </div>
        <span className="text-white text-[11px] font-semibold">{fmt(video.bookmarks_count || 0)}</span>
      </button>
      <button onClick={() => onShare(video)} className="flex flex-col items-center gap-1 group">
        <div className="p-3 rounded-full bg-white/10 backdrop-blur group-hover:bg-white/20 transition">
          <Share2 className="h-5 w-5 text-white" />
        </div>
        <span className="text-white text-[11px] font-semibold">{fmt(video.shares_count || 0)}</span>
      </button>
      <button onClick={onUpload} className="flex flex-col items-center gap-1 group">
        <div className="p-3 rounded-full bg-primary group-hover:bg-primary/90 transition shadow-lg">
          <Plus className="h-5 w-5 text-primary-foreground" />
        </div>
      </button>
    </div>
  );
};

// ---- Sidebar ----
const Sidebar = ({
  collapsed,
  onToggleCollapsed,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  liveCounts,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  activeTab: VideoTab;
  onTabChange: (t: VideoTab) => void;
  searchQuery: string;
  onSearchChange: (s: string) => void;
  liveCounts: number;
}) => {
  return (
    <aside
      data-scrollable
      className={cn(
        "shrink-0 bg-zinc-950 border-r border-white/10 flex flex-col transition-all duration-300",
        collapsed ? "w-14" : "w-56"
      )}
    >
      <div className="p-2 flex items-center justify-end border-b border-white/10">
        <button
          onClick={onToggleCollapsed}
          className="p-2 rounded-lg text-white/70 hover:bg-white/10 hover:text-white transition"
          title={collapsed ? "Expand" : "Collapse"}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>
      {!collapsed && (
        <div className="p-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
            <Input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search videos..."
              className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-white/40 h-9"
            />
          </div>
        </div>
      )}
      <ScrollArea className="flex-1 px-2 py-2">
        <div className="space-y-1">
          {SIDEBAR_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onTabChange(t.id)}
                title={t.label}
                className={cn(
                  "w-full flex items-center gap-3 rounded-lg text-sm transition",
                  collapsed ? "justify-center p-2.5" : "px-3 py-2.5",
                  active
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "text-white/80 hover:bg-white/10"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{t.label}</span>}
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
                title={c.label}
                className={cn(
                  "w-full flex items-center gap-3 rounded-lg text-sm text-white/80 hover:bg-white/10",
                  collapsed ? "justify-center p-2.5" : "px-3 py-2.5"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{c.label}</span>}
              </button>
            );
          })}
        </div>
      </ScrollArea>
      <div className="p-2 border-t border-white/10">
        <button
          onClick={() => onTabChange("live")}
          title="LIVE"
          className={cn(
            "w-full flex items-center gap-2 rounded-lg text-sm font-bold bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30 transition",
            collapsed ? "justify-center p-2.5" : "px-3 py-2.5"
          )}
        >
          <Radio className="h-4 w-4 shrink-0 animate-pulse" />
          {!collapsed && (
            <>
              <span>LIVE</span>
              {liveCounts > 0 && (
                <Badge className="ml-auto bg-white text-red-600">{liveCounts}</Badge>
              )}
            </>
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
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  showPoster = true,
}: any) => {

  const navigate = useNavigate();
  const shareUrl = `${window.location.origin}/videos?v=${video.id}`;

  return (
    <div className="flex-1 flex bg-black min-h-0">
      <div className="flex-1 overflow-y-auto min-w-0">
        <div className="p-6 space-y-4 max-w-[1400px] mx-auto">
          {/* Top: creator + actions inline */}
          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => video.uploader && navigate(`/profile/${video.uploader.id}`)}
              className="flex items-center gap-2"
            >
              <Avatar className="h-10 w-10">
                <AvatarImage src={video.uploader?.avatar_url || ""} />
                <AvatarFallback>{video.uploader?.first_name?.[0] || "U"}</AvatarFallback>
              </Avatar>
              <div className="text-left">
                <div className="font-semibold text-sm flex items-center gap-1 text-white">
                  {video.uploader?.first_name} {video.uploader?.last_name}
                  {video.uploader?.is_verified && <VerifiedBadge isVerified className="h-4 w-4" />}
                </div>
                <div className="text-[11px] text-white/50">
                  @{video.uploader?.first_name?.toLowerCase()}
                </div>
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
            <div className="flex items-center gap-2 ml-auto flex-wrap">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onLike(video.id)}
                className={cn("text-white hover:bg-white/10", isLiked && "text-red-500")}
              >
                <Heart className={cn("h-4 w-4 mr-1.5", isLiked && "fill-current")} />
                {fmt(video.likes_count)}
              </Button>
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <MessageCircle className="h-4 w-4 mr-1.5" />
                {fmt(video.comments_count)}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onShare(video)}
                className="text-white hover:bg-white/10"
              >
                <Share2 className="h-4 w-4 mr-1.5" />
                {fmt(video.shares_count || 0)}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSave(video.id)}
                className={cn("text-white hover:bg-white/10", isSaved && "text-yellow-400")}
              >
                <Bookmark className={cn("h-4 w-4 mr-1.5", isSaved && "fill-current")} />
                {fmt(video.bookmarks_count || 0)}
              </Button>
              <Button size="sm" onClick={onUpload}>
                <Plus className="h-4 w-4 mr-1.5" />
                Upload
              </Button>
            </div>
          </div>

          {/* 16:9 player with overlay prev/next */}
          <div className="relative rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/5 group">
            <Player
              key={video.id}
              video={video}
              isMuted={isMuted}
              setIsMuted={setIsMuted}
              className="aspect-video w-full"
              controls
              showPoster={showPoster}
            />

            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                disabled={!hasPrev}
                onClick={onPrev}
                title="Previous"
                className="bg-white/10 hover:bg-white/25 disabled:opacity-20 backdrop-blur-md p-2.5 rounded-full transition"
              >
                <ChevronUp className="h-5 w-5 text-white" />
              </button>
              <button
                disabled={!hasNext}
                onClick={onNext}
                title="Next"
                className="bg-white/10 hover:bg-white/25 disabled:opacity-20 backdrop-blur-md p-2.5 rounded-full transition"
              >
                <ChevronDown className="h-5 w-5 text-white" />
              </button>
            </div>
          </div>

          {/* Title + meta */}
          <div className="text-white">
            <h1 className="text-xl font-bold">{video.title}</h1>
            <div className="text-xs text-white/50 mt-1">
              {fmt(video.views_count)} views ·{" "}
              {formatDistanceToNow(new Date(video.created_at), { addSuffix: true })}
            </div>
            {video.description && (
              <p className="text-sm mt-3 whitespace-pre-wrap text-white/80">{video.description}</p>
            )}
          </div>
        </div>
      </div>

      {/* Right rail: tabbed comments + creator videos */}
      <aside className="w-[360px] shrink-0 hidden lg:block">
        <RightPanel
          videoId={video.id}
          videos={videos}
          currentUser={currentUser}
          onSelectVideo={onSelectVideo}
          onCommentAdded={onCommentAdded}
          commentsCount={video.comments_count || 0}
        />
      </aside>
    </div>
  );
};

// ---- Portrait layout ----
const PortraitLayout = ({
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
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  onSelectVideo,
  onCommentAdded,
  showPoster = true,
}: any) => {
  const navigate = useNavigate();
  return (
    <div className="flex-1 flex bg-black min-h-0">
      {/* Center: video stage */}
      <div className="flex-1 relative flex items-center justify-center min-w-0 p-4">
        <div className="relative h-full max-h-[calc(100vh-100px)] aspect-[9/16] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/10">
          <Player
            key={video.id}
            video={video}
            isMuted={isMuted}
            setIsMuted={setIsMuted}
            className="w-full h-full"
            controls
            showPoster={showPoster}
          />
          {/* Bottom info overlay (raised above the native player controls) */}
          <div className="absolute bottom-12 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent text-white pointer-events-none">

            <button
              onClick={() => video.uploader && navigate(`/profile/${video.uploader.id}`)}
              className="font-bold text-sm flex items-center gap-1 pointer-events-auto"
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
      </div>

      {/* Right action bar: actions then prev/next */}
        <div className="flex flex-col items-center justify-center gap-3 px-1 shrink-0">
          <button
            disabled={!hasPrev}
            onClick={onPrev}
            title="Previous"
            className="bg-white/10 hover:bg-white/20 disabled:opacity-30 backdrop-blur p-2.5 rounded-full transition"
          >
            <ChevronUp className="h-5 w-5 text-white" />
          </button>
          <button
            disabled={!hasNext}
            onClick={onNext}
            title="Next"
            className="bg-white/10 hover:bg-white/20 disabled:opacity-30 backdrop-blur p-2.5 rounded-full transition"
          >
            <ChevronDown className="h-5 w-5 text-white" />
          </button>
        </div>

      <div className="w-20 flex flex-col items-center justify-center gap-6 px-2 shrink-0">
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
        />
      </div>

      {/* Right tabbed panel */}
      <div className="w-[360px] shrink-0 hidden lg:block">
        <RightPanel
          videoId={video.id}
          videos={videos}
          currentUser={currentUser}
          onSelectVideo={onSelectVideo}
          onCommentAdded={onCommentAdded}
          commentsCount={video.comments_count || 0}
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
    loading = false,
  } = props;

  const [index, setIndex] = useState(0);
  const { isMuted, setIsMuted } = useVideoSound();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const stableVideos = useMemo(() => dedupeById(videos), [videos]);
  const current = stableVideos[index];
  const stageRef = useRef<HTMLDivElement>(null);
  const wheelLockRef = useRef(0);

  useEffect(() => {
    setIndex((currentIndex) => (currentIndex >= stableVideos.length ? 0 : currentIndex));
  }, [activeTab, stableVideos.length]);

  const orientation = useOrientation(current?.video_url || "", current?.thumbnail_url);

  // Track view
  useEffect(() => {
    if (!current || desktopViewedVideos.has(current.id)) return;
    desktopViewedVideos.add(current.id);
    supabase
      .from("video_views")
      .insert({ video_id: current.id, user_id: currentUser?.id || null })
      .then(() => {});
  }, [current?.id, currentUser?.id]);

  const step = useCallback(
    (dir: 1 | -1) => {
      setIndex((i) => Math.min(stableVideos.length - 1, Math.max(0, i + dir)));
    },
    [stableVideos.length],
  );

  // Keyboard nav: arrows + Page Up / Page Down
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA)$/.test(el.tagName)) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        step(1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        step(-1);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [step]);

  // Mouse-wheel navigation over the video stage (throttled, one video per gesture)
  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const onWheel = (e: WheelEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("[data-scrollable]")) return;
      e.preventDefault();
      if (Math.abs(e.deltaY) < 8) return;
      const now = Date.now();
      if (now - wheelLockRef.current < 500) return;
      wheelLockRef.current = now;
      step(e.deltaY > 0 ? 1 : -1);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [step]);

  if (loading) {
    return (
      <div className="flex h-[calc(100dvh-56px)] bg-black overflow-hidden">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
          activeTab={activeTab}
          onTabChange={onTabChange}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          liveCounts={liveCounts}
        />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-white/70" />
        </div>
      </div>
    );
  }


  if (!current) {
    return (
      <div className="flex-1 flex bg-black">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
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
    onSelectVideo: (v: any) => {
      const i = stableVideos.findIndex((x) => x.id === v.id);
      if (i >= 0) setIndex(i);
    },
    onPrev: () => setIndex((i) => Math.max(0, i - 1)),
    onNext: () => setIndex((i) => Math.min(stableVideos.length - 1, i + 1)),
    hasPrev: index > 0,
    hasNext: index < stableVideos.length - 1,
    videos: stableVideos,
    // For You feed shows the video itself, never a thumbnail placeholder.
    showPoster: activeTab !== "fy",
  };

  return (
    <div ref={stageRef} className="flex h-[calc(100dvh-56px)] bg-black overflow-hidden">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
        activeTab={activeTab}
        onTabChange={onTabChange}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        liveCounts={liveCounts}
      />
      {orientation === "portrait" ? (
        <PortraitLayout {...sharedActionProps} />
      ) : (

        <LandscapeLayout {...sharedActionProps} />
      )}
    </div>
  );
};

export default VideoDesktopLayout;
