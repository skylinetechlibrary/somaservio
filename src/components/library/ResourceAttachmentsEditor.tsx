import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Paperclip, Trash2, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadToR2, deleteFromR2, getR2OrSignedUrl } from "@/lib/r2";
import { toast } from "sonner";

export type PendingAttachment = {
  id?: string; // existing DB id
  file?: File; // new upload
  attachment_type: string;
  title: string;
  file_path?: string;
  file_type?: string;
  file_size?: number;
};

const ATTACHMENT_TYPES = [
  { id: "marking_guide", label: "Marking Guide" },
  { id: "answer_sheet", label: "Answer Sheet" },
  { id: "solutions", label: "Solutions" },
  { id: "supplementary", label: "Supplementary" },
  { id: "other", label: "Other" },
];

interface Props {
  parentResourceId?: string; // if editing existing
  value: PendingAttachment[];
  onChange: (a: PendingAttachment[]) => void;
}

const ResourceAttachmentsEditor = ({ parentResourceId, value, onChange }: Props) => {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!parentResourceId) return;
    setLoading(true);
    (supabase.from("resource_attachments" as any) as any)
      .select("*")
      .eq("parent_resource_id", parentResourceId)
      .order("created_at", { ascending: true })
      .then((res: any) => {
        if (res.data) {
          onChange(res.data.map((r: any) => ({
            id: r.id,
            attachment_type: r.attachment_type || "marking_guide",
            title: r.title || "",
            file_path: r.file_path,
            file_type: r.file_type,
            file_size: r.file_size,
          })));
        }
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parentResourceId]);

  const addFromFile = (file: File) => {
    onChange([...value, {
      file,
      attachment_type: "marking_guide",
      title: file.name.replace(/\.[^.]+$/, ""),
    }]);
  };

  const updateAt = (idx: number, patch: Partial<PendingAttachment>) => {
    const next = value.slice();
    next[idx] = { ...next[idx], ...patch };
    onChange(next);
  };

  const removeAt = async (idx: number) => {
    const item = value[idx];
    if (item.id) {
      // delete from DB immediately
      const { error } = await (supabase.from("resource_attachments" as any) as any).delete().eq("id", item.id);
      if (error) { toast.error("Failed to delete attachment"); return; }
      if (item.file_path) await deleteFromR2("library-resources", item.file_path).catch(() => {});
    }
    onChange(value.filter((_, i) => i !== idx));
  };

  const openFile = async (path?: string) => {
    if (!path) return;
    const url = await getR2OrSignedUrl("library-resources", path, 3600);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-2 p-3 rounded-lg border bg-muted/20">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-semibold">Attachments (optional)</Label>
        <label className="cursor-pointer">
          <input
            type="file"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) addFromFile(f); e.currentTarget.value = ""; }}
          />
          <span className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border hover:bg-accent">
            <Paperclip className="h-3.5 w-3.5" /> Add file
          </span>
        </label>
      </div>
      <p className="text-[11px] text-muted-foreground">e.g. Marking guides, answer sheets. Downloadable when the parent is unlocked.</p>

      {loading && <p className="text-xs text-muted-foreground">Loading…</p>}

      {value.map((att, i) => (
        <div key={att.id || `new-${i}`} className="grid grid-cols-12 gap-2 items-center bg-background/60 rounded-md p-2">
          <Select value={att.attachment_type} onValueChange={(v) => updateAt(i, { attachment_type: v })}>
            <SelectTrigger className="col-span-4 h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ATTACHMENT_TYPES.map(t => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input
            className="col-span-6 h-8 text-xs"
            placeholder="Title"
            value={att.title}
            onChange={(e) => updateAt(i, { title: e.target.value })}
          />
          <div className="col-span-2 flex justify-end gap-1">
            {att.file_path && (
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => openFile(att.file_path)}>
                <Download className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeAt(i)}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
          {att.file && (
            <div className="col-span-12 text-[10px] text-muted-foreground truncate">📎 {att.file.name} ({Math.round(att.file.size / 1024)} KB)</div>
          )}
        </div>
      ))}
    </div>
  );
};

/**
 * Persists pending attachments for a given parent resource id.
 * - New items with `file` are uploaded to R2 and inserted.
 * - Existing items (id present) have title/type updated in place.
 */
export async function persistAttachments(
  parentResourceId: string,
  uploaderId: string,
  items: PendingAttachment[],
) {
  for (const att of items) {
    if (att.id) {
      await (supabase.from("resource_attachments" as any) as any)
        .update({ title: att.title, attachment_type: att.attachment_type })
        .eq("id", att.id);
      continue;
    }
    if (!att.file) continue;
    const ext = att.file.name.split(".").pop() || "bin";
    const path = `attachments/${parentResourceId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    try {
      await uploadToR2("library-resources", path, att.file, att.file.type);
    } catch {
      toast.error(`Failed to upload attachment: ${att.title}`);
      continue;
    }
    await (supabase.from("resource_attachments" as any) as any).insert({
      parent_resource_id: parentResourceId,
      uploader_id: uploaderId,
      attachment_type: att.attachment_type,
      title: att.title,
      file_path: path,
      file_type: att.file.type,
      file_size: att.file.size,
    });
  }
}

export default ResourceAttachmentsEditor;
