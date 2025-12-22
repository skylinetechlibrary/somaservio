import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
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

const schema = z.object({
  title: z.string().min(2, "Title is required"),
  videoUrl: z.string().min(5, "Video URL is required"),
  thumbnailUrl: z.string().optional(),
  description: z.string().optional(),
  schoolId: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

type SchoolOption = { id: string; name: string };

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
    if (url.includes("youtu.be/")) {
      return url.split("youtu.be/")[1]?.split("?")[0] ?? null;
    }
    if (url.includes("youtube.com")) {
      const u = new URL(url);
      return u.searchParams.get("v");
    }
    return null;
  } catch {
    return null;
  }
}

export default function UploadVideoDialog({
  open,
  onOpenChange,
  user,
  onUploaded,
}: UploadVideoDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [schools, setSchools] = useState<SchoolOption[]>([]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "",
      videoUrl: "",
      thumbnailUrl: "",
      description: "",
      schoolId: "",
    },
  });

  const canPickSchool = useMemo(() => schools.length > 0, [schools.length]);

  useEffect(() => {
    if (!open) return;
    if (!user?.id) return;

    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("schools")
        .select("id, name")
        .eq("owner_id", user.id)
        .order("name", { ascending: true });

      if (cancelled) return;
      if (error) {
        console.error("Error fetching schools:", error);
        setSchools([]);
        return;
      }
      setSchools((data || []) as SchoolOption[]);
    })();

    return () => {
      cancelled = true;
    };
  }, [open, user?.id]);

  useEffect(() => {
    if (!open) {
      form.reset();
      setSubmitting(false);
    }
  }, [open, form]);

  const onSubmit = async (values: FormValues) => {
    if (!user?.id) {
      toast.error("Please login to upload videos");
      onOpenChange(false);
      return;
    }

    setSubmitting(true);
    try {
      const videoUrl = normalizeUrl(values.videoUrl);
      const thumbnailUrlRaw = values.thumbnailUrl?.trim();
      const ytId = tryGetYouTubeId(videoUrl);
      const thumbnailUrl =
        thumbnailUrlRaw && thumbnailUrlRaw.length > 0
          ? normalizeUrl(thumbnailUrlRaw)
          : ytId
            ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
            : null;

      const payload = {
        title: values.title.trim(),
        video_url: videoUrl,
        description: values.description?.trim() ? values.description.trim() : null,
        thumbnail_url: thumbnailUrl,
        school_id: values.schoolId?.trim() ? values.schoolId.trim() : null,
        user_id: user.id,
        // Ensure non-null counters to avoid insert errors
        views_count: 0,
        likes_count: 0,
        comments_count: 0,
        shares_count: 0,
        bookmarks_count: 0,
      };

      const { error } = await supabase.from("videos").insert(payload);
      if (error) throw error;

      toast.success("Video uploaded");
      onOpenChange(false);
      onUploaded?.();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Failed to upload video");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload a video</DialogTitle>
          <DialogDescription>
            Paste a YouTube link or a direct video URL.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. P.7 English: Comprehension" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="videoUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Video URL</FormLabel>
                  <FormControl>
                    <Input placeholder="https://youtube.com/watch?v=..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="thumbnailUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Thumbnail URL (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="https://..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {canPickSchool && (
              <FormField
                control={form.control}
                name="schoolId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Attach to your school (optional)</FormLabel>
                    <Select value={field.value || ""} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select school" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {schools.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Short description..."
                      className="min-h-[90px]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Uploading..." : "Upload"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
