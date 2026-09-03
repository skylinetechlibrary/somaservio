import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import type { ShareMetadata } from "@/lib/share/types";

interface ShareCardProps {
  meta: Pick<ShareMetadata, "type" | "typeLabel" | "title" | "subtitle" | "description" | "image" | "url">;
  compact?: boolean;
}

/** Structured in-app preview of shared SOMA KONNECT content (chat, feeds). */
const ShareCard = ({ meta, compact }: ShareCardProps) => {
  const path = (() => {
    try {
      const u = new URL(meta.url);
      return `${u.pathname}${u.search}`;
    } catch {
      return meta.url;
    }
  })();

  return (
    <Link
      to={path}
      className="block overflow-hidden rounded-lg border border-border bg-card hover:bg-accent/40 transition-colors max-w-xs"
    >
      {meta.image && !compact && (
        <img
          src={meta.image}
          alt={meta.title}
          loading="lazy"
          className="h-28 w-full object-cover"
        />
      )}
      <div className="p-2.5 space-y-1">
        <Badge variant="secondary" className="text-[10px]">{meta.typeLabel}</Badge>
        <p className="text-sm font-semibold leading-snug line-clamp-2">{meta.title}</p>
        {meta.subtitle && (
          <p className="text-[11px] text-muted-foreground line-clamp-1">{meta.subtitle}</p>
        )}
        <p className="text-[11px] text-muted-foreground line-clamp-2">{meta.description}</p>
        <p className="text-[10px] text-primary">somakonnect.com</p>
      </div>
    </Link>
  );
};

export default ShareCard;
