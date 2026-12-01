import { useNavigationState } from '@/hooks/useNavigationState';
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clapperboard, Video } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EducVideoPlayerDialog from "@/components/videos/EducVideoPlayerDialog";
import RecommendationRail from "@/components/recommendations/RecommendationRail";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";
import { useCreatorUpload } from "@/components/creator/CreatorUploadProvider";
import type { RecoSurface } from "@/hooks/useRecommendations";
import { cn } from "@/lib/utils";
import PortalVideoCard from "@/components/portal/PortalVideoCard";
import { PortalPagination, usePagedItems } from "@/components/portal/PortalPagination";

const fmt = (v: string) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Recommendation sources: activity, subjects taught, followed creators, fellow teachers, new picks. */
const RECO_FILTERS: Array<{ id: RecoSurface; label: string; title: string; hint: string }> = [
  { id: "for_you", label: "For you", title: "Based on your activity", hint: "Watch and save videos to improve these picks." },
  { id: "subjects", label: "My subjects", title: "Subjects you teach", hint: "Videos matching the subjects assigned to you appear here." },
  { id: "following", label: "Following", title: "From people you follow", hint: "Follow teachers and creators to see their videos here." },
  { id: "teachers", label: "Teachers", title: "From fellow teachers", hint: "Videos by other teachers appear here." },
  { id: "discovery", label: "Discover", title: "Something new", hint: "Fresh videos you haven't seen yet." },
];

const TeacherVideos = () => {
  const navigate = useNavigate();
  const upload = useCreatorUpload();
  const { workspace, fullName, profile, activeSchoolId, userId } = useTeacherContext();
  const { videos } = useTeacherDashboard();
  const [tab, setTab] = useNavigationState<"all" | "personal" | "school" | "recommended">("pages/teacher/TeacherVideos.tsx.tab", "all");
  const [reco, setReco] = useNavigationState<RecoSurface>("pages/teacher/TeacherVideos.tsx.reco", "for_you");
  const [playing, setPlaying] = useState<any | null>(null);

  const rows = useMemo(
    () => (videos.data || []).filter((v) => tab === "all" || v.ownership === tab),
    [videos.data, tab],
  );
  const activeReco = RECO_FILTERS.find((f) => f.id === reco)!;
  const paged = usePagedItems(rows, 12, `${tab}:${activeSchoolId}`);
  const me = { id: userId, name: fullName || "Me", avatarUrl: profile?.avatar_url ?? null };

  return (
    <div>
      <PageHeading
        title="Videos"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="rounded-xl" onClick={() => navigate("/studio/videos")}>
              Open Studio
            </Button>
            <Button size="sm" className="rounded-xl" onClick={() => upload?.open("video")}>
              <Video className="mr-1.5 h-4 w-4" /> Upload Video
            </Button>
          </div>
        }
      />
      <SectionCard>
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mb-3">
          <TabsList className="flex h-9 w-full rounded-xl sm:inline-flex sm:w-auto">
            <TabsTrigger value="all" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">All</TabsTrigger>
            <TabsTrigger value="personal" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">My Videos</TabsTrigger>
            <TabsTrigger value="school" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">School</TabsTrigger>
            <TabsTrigger value="recommended" className="flex-1 px-2 text-[11px] sm:flex-none sm:px-3 sm:text-xs">Recommended</TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === "recommended" ? (
          <div>
            <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Recommendation filter">
              {RECO_FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setReco(f.id)}
                  aria-pressed={reco === f.id}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    reco === f.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:bg-muted",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <RecommendationRail
              key={reco}
              title={activeReco.title}
              surface={reco}
              schoolId={activeSchoolId}
              limit={36}
              pageSize={9}
              emptyHint={activeReco.hint}
              className="border-0 shadow-none [&>div]:p-0"
            />
          </div>
        ) : videos.isLoading ? (
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-48 w-full rounded-xl" />)}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Clapperboard} title="No videos yet" />
        ) : (
          <>
            <div ref={paged.anchorRef} className="scroll-mt-20" />
            <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
              {paged.items.map((v) => (
                <PortalVideoCard
                  key={v.id}
                  title={v.title}
                  thumbnailUrl={v.thumbnail_url}
                  durationSeconds={v.raw?.duration_seconds}
                  uploader={me}
                  meta={[[v.class, v.subject].filter(Boolean).join(" • "), `${v.views_count ?? 0} views`, fmt(v.created_at)].filter(Boolean).join(" · ")}
                  badge={
                    <Badge variant={v.ownership === "school" ? "default" : "outline"} className="max-w-full truncate text-[10px]">
                      {v.ownership === "school" ? workspace?.school?.name ?? "School" : "My Profile"}
                    </Badge>
                  }
                  onOpen={() =>
                    setPlaying({
                      ...v.raw,
                      uploader: { id: v.raw.user_id, first_name: fullName, last_name: "", avatar_url: profile?.avatar_url ?? null },
                    })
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
      </SectionCard>

      <EducVideoPlayerDialog
        video={playing}
        onClose={() => setPlaying(null)}
        liked={false}
        saved={false}
        onLike={() => {}}
        onSave={() => {}}
        onShare={() => {}}
      />
    </div>
  );
};

export default TeacherVideos;
