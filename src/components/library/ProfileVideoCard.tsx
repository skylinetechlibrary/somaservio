import { BarChart3, Bookmark, CheckCircle2, Copy, Download, Eye, MessageCircle, MoreVertical, Pencil, Play, Share2, ThumbsDown, ThumbsUp, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import OptimizedImage from "@/components/OptimizedImage";
import { getOptimizedImageUrl } from "@/lib/image-utils";
import { cn } from "@/lib/utils";

interface ProfileVideoCardProps {
  video: {
    id: string;
    user_id?: string | null;
    title: string;
    thumbnail_url?: string | null;
    video_url: string;
    views_count?: number | null;
    likes_count?: number | null;
    comments_count?: number | null;
    dislikes_count?: number | null;
    allow_downloads?: boolean | null;
    created_at?: string | null;
    duration_seconds?: number | null;
    height?: number | null;
  };
  creator?: {
    first_name?: string | null;
    last_name?: string | null;
    avatar_url?: string | null;
    is_verified?: boolean | null;
  } | null;
  /** Owner view: no creator row; stats live in the menu, analytics beside views. */
  isOwner?: boolean;
  hideCreator?: boolean;
  onPlay: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onSave?: () => void;
  isSaved?: boolean;
  savePending?: boolean;
  onShare?: () => void;
}

const formatUploadDate = (iso?: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : formatDistanceToNow(date, { addSuffix: true });
};

const compact = (n?: number | null) => {
  const v = n || 0;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
  return String(v);
};

const ProfileVideoCard = ({ video, creator, isOwner = false, hideCreator = false, onPlay, onEdit, onDelete, onSave, isSaved = false, savePending = false, onShare }: ProfileVideoCardProps) => {
  const creatorName = [creator?.first_name, creator?.last_name].filter(Boolean).join(" ") || "SOMA member";
  const duration = video.duration_seconds;
  const seconds = duration && Number.isFinite(duration) && duration > 0 ? Math.floor(duration) : null;
  const durationLabel = seconds === null ? null : seconds >= 3600
    ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
    : `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const uploaded = formatUploadDate(video.created_at);
  const canDownload = isOwner && !!video.allow_downloads;
  const copyVideoLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://somakonnect.com/videos?v=${encodeURIComponent(video.id)}${video.user_id ? `&u=${encodeURIComponent(video.user_id)}` : ""}`);
      toast.success("Video link copied");
    } catch { toast.error("Unable to copy video link"); }
  };

  const ownerMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-primary" aria-label={`Options for ${video.title}`}>
          <MoreVertical className="!h-4 !w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem disabled className="flex items-center justify-between gap-2 opacity-100">
          <span className="inline-flex items-center"><ThumbsUp className="mr-2 h-4 w-4" />Likes</span>
          <span className="font-semibold">{compact(video.likes_count)}</span>
        </DropdownMenuItem>
        <DropdownMenuItem disabled className="flex items-center justify-between gap-2 opacity-100">
          <span className="inline-flex items-center"><ThumbsDown className="mr-2 h-4 w-4" />Dislikes</span>
          <span className="font-semibold">{compact(video.dislikes_count)}</span>
        </DropdownMenuItem>
        <DropdownMenuItem disabled className="flex items-center justify-between gap-2 opacity-100">
          <span className="inline-flex items-center"><MessageCircle className="mr-2 h-4 w-4" />Comments</span>
          <span className="font-semibold">{compact(video.comments_count)}</span>
        </DropdownMenuItem>
        {canDownload && (
          <DropdownMenuItem asChild>
            <a href={video.video_url} download target="_blank" rel="noopener noreferrer"><Download className="mr-2 h-4 w-4" />Download</a>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onPlay}><Play className="mr-2 h-4 w-4" />Play</DropdownMenuItem>
        {onSave && <DropdownMenuItem disabled={savePending} onSelect={onSave}><Bookmark className="mr-2 h-4 w-4" />{isSaved ? "Remove from saved" : "Save video"}</DropdownMenuItem>}
        {onEdit && <DropdownMenuItem onSelect={onEdit}><Pencil className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>}
        <DropdownMenuItem asChild><Link to="/studio/analytics"><BarChart3 className="mr-2 h-4 w-4" />Analytics</Link></DropdownMenuItem>
        {onDelete && <DropdownMenuItem onSelect={onDelete} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <article className="min-w-0 w-full overflow-hidden rounded-xl bg-card text-card-foreground shadow-[var(--shadow-elegant)]">
      <div className="relative">
        <Button variant="ghost" onClick={onPlay} aria-label={`Play ${video.title}`} className="group relative block h-auto w-full aspect-video overflow-hidden rounded-xl p-0 hover:bg-muted">
          {video.thumbnail_url ? (
            <OptimizedImage src={getOptimizedImageUrl(video.thumbnail_url, { width: 640 })} alt={video.title} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 bg-muted" />
          )}
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-primary-foreground/90 bg-foreground/60 text-primary-foreground transition-transform motion-safe:group-hover:scale-105 sm:h-16 sm:w-16">
              <Play className="!h-7 !w-7 fill-current ml-1" />
            </span>
          </span>
          <span className="absolute bottom-2 left-2 rounded border border-primary-foreground/90 bg-foreground/60 px-1 text-[11px] font-bold leading-4 text-primary-foreground">HD</span>
          {durationLabel && <span className="absolute bottom-2 right-2 rounded-md bg-foreground/85 px-1.5 py-0.5 text-xs font-semibold text-primary-foreground">{durationLabel}</span>}
        </Button>
        {!isOwner && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="absolute right-2 top-2 h-8 w-8 rounded-full bg-foreground/60 text-primary-foreground hover:bg-foreground/80 hover:text-primary-foreground" aria-label={`Options for ${video.title}`}><MoreVertical className="!h-4 !w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onPlay}><Play className="mr-2 h-4 w-4" />Play</DropdownMenuItem>
              {onShare && <>
                <DropdownMenuItem onSelect={onShare}><Share2 className="mr-2 h-4 w-4" />Share video</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void copyVideoLink()}><Copy className="mr-2 h-4 w-4" />Copy video link</DropdownMenuItem>
                {video.user_id && <DropdownMenuItem asChild><Link to={`/profile/${video.user_id}`}><UserRound className="mr-2 h-4 w-4" />View creator profile</Link></DropdownMenuItem>}
                <DropdownMenuItem onSelect={onPlay}><MessageCircle className="mr-2 h-4 w-4" />View comments</DropdownMenuItem>
                <DropdownMenuSeparator />
              </>}
              {onSave && <DropdownMenuItem disabled={savePending} onSelect={onSave}><Bookmark className="mr-2 h-4 w-4" />{isSaved ? "Remove from saved" : "Save video"}</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {isOwner ? (
        <div className="p-3">
          <div className="flex items-start gap-1">
            <Button variant="ghost" onClick={onPlay} title={video.title} className="block min-w-0 flex-1 h-auto whitespace-normal p-0 text-left text-[15px] font-semibold leading-5 hover:bg-transparent hover:text-primary">
              <span className="line-clamp-2 break-words [overflow-wrap:anywhere]">{video.title}</span>
            </Button>
            {ownerMenu}
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="min-w-0 truncate">{compact(video.views_count)} views{uploaded && <> • {uploaded}</>}</span>
            <Button asChild variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground hover:bg-muted hover:text-primary" aria-label="Open analytics in Studio">
              <Link to="/studio/analytics"><BarChart3 className="!h-4 !w-4" /></Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-3 p-3">
          {!hideCreator && (creator?.avatar_url ? (
            <OptimizedImage src={getOptimizedImageUrl(creator.avatar_url, { width: 96 })} alt={creatorName} className="h-10 w-10 shrink-0 rounded-full object-cover sm:h-11 sm:w-11" fallback={<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">{creatorName[0]}</span>} />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold sm:h-11 sm:w-11">{creatorName[0]}</span>
          ))}
          <div className="min-w-0 flex-1">
            <Button variant="ghost" onClick={onPlay} title={video.title} className="block w-full h-auto whitespace-normal p-0 text-left text-[15px] font-semibold leading-5 hover:bg-transparent hover:text-primary">
              <span className="line-clamp-2 break-words [overflow-wrap:anywhere]">{video.title}</span>
            </Button>
            {!hideCreator && <div className="mt-1 flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
              <span className="truncate" title={creatorName}>{creatorName}</span>
              {creator?.is_verified && <CheckCircle2 aria-label="Verified creator" className="h-4 w-4 shrink-0 text-primary" />}
            </div>}
            <div className="text-xs text-muted-foreground">
              {compact(video.views_count)} views{uploaded && <> • {uploaded}</>}
            </div>
          </div>
        </div>
      )}
    </article>
  );
};

export default ProfileVideoCard;
