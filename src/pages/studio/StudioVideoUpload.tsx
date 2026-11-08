import { useState, useRef, useEffect, useMemo } from "react";
import { useFieldsDraft } from "@/hooks/useFormDraft";
import DraftRecoveryBar from "@/components/forms/DraftRecoveryBar";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { startR2Upload, sha256Hex, type UploadProgress } from "@/lib/r2-upload";
import { startResumableUpload, MULTIPART_THRESHOLD, loadPersisted, fileFingerprint } from "@/lib/r2-multipart";
import { R2UploadProgress, type UploadStatus } from "@/components/studio/R2UploadProgress";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertTriangle, UploadCloud, Link2, CheckCircle2, ShieldCheck, Loader2,
  ChevronLeft, ChevronRight, Sparkles, Clock, Film,
} from "lucide-react";
import { useUserLevel } from "@/hooks/useUserLevel";
import { useSyllabusSubjects } from "@/hooks/useSyllabus";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { usePublishTargets } from "@/hooks/usePublishTargets";
import PublishAsSelector from "@/components/publish/PublishAsSelector";

import { CLASS_LEVELS_BY_EDUCATION, EDUCATION_LEVELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useSchoolOwnerStatus } from "@/hooks/useSchoolOwnerStatus";

const EMBED_RX = {
  youtube: /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i,
  vimeo: /vimeo\.com\/(\d+)/i,
  facebook: /facebook\.com\/.+\/videos?\/(\d+)/i,
  tiktok: /tiktok\.com\//i,
};

type WizardStep = 1 | 2 | 3;
type CopyrightStatus = "idle" | "checking" | "clear" | "duplicate-self" | "duplicate-other" | "suspected";

const AUDIENCE_OPTIONS = [
  { id: "public", label: "Public" },
  { id: "teachers", label: "Teachers" },
  { id: "learners", label: "Learners / Students" },
  { id: "schools", label: "Schools" },
  { id: "parents", label: "Parents" },
  { id: "providers", label: "Service Providers" },
  { id: "creators", label: "Creators" },
];

const CATEGORIES = [
  "Educational", "Lesson", "Tutorial", "Revision", "Seminar",
  "Workshop", "Motivation", "Wisdom", "Entertainment", "Others",
];

const stepLabels: Record<WizardStep, string> = {
  1: "Video Details",
  2: "Copyright Check",
  3: "Visibility & Publishing",
};

function fmtDur(s?: number) {
  if (!s || !isFinite(s)) return "—";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function StudioVideoUpload({ onDone, defaultSchoolId }: { onDone?: () => void; defaultSchoolId?: string | null } = {}) {
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const returnTo = sp.get("returnTo") || "/studio/videos";
  const embedded = !!onDone;
  const goBack = () => (onDone ? onDone() : navigate(returnTo));
  const qc = useQueryClient();
  const { channel, scopeSchoolId } = useStudioChannel();
  const { targets: publishTargets } = usePublishTargets();

  const [publishSchoolId, setPublishSchoolId] = useState<string | null>(
    defaultSchoolId !== undefined
      ? defaultSchoolId
      : (channel?.type === "school" || channel?.type === "teacher") ? (scopeSchoolId ?? null) : null
  );

  const { isBlockedByPendingSchool, pendingSchool } = useSchoolOwnerStatus();

  if (isBlockedByPendingSchool) {
    return (
      <div className="container mx-auto max-w-lg px-4 py-16 text-center">
        <div className="mx-auto mb-4 h-14 w-14 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-semibold mb-2">Uploads are locked</h1>
        <p className="text-sm text-muted-foreground mb-6">
          {pendingSchool
            ? `"${pendingSchool.name}" is still under review. You can upload videos once your school is approved.`
            : "You can upload videos once your school is approved."}
        </p>
        <Button onClick={goBack}>Back</Button>
      </div>
    );
  }


  const [step, setStep] = useState<WizardStep>(1);
  const [mode, setMode] = useState<"upload" | "embed">("upload");

  // Upload
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [resumable, setResumable] = useState(false);
  const handleRef = useRef<{ abort?: () => void; pause?: () => void; resume?: () => void; cancel?: () => Promise<void> } | null>(null);
  const uploadPathRef = useRef<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [hash, setHash] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ duration?: number; resolution?: string } | null>(null);

  const [embedUrl, setEmbedUrl] = useState("");

  // Details
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const { level: userLevel, loading: levelLoading } = useUserLevel();
  const educationLevel = userLevel ?? "";
  const educationLevelLabel = useMemo(
    () => EDUCATION_LEVELS.find(l => l.id === educationLevel)?.name ?? "",
    [educationLevel],
  );
  const classOptions = useMemo(
    () => (educationLevel ? (CLASS_LEVELS_BY_EDUCATION as any)[educationLevel] ?? [] : []) as Array<{ id: string; name: string }>,
    [educationLevel],
  );
  const [classLevel, setClassLevel] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [themeId, setThemeId] = useState("");
  const [topicId, setTopicId] = useState("");
  const { subjects } = useSyllabusSubjects(classLevel || undefined);
  const [themes, setThemes] = useState<Array<{ id: string; name: string }>>([]);
  const [topics, setTopics] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => { setSubjectId(""); setThemeId(""); setTopicId(""); }, [classLevel]);
  useEffect(() => {
    setThemeId(""); setTopicId("");
    if (!subjectId) { setThemes([]); setTopics([]); return; }
    (async () => {
      const { data: th } = await (supabase as any).from("syllabus_themes")
        .select("id, name, display_order").eq("subject_id", subjectId).order("display_order");
      setThemes(th || []);
    })();
  }, [subjectId]);
  useEffect(() => {
    setTopicId("");
    if (!subjectId) { setTopics([]); return; }
    (async () => {
      let q = (supabase as any).from("syllabus_topics")
        .select("id, name, theme_id, display_order").eq("subject_id", subjectId);
      if (themes.length > 0) { if (!themeId) { setTopics([]); return; } q = q.eq("theme_id", themeId); }
      else { q = q.is("theme_id", null); }
      const { data } = await q.order("display_order");
      setTopics(data || []);
    })();
  }, [subjectId, themeId, themes.length]);

  const subject = subjects.find(s => s.id === subjectId)?.name ?? "";
  const hasThemes = themes.length > 0;

  const [language, setLanguage] = useState("English");
  const [tags, setTags] = useState("");
  const [category, setCategory] = useState("Educational");
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);

  // Copyright
  const [copyrightStatus, setCopyrightStatus] = useState<CopyrightStatus>("idle");
  const [copyrightMsg, setCopyrightMsg] = useState<string>("");
  const [duplicateVideo, setDuplicateVideo] = useState<{ id: string; title: string; user_id: string } | null>(null);
  const [copyrightAck, setCopyrightAck] = useState(false);

  // Visibility
  const [visibility, setVisibility] = useState<"public" | "unlisted" | "private">("public");
  const [audience, setAudience] = useState<string[]>(["public"]);
  const [allowComments, setAllowComments] = useState(true);
  const [allowDownloads, setAllowDownloads] = useState(false);
  const [allowSharing, setAllowSharing] = useState(true);
  const [allowEmbedding, setAllowEmbedding] = useState(true);
  const [showLikes, setShowLikes] = useState(true);
  const [notifyFollowers, setNotifyFollowers] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<"now" | "draft" | "scheduled">("now");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [relatedIds, setRelatedIds] = useState<string[]>([]);
  const [relatedOptions, setRelatedOptions] = useState<Array<{ id: string; title: string }>>([]);

  // Unsaved-work protection — metadata only, never the video/thumbnail files.
  const draft = useFieldsDraft("video-upload", {
    title: [title, setTitle],
    description: [description, setDescription],
    embedUrl: [embedUrl, setEmbedUrl],
    classLevel: [classLevel, setClassLevel],
    subjectId: [subjectId, setSubjectId],
    themeId: [themeId, setThemeId],
    topicId: [topicId, setTopicId],
    language: [language, setLanguage],
    tags: [tags, setTags],
    category: [category, setCategory],
    visibility: [visibility, setVisibility as any],
    audience: [audience, setAudience],
    scheduleMode: [scheduleMode, setScheduleMode as any],
    scheduleDate: [scheduleDate, setScheduleDate],
    scheduleTime: [scheduleTime, setScheduleTime],
    relatedIds: [relatedIds, setRelatedIds],
  });

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("videos")
        .select("id,title").eq("user_id", user.id)
        .order("created_at", { ascending: false }).limit(20);
      setRelatedOptions(data || []);
    })();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    };
  }, [previewUrl, thumbnailPreview]);

  const detectEmbedKind = (url: string) => {
    if (EMBED_RX.tiktok.test(url)) return "tiktok";
    if (EMBED_RX.youtube.test(url)) return "youtube";
    if (EMBED_RX.vimeo.test(url)) return "vimeo";
    if (EMBED_RX.facebook.test(url)) return "facebook";
    return null;
  };

  const handleFile = async (f: File) => {
    setFile(f);
    setStatus("idle");
    setProgress(null);
    setUploadedUrl(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
    const [h, m] = await Promise.all([
      sha256Hex(f),
      new Promise<{ duration?: number; resolution?: string }>((resolve) => {
        const v = document.createElement("video");
        v.preload = "metadata";
        v.onloadedmetadata = () => resolve({ duration: v.duration, resolution: `${v.videoWidth}x${v.videoHeight}` });
        v.onerror = () => resolve({});
        v.src = url;
      }),
    ]);
    setHash(h);
    setMeta(m);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
  };

  const handleThumb = (f: File | null) => {
    if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview);
    setThumbnail(f);
    setThumbnailPreview(f ? URL.createObjectURL(f) : null);
  };

  const beginUpload = async () => {
    if (!file) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Please sign in"); return; }

    let path = uploadPathRef.current;
    if (!path) {
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith("r2mp:")) continue;
        try {
          const s = JSON.parse(localStorage.getItem(key)!);
          if (s.bucket === "library-resources" && s.totalSize === file.size && key.includes(`|${file.size}|${file.lastModified}|${file.name}`)) {
            path = s.path; break;
          }
        } catch {}
      }
      uploadPathRef.current = path;
    }

    const useMultipart = file.size > MULTIPART_THRESHOLD;
    setResumable(useMultipart);
    setStatus("uploading");

    if (useMultipart) {
      const persisted = loadPersisted(fileFingerprint(file, "library-resources", path));
      if (persisted?.parts.length) toast.info(`Resuming — ${persisted.parts.length} parts done`);
      const h = startResumableUpload({
        bucket: "library-resources", path, file,
        contentType: file.type || "video/mp4",
        onProgress: setProgress, onState: (s) => setStatus(s as UploadStatus),
      });
      handleRef.current = h;
      try {
        const { publicUrl } = await h.promise;
        setUploadedUrl(publicUrl);
        setStatus("ready");
      } catch (e: any) {
        if (e.message === "cancelled") setStatus("idle");
        else { setStatus("failed"); toast.error(e.message ?? "Upload failed"); }
      }
    } else {
      const h = startR2Upload({
        bucket: "library-resources", path, file,
        contentType: file.type || "video/mp4",
        onProgress: setProgress,
      });
      handleRef.current = { abort: h.abort };
      try {
        const { publicUrl } = await h.promise;
        setUploadedUrl(publicUrl);
        setStatus("ready");
      } catch (e: any) {
        if (e.message !== "aborted") { setStatus("failed"); toast.error(e.message ?? "Upload failed"); }
        else setStatus("idle");
      }
    }
  };

  const runCopyrightCheck = async () => {
    setCopyrightStatus("checking");
    setCopyrightMsg("");
    setDuplicateVideo(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const checks: Array<Promise<any>> = [];
      if (hash) {
        checks.push(Promise.resolve(supabase.from("videos").select("id,title,user_id").eq("content_hash", hash).limit(1).maybeSingle()));
      }
      if (file?.name) {
        checks.push(Promise.resolve(supabase.from("videos").select("id,title,user_id").eq("original_filename", file.name).eq("user_id", user!.id).limit(1).maybeSingle()));
      }
      const results = await Promise.all(checks);
      const dup = results.map((r: any) => r?.data).find(Boolean);
      if (dup) {
        setDuplicateVideo(dup);
        if (dup.user_id === user!.id) {
          setCopyrightStatus("duplicate-self");
          setCopyrightMsg(`You already uploaded "${dup.title}". Choose Replace, Keep both, or Cancel.`);
        } else {
          setCopyrightStatus("duplicate-other");
          setCopyrightMsg("This video already exists on SOMA KONNECT and is owned by another creator.");
        }
        return;
      }
      // TODO: audio fingerprint (future)
      setCopyrightStatus("clear");
      setCopyrightMsg("No copyright issues found.");
    } catch (e: any) {
      setCopyrightStatus("suspected");
      setCopyrightMsg(e?.message ?? "Copyright check failed. Review your video.");
    }
  };

  useEffect(() => {
    if (step === 2 && copyrightStatus === "idle") {
      if (mode === "upload" && uploadedUrl) runCopyrightCheck();
      else if (mode === "embed") { setCopyrightStatus("clear"); setCopyrightMsg("Embedded videos are hosted externally."); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const toggleAudience = (id: string) =>
    setAudience(a => a.includes(id) ? a.filter(x => x !== id) : [...a, id]);
  const toggleRelated = (id: string) =>
    setRelatedIds(a => a.includes(id) ? a.filter(x => x !== id) : [...a, id]);

  const canProceed1 = () => {
    if (mode === "upload" && status !== "ready") return false;
    if (mode === "embed") {
      const k = detectEmbedKind(embedUrl);
      if (!k || k === "tiktok") return false;
    }
    if (!title.trim()) return false;
    if (!educationLevel || !classLevel || !subjectId) return false;
    if (hasThemes && !themeId) return false;
    return true;
  };
  const canProceed2 = () => {
    if (copyrightStatus === "clear") return copyrightAck;
    if (copyrightStatus === "duplicate-self") return copyrightAck; // "keep both"
    return false;
  };

  const publish = async (saveDraft = false) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Please sign in"); return; }

    let videoUrl: string | null = null;
    if (mode === "upload") {
      if (!uploadedUrl) { toast.error("Upload the video first"); return; }
      videoUrl = uploadedUrl;
    } else {
      const k = detectEmbedKind(embedUrl);
      if (!k || k === "tiktok") { toast.error("Unsupported embed link"); return; }
      videoUrl = embedUrl;
    }

    let thumbUrl: string | null = null;
    if (thumbnail) {
      try {
        const path = `${user.id}/thumb-${Date.now()}-${thumbnail.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const h = startR2Upload({ bucket: "video-thumbnails", path, file: thumbnail, contentType: thumbnail.type });
        const r = await h.promise;
        thumbUrl = r.publicUrl;
      } catch (e: any) { toast.error(`Thumbnail upload failed: ${e.message}`); }
    }

    const themeName = themes.find(t => t.id === themeId)?.name ?? null;
    const topicName = topics.find(t => t.id === topicId)?.name ?? null;
    const scheduledAt = scheduleMode === "scheduled" && scheduleDate && scheduleTime
      ? new Date(`${scheduleDate}T${scheduleTime}`).toISOString() : null;
    const isDraft = saveDraft || scheduleMode === "draft";
    const statusVal = isDraft ? "draft" : scheduleMode === "scheduled" ? "scheduled" : "published";
    const publishedAt = statusVal === "published" ? new Date().toISOString() : null;

    // Publish-As target (explicit selection wins; falls back to the studio channel).
    // The database independently re-validates membership + school approval.
    const schoolBinding = publishSchoolId ?? ((channel?.type === "school" || channel?.type === "teacher") ? scopeSchoolId : null);


    const tagsArr = tags.split(",").map(s => s.trim()).filter(Boolean);

    const payload: any = {
      title: title.trim(),
      description: description || null,
      video_url: videoUrl,
      thumbnail_url: thumbUrl,
      level: educationLevel,
      class: classLevel,
      subject: subject || null,
      subject_id: subjectId || null,
      theme: themeName,
      theme_id: themeId || null,
      topic_name: topicName,
      topic_id: topicId || null,
      category,
      language,
      tags: tagsArr,
      audience,
      visibility,
      status: statusVal,
      is_draft: isDraft,
      allow_comments: allowComments,
      allow_downloads: allowDownloads,
      allow_sharing: allowSharing,
      allow_embedding: allowEmbedding,
      show_likes: showLikes,
      notify_followers: notifyFollowers,
      featured, pinned,
      scheduled_at: scheduledAt,
      published_at: publishedAt,
      related_video_ids: relatedIds,
      school_id: schoolBinding,
      published_school_id: schoolBinding,
      published_as: schoolBinding ? "school" : "user",
      owner_user_id: user?.id ?? null,

      copyright_acknowledged_at: new Date().toISOString(),
      processing_status: "ready",
    };
    if (mode === "upload") {
      payload.content_hash = hash;
      payload.original_filename = file?.name;
      payload.file_size = file?.size;
      payload.resolution = meta?.resolution;
      payload.duration_seconds = meta?.duration ?? null;
    }

    // Handle "replace existing" for self-duplicates
    if (copyrightStatus === "duplicate-self" && duplicateVideo && !isDraft) {
      // For now, "keep both" = insert new record. Replace path can be added via a menu later.
    }

    const { error } = await supabase.from("videos").insert(payload);
    if (error) { toast.error(error.message); return; }

    // Invalidate all Studio queries so newly-published video appears instantly.
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["studio-videos-list"] }),
      qc.invalidateQueries({ queryKey: ["studio-videos"] }),
      qc.invalidateQueries({ queryKey: ["studio-dashboard"] }),
      qc.invalidateQueries({ queryKey: ["studio-content"] }),
      qc.invalidateQueries({ queryKey: ["creator-overview"] }),
      qc.invalidateQueries({ queryKey: ["creator-engagement"] }),
    ]);

    draft.clear();
    toast.success(isDraft ? "Saved as draft" : scheduleMode === "scheduled" ? "Video scheduled" : "Video published");
    goBack();
  };

  /* -------- Preview panel (sticky, right side) -------- */
  const PreviewPanel = () => (
    <Card className="p-3 space-y-3 sticky top-4">
      <div className="aspect-video bg-muted rounded-md overflow-hidden flex items-center justify-center">
        {previewUrl ? (
          <video src={previewUrl} controls className="w-full h-full object-contain bg-black" />
        ) : thumbnailPreview ? (
          <img src={thumbnailPreview} alt="Thumbnail" className="w-full h-full object-cover" />
        ) : (
          <div className="text-xs text-muted-foreground flex flex-col items-center gap-1">
            <Film className="h-6 w-6" />
            No preview yet
          </div>
        )}
      </div>
      <div className="space-y-1 text-sm">
        <div className="font-medium truncate">{title || "Untitled video"}</div>
        {file && <div className="text-xs text-muted-foreground truncate">{file.name}</div>}
        <div className="flex flex-wrap gap-1 text-[10px]">
          <Badge variant="secondary" className="uppercase">{status}</Badge>
          <Badge variant="outline">{visibility}</Badge>
          {audience.slice(0, 2).map(a => <Badge key={a} variant="outline">{a}</Badge>)}
          {audience.length > 2 && <Badge variant="outline">+{audience.length - 2}</Badge>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
        <div>Duration<div className="text-foreground font-medium">{fmtDur(meta?.duration)}</div></div>
        <div>Resolution<div className="text-foreground font-medium">{meta?.resolution ?? "—"}</div></div>
        <div>Size<div className="text-foreground font-medium">{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : "—"}</div></div>
        <div>Category<div className="text-foreground font-medium truncate">{category}</div></div>
      </div>
      {progress && (status === "uploading" || status === "paused") && (
        <div className="text-xs text-muted-foreground tabular-nums">
          {progress.percent.toFixed(1)}% • {status}
        </div>
      )}
      {copyrightStatus === "checking" && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" /> Checking copyright…
        </div>
      )}
      {copyrightStatus === "clear" && (
        <div className="flex items-center gap-2 text-xs text-emerald-600"><CheckCircle2 className="h-3 w-3" /> Copyright clear</div>
      )}
    </Card>
  );

  /* -------- Stepper -------- */
  const Stepper = () => (
    <div className="flex items-center gap-2">
      {[1, 2, 3].map((n) => (
        <div key={n} className="flex items-center gap-2 flex-1">
          <div className={cn(
            "h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0",
            n < step ? "bg-emerald-500 text-white" : n === step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}>
            {n < step ? <CheckCircle2 className="h-4 w-4" /> : n}
          </div>
          <div className="hidden sm:block text-xs">
            <div className={cn("font-medium", n === step ? "text-foreground" : "text-muted-foreground")}>Step {n}</div>
            <div className="text-muted-foreground truncate">{stepLabels[n as WizardStep]}</div>
          </div>
          {n < 3 && <div className={cn("h-px flex-1 mx-1", n < step ? "bg-emerald-500" : "bg-border")} />}
        </div>
      ))}
    </div>
  );

  return (
    <div className="max-w-7xl">
      <div className="mb-4 flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Upload video</h1>
          <p className="text-sm text-muted-foreground">
            Publishing to:{" "}
            <span className="font-medium text-foreground">
              {publishSchoolId ? (publishTargets.find(t => t.schoolId === publishSchoolId)?.name ?? channel?.name) : "My Profile"}
            </span>
          </p>
        </div>

        {!embedded && returnTo !== "/studio/videos" && (
          <Button asChild variant="outline" size="sm">
            <Link to={returnTo}><ChevronLeft className="h-4 w-4 mr-1" />Back to Dashboard</Link>
          </Button>
        )}
      </div>
      {draft.hasDraft && (
        <div className="mb-4">
          <DraftRecoveryBar
            onRestore={draft.restoreInto}
            onDiscard={draft.discard}
            label="You have an unsaved video draft. Restore the details?"
          />
        </div>
      )}
      <PublishAsSelector
        value={publishSchoolId}
        onChange={setPublishSchoolId}
        className="mb-5 rounded-xl border border-border bg-card p-4"
      />

      <div className="mb-5"><Stepper /></div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr,340px] gap-5">
        <div className="space-y-4">
          {/* STEP 1 — VIDEO DETAILS */}
          {step === 1 && (
            <>
              <Tabs value={mode} onValueChange={(v) => setMode(v as any)}>
                <TabsList>
                  <TabsTrigger value="upload"><UploadCloud className="h-4 w-4 mr-1" />Upload file</TabsTrigger>
                  <TabsTrigger value="embed"><Link2 className="h-4 w-4 mr-1" />Embed link</TabsTrigger>
                </TabsList>

                <TabsContent value="upload" className="space-y-4">
                  <Card className="p-4 space-y-3">
                    <Label>Video file</Label>
                    <Input type="file" accept="video/*" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
                    {file && status === "idle" && (
                      <Button onClick={beginUpload}><UploadCloud className="h-4 w-4 mr-1" />Start upload</Button>
                    )}
                    <R2UploadProgress
                      p={progress} status={status} resumable={resumable}
                      onPause={() => handleRef.current?.pause?.()}
                      onResume={() => handleRef.current?.resume?.()}
                      onCancel={() => { handleRef.current?.cancel?.() ?? handleRef.current?.abort?.(); }}
                      onRetry={beginUpload}
                    />
                  </Card>
                </TabsContent>

                <TabsContent value="embed" className="space-y-4">
                  <Card className="p-4 space-y-3">
                    <Label>Embed URL</Label>
                    <Input placeholder="https://youtube.com/watch?v=… or vimeo.com/… or facebook.com/…" value={embedUrl} onChange={(e) => setEmbedUrl(e.target.value)} />
                    {embedUrl && EMBED_RX.tiktok.test(embedUrl) && (
                      <Alert variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertDescription>TikTok embeds are not supported.</AlertDescription></Alert>
                    )}
                    <div className="text-xs text-muted-foreground">Supported: YouTube, Vimeo, Facebook.</div>
                  </Card>
                </TabsContent>
              </Tabs>

              <Card className="p-4 space-y-3">
                <div className="font-medium">Video details</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <Label>Title *</Label>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Description</Label>
                    <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
                  </div>
                  <div>
                    <Label>Category</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Language</Label>
                    <Input value={language} onChange={(e) => setLanguage(e.target.value)} />
                  </div>
                  <div>
                    <Label>Education level</Label>
                    <Input value={levelLoading ? "Loading…" : (educationLevelLabel || "Not set on your profile")} disabled readOnly />
                  </div>
                  <div>
                    <Label>Class *</Label>
                    <Select value={classLevel} onValueChange={setClassLevel} disabled={!educationLevel}>
                      <SelectTrigger><SelectValue placeholder={educationLevel ? "Select class" : "Set level on profile"} /></SelectTrigger>
                      <SelectContent>{classOptions.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Subject *</Label>
                    <Select value={subjectId} onValueChange={setSubjectId} disabled={!classLevel || subjects.length === 0}>
                      <SelectTrigger><SelectValue placeholder={!classLevel ? "Select class first" : subjects.length === 0 ? "No subjects" : "Select subject"} /></SelectTrigger>
                      <SelectContent>{subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  {hasThemes && (
                    <div>
                      <Label>Theme *</Label>
                      <Select value={themeId} onValueChange={setThemeId}>
                        <SelectTrigger><SelectValue placeholder="Select theme" /></SelectTrigger>
                        <SelectContent>{themes.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  )}
                  {topics.length > 0 && (
                    <div>
                      <Label>Topic</Label>
                      <Select value={topicId} onValueChange={setTopicId}>
                        <SelectTrigger><SelectValue placeholder="Select topic" /></SelectTrigger>
                        <SelectContent>{topics.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <Label>Tags (comma-separated)</Label>
                    <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="algebra, equations, p7" />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Custom thumbnail</Label>
                    <Input type="file" accept="image/*" onChange={(e) => handleThumb(e.target.files?.[0] ?? null)} />
                  </div>
                </div>
              </Card>
            </>
          )}

          {/* STEP 2 — COPYRIGHT */}
          {step === 2 && (
            <Card className="p-5 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <div className="font-semibold">Copyright review</div>
              </div>

              {copyrightStatus === "idle" && (
                <div className="text-sm text-muted-foreground">Preparing check…</div>
              )}
              {copyrightStatus === "checking" && (
                <div className="flex items-center gap-3 py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  <div>
                    <div className="font-medium text-sm">Checking your content…</div>
                    <div className="text-xs text-muted-foreground">Comparing video hash, metadata and filenames.</div>
                  </div>
                </div>
              )}
              {copyrightStatus === "clear" && (
                <Alert>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <AlertDescription>{copyrightMsg}</AlertDescription>
                </Alert>
              )}
              {copyrightStatus === "duplicate-other" && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    {copyrightMsg} Publishing is blocked.
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => goBack()}>Cancel upload</Button>
                      <Button size="sm" variant="outline" onClick={() => { setStep(1); setFile(null); setUploadedUrl(null); setHash(null); setCopyrightStatus("idle"); }}>Replace video</Button>
                    </div>
                  </AlertDescription>
                </Alert>
              )}
              {copyrightStatus === "duplicate-self" && (
                <Alert>
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  <AlertDescription>
                    {copyrightMsg}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => { publish(false); }}>Keep both</Button>
                      <Button size="sm" variant="outline" onClick={() => publish(true)}>Save as Draft</Button>
                      <Button size="sm" variant="ghost" onClick={() => goBack()}>Cancel</Button>
                    </div>
                  </AlertDescription>
                </Alert>
              )}
              {copyrightStatus === "suspected" && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>Possible copyright detected. {copyrightMsg}</AlertDescription>
                </Alert>
              )}

              {(copyrightStatus === "clear" || copyrightStatus === "duplicate-self") && (
                <label className="flex items-start gap-2 text-sm cursor-pointer pt-2 border-t">
                  <Checkbox checked={copyrightAck} onCheckedChange={(v) => setCopyrightAck(!!v)} />
                  <span>I own this content or have permission to publish it, and I accept SOMA KONNECT's copyright policy.</span>
                </label>
              )}
            </Card>
          )}

          {/* STEP 3 — VISIBILITY */}
          {step === 3 && (
            <div className="space-y-4">
              <Card className="p-4 space-y-3">
                <div className="font-medium flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" />Related videos</div>
                <div className="text-xs text-muted-foreground">Connect to a series, part 2, or a related tutorial.</div>
                {relatedOptions.length === 0 ? (
                  <div className="text-sm text-muted-foreground">No previous videos to connect.</div>
                ) : (
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {relatedOptions.map(v => (
                      <label key={v.id} className="flex items-center gap-2 text-sm py-1 cursor-pointer hover:bg-muted/40 rounded px-2">
                        <Checkbox checked={relatedIds.includes(v.id)} onCheckedChange={() => toggleRelated(v.id)} />
                        <span className="truncate">{v.title}</span>
                      </label>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-4 space-y-3">
                <div className="font-medium">Who can see this video</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {AUDIENCE_OPTIONS.map(a => (
                    <label key={a.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox checked={audience.includes(a.id)} onCheckedChange={() => toggleAudience(a.id)} />
                      <span>{a.label}</span>
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t">
                  <div>
                    <Label>Visibility</Label>
                    <Select value={visibility} onValueChange={(v) => setVisibility(v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="public">Public</SelectItem>
                        <SelectItem value="unlisted">Unlisted</SelectItem>
                        <SelectItem value="private">Private</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </Card>

              <Card className="p-4 space-y-3">
                <div className="font-medium">Video options</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    ["Allow comments", allowComments, setAllowComments],
                    ["Allow downloads", allowDownloads, setAllowDownloads],
                    ["Allow sharing", allowSharing, setAllowSharing],
                    ["Allow embedding", allowEmbedding, setAllowEmbedding],
                    ["Show likes", showLikes, setShowLikes],
                    ["Notify followers", notifyFollowers, setNotifyFollowers],
                    ["Feature on channel", featured, setFeatured],
                    ["Pin to profile", pinned, setPinned],
                  ].map(([label, val, set]: any) => (
                    <div key={label} className="flex items-center justify-between text-sm">
                      <span>{label}</span>
                      <Switch checked={val} onCheckedChange={set} />
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-4 space-y-3">
                <div className="font-medium flex items-center gap-2"><Clock className="h-4 w-4" />Schedule</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "now", label: "Publish now" },
                    { id: "scheduled", label: "Schedule" },
                    { id: "draft", label: "Save as draft" },
                  ].map(o => (
                    <Button
                      key={o.id}
                      variant={scheduleMode === o.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => setScheduleMode(o.id as any)}
                    >{o.label}</Button>
                  ))}
                </div>
                {scheduleMode === "scheduled" && (
                  <div className="grid grid-cols-2 gap-3">
                    <Input type="date" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} />
                    <Input type="time" value={scheduleTime} onChange={(e) => setScheduleTime(e.target.value)} />
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex items-center justify-between pt-2">
            <Button variant="outline" onClick={() => step === 1 ? goBack() : setStep((step - 1) as WizardStep)}>
              <ChevronLeft className="h-4 w-4 mr-1" />{step === 1 ? "Cancel" : "Back"}
            </Button>
            <div className="flex gap-2">
              {step === 3 && <Button variant="outline" onClick={() => publish(true)}>Save Draft</Button>}
              {step < 3 ? (
                <Button
                  onClick={() => setStep((step + 1) as WizardStep)}
                  disabled={step === 1 ? !canProceed1() : !canProceed2()}
                >Next<ChevronRight className="h-4 w-4 ml-1" /></Button>
              ) : (
                <Button onClick={() => publish(false)}>
                  {scheduleMode === "scheduled" ? "Schedule" : scheduleMode === "draft" ? "Save Draft" : "Publish"}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Sticky preview */}
        <div className="hidden lg:block">
          <PreviewPanel />
        </div>
      </div>
    </div>
  );
}
