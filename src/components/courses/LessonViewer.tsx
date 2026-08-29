import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { useR2Url } from "@/hooks/useR2Url";
import PdfBookViewer from "@/components/library/pdf/PdfBookViewer";
import PdfMobileViewer from "@/components/library/pdf/PdfMobileViewer";
import DocxViewer from "@/components/library/viewer/DocxViewer";
import type { CourseLesson } from "@/hooks/useCourses";

/** Convert common share links (YouTube/Vimeo/Drive) into embeddable player URLs. */
export const toEmbedUrl = (url: string): string | null => {
  if (!url) return null;
  if (/youtu\.be\/|youtube\.com/.test(url)) {
    let id: string | null | undefined = null;
    if (url.includes("youtu.be")) id = url.split("/").pop()?.split("?")[0];
    else if (url.includes("/shorts/")) id = url.match(/\/shorts\/([a-zA-Z0-9_-]+)/)?.[1];
    else if (url.includes("/embed/")) id = url.match(/\/embed\/([^?/]+)/)?.[1];
    else {
      try { id = new URL(url).searchParams.get("v"); } catch { id = url.match(/[?&]v=([a-zA-Z0-9_-]+)/)?.[1]; }
    }
    return id ? `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1` : url;
  }
  if (url.includes("vimeo.com")) {
    const id = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : url;
  }
  if (url.includes("drive.google.com")) {
    const id = url.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1];
    return id ? `https://drive.google.com/file/d/${id}/preview` : url;
  }
  if (/facebook\.com|tiktok\.com|dailymotion\.com/.test(url)) return url;
  return null;
};

type Kind = "video" | "audio" | "pdf" | "docx" | "image" | "text" | "other";

/** Decide how to render a lesson file from its MIME type / extension, not the label. */
const detectKind = (lesson: CourseLesson): Kind => {
  const mime = (lesson.file_type || "").toLowerCase();
  const ext = (lesson.file_path || "").toLowerCase().split(".").pop() || "";
  if (mime.startsWith("video/") || ["mp4", "webm", "mov", "m4v", "ogv"].includes(ext)) return "video";
  if (mime.startsWith("audio/") || ["mp3", "wav", "m4a", "aac", "ogg"].includes(ext)) return "audio";
  if (mime.includes("pdf") || ext === "pdf") return "pdf";
  if (mime.includes("wordprocessingml") || mime.includes("msword") || ["doc", "docx"].includes(ext)) return "docx";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) return "image";
  if (mime.startsWith("text/") || ["txt", "md", "csv"].includes(ext)) return "text";
  return "other";
};

/**
 * Renders a course lesson in-app on every device: streams video/audio,
 * paginates PDFs, converts DOCX to readable HTML, and never auto-downloads.
 */
const LessonViewer: React.FC<{ lesson: CourseLesson }> = ({ lesson }) => {
  const isMobile = useIsMobile();
  const url = useR2Url("library-resources", lesson.file_path || null, { private: true });
  const embed = lesson.video_url ? toEmbedUrl(lesson.video_url) : null;
  const kind = useMemo(() => detectKind(lesson), [lesson]);

  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  useEffect(() => { setPage(1); setPages(1); }, [lesson.id]);

  if (lesson.lesson_type === "text" && !lesson.file_path && !lesson.video_url) {
    return (
      <div className="whitespace-pre-wrap break-words p-4 text-sm leading-relaxed">
        {lesson.content_text || "No content yet."}
      </div>
    );
  }

  // Linked (external) video takes over when no file is attached.
  if (!lesson.file_path && embed) {
    return (
      <div className="aspect-video w-full bg-black">
        <iframe
          src={embed}
          title={lesson.title}
          className="h-full w-full"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
    );
  }

  // Direct media links (.mp4, HLS, any unrecognised host) still play natively.
  if (!lesson.file_path && lesson.video_url) {
    return (
      <video
        key={lesson.video_url}
        src={lesson.video_url}
        controls
        playsInline
        preload="metadata"
        className="aspect-video w-full bg-black"
      />
    );
  }

  if (!lesson.file_path) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        No media has been added to this lesson yet.
      </div>
    );
  }

  if (!url) {
    return (
      <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading lesson…
      </div>
    );
  }

  if (kind === "video") {
    return <video key={url} src={url} controls playsInline preload="metadata" className="aspect-video w-full bg-black" />;
  }
  if (kind === "audio") {
    return <div className="p-4"><audio key={url} src={url} controls className="w-full" /></div>;
  }
  if (kind === "image") {
    return (
      <div className="flex max-h-[70vh] w-full items-center justify-center overflow-auto bg-muted p-2">
        <img src={url} alt={lesson.title} className="max-h-[68vh] w-auto max-w-full object-contain" loading="lazy" />
      </div>
    );
  }
  if (kind === "docx") {
    return (
      <div className="w-full overflow-x-hidden">
        <DocxViewer url={url} height={isMobile ? "65vh" : "72vh"} zoom={1} />
      </div>
    );
  }
  if (kind === "pdf") {
    return (
      <div className="w-full">
        <div className="w-full overflow-auto bg-muted/40">
          {isMobile ? (
            <PdfMobileViewer url={url} page={page} onPageCount={setPages} />
          ) : (
            <PdfBookViewer url={url} page={page} twoPage={false} zoom={1} onPageCount={setPages} />
          )}
        </div>
        <div className="flex items-center justify-center gap-3 border-t p-2">
          <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs text-muted-foreground">Page {page} of {pages}</span>
          <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  // Unknown formats: never auto-download — offer an explicit action instead.
  return (
    <div className="flex flex-col items-center gap-3 p-8 text-center">
      <FileText className="h-8 w-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">This file type can't be previewed in the browser.</p>
      <Button size="sm" variant="outline" asChild>
        <a href={url} target="_blank" rel="noreferrer" download>
          <Download className="mr-1 h-4 w-4" /> Open file
        </a>
      </Button>
    </div>
  );
};

export default LessonViewer;
