import { useState } from "react";
import { FileText, Download, Bookmark, BookOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import ResourcePreview from "@/components/library/ResourcePreview";
import { supabase } from "@/integrations/supabase/client";
import { getR2Url } from "@/lib/r2";
import { toast } from "sonner";
import { EmptyState, timeAgo } from "@/components/learner/shared";
import type { LearnerResourceItem } from "@/hooks/useLearnerContent";

const typeLabel = (t: string) => t.replace(/_/g, " ");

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
  const [preview, setPreview] = useState<LearnerResourceItem | null>(null);

  const download = async (item: LearnerResourceItem) => {
    try {
      const url = await getR2Url(item.bucket, item.file_path);
      if (!url) { toast.error("File not available"); return; }
      const { data: { user } } = await supabase.auth.getUser();
      if (user && item.bucket === "library-resources") {
        await supabase.from("downloads").insert({ user_id: user.id, resource_id: item.id });
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Could not open this file");
    }
  };

  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    );
  }

  if (!items.length) return <EmptyState icon={BookOpen} title={emptyTitle} hint={emptyHint} />;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <Card key={`${item.bucket}-${item.id}`} className="rounded-2xl border-border/60 shadow-sm transition-shadow hover:shadow-md">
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
                {onToggleSave && (
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onToggleSave(item)} aria-label="Bookmark">
                    <Bookmark className={`h-4 w-4 ${savedIds?.has(item.id) ? "fill-primary text-primary" : ""}`} />
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => download(item)} aria-label="Download">
                  <Download className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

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
          }}
          onClose={() => setPreview(null)}
          onDownload={() => download(preview)}
        />
      )}
    </>
  );
};

export default LearnerResourceGrid;
