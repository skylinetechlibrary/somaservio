import { Eye, Heart, PlayCircle, Calendar, Trash2 } from "lucide-react";

interface ProfileVideoCardProps {
  video: {
    id: string;
    title: string;
    thumbnail_url?: string | null;
    video_url: string;
    views_count?: number | null;
    likes_count?: number | null;
    created_at?: string | null;
  };
  onPlay: () => void;
  onDelete?: () => void;
}

const formatUploadDate = (iso?: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.floor((startOfDay(now) - startOfDay(date)) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
};

const ProfileVideoCard = ({ video, onPlay, onDelete }: ProfileVideoCardProps) => {
  return (
    <div className="rounded-2xl overflow-hidden bg-card border border-border/50 shadow-md w-full">
      <div className="p-2.5 pb-0 bg-slate-700">
        <div
          className="relative w-full h-28 rounded-xl overflow-hidden cursor-pointer bg-black border border-border/30 shadow-sm group"
          onClick={onPlay}
        >
          {video.thumbnail_url ? (
            <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover" loading="lazy" />
          ) : (
            <div className="flex items-center justify-center h-full bg-muted/30">
              <PlayCircle className="h-14 w-14 text-muted-foreground" />
            </div>
          )}
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity">
            <PlayCircle className="h-12 w-12 text-white drop-shadow" />
          </div>
        </div>
      </div>

      <div className="p-2.5 pt-2 space-y-1.5 bg-slate-700">
        <h3 className="font-semibold text-sm leading-tight line-clamp-1 text-border">{video.title}</h3>
        <div className="flex items-center justify-between gap-2 text-slate-400">
          <div className="flex items-center gap-1.5 min-w-0">
            <Calendar className="h-3 w-3 flex-shrink-0" />
            <span className="text-xs truncate">Uploaded {formatUploadDate(video.created_at)}</span>
          </div>
          {onDelete && (
            <button onClick={onDelete} className="p-1 rounded hover:bg-red-500/20 text-red-400 transition-colors flex-shrink-0" title="Delete">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center justify-between pt-1.5 border-t border-border/30 text-slate-400 text-xs">
          <span className="flex items-center gap-1"><Eye className="h-4 w-4" />{video.views_count || 0}</span>
          <span className="flex items-center gap-1"><Heart className="h-4 w-4" />{video.likes_count || 0}</span>
          <button onClick={onPlay} className="flex items-center gap-1 hover:text-foreground transition-colors">
            <PlayCircle className="h-4 w-4" />Play
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProfileVideoCard;
