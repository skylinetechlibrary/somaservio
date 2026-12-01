import { useNavigationState } from '@/hooks/useNavigationState';
import { useMemo, useState } from "react";
import { PlayCircle, Search } from "lucide-react";
import PortalVideoCard from "@/components/portal/PortalVideoCard";
import { PortalPagination, usePagedItems } from "@/components/portal/PortalPagination";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EducVideoPlayerDialog from "@/components/videos/EducVideoPlayerDialog";
import { useLearnerContent, type LearnerVideoItem } from "@/hooks/useLearnerContent";
import { PageHeading, EmptyState, timeAgo } from "@/components/learner/shared";

const VideoGrid = ({ items, onOpen }: { items: LearnerVideoItem[]; onOpen: (v: LearnerVideoItem) => void }) => {
  const paged = usePagedItems(items, 12, items.length);
  if (!items.length) return <EmptyState icon={PlayCircle} title="No video lessons yet" />;
  return (
    <>
      <div ref={paged.anchorRef} className="scroll-mt-20" />
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
        {paged.items.map((v) => (
          <PortalVideoCard
            key={v.id}
            title={v.title}
            thumbnailUrl={v.thumbnail_url}
            uploader={{ id: v.user_id, name: v.uploader_name || "School", avatarUrl: v.uploader_avatar }}
            meta={[`${v.views_count} views`, timeAgo(v.created_at)].join(" · ")}
            badge={
              <>
                {v.subject && <Badge variant="outline" className="max-w-full truncate text-[10px]">{v.subject}</Badge>}
                <Badge variant="secondary" className="text-[10px] capitalize">{v.source}</Badge>
              </>
            }
            onOpen={() => onOpen(v)}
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
  );
};

const LearnerVideoLessons = () => {
  const { loading, schoolVideos, libraryVideos } = useLearnerContent();
  const [tab, setTab] = useNavigationState("learner.videos.tab", "school");
  const [q, setQ] = useNavigationState("pages/learner/LearnerVideoLessons.tsx.q", "");
  const [active, setActive] = useState<LearnerVideoItem | null>(null);

  const filter = useMemo(
    () => (items: LearnerVideoItem[]) => items.filter((v) => !q || v.title.toLowerCase().includes(q.toLowerCase())),
    [q],
  );

  return (
    <div>
      <PageHeading title="Video Lessons" subtitle="Lessons from your school and the SOMA KONNECT library" />

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search video lessons" className="rounded-xl pl-9" />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="aspect-video animate-pulse rounded-2xl bg-muted" />)}
        </div>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-4 rounded-xl">
            <TabsTrigger value="school">My school</TabsTrigger>
            <TabsTrigger value="library">Recommended</TabsTrigger>
          </TabsList>
          <TabsContent value="school"><VideoGrid items={filter(schoolVideos)} onOpen={setActive} /></TabsContent>
          <TabsContent value="library"><VideoGrid items={filter(libraryVideos)} onOpen={setActive} /></TabsContent>
        </Tabs>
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
    </div>
  );
};

export default LearnerVideoLessons;
