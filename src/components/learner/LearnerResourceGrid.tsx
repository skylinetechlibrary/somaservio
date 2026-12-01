import { useResourceHistoryState } from '@/hooks/useResourceHistoryState';
import { useEffect, useState } from "react";
import { FileText, Download, Bookmark, BookOpen, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import ResourcePreview from "@/components/library/ResourcePreview";
import ResourceCard from "@/components/library/ResourceCard";
import ResourceViewToggle from "@/components/resources/ResourceViewToggle";
import { useResourceViewMode } from "@/hooks/useResourceViewMode";
import { profileFromName, useUploaderProfiles } from "@/hooks/useUploaderProfiles";
import { supabase } from "@/integrations/supabase/client";
import { downloadResourceFile } from "@/lib/library-download";
import { canDownloadResource } from "@/lib/resource-pricing";
import { toast } from "sonner";
import { EmptyState, timeAgo } from "@/components/learner/shared";
import type { LearnerResourceItem } from "@/hooks/useLearnerContent";

const typeLabel = (t: string) => t.replace(/_/g, " ");

/** Library-style grid by default; list shows two cards per row on tablet and desktop. */
export const LearnerResourceGrid = ({
  items,
  loading,
  emptyTitle = "No resources yet",
  emptyHint,
  savedIds,
  onToggleSave,
}: {
  items: LearnerResourceItem[];
  loading?: boolean;
  emptyTitle?: string;
  emptyHint?: string;
  savedIds?: Set<string>;
  onToggleSave?: (item: LearnerResourceItem) => void;
}) => {
  const [preview, setPreview] = useResourceHistoryState<LearnerResourceItem>("components/learner/LearnerResourceGrid.tsx", "school_resources");
  const [view, setView] = useResourceViewMode();
  const [userId, setUserId] = useState<string | undefined>();
  const profiles = useUploaderProfiles(items.map((i) => i.uploader_id), view === "grid");

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id));
  }, []);

  // Library files go through the server (pricing + download records); school files use their bucket.
  const download = async (item: LearnerResourceItem): Promise<boolean> => {
    if (!canDownloadResource(item, userId)) { toast.error("This paid resource is view-only."); return false; }
    return downloadResourceFile(item, item.bucket === "library-resources" ? "resources" : "school_resources");
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    );
  }

  if (!items.length) return <EmptyState icon={BookOpen} title={emptyTitle} hint={emptyHint} />;

  const bookmark = (item: LearnerResourceItem, className: string) =>
    onToggleSave ? (
      <button
        type="button"
        onClick={() => onToggleSave(item)}
        aria-label={savedIds?.has(item.id) ? "Remove bookmark" : "Bookmark"}
        aria-pressed={savedIds?.has(item.id) ?? false}
        className={className}
      >
        <Bookmark className={`h-4 w-4 ${savedIds?.has(item.id) ? "fill-primary text-primary" : ""}`} />
      </button>
    ) : null;

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{items.length} resource{items.length === 1 ? "" : "s"}</span>
        <ResourceViewToggle value={view} onChange={setView} />
      </div>

      {view === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <ResourceCard
              key={`${item.bucket}-${item.id}`}
              resource={{
                id: item.id,
                title: item.title,
                subject: item.subject || "",
                file_type: item.file_type || "",
                file_size: item.file_size || 0,
                file_path: item.file_path,
                download_count: item.download_count,
                like_count: item.like_count,
                preview_count: item.preview_count,
                share_count: item.share_count,
                thumbnail_path: item.thumbnail_path || undefined,
                created_at: item.created_at,
                uploader_id: item.uploader_id || undefined,
                is_free: item.is_free,
                price: item.price,
              }}
              uploaderProfile={(item.uploader_id && profiles.data?.[item.uploader_id]) || profileFromName(item.uploader_id, item.uploader_name)}
              currentUserId={userId}
              fileBucket={item.bucket}
              libraryEngagement={item.bucket === "library-resources"}
              portal={{ tab: "learner", meta: [item.class_name || item.class_level, item.subject, item.resource_type] }}
              saveControl={onToggleSave ? { saved: !!savedIds?.has(item.id), onToggle: () => onToggleSave(item) } : undefined}
              onPreview={() => setPreview(item)}
              onDownload={() => download(item)}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <Card key={`${item.bucket}-${item.id}`} className="min-w-0 rounded-2xl border-border/60 shadow-sm transition-shadow hover:shadow-md">
              <CardContent className="flex gap-3 p-3">
                <button
                  onClick={() => setPreview(item)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
                  aria-label={`Preview ${item.title}`}
                >
                  <FileText className="h-5 w-5" />
                </button>
                <div className="min-w-0 flex-1">
                  <button onClick={() => setPreview(item)} className="block w-full text-left">
                    <p className="truncate text-sm font-semibold">{item.title}</p>
                  </button>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <Badge variant="secondary" className="text-[10px] capitalize">{typeLabel(item.resource_type)}</Badge>
                    {item.subject && <Badge variant="outline" className="text-[10px]">{item.subject}</Badge>}
                    {item.source !== "library" && (
                      <Badge variant="outline" className="text-[10px] capitalize">{item.source === "school" ? "School" : "Teacher"}</Badge>
                    )}
                  </div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    By: {item.uploader_name} • {timeAgo(item.created_at)}
                  </p>
                </div>
                <div className="flex flex-col gap-1">
                  {bookmark(item, "flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted")}
                  {canDownloadResource(item, userId) ? (
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => download(item)} aria-label="Download">
                      <Download className="h-4 w-4" />
                    </Button>
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center text-muted-foreground" title="View-only paid resource" aria-label="View-only paid resource">
                      <Lock className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {preview && (
        <ResourcePreview
          bucket={preview.bucket}
          resource={{
            id: preview.id,
            title: preview.title,
            class_level: preview.class_level || preview.class_name || "",
            resource_type: preview.resource_type,
            subject: preview.subject || "",
            source_name: preview.source_name || preview.uploader_name,
            file_path: preview.file_path,
            file_type: preview.file_type || "",
            file_size: preview.file_size || 0,
            created_at: preview.created_at,
            download_count: preview.download_count,
            is_free: preview.is_free,
            price: preview.price,
            uploader_id: preview.uploader_id || undefined,
          } as any}
          onClose={() => setPreview(null)}
          onDownload={() => download(preview)}
        />
      )}
    </>
  );
};

export default LearnerResourceGrid;
