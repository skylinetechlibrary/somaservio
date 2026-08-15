import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clapperboard, Video } from "lucide-react";
import { PageHeading, SectionCard, EmptyState } from "@/components/learner/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTeacherContext } from "@/hooks/useTeacherContext";
import { useTeacherDashboard } from "@/hooks/useTeacherDashboard";

const fmt = (v: string) => new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const TeacherVideos = () => {
  const navigate = useNavigate();
  const { workspace, fullName } = useTeacherContext();
  const { videos } = useTeacherDashboard();
  const [tab, setTab] = useState<"all" | "personal" | "school">("all");

  const rows = useMemo(
    () => (videos.data || []).filter((v) => tab === "all" || v.ownership === tab),
    [videos.data, tab],
  );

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
            <Button size="sm" className="rounded-xl" onClick={() => navigate(`/studio/videos/upload?returnTo=${encodeURIComponent("/teacher-dashboard/videos")}`)}>
              <Video className="mr-1.5 h-4 w-4" /> Upload Video
            </Button>
          </div>
        }
      />
      <SectionCard>
        <Tabs value={tab} onValueChange={(v) => setTab(v as any)} className="mb-3">
          <TabsList className="h-9 rounded-xl">
            <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
            <TabsTrigger value="personal" className="text-xs">My Videos</TabsTrigger>
            <TabsTrigger value="school" className="text-xs">School Videos</TabsTrigger>
          </TabsList>
        </Tabs>

        {videos.isLoading ? (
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
                onClick={() => navigate("/studio/videos")}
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
                    <p className="min-w-0 truncate text-sm font-medium">{v.title}</p>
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
    </div>
  );
};

export default TeacherVideos;
