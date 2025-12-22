import { useEffect, useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Upload, X, Image as ImageIcon } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const VIDEO_CATEGORIES: Record<string, string[]> = {
  Educational: ["Primary", "Secondary", "A-Level", "University", "Professional"],
  Wisdom: ["Life Lessons", "Proverbs", "Philosophy", "Mentorship", "Success Stories"],
  Motivation: ["Inspirational", "Self-Improvement", "Goal Setting", "Overcoming Challenges", "Daily Motivation"],
  Entertainment: ["Comedy", "Music", "Dance", "Drama", "Talent Shows"]
};

const schema = z.object({
  title: z.string().min(2, "Title is required"),
  videoUrl: z.string().min(5, "Video URL is required"),
  description: z.string().optional(),
  category: z.string().min(1, "Please select a category"),
  subcategory: z.string().min(1, "Please select a subcategory"),
});

type FormValues = z.infer<typeof schema>;

type UploadVideoDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: { id: string } | null;
  onUploaded?: () => void;
};

function normalizeUrl(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `https://${trimmed}`;
}

function tryGetYouTubeId(url: string) {
  try {
    if (url.includes("youtu.be/")) return url.split("youtu.be/")[1]?.split("?")[0] ?? null;
    if (url.includes("youtube.com")) return new URL(url).searchParams.get("v");
    return null;
  } catch { return null; }
}

export default function UploadVideoDialog({ open, onOpenChange, user, onUploaded }: UploadVideoDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [subcategories, setSubcategories] = useState<string[]>([]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: "", videoUrl: "", description: "", category: "", subcategory: "" },
  });

  const selectedCategory = form.watch("category");

  useEffect(() => {
    if (selectedCategory && VIDEO_CATEGORIES[selectedCategory]) {
      setSubcategories(VIDEO_CATEGORIES[selectedCategory]);
      form.setValue("subcategory", "");
    } else {
      setSubcategories([]);
    }
  }, [selectedCategory, form]);

  useEffect(() => {
    if (!open) {
      form.reset();
      setThumbnailFile(null);
      setThumbnailPreview(null);
      setSubmitting(false);
    }
  }, [open, form]);

  const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) { toast.error("Please select an image"); return; }
      if (file.size > 5 * 1024 * 1024) { toast.error("Image must be less than 5MB"); return; }
      setThumbnailFile(file);
      setThumbnailPreview(URL.createObjectURL(file));
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (!user?.id) { toast.error("Please login"); return; }

    setSubmitting(true);
    try {
      const videoUrl = normalizeUrl(values.videoUrl);
      let thumbnailUrl: string | null = null;

      if (thumbnailFile) {
        const fileName = `${user.id}/${Date.now()}.${thumbnailFile.name.split(".").pop()}`;
        const { error } = await supabase.storage.from("video-thumbnails").upload(fileName, thumbnailFile);
        if (error) throw new Error("Failed to upload thumbnail");
        thumbnailUrl = supabase.storage.from("video-thumbnails").getPublicUrl(fileName).data.publicUrl;
      } else {
        const ytId = tryGetYouTubeId(videoUrl);
        if (ytId) thumbnailUrl = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
      }

      const { error } = await supabase.from("videos").insert({
        title: values.title.trim(),
        video_url: videoUrl,
        thumbnail_url: thumbnailUrl,
        description: values.description?.trim() || null,
        category: values.category,
        subcategory: values.subcategory,
        user_id: user.id,
        views_count: 0, likes_count: 0, comments_count: 0, shares_count: 0, bookmarks_count: 0,
      });
      if (error) throw error;

      toast.success("Video uploaded!");
      onOpenChange(false);
      onUploaded?.();
    } catch (e: any) {
      toast.error(e?.message || "Failed to upload");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Upload Video</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="title" render={({ field }) => (
              <FormItem><FormLabel>Title *</FormLabel><FormControl><Input placeholder="Video title" {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="videoUrl" render={({ field }) => (
              <FormItem><FormLabel>Video URL *</FormLabel><FormControl><Input placeholder="https://youtube.com/watch?v=..." {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <div className="space-y-2">
              <FormLabel>Thumbnail</FormLabel>
              {thumbnailPreview ? (
                <div className="relative w-full h-32 rounded-lg overflow-hidden bg-muted">
                  <img src={thumbnailPreview} alt="Preview" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => { setThumbnailFile(null); setThumbnailPreview(null); }} className="absolute top-2 right-2 bg-black/50 rounded-full p-1"><X className="h-4 w-4 text-white" /></button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-muted-foreground/25 rounded-lg cursor-pointer hover:border-primary/50">
                  <ImageIcon className="h-8 w-8 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">Click to upload</p>
                  <input type="file" accept="image/*" onChange={handleThumbnailChange} className="hidden" />
                </label>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="category" render={({ field }) => (
                <FormItem><FormLabel>Category *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                    <SelectContent>{Object.keys(VIDEO_CATEGORIES).map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="subcategory" render={({ field }) => (
                <FormItem><FormLabel>Subcategory *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value} disabled={!selectedCategory}><FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                    <SelectContent>{subcategories.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select><FormMessage /></FormItem>
              )} />
            </div>
            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea placeholder="Describe your video..." rows={3} {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting}><Upload className="h-4 w-4 mr-2" />{submitting ? "Uploading..." : "Upload"}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
