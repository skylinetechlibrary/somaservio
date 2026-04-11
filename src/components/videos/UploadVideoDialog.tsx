import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Upload, X, Image as ImageIcon, ChevronLeft, ChevronRight, Video, BookOpen, Lightbulb, Heart, Smile, GraduationCap, Users, FolderOpen } from "lucide-react";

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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { 
  EDUCATION_LEVELS, 
  CLASS_LEVELS_BY_EDUCATION, 
  RESOURCE_TYPES, 
  SUBJECTS_BY_CLASS, 
  TERMS 
} from "@/lib/constants";
import type { ClassLevel, ResourceType, EducationLevel } from "@/lib/constants";

// Video categories with icons
const VIDEO_CATEGORIES = [
  { id: "educational", name: "Educational", icon: BookOpen, color: "text-blue-500" },
  { id: "wisdom", name: "Wisdom", icon: Lightbulb, color: "text-amber-500" },
  { id: "motivation", name: "Motivation", icon: Heart, color: "text-red-500" },
  { id: "entertainment", name: "Entertainment", icon: Smile, color: "text-green-500" },
  { id: "seminars", name: "Seminars", icon: GraduationCap, color: "text-purple-500" },
  { id: "teachers_workshops", name: "Teachers' Workshops", icon: Users, color: "text-indigo-500" },
  { id: "others", name: "Others", icon: FolderOpen, color: "text-gray-500" },
] as const;

// Subcategories for non-library-synced categories
const WISDOM_SUBCATEGORIES = ["Proverbs", "Idioms", "Quotes", "Life Skills", "Philosophy", "Mentorship", "Other"];
const MOTIVATION_SUBCATEGORIES = ["Teacher's Motivation", "Learner's Motivation", "Success Stories", "Other"];
const ENTERTAINMENT_SUBCATEGORIES = ["Funny School Times", "Mimes", "MMD Times", "Talent Shows", "Other"];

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
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  
  // Step 1: Category
  const [category, setCategory] = useState<string>("");
  
  // Step 2: Category-specific fields
  const [educationLevel, setEducationLevel] = useState<string>("");
  const [classLevel, setClassLevel] = useState<string>("");
  const [resourceType, setResourceType] = useState<string>("");
  const [subject, setSubject] = useState<string>("");
  const [term, setTerm] = useState<string>("");
  const [subcategory, setSubcategory] = useState<string>("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  
  // Step 3: Video & common fields
  const [videoUrl, setVideoUrl] = useState("");
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState(true);
  const [allowComments, setAllowComments] = useState(true);
  const [allowDownloads, setAllowDownloads] = useState(true);

  // Derived lists from Library
  const classOptions = educationLevel ? CLASS_LEVELS_BY_EDUCATION[educationLevel as keyof typeof CLASS_LEVELS_BY_EDUCATION] || [] : [];
  const subjectOptions = classLevel ? SUBJECTS_BY_CLASS[classLevel as ClassLevel] || [] : [];

  // Reset form on close
  useEffect(() => {
    if (!open) {
      setStep(1);
      setCategory("");
      setEducationLevel("");
      setClassLevel("");
      setResourceType("");
      setSubject("");
      setTerm("");
      setSubcategory("");
      setTitle("");
      setDescription("");
      setVideoUrl("");
      setThumbnailFile(null);
      setThumbnailPreview(null);
      setIsPublic(true);
      setAllowComments(true);
      setAllowDownloads(true);
      setSubmitting(false);
    }
  }, [open]);

  // Reset dependent fields when parent changes
  useEffect(() => {
    setClassLevel("");
    setSubject("");
  }, [educationLevel]);

  useEffect(() => {
    setSubject("");
  }, [classLevel]);

  const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) { toast.error("Please select an image"); return; }
      if (file.size > 5 * 1024 * 1024) { toast.error("Image must be less than 5MB"); return; }
      setThumbnailFile(file);
      setThumbnailPreview(URL.createObjectURL(file));
    }
  };

  const needsLibraryFields = ["educational", "seminars", "teachers_workshops"].includes(category);
  const needsSubcategory = ["wisdom", "motivation", "entertainment"].includes(category);

  const getSubcategoryOptions = () => {
    if (category === "wisdom") return WISDOM_SUBCATEGORIES;
    if (category === "motivation") return MOTIVATION_SUBCATEGORIES;
    if (category === "entertainment") return ENTERTAINMENT_SUBCATEGORIES;
    return [];
  };

  const canProceedStep2 = () => {
    if (needsLibraryFields) {
      if (category === "educational") {
        // Term, topic (title), and description are required for educational
        return educationLevel && classLevel && subject && term && title.trim() && description.trim();
      }
      return educationLevel && classLevel && subject && title.trim();
    }
    if (needsSubcategory) {
      return subcategory && title.trim();
    }
    return title.trim();
  };

  const canProceedStep3 = () => {
    return videoUrl.trim();
  };

  const handleSubmit = async () => {
    if (!user?.id) { toast.error("Please login"); return; }

    setSubmitting(true);
    try {
      const normalizedVideoUrl = normalizeUrl(videoUrl);
      let thumbnailUrl: string | null = null;

      if (thumbnailFile) {
        const fileName = `${user.id}/${Date.now()}.${thumbnailFile.name.split(".").pop()}`;
        const { error } = await supabase.storage.from("video-thumbnails").upload(fileName, thumbnailFile);
        if (error) throw new Error("Failed to upload thumbnail");
        thumbnailUrl = supabase.storage.from("video-thumbnails").getPublicUrl(fileName).data.publicUrl;
      } else {
        const ytId = tryGetYouTubeId(normalizedVideoUrl);
        if (ytId) thumbnailUrl = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
      }

      // Build video data with proper typing
      const videoData = {
        title: title.trim(),
        video_url: normalizedVideoUrl,
        thumbnail_url: thumbnailUrl,
        description: description.trim() || null,
        category,
        subcategory: needsSubcategory ? subcategory : (category === "educational" ? resourceType : null),
        user_id: user.id,
        views_count: 0,
        likes_count: 0,
        comments_count: 0,
        shares_count: 0,
        bookmarks_count: 0,
        level: needsLibraryFields ? educationLevel : null,
        class: needsLibraryFields ? classLevel : null,
        subject: needsLibraryFields ? subject : null,
        topic: (category === "educational" && term) ? term : null,
      };

      const { error } = await supabase.from("videos").insert(videoData);
      if (error) throw error;

      toast.success("Video uploaded successfully!");
      onOpenChange(false);
      onUploaded?.();
    } catch (e: any) {
      toast.error(e?.message || "Failed to upload video");
    } finally {
      setSubmitting(false);
    }
  };

  const renderStep1 = () => (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground text-center">Select video category</p>
      <div className="grid grid-cols-2 gap-3">
        {VIDEO_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isSelected = category === cat.id;
          return (
            <Card
              key={cat.id}
              className={cn(
                "cursor-pointer p-4 transition-all duration-200",
                isSelected 
                  ? "border-primary bg-primary/5 ring-2 ring-primary" 
                  : "border-border hover:border-primary/50 hover:bg-muted/50"
              )}
              onClick={() => setCategory(cat.id)}
            >
              <div className="flex flex-col items-center gap-2 text-center">
                <Icon className={cn("h-6 w-6", cat.color)} />
                <span className="text-sm font-medium">{cat.name}</span>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground text-center mb-2">
        {VIDEO_CATEGORIES.find(c => c.id === category)?.name} Details
      </p>

      {/* Educational / Seminars / Workshops - Library synced fields */}
      {needsLibraryFields && (
        <>
          <div className="space-y-2">
            <Label>Education Level *</Label>
            <Select value={educationLevel} onValueChange={setEducationLevel}>
              <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
              <SelectContent>
                {EDUCATION_LEVELS.map((lvl) => (
                  <SelectItem key={lvl.id} value={lvl.id}>{lvl.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Class *</Label>
            <Select value={classLevel} onValueChange={setClassLevel} disabled={!educationLevel}>
              <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
              <SelectContent>
                {classOptions.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {category === "educational" && (
            <div className="space-y-2 bg-primary/5 rounded-lg p-3 border border-primary/20">
              <Label className="text-xs text-muted-foreground">Resource Type</Label>
              <p className="text-sm font-medium">Video Lessons (auto-set)</p>
            </div>
          )}

          <div className="space-y-2">
            <Label>Subject *</Label>
            <Select value={subject} onValueChange={setSubject} disabled={!classLevel}>
              <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
              <SelectContent>
                {subjectOptions.map((subj) => (
                  <SelectItem key={subj} value={subj}>{subj}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {category === "educational" && (
            <div className="space-y-2">
              <Label>Term *</Label>
              <Select value={term} onValueChange={setTerm}>
                <SelectTrigger><SelectValue placeholder="Select term" /></SelectTrigger>
                <SelectContent>
                  {TERMS.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </>
      )}

      {/* Wisdom / Motivation / Entertainment - Subcategory */}
      {needsSubcategory && (
        <div className="space-y-2">
          <Label>Subcategory *</Label>
          <Select value={subcategory} onValueChange={setSubcategory}>
            <SelectTrigger><SelectValue placeholder="Select subcategory" /></SelectTrigger>
            <SelectContent>
              {getSubcategoryOptions().map((sub) => (
                <SelectItem key={sub} value={sub}>{sub}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Title (all categories) */}
      <div className="space-y-2">
        <Label>Title / Topic *</Label>
      {/* Title / Topic */}
      <div className="space-y-2">
        <Label>{category === "educational" ? "Topic / Title *" : "Title / Topic *"}</Label>
        <Input 
          placeholder={category === "educational" ? "e.g. Introduction to Fractions" : "Enter video title"}
          value={title} 
          onChange={(e) => setTitle(e.target.value)} 
        />
      </div>

      {/* Description */}
      {(category === "educational" || ["wisdom", "entertainment", "others"].includes(category)) && (
        <div className="space-y-2">
          <Label>Description {category === "educational" ? "*" : "(optional)"}</Label>
          <Textarea 
            placeholder={category === "educational" ? "Describe what this lesson covers..." : "Describe your video..."}
            rows={3} 
            value={description} 
            onChange={(e) => setDescription(e.target.value)} 
          />
        </div>
      )}
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground text-center mb-2">Video & Settings</p>

      {/* Video URL */}
      <div className="space-y-2">
        <Label>Video URL *</Label>
        <Input 
          placeholder="https://youtube.com/watch?v=... or video link" 
          value={videoUrl} 
          onChange={(e) => setVideoUrl(e.target.value)} 
        />
        <p className="text-xs text-muted-foreground">YouTube, Vimeo, TikTok, Facebook, Dailymotion, Google Drive, or direct video URL</p>
      </div>

      {/* Thumbnail */}
      <div className="space-y-2">
        <Label>Thumbnail</Label>
        {thumbnailPreview ? (
          <div className="relative w-full h-32 rounded-lg overflow-hidden bg-muted">
            <img src={thumbnailPreview} alt="Preview" className="w-full h-full object-cover" />
            <button 
              type="button" 
              onClick={() => { setThumbnailFile(null); setThumbnailPreview(null); }} 
              className="absolute top-2 right-2 bg-black/50 rounded-full p-1"
            >
              <X className="h-4 w-4 text-white" />
            </button>
          </div>
        ) : (
          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-muted-foreground/25 rounded-lg cursor-pointer hover:border-primary/50">
            <ImageIcon className="h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">Click to upload thumbnail</p>
            <p className="text-xs text-muted-foreground">Auto-generated for YouTube</p>
            <input type="file" accept="image/*" onChange={handleThumbnailChange} className="hidden" />
          </label>
        )}
      </div>

      {/* Visibility & Settings */}
      <div className="space-y-3 pt-2 border-t">
        <div className="flex items-center justify-between">
          <Label>Public video</Label>
          <Switch checked={isPublic} onCheckedChange={setIsPublic} />
        </div>
        <div className="flex items-center justify-between">
          <Label>Allow comments</Label>
          <Switch checked={allowComments} onCheckedChange={setAllowComments} />
        </div>
        <div className="flex items-center justify-between">
          <Label>Allow downloads</Label>
          <Switch checked={allowDownloads} onCheckedChange={setAllowDownloads} />
        </div>
      </div>
    </div>
  );

  const totalSteps = 3;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Video className="h-5 w-5 text-primary" />
            Upload Video
            <span className="ml-auto text-sm font-normal text-muted-foreground">
              Step {step} of {totalSteps}
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Progress indicator */}
        <div className="flex gap-1 mb-2">
          {[1, 2, 3].map((s) => (
            <div 
              key={s} 
              className={cn(
                "h-1 flex-1 rounded-full transition-colors",
                s <= step ? "bg-primary" : "bg-muted"
              )} 
            />
          ))}
        </div>

        {/* Step content */}
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}

        <DialogFooter className="flex gap-2 pt-4">
          {step > 1 && (
            <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Back
            </Button>
          )}
          {step < totalSteps ? (
            <Button 
              type="button" 
              onClick={() => setStep(step + 1)}
              disabled={step === 1 ? !category : !canProceedStep2()}
              className="flex-1"
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button 
              type="button" 
              onClick={handleSubmit}
              disabled={submitting || !canProceedStep3()}
              className="flex-1"
            >
              <Upload className="h-4 w-4 mr-2" />
              {submitting ? "Uploading..." : "Upload Video"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
