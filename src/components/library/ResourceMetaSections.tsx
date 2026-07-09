import { useEffect, useState } from "react";
import { Paperclip, Download, LinkIcon, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getR2OrSignedUrl } from "@/lib/r2";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

interface Props {
  resourceId: string;
  sourceType?: string | null;
  sourceName?: string | null;
  onSelectRelated?: (id: string) => void;
}

type Attachment = { id: string; title: string; attachment_type: string; file_path: string; file_type: string | null; file_size: number | null };
type Related = { id: string; title: string; resource_type: string | null };

const SOURCE_LABELS: Record<string, string> = {
  exam_board: "Examination Board",
  school: "School",
  author_publisher: "Author / Publisher",
  individual_teacher: "Individual Teacher",
  organization: "Organization",
  other: "Source",
};

const ResourceMetaSections = ({ resourceId, sourceType, sourceName, onSelectRelated }: Props) => {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [related, setRelated] = useState<Related[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [aRes, rRes] = await Promise.all([
        (supabase.from("resource_attachments" as any) as any)
          .select("id, title, attachment_type, file_path, file_type, file_size")
          .eq("parent_resource_id", resourceId)
          .order("created_at", { ascending: true }),
        (supabase.from("resource_relations" as any) as any)
          .select("target_resource_id, resources:target_resource_id(id, title, resource_type)")
          .eq("source_resource_id", resourceId),
      ]);
      if (cancelled) return;
      setAttachments((aRes?.data as any) || []);
      setRelated(
        ((rRes?.data as any) || [])
          .filter((r: any) => r.resources)
          .map((r: any) => r.resources),
      );
    })();
    return () => { cancelled = true; };
  }, [resourceId]);

  const openAttachment = async (path: string) => {
    try {
      const url = await getR2OrSignedUrl("library-resources", path, 3600);
      if (url) window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Failed to open attachment");
    }
  };

  if (!sourceName && attachments.length === 0 && related.length === 0) return null;

  return (
    <div className="border-t bg-card/80 backdrop-blur px-3 py-2 space-y-2 text-xs shrink-0 max-h-[38vh] overflow-y-auto">
      {sourceName && (
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="gap-1"><User className="h-3 w-3" />{SOURCE_LABELS[sourceType || "other"] || "Source"}</Badge>
          <span className="font-medium">{sourceName}</span>
        </div>
      )}

      {attachments.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 font-semibold mb-1"><Paperclip className="h-3.5 w-3.5" /> Attached Resources</div>
          <div className="flex flex-col gap-1">
            {attachments.map(a => (
              <div key={a.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-muted/40">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{a.title}</p>
                  <p className="text-[10px] text-muted-foreground capitalize">{a.attachment_type.replace(/_/g, " ")}</p>
                </div>
                <Button size="sm" variant="ghost" className="h-7 gap-1" onClick={() => openAttachment(a.file_path)}>
                  <Download className="h-3 w-3" />
                  <span className="text-[10px]">Open</span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {related.length > 0 && (
        <div>
          <div className="flex items-center gap-1.5 font-semibold mb-1"><LinkIcon className="h-3.5 w-3.5" /> Related Resources</div>
          <div className="flex flex-wrap gap-1">
            {related.map(r => (
              <button
                key={r.id}
                type="button"
                className="px-2 py-0.5 text-[11px] rounded-full border bg-background hover:bg-accent transition"
                onClick={() => {
                  if (onSelectRelated) onSelectRelated(r.id);
                  else navigate(`/library?resource=${r.id}`);
                }}
              >
                {r.title}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ResourceMetaSections;
