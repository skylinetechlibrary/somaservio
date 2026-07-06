import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Upload, X, Video as VideoIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadToR2, deleteFromR2, r2PublicUrl } from "@/lib/r2";
import { toast } from "sonner";

interface EditVideoDialogProps {
  videoId: string | null;
  onClose: () => void;
  onSaved?: () => void;
}

// Extract R2 path (within the given bucket) from a stored public URL.
// URL shape: `${SUPABASE_URL}/functions/v1/r2-public/<bucket>/<encoded/path>`
function extractR2Path(url: string | null | undefined, bucket: string): string | null {
  if (!url) return null;
  const marker = `/r2-public/${bucket}/`;
  const i = url.indexOf(marker);
  if (i === -1) return null;
  const raw = url.slice(i + marker.length);
  try {
    return raw.split("/").map(decodeURIComponent).join("/");
  } catch {
    return raw;
  }
}

export function EditVideoDialog({ videoId, onClose, onSaved }: EditVideoDialogProps) {
  const open = !!videoId;
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [video, setVideo] = useState<any | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [visibility, setVisibility] = useState<string>("public");
  const [allowComments, setAllowComments] = useState(true);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [thumbPreview, setThumbPreview] = useState<string | null>(null);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const previewObjectRef = useRef<string | null>(null);

  useEffect(() => {
    if (!videoId) return;
    setLoading(true);
    supabase
      .from("videos")
      .select("id,title,description,tags,visibility,thumbnail_url,allow_comments,category")
      .eq("id", videoId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        if (data) {
          setVideo(data);
          setTitle(data.title ?? "");
          setDescription(data.description ?? "");
          setTags(Array.isArray(data.tags) ? data.tags.join(", ") : "");
          setVisibility(data.visibility ?? "public");
          setAllowComments(data.allow_comments ?? true);
          setThumbPreview(data.thumbnail_url ?? null);
        }
        setLoading(false);
      });
    return () => {
      if (previewObjectRef.current) {
        URL.revokeObjectURL(previewObjectRef.current);
        previewObjectRef.current = null;
      }
    };
  }, [videoId]);

  const onPickThumb = (file: File | null) => {
    if (previewObjectRef.current) {
      URL.revokeObjectURL(previewObjectRef.current);
      previewObjectRef.current = null;
    }
    if (!file) {
      setThumbFile(null);
      setThumbPreview(video?.thumbnail_url ?? null);
      return;
    }
    if (!file.type.startsWith("image/")) return toast.error("Choose an image");
    if (file.size > 8 * 1024 * 1024) return toast.error("Image must be under 8MB");
    setThumbFile(file);
    const url = URL.createObjectURL(file);
    previewObjectRef.current = url;
    setThumbPreview(url);
  };

  const handleClose = () => {
    if (previewObjectRef.current) {
      URL.revokeObjectURL(previewObjectRef.current);
      previewObjectRef.current = null;
    }
    setThumbFile(null);
    setVideo(null);
    onClose();
  };

  const handleSave = async () => {
    if (!video) return;
    if (!title.trim()) return toast.error("Title is required");
    setSaving(true);
    try {
      let newThumbUrl = video.thumbnail_url as string | null;
      let oldThumbPath: string | null = null;
      if (thumbFile) {
        setUploadingThumb(true);
        const { data: userData } = await supabase.auth.getUser();
        const uid = userData.user?.id ?? "anon";
        const safe = thumbFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${uid}/thumb-${Date.now()}-${safe}`;
        const { publicUrl } = await uploadToR2("video-thumbnails", path, thumbFile, thumbFile.type);
        newThumbUrl = publicUrl;
        oldThumbPath = extractR2Path(video.thumbnail_url, "video-thumbnails");
        setUploadingThumb(false);
      }

      const tagsArr = tags.split(",").map((t) => t.trim()).filter(Boolean);
      const { error } = await supabase
        .from("videos")
        .update({
          title: title.trim(),
          description: description.trim() || null,
          tags: tagsArr,
          visibility,
          allow_comments: allowComments,
          thumbnail_url: newThumbUrl,
        })
        .eq("id", video.id);
      if (error) throw error;

      // After a successful DB update, remove the orphaned old thumbnail.
      if (oldThumbPath) {
        deleteFromR2("video-thumbnails", oldThumbPath).catch(() => {});
      }

      toast.success("Video updated");
      onSaved?.();
      handleClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update video");
    } finally {
      setSaving(false);
      setUploadingThumb(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit video</DialogTitle>
        </DialogHeader>

        {loading || !video ? (
          <div className="py-12 flex items-center justify-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading video…
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Thumbnail</Label>
              <div className="flex items-start gap-3">
                <div className="relative w-40 aspect-video rounded-md overflow-hidden bg-muted border shrink-0">
                  {thumbPreview ? (
                    <img src={thumbPreview} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <VideoIcon className="h-6 w-6" />
                    </div>
                  )}
                  {thumbFile && (
                    <Button
                      type="button"
                      size="icon"
                      variant="secondary"
                      className="absolute top-1 right-1 h-6 w-6"
                      onClick={() => onPickThumb(null)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  <Label
                    htmlFor="edit-thumb"
                    className="inline-flex items-center gap-2 h-9 px-3 rounded-md border cursor-pointer text-sm hover:bg-muted"
                  >
                    <Upload className="h-4 w-4" /> {thumbFile ? "Choose different image" : "Replace thumbnail"}
                  </Label>
                  <p className="text-xs text-muted-foreground">JPG, PNG or WebP · up to 8MB. The old thumbnail is deleted from storage after saving.</p>
                  <input
                    id="edit-thumb"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => { onPickThumb(e.target.files?.[0] ?? null); e.target.value = ""; }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-title">Title *</Label>
              <Input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-desc">Description</Label>
              <Textarea id="edit-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-vis">Visibility</Label>
                <Select value={visibility} onValueChange={setVisibility}>
                  <SelectTrigger id="edit-vis"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">Public</SelectItem>
                    <SelectItem value="unlisted">Unlisted</SelectItem>
                    <SelectItem value="private">Private</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-comments">Comments</Label>
                <Select value={allowComments ? "on" : "off"} onValueChange={(v) => setAllowComments(v === "on")}>
                  <SelectTrigger id="edit-comments"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="on">Allow comments</SelectItem>
                    <SelectItem value="off">Turn off comments</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-tags">Tags (comma-separated)</Label>
              <Input id="edit-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="algebra, equations, p7" />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || loading || !video}>
            {uploadingThumb ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Uploading thumbnail…</> : saving ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
