import { useRef } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { detectPlatform } from "@/components/videos/VideoDesktopLayout";
import { Heart, Bookmark, Forward as Share2, Eye, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import VerifiedBadge from "@/components/VerifiedBadge";
import { cn } from "@/lib/utils";
import { useWatchTracker } from "@/hooks/useWatchTracker";

interface Props {
  video: any | null;
  onClose: () => void;
  liked: boolean;
  saved: boolean;
  onLike: (id: string) => void;
  onSave: (id: string) => void;
  onShare: (video: any) => void;
}

const buildEmbed = (url: string): string => {
  const p = detectPlatform(url);
  switch (p) {
    case "youtube": {
      let id: string | null | undefined = null;
      if (url.includes("youtu.be")) id = url.split("/").pop()?.split("?")[0];
      else if (url.includes("/shorts/")) id = url.match(/\/shorts\/([a-zA-Z0-9_-]+)/)?.[1];
      else if (url.includes("/embed/")) id = url.match(/\/embed\/([^?/]+)/)?.[1];
      else {
        try { id = new URL(url).searchParams.get("v"); }
        catch { id = url.match(/[?&]v=([a-zA-Z0-9_-]+)/)?.[1]; }
      }
      return `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
    }
    case "vimeo": {
      const id = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1];
      return `https://player.vimeo.com/video/${id}?autoplay=1`;
    }
    case "drive": {
      const id = url.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1];
      return `https://drive.google.com/file/d/${id}/preview`;
    }
    default:
      return url;
  }
};

const EducVideoPlayerDialog = ({ video, onClose, liked, saved, onLike, onSave, onShare }: Props) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useWatchTracker({
    enabled: !!video,
    contentType: "video",
    contentId: video?.id,
    ownerId: video?.user_id ?? video?.uploader?.id ?? null,
    getCurrentSeconds: () => videoRef.current?.currentTime ?? 0,
    duration: videoRef.current?.duration || video?.duration_seconds || undefined,
  });
  if (!video) return null;
  const platform = detectPlatform(video.video_url);
  const isDirect = platform === "direct";

  return (
    <Dialog open={!!video} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl p-0 bg-black border-white/10 overflow-hidden">
        <button
          onClick={onClose}
          className="absolute right-2 top-2 z-50 h-8 w-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="w-full bg-black aspect-video">
          {isDirect ? (
            <video
              ref={videoRef}
              src={video.video_url}
              controls
              autoPlay
              playsInline
              className="w-full h-full object-contain"
            />
          ) : (
            <iframe
              src={buildEmbed(video.video_url)}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              title={video.title}
            />
          )}
        </div>

        <div className="p-3 space-y-2 bg-background text-foreground">
          <h3 className="font-semibold text-sm line-clamp-2">{video.title}</h3>

          <div className="flex flex-wrap gap-1">
            {video.class && <Badge variant="secondary" className="text-[10px]">{String(video.class).replace(/_/g, " ")}</Badge>}
            {video.subject && <Badge variant="outline" className="text-[10px]">{video.subject}</Badge>}
            {video.topic && <Badge variant="outline" className="text-[10px]">{video.topic}</Badge>}
          </div>

          <div className="flex items-center gap-2">
            <Avatar className="h-6 w-6">
              <AvatarImage src={video.uploader?.avatar_url || ""} />
              <AvatarFallback className="text-[9px]">{video.uploader?.first_name?.[0] || "U"}</AvatarFallback>
            </Avatar>
            <span className="text-xs text-muted-foreground truncate">
              {video.uploader?.first_name} {video.uploader?.last_name}
            </span>
            {video.uploader?.is_verified && <VerifiedBadge isVerified className="h-3 w-3" />}
          </div>

          {video.description && (
            <p className="text-xs text-muted-foreground line-clamp-3">{video.description}</p>
          )}

          <div className="flex items-center gap-4 pt-1">
            <button onClick={() => onLike(video.id)} className={cn("flex items-center gap-1 text-xs", liked ? "text-red-500" : "text-muted-foreground")}>
              <Heart className={cn("h-4 w-4", liked && "fill-current")} /> {video.likes_count || 0}
            </button>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Eye className="h-4 w-4" /> {video.views_count || 0}
            </span>
            <button onClick={() => onSave(video.id)} className={cn("flex items-center gap-1 text-xs", saved ? "text-yellow-500" : "text-muted-foreground")}>
              <Bookmark className={cn("h-4 w-4", saved && "fill-current")} /> {video.bookmarks_count || 0}
            </button>
            <button onClick={() => onShare(video)} className="flex items-center gap-1 text-xs text-muted-foreground">
              <Share2 className="h-4 w-4" /> {video.shares_count || 0}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EducVideoPlayerDialog;
