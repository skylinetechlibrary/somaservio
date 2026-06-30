import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { startR2Upload, sha256Hex, type UploadProgress } from "@/lib/r2-upload";
import { startResumableUpload, MULTIPART_THRESHOLD, loadPersisted, fileFingerprint } from "@/lib/r2-multipart";
import { R2UploadProgress, type UploadStatus } from "@/components/studio/R2UploadProgress";
import { CopyrightGate } from "@/components/studio/CopyrightGate";
import { supabase } from "@/integrations/supabase/client";
import { AlertTriangle, UploadCloud, Link2 } from "lucide-react";
import { useUserLevel } from "@/hooks/useUserLevel";
import { useSyllabusSubjects, useSyllabusThemes, useSyllabusTopics } from "@/hooks/useSyllabus";
import { CLASS_LEVELS_BY_EDUCATION, EDUCATION_LEVELS } from "@/lib/constants";


const EMBED_RX = {
  youtube: /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i,
  vimeo: /vimeo\.com\/(\d+)/i,
  facebook: /facebook\.com\/.+\/videos?\/(\d+)/i,
  tiktok: /tiktok\.com\//i,
};

export default function StudioVideoUpload() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"upload" | "embed">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [resumable, setResumable] = useState(false);
  const handleRef = useRef<{ abort?: () => void; pause?: () => void; resume?: () => void; cancel?: () => Promise<void> } | null>(null);
  const uploadPathRef = useRef<string | null>(null);

  const [embedUrl, setEmbedUrl] = useState("");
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
  // Themes/topics are queried without a term filter — Studio uploads aren't term-scoped.
  // The hooks require a term param, so we pass a sentinel and post-filter client-side.
  const [themes, setThemes] = useState<Array<{ id: string; name: string }>>([]);
  const [topics, setTopics] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    setSubjectId(""); setThemeId(""); setTopicId("");
  }, [classLevel]);
  useEffect(() => {
    setThemeId(""); setTopicId("");
    if (!subjectId) { setThemes([]); setTopics([]); return; }
    (async () => {
      const { data: th } = await (supabase as any)
        .from("syllabus_themes")
        .select("id, name, display_order")
        .eq("subject_id", subjectId)
        .order("display_order");
      setThemes(th || []);
    })();
  }, [subjectId]);
  useEffect(() => {
    setTopicId("");
    if (!subjectId) { setTopics([]); return; }
    (async () => {
      let q = (supabase as any)
        .from("syllabus_topics")
        .select("id, name, theme_id, display_order")
        .eq("subject_id", subjectId);
      if (themes.length > 0) {
        if (!themeId) { setTopics([]); return; }
        q = q.eq("theme_id", themeId);
      } else {
        q = q.is("theme_id", null);
      }
      const { data } = await q.order("display_order");
      setTopics(data || []);
    })();
  }, [subjectId, themeId, themes.length]);

  const subject = subjects.find(s => s.id === subjectId)?.name ?? "";
  const hasThemes = themes.length > 0;

  const [language, setLanguage] = useState("English");
  const [tags, setTags] = useState("");
  const [visibility, setVisibility] = useState<"public" | "unlisted" | "private">("public");
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [copyrightOk, setCopyrightOk] = useState(false);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [hash, setHash] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ duration?: number; resolution?: string } | null>(null);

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
    // Compute hash and lightweight metadata in parallel.
    const [h, m] = await Promise.all([
      sha256Hex(f),
      new Promise<{ duration?: number; resolution?: string }>((resolve) => {
        const v = document.createElement("video");
        v.preload = "metadata";
        v.onloadedmetadata = () => resolve({ duration: v.duration, resolution: `${v.videoWidth}x${v.videoHeight}` });
        v.onerror = () => resolve({});
        v.src = URL.createObjectURL(f);
      }),
    ]);
    setHash(h);
    setMeta(m);

    // Duplicate detection
    const { data: dup } = await supabase.from("videos").select("id,title").eq("content_hash", h).maybeSingle();
    if (dup) toast.warning(`Possible duplicate of "${dup.title}". You can still publish if you have rights.`);
  };

  const beginUpload = async () => {
    if (!file) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Please sign in"); return; }

    // Reuse the in-progress path so resume works across reloads.
    let path = uploadPathRef.current;
    if (!path) {
      // Look for an existing resumable upload that matches this file (same user, name, size, mtime).
      // We scan localStorage for an r2mp:* key whose fingerprint matches.
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      // Default new path
      path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
      // Try existing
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
      if (persisted?.parts.length) toast.info(`Resuming upload — ${persisted.parts.length} parts already uploaded`);
      const h = startResumableUpload({
        bucket: "library-resources",
        path,
        file,
        contentType: file.type || "video/mp4",
        onProgress: setProgress,
        onState: (s) => setStatus(s as UploadStatus),
      });
      handleRef.current = h;
      try {
        const { publicUrl } = await h.promise;
        setUploadedPath(path);
        setUploadedUrl(publicUrl);
        setStatus("processing");
        setTimeout(() => setStatus("ready"), 600);
      } catch (e: any) {
        if (e.message === "cancelled") setStatus("idle");
        else { setStatus("failed"); toast.error(e.message ?? "Upload failed"); }
      }
    } else {
      const h = startR2Upload({
        bucket: "library-resources",
        path,
        file,
        contentType: file.type || "video/mp4",
        onProgress: setProgress,
      });
      handleRef.current = { abort: h.abort };
      try {
        const { publicUrl } = await h.promise;
        setUploadedPath(path);
        setUploadedUrl(publicUrl);
        setStatus("processing");
        setTimeout(() => setStatus("ready"), 600);
      } catch (e: any) {
        if (e.message !== "aborted") { setStatus("failed"); toast.error(e.message ?? "Upload failed"); }
        else setStatus("idle");
      }
    }
  };

  const publish = async () => {
    if (!copyrightOk) { toast.error("Confirm copyright acknowledgement first"); return; }
    if (!title.trim()) { toast.error("Title is required"); return; }

    let videoUrl: string | null = null;
    let embedKind: string | null = null;

    if (mode === "upload") {
      if (!uploadedUrl) { toast.error("Upload the video first"); return; }
      videoUrl = uploadedUrl;
    } else {
      const k = detectEmbedKind(embedUrl);
      if (!k) { toast.error("Unsupported embed link"); return; }
      if (k === "tiktok") { toast.error("TikTok embeds are not supported"); return; }
      videoUrl = embedUrl;
      embedKind = k;
    }

    let thumbUrl: string | null = null;
    if (thumbnail) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const path = `${user!.id}/thumb-${Date.now()}-${thumbnail.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const h = startR2Upload({ bucket: "video-thumbnails", path, file: thumbnail, contentType: thumbnail.type });
        const r = await h.promise;
        thumbUrl = r.publicUrl;
      } catch (e: any) { toast.error(`Thumbnail upload failed: ${e.message}`); }
    }

    if (!educationLevel) { toast.error("Set your education level on your profile before uploading"); return; }
    if (!classLevel) { toast.error("Select a class"); return; }
    if (!subjectId) { toast.error("Select a subject"); return; }
    if (hasThemes && !themeId) { toast.error("Select a theme"); return; }

    const payload: any = {
      title,
      description,
      video_url: videoUrl,
      thumbnail_url: thumbUrl,
      education_level: educationLevel,
      class_level: classLevel,
      subject: subject || null,
      subject_id: subjectId || null,
      theme_id: themeId || null,
      topic_id: topicId || null,
      language,
      tags: tags ? tags.split(",").map((t) => t.trim()).filter(Boolean) : null,
      visibility,
      status: "published",
      processing_status: "ready",
      copyright_acknowledged_at: new Date().toISOString(),
    };
    if (mode === "upload") {
      payload.content_hash = hash;
      payload.original_filename = file?.name;
      payload.file_size = file?.size;
      payload.resolution = meta?.resolution;
      payload.duration = meta?.duration ? Math.round(meta.duration) : null;
    } else {
      payload.embed_provider = embedKind;
    }

    const { error } = await supabase.from("videos").insert(payload);
    if (error) { toast.error(error.message); return; }
    toast.success("Video published");
    navigate("/studio/videos");
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Upload video</h1>
        <p className="text-sm text-muted-foreground">Upload directly to Soma Konnect or embed from an approved platform.</p>
      </div>

      <Tabs value={mode} onValueChange={(v) => setMode(v as any)}>
        <TabsList>
          <TabsTrigger value="upload"><UploadCloud className="h-4 w-4 mr-1" />Upload file</TabsTrigger>
          <TabsTrigger value="embed"><Link2 className="h-4 w-4 mr-1" />Embed link</TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="space-y-4">
          <Card className="p-4 space-y-3">
            <Label>Video file</Label>
            <Input type="file" accept="video/*" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
            {file && (
              <div className="text-xs text-muted-foreground">
                {file.name} — {(file.size / 1024 / 1024).toFixed(1)} MB {meta?.resolution ? `• ${meta.resolution}` : ""}
              </div>
            )}
            {file && status === "idle" && (
              <Button onClick={beginUpload}><UploadCloud className="h-4 w-4 mr-1" />Start upload</Button>
            )}
            <R2UploadProgress
              p={progress}
              status={status}
              resumable={resumable}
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
            <Input placeholder="https://youtube.com/watch?v=… or vimeo.com/… or facebook.com/…/videos/…" value={embedUrl} onChange={(e) => setEmbedUrl(e.target.value)} />
            {embedUrl && EMBED_RX.tiktok.test(embedUrl) && (
              <Alert variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertDescription>TikTok video embeds are not supported on Soma Konnect.</AlertDescription></Alert>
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
            <Label>Education level</Label>
            <Input value={levelLoading ? "Loading…" : (educationLevelLabel || "Not set on your profile")} disabled readOnly />
          </div>
          <div>
            <Label>Class *</Label>
            <Select value={classLevel} onValueChange={setClassLevel} disabled={!educationLevel}>
              <SelectTrigger><SelectValue placeholder={educationLevel ? "Select class" : "Set level on profile"} /></SelectTrigger>
              <SelectContent>
                {classOptions.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Subject *</Label>
            <Select value={subjectId} onValueChange={setSubjectId} disabled={!classLevel || subjects.length === 0}>
              <SelectTrigger><SelectValue placeholder={!classLevel ? "Select class first" : subjects.length === 0 ? "No subjects assigned" : "Select subject"} /></SelectTrigger>
              <SelectContent>
                {subjects.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {hasThemes && (
            <div>
              <Label>Theme (Optional)</Label>
              <Select value={themeId} onValueChange={setThemeId}>
                <SelectTrigger><SelectValue placeholder="Select theme" /></SelectTrigger>
                <SelectContent>
                  {themes.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {topics.length > 0 && (
            <div>
              <Label>Topic (Optional)</Label>
              <Select value={topicId} onValueChange={setTopicId}>
                <SelectTrigger><SelectValue placeholder="Select topic" /></SelectTrigger>
                <SelectContent>
                  {topics.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label>Language</Label>
            <Input value={language} onChange={(e) => setLanguage(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label>Tags (comma-separated)</Label>
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="algebra, equations, p7" />
          </div>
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
          <div>
            <Label>Custom thumbnail</Label>
            <Input type="file" accept="image/*" onChange={(e) => setThumbnail(e.target.files?.[0] ?? null)} />
          </div>
        </div>
      </Card>

      <CopyrightGate onChange={setCopyrightOk} />

      <div className="flex items-center justify-end gap-2">
        <Button variant="outline" onClick={() => navigate("/studio/videos")}>Cancel</Button>
        <Button onClick={publish} disabled={!copyrightOk || (mode === "upload" && status !== "ready") || (mode === "embed" && !embedUrl)}>
          Publish
        </Button>
      </div>
    </div>
  );
}
