import { Bookmark, CheckCircle2, Eye, MoreVertical, Play, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import OptimizedImage from "@/components/OptimizedImage";
import { getOptimizedImageUrl } from "@/lib/image-utils";
import { cn } from "@/lib/utils";

interface ProfileVideoCardProps {
  video: {
    id: string;
    title: string;
    thumbnail_url?: string | null;
    video_url: string;
    views_count?: number | null;
    likes_count?: number | null;
    created_at?: string | null;
    duration_seconds?: number | null;
  };
  creator?: {
    first_name?: string | null;
    last_name?: string | null;
    avatar_url?: string | null;
    is_verified?: boolean | null;
  } | null;
  onPlay: () => void;
  onDelete?: () => void;
  onSave?: () => void;
  isSaved?: boolean;
  savePending?: boolean;
}

const formatUploadDate = (iso?: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : formatDistanceToNow(date, { addSuffix: true });
};

const ProfileVideoCard = ({ video, creator, onPlay, onDelete, onSave, isSaved = false, savePending = false }: ProfileVideoCardProps) => {
  const creatorName = [creator?.first_name, creator?.last_name].filter(Boolean).join(" ") || "SOMA member";
  const duration = video.duration_seconds;
  const seconds = duration && Number.isFinite(duration) && duration > 0 ? Math.floor(duration) : null;
  const durationLabel = seconds === null ? null : seconds >= 3600
    ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const uploaded = formatUploadDate(video.created_at);

  return (
    <article className="min-w-0 w-full overflow-hidden rounded-xl bg-card text-card-foreground shadow-[var(--shadow-elegant)]">
      <Button variant="ghost" onClick={onPlay} aria-label={`Play ${video.title}`} className="group relative block h-auto w-full aspect-video overflow-hidden rounded-xl p-0 hover:bg-muted">
        {video.thumbnail_url ? (
          <OptimizedImage src={getOptimizedImageUrl(video.thumbnail_url, { width: 640 })} alt={video.title} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-muted" />
        )}
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-primary-foreground/80 bg-foreground/70 text-primary-foreground transition-transform motion-safe:group-hover:scale-105 sm:h-16 sm:w-16">
            <Play className="!h-7 !w-7 fill-current ml-1" />
          </span>
        </span>
        {durationLabel && <span className="absolute bottom-2 right-2 rounded-md bg-foreground/90 px-1.5 py-0.5 text-xs font-semibold text-primary-foreground">{durationLabel}</span>}
      </Button>
      <div className="p-3 sm:p-4">
        <div className="flex items-start gap-2 mb-3">
          <Button variant="ghost" onClick={onPlay} title={video.title} className="block min-w-0 flex-1 h-auto whitespace-normal p-0 text-left text-base font-semibold leading-6 hover:bg-transparent hover:text-primary">
            <span className="line-clamp-2 break-words [overflow-wrap:anywhere]">{video.title}</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-foreground hover:bg-muted hover:text-primary" aria-label={`Options for ${video.title}`}><MoreVertical className="!h-5 !w-5" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onPlay}><Play className="mr-2 h-4 w-4" />Play</DropdownMenuItem>
              {onSave && <DropdownMenuItem disabled={savePending} onSelect={onSave}><Bookmark className="mr-2 h-4 w-4" />{isSaved ? "Remove from saved" : "Save video"}</DropdownMenuItem>}
              {onDelete && <DropdownMenuItem onSelect={onDelete} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex items-center gap-2.5 min-w-0">
          {creator?.avatar_url ? (
            <OptimizedImage src={getOptimizedImageUrl(creator.avatar_url, { width: 96 })} alt={creatorName} className="h-10 w-10 shrink-0 rounded-full object-cover" fallback={<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">{creatorName[0]}</span>} />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">{creatorName[0]}</span>
          )}
          <div className="flex min-w-0 items-center gap-1">
            <span className="truncate text-sm font-medium sm:text-base" title={creatorName}>{creatorName}</span>
            {creator?.is_verified && <CheckCircle2 aria-label="Verified creator" className="h-4 w-4 shrink-0 text-primary" />}
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 pl-[3.125rem]">
          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 whitespace-nowrap"><Eye className="h-4 w-4 shrink-0" />{(video.views_count || 0).toLocaleString()} views</span>
            {uploaded && <><span aria-hidden="true">•</span><span>{uploaded}</span></>}
          </div>
          {onSave && <Button variant="ghost" size="icon" onClick={onSave} disabled={savePending} aria-label={`${isSaved ? "Unsave" : "Save"} ${video.title}`} aria-pressed={isSaved} className={cn("h-8 w-8 shrink-0 hover:bg-muted hover:text-primary", isSaved && "text-primary")}><Bookmark className={cn("!h-5 !w-5", isSaved && "fill-current")} /></Button>}
        </div>
      </div>
    </article>
  );
};

export default ProfileVideoCard;
