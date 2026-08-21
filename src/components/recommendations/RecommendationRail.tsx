import { useState } from "react";
import { EyeOff, MoreVertical, PlayCircle, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import OptimizedImage from "@/components/OptimizedImage";
import EducVideoPlayerDialog from "@/components/videos/EducVideoPlayerDialog";
import { SectionCard, EmptyState } from "@/components/learner/shared";
import { useToast } from "@/hooks/use-toast";
import {
  useContentFeedback,
  useLogImpressions,
  useRecommendedVideos,
  type RecoSurface,
  type RecommendedVideo,
} from "@/hooks/useRecommendations";
import { cn } from "@/lib/utils";

interface Props {
  title: string;
  surface: RecoSurface;
  schoolId?: string | null;
  limit?: number;
  /** Hide the whole rail when the engine returns nothing (used for optional sections). */
  hideWhenEmpty?: boolean;
  emptyHint?: string;
  className?: string;
}

const fmtDuration = (s?: number | null) => {
  if (!s) return null;
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

const RecommendationRail = ({
  title,
  surface,
  schoolId = null,
  limit = 12,
  hideWhenEmpty = false,
  emptyHint,
  className,
}: Props) => {
  const { data, isLoading } = useRecommendedVideos(surface, { schoolId, limit });
  const [active, setActive] = useState<RecommendedVideo | null>(null);
  const feedback = useContentFeedback();
  const { toast } = useToast();

  useLogImpressions(surface, data);

  if (!isLoading && !data?.length && hideWhenEmpty) return null;

  const notInterested = (v: RecommendedVideo, hideCreator = false) => {
    feedback.mutate(
      {
        contentType: "video",
        contentId: v.id,
        creatorId: v.user_id,
        feedback: hideCreator ? "hide_creator" : "not_interested",
      },
      {
        onSuccess: () =>
          toast({
            title: hideCreator ? "We'll show less from this creator" : "Got it",
            description: "Your recommendations have been updated.",
          }),
        onError: (e: any) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
      },
    );
  };

  return (
    <SectionCard
      className={className}
      title={title}
      action={
        <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5" /> Personalised
        </span>
      }
    >
      {isLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-56 shrink-0 rounded-xl" />
          ))}
        </div>
      ) : !data?.length ? (
        <EmptyState icon={PlayCircle} title="Nothing to recommend yet" hint={emptyHint} />
      ) : (
        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
          {data.map((v) => (
            <div
              key={v.id}
              className="group w-52 shrink-0 snap-start sm:w-56"
            >
              <button
                type="button"
                onClick={() => setActive(v)}
                className="relative block w-full overflow-hidden rounded-xl bg-muted text-left"
              >
                <div className="aspect-video w-full">
                  {v.thumbnail_url ? (
                    <OptimizedImage
                      src={v.thumbnail_url}
                      alt={v.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-secondary/20">
                      <PlayCircle className="h-8 w-8 text-primary" />
                    </div>
                  )}
                </div>
                {fmtDuration(v.duration_seconds) && (
                  <span className="absolute bottom-1.5 right-1.5 rounded bg-background/85 px-1.5 py-0.5 text-[10px] font-medium">
                    {fmtDuration(v.duration_seconds)}
                  </span>
                )}
              </button>

              <div className="mt-2 flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-xs font-semibold leading-snug">{v.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{v.uploader_name}</p>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "mt-1 max-w-full truncate rounded-full px-2 py-0 text-[10px] font-medium",
                      v.relevant && "bg-primary/10 text-primary",
                    )}
                  >
                    {v.reason}
                  </Badge>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0">
                      <MoreVertical className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => notInterested(v)}>
                      <EyeOff className="mr-2 h-4 w-4" /> Not interested
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => notInterested(v, true)}>
                      <EyeOff className="mr-2 h-4 w-4" /> Show less from {v.uploader_name}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))}
        </div>
      )}

      <EducVideoPlayerDialog
        video={active}
        onClose={() => setActive(null)}
        liked={false}
        saved={false}
        onLike={() => {}}
        onSave={() => {}}
        onShare={() => {}}
      />
    </SectionCard>
  );
};

export default RecommendationRail;
