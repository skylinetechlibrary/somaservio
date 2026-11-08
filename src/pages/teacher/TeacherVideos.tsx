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
  const { workspace, fullName, profile, activeSchoolId } = useTeacherContext();
  const { videos } = useTeacherDashboard();
  const [tab, setTab] = useState<"all" | "personal" | "school" | "recommended">("all");
  const [reco, setReco] = useState<RecoSurface>("for_you");
  const [playing, setPlaying] = useState<any | null>(null);

  const rows = useMemo(
    () => (videos.data || []).filter((v) => tab === "all" || v.ownership === tab),
    [videos.data, tab],
  );
  const activeReco = RECO_FILTERS.find((f) => f.id === reco)!;

  return (
    <div>
      <PageHeading
        title="Videos"
        subtitle={workspace?.school?.name || "Personal workspace"}
        action={
          <div className="flex gap-2">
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
          <TabsList className="h-9 max-w-full justify-start overflow-x-auto rounded-xl">
            <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
            <TabsTrigger value="personal" className="text-xs">My Videos</TabsTrigger>
            <TabsTrigger value="school" className="text-xs">School Videos</TabsTrigger>
            <TabsTrigger value="recommended" className="text-xs">Recommended</TabsTrigger>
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
              limit={18}
              emptyHint={activeReco.hint}
              className="border-0 shadow-none [&>div]:p-0"
            />
          </div>
        ) : videos.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Clapperboard} title="No videos yet" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((v) => (
              <button
                key={v.id}
                onClick={() =>
                  setPlaying({
                    ...v.raw,
                    uploader: { id: v.raw.user_id, first_name: fullName, last_name: "", avatar_url: profile?.avatar_url ?? null },
                  })
                }
                className="overflow-hidden rounded-xl border border-border/60 text-left transition-colors hover:bg-muted/50"
              >
                <div className="aspect-video w-full bg-muted">
                  {v.thumbnail_url ? (
                    <img src={v.thumbnail_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Clapperboard className="h-6 w-6 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 min-w-0 text-sm font-medium">{v.title}</p>
                    <Badge variant={v.ownership === "school" ? "default" : "outline"} className="shrink-0 text-[10px]">
                      {v.ownership === "school" ? "School" : "My Profile"}
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {[v.class, v.subject].filter(Boolean).join(" • ")} · {v.views_count ?? 0} views · {fmt(v.created_at)}
                  </p>
                  {v.ownership === "school" && (
                    <p className="truncate text-[11px] text-muted-foreground">By: {fullName}</p>
                  )}
                </div>
              </button>
            ))}
          </div>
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
