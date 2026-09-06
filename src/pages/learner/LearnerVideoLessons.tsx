import { useMemo, useState } from "react";
import { PlayCircle, Search, Eye } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EducVideoPlayerDialog from "@/components/videos/EducVideoPlayerDialog";
import { useLearnerContent, type LearnerVideoItem } from "@/hooks/useLearnerContent";
import { PageHeading, EmptyState, timeAgo } from "@/components/learner/shared";

const VideoGrid = ({ items, onOpen }: { items: LearnerVideoItem[]; onOpen: (v: LearnerVideoItem) => void }) => {
  if (!items.length) return <EmptyState icon={PlayCircle} title="No video lessons yet" />;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((v) => (
        <Card key={v.id} className="overflow-hidden rounded-2xl border-border/60 shadow-sm transition-shadow hover:shadow-md">
          <button onClick={() => onOpen(v)} className="block w-full text-left">
            <div className="relative aspect-video bg-muted">
              {v.thumbnail_url ? (
                <img src={v.thumbnail_url} alt={v.title} loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center"><PlayCircle className="h-8 w-8 text-muted-foreground" /></div>
              )}
            </div>
            <CardContent className="p-3">
              <p className="truncate text-sm font-semibold">{v.title}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {v.subject && <Badge variant="outline" className="text-[10px]">{v.subject}</Badge>}
                <Badge variant="secondary" className="text-[10px] capitalize">{v.source}</Badge>
              </div>
              <p className="mt-1 truncate text-[11px] text-muted-foreground">
                By: {v.uploader_name} • <Eye className="inline h-3 w-3" /> {v.views_count} • {timeAgo(v.created_at)}
              </p>
            </CardContent>
          </button>
        </Card>
      ))}
    </div>
  );
};

const LearnerVideoLessons = () => {
  const { loading, schoolVideos, libraryVideos } = useLearnerContent();
  const [q, setQ] = useState("");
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
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="aspect-video animate-pulse rounded-2xl bg-muted" />)}
        </div>
      ) : (
        <Tabs defaultValue="school">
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
