import { useState } from "react";
import { EyeOff, MoreVertical, PlayCircle, Sparkles } from "lucide-react";
import PortalVideoCard from "@/components/portal/PortalVideoCard";
import { PortalPagination, usePagedItems } from "@/components/portal/PortalPagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  /** Cards per page; cards stack vertically and page with Prev/Next. */
  pageSize?: number;
}

const RecommendationRail = ({
  title,
  surface,
  schoolId = null,
  limit = 12,
  hideWhenEmpty = false,
  emptyHint,
  className,
  pageSize = 6,
}: Props) => {
  const { data, isLoading } = useRecommendedVideos(surface, { schoolId, limit });
  const paged = usePagedItems(data || [], pageSize, `${surface}:${schoolId}`);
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
      <div ref={paged.anchorRef} className="scroll-mt-20" />
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="aspect-video w-full rounded-xl" />
          ))}
        </div>
      ) : !data?.length ? (
        <EmptyState icon={PlayCircle} title="Nothing to recommend yet" hint={emptyHint} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
            {paged.items.map((v) => (
              <PortalVideoCard
                key={v.id}
                title={v.title}
                thumbnailUrl={v.thumbnail_url}
                durationSeconds={v.duration_seconds}
                uploader={{ id: v.user_id, name: v.uploader_name || "Creator", avatarUrl: v.uploader_avatar }}
                meta={[v.class, v.subject].filter(Boolean).join(" • ") || undefined}
                onOpen={() => setActive(v)}
                badge={
                  <Badge
                    variant="secondary"
                    className={cn(
                      "max-w-full truncate rounded-full px-2 py-0 text-[10px] font-medium",
                      v.relevant && "bg-primary/10 text-primary",
                    )}
                  >
                    {v.reason}
                  </Badge>
                }
                menu={
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="More options">
                        <MoreVertical className="h-4 w-4" />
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
                }
              />
            ))}
          </div>
          <PortalPagination
            page={paged.page}
            totalPages={paged.totalPages}
            total={paged.total}
            from={paged.from}
            to={paged.to}
            onChange={paged.goTo}
            label="videos"
          />
        </>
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
