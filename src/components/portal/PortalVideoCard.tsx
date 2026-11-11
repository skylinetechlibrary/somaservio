import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PlayCircle } from "lucide-react";
import OptimizedImage from "@/components/OptimizedImage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export interface PortalVideoUploader {
  id?: string | null;
  name: string;
  avatarUrl?: string | null;
}

interface Props {
  title: string;
  thumbnailUrl?: string | null;
  durationSeconds?: number | null;
  /** Extra detail lines (class • subject, views, date). */
  meta?: string;
  uploader: PortalVideoUploader;
  badge?: ReactNode;
  menu?: ReactNode;
  onOpen: () => void;
}

const fmtDuration = (s?: number | null) => {
  if (!s) return null;
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";

/** Portal video card: thumbnail, title, and the uploader's linked profile photo and name. */
export const PortalVideoCard = ({ title, thumbnailUrl, durationSeconds, meta, uploader, badge, menu, onOpen }: Props) => {
  const profileHref = uploader.id ? `/profile/${uploader.id}` : null;
  const avatar = (
    <Avatar className="h-8 w-8 shrink-0">
      {uploader.avatarUrl && <AvatarImage src={uploader.avatarUrl} alt={uploader.name} />}
      <AvatarFallback className="bg-primary/10 text-[11px] font-semibold text-primary">{initials(uploader.name)}</AvatarFallback>
    </Avatar>
  );

  return (
    <article className="group min-w-0 overflow-hidden rounded-xl border border-border/60 bg-card">
      <button type="button" onClick={onOpen} className="relative block w-full bg-muted text-left" aria-label={`Play ${title}`}>
        <div className="aspect-video w-full overflow-hidden">
          {thumbnailUrl ? (
            <OptimizedImage
              src={thumbnailUrl}
              alt={title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 to-secondary/15">
              <PlayCircle className="h-8 w-8 text-primary" />
            </div>
          )}
        </div>
        {fmtDuration(durationSeconds) && (
          <span className="absolute bottom-1.5 right-1.5 rounded bg-background/85 px-1.5 py-0.5 text-[10px] font-medium">
            {fmtDuration(durationSeconds)}
          </span>
        )}
      </button>

      <div className="flex min-w-0 items-start gap-2.5 p-3">
        {profileHref ? (
          <Link to={profileHref} aria-label={`View ${uploader.name}'s profile`} className="shrink-0 rounded-full">
            {avatar}
          </Link>
        ) : (
          avatar
        )}
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className="block w-full text-left">
            <p className="line-clamp-2 break-words text-sm font-semibold leading-snug">{title}</p>
          </button>
          {profileHref ? (
            <Link to={profileHref} className="mt-0.5 block truncate text-xs font-medium text-foreground/80 hover:text-primary hover:underline">
              {uploader.name}
            </Link>
          ) : (
            <p className="mt-0.5 truncate text-xs font-medium text-foreground/80">{uploader.name}</p>
          )}
          {meta && <p className="mt-0.5 break-words text-[11px] leading-snug text-muted-foreground">{meta}</p>}
          {badge && <div className="mt-1.5 flex min-w-0 flex-wrap gap-1">{badge}</div>}
        </div>
        {menu && <div className="shrink-0">{menu}</div>}
      </div>
    </article>
  );
};

export default PortalVideoCard;
