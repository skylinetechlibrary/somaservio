import { useEffect, useState } from "react";
import { Megaphone, AlertTriangle, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlatformCommunications, PlatformCommunication } from "@/hooks/usePlatformCommunications";

interface Props {
  variant?: "desktop" | "mobile";
  className?: string;
  dismissible?: boolean;
}

const TYPE_STYLES: Record<PlatformCommunication["type"], { icon: any; bg: string; text: string }> = {
  announcement: {
    icon: Megaphone,
    bg: "bg-gradient-to-r from-primary/10 via-secondary/10 to-accent/10 border-primary/20",
    text: "text-foreground",
  },
  advert: {
    icon: Sparkles,
    bg: "bg-gradient-to-r from-accent/15 to-primary/10 border-accent/20",
    text: "text-foreground",
  },
  alert: {
    icon: AlertTriangle,
    bg: "bg-gradient-to-r from-red-500/10 to-orange-500/10 border-red-500/30",
    text: "text-foreground",
  },
};

const ROTATE_MS = 6000;

const CommunicationBanner = ({ variant = "desktop", className, dismissible = false }: Props) => {
  const items = usePlatformCommunications();
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (items.length <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), ROTATE_MS);
    return () => clearInterval(t);
  }, [items.length]);

  useEffect(() => {
    if (index >= items.length) setIndex(0);
  }, [items.length, index]);

  if (dismissed || items.length === 0) return null;

  const current = items[index] ?? items[0];
  const styles = TYPE_STYLES[current.type];
  const Icon = styles.icon;

  const content = (
    <div
      className={cn(
        "flex items-center gap-2 border rounded-full px-3 py-1.5 backdrop-blur-md transition-all duration-500 animate-in fade-in",
        styles.bg,
        styles.text,
        variant === "desktop" ? "max-w-2xl" : "w-full",
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span className="text-xs font-medium truncate flex-1">{current.message}</span>
      {items.length > 1 && (
        <span className="hidden sm:flex items-center gap-1 shrink-0">
          {items.map((_, i) => (
            <span
              key={i}
              className={cn(
                "h-1 w-1 rounded-full transition-colors",
                i === index ? "bg-primary" : "bg-muted-foreground/30"
              )}
            />
          ))}
        </span>
      )}
      {dismissible && (
        <button
          onClick={() => setDismissed(true)}
          className="shrink-0 text-muted-foreground hover:text-foreground"
          aria-label="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );

  if (current.link_url) {
    return (
      <a href={current.link_url} target="_blank" rel="noreferrer" className="block">
        {content}
      </a>
    );
  }
  return content;
};

export default CommunicationBanner;
