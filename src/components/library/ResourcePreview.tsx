import { useNavigationState } from '@/hooks/useNavigationState';
import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal, flushSync } from "react-dom";
import { X, FileText, RefreshCw, ChevronLeft, ChevronRight, Download, Forward as Share2, Copy, Check, Linkedin, Facebook, Volume2, VolumeX, ZoomIn, ZoomOut, Maximize, Minimize, BookOpen, File, Scan } from "lucide-react";
import { nextPdfPage } from "@/lib/pdf-preview-layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { getR2OrSignedUrl, r2PublicExists } from "@/lib/r2";
import { useIsMobile } from "@/hooks/use-mobile";
import PdfBookViewer from "@/components/library/pdf/PdfBookViewer";
import { usePageFlipSound } from "@/components/library/viewer/usePageFlipSound";
import DocxViewer from "@/components/library/viewer/DocxViewer";
import { trackView } from "@/lib/tracker";
import ResourceSidePanel from "@/components/library/preview/ResourceSidePanel";
import type { PanelResource } from "@/components/library/preview/ResourceSidePanel";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { PanelRightOpen, Lock } from "lucide-react";
import CaptureGuard from "@/components/library/viewer/CaptureGuard";
import { canDownloadResource, needsCaptureProtection, resourcePriceLabel, isPaidResource } from "@/lib/resource-pricing";


// WhatsApp brand glyph
const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M.057 24l1.687-6.163a11.867 11.867 0 0 1-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.82 11.82 0 0 1 8.413 3.488 11.82 11.82 0 0 1 3.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 0 1-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.881.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.881-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.982zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.371-.025-.52-.075-.149-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413z"/>
  </svg>
);

interface Resource {
  id: string;
  title: string;
  class_level: string;
  resource_type: string;
  subject: string;
  source_name: string;
  source_type?: string | null;
  file_path: string;
  file_type: string;
  file_size: number;
  created_at: string;
  download_count: number;
  is_free?: boolean | null;
  price?: number | null;
  uploader_id?: string | null;
  uploaded_by_user_id?: string | null;
}

interface ResourcePreviewProps {
  resource: Resource;
  onClose: () => void;
  onDownload: () => void;
  onSelectRelated?: (id: string) => void;
  onDownloadRelated?: (resource: PanelResource) => void;
  /** Storage bucket holding the file. School-owned files live in "school-resources". */
  bucket?: "library-resources" | "school-resources";
}

// Module-level signed-URL cache: survives dialog open/close so reopening a
// resource doesn't trigger a fresh egress request. Entries expire after 55min
// (signed URLs are valid for 60min).
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();
const SIGNED_URL_TTL_MS = 55 * 60 * 1000;

const ResourcePreview = ({ resource, onClose, onDownload, onSelectRelated, onDownloadRelated, bucket = "library-resources" }: ResourcePreviewProps) => {

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useNavigationState(`components/library/ResourcePreview.tsx.currentPage:${bucket}:${resource.id}`, 1);
  const [totalPages, setTotalPages] = useState(1);
  const [flipDirection, setFlipDirection] = useState<"next" | "prev" | null>(null);
  const [flipping, setFlipping] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const isMobile = useIsMobile();
  const playFlipSound = usePageFlipSound();
  const [panelOpen, setPanelOpen] = useState(false);
  const [pageMode, setPageMode] = useNavigationState<"single" | "spread">(`components/library/ResourcePreview.tsx.pageMode:${bucket}:${resource.id}`, "spread");
  const [zoom, setZoom] = useNavigationState(`components/library/ResourcePreview.tsx.zoom:${bucket}:${resource.id}`, 1);
  const [actualZoom, setActualZoom] = useState(1);
  const [zoomRevision, setZoomRevision] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const [viewerId, setViewerId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => { if (!cancelled) setViewerId(data.session?.user?.id ?? null); });
    return () => { cancelled = true; };
  }, []);
  const paid = isPaidResource(resource);
  // Until the viewer is known, treat paid content as locked.
  const downloadAllowed = viewerId === undefined ? !paid : canDownloadResource(resource, viewerId);
  const protectCapture = viewerId === undefined ? paid : needsCaptureProtection(resource, viewerId);
  const nativeFullscreenRef = useRef(false);

  const changeZoom = (value: number) => {
    const next = Math.max(0.5, Math.min(3, value));
    setZoom(next);
    setActualZoom(next);
    setZoomRevision((revision) => revision + 1);
  };
  const toggleFullscreen = async () => {
    if (expanded) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      setExpanded(false);
    } else {
      // Move outside transformed app ancestors before requesting native fullscreen.
      // Unsupported mobile browsers retain the edge-to-edge document-only fallback.
      flushSync(() => setExpanded(true));
      const element = previewRef.current;
      if (element?.requestFullscreen && document.fullscreenEnabled) {
        await element.requestFullscreen().catch(() => {});
      }
    }
  };
  useEffect(() => {
    const sync = () => {
      if (document.fullscreenElement === previewRef.current) nativeFullscreenRef.current = true;
      else if (nativeFullscreenRef.current) {
        nativeFullscreenRef.current = false;
        setExpanded(false);
      }
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (document.fullscreenElement === previewRef.current) void document.exitFullscreen().catch(() => {});
    };
  }, [expanded]);



  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const shareUrl = `${window.location.origin}/library?class=${resource.class_level}&type=${resource.resource_type}&subject=${encodeURIComponent(resource.subject || "")}&resource=${resource.id}`;
  const shareText = `Check out this educational resource: ${resource.title}`;

  const shareTargets = [
    {
      name: "WhatsApp",
      icon: <WhatsAppIcon className="h-4 w-4" />,
      color: "text-emerald-500 hover:bg-emerald-500/10",
      href: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
    },
    {
      name: "WhatsApp Business",
      icon: <WhatsAppIcon className="h-4 w-4" />,
      color: "text-emerald-600 hover:bg-emerald-600/10",
      href: `https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
    },
    {
      name: "LinkedIn",
      icon: <Linkedin className="h-4 w-4" />,
      color: "text-blue-600 hover:bg-blue-600/10",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
    },
    {
      name: "Facebook",
      icon: <Facebook className="h-4 w-4" />,
      color: "text-blue-500 hover:bg-blue-500/10",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
    },
  ];

  const openShare = (href: string) => {
    window.open(href, "_blank", "noopener,noreferrer");
    setShareOpen(false);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ title: "Link copied!", description: "Resource link copied to clipboard." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  useEffect(() => {
    // Page number restores per document and history entry.
    setTotalPages(1);
    changeZoom(1);
    loadPreview();
    // Track a single view event per opened resource (Studio analytics).
    try { trackView("resource", resource.id, (resource as any).uploader_id ?? null); } catch { /* noop */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource.file_path]);

  // Play soft book-opening sound once the PDF preview URL is ready
  useEffect(() => {
    const ft = (resource.file_type || "").toLowerCase();
    const path = (resource.file_path || "").toLowerCase();
    const isPdfNow = ft.includes("pdf") || path.endsWith(".pdf");
    if (previewUrl && isPdfNow && soundEnabled) {
      playFlipSound();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewUrl]);

  // Keyboard navigation: ← →, Esc to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") handleNext();
      else if (e.key === "ArrowLeft") handlePrev();
      else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, flipping]);


  const loadPreview = async () => {
    const cached = signedUrlCache.get(`${bucket}/${resource.file_path}`);
    if (cached && cached.expiresAt > Date.now()) {
      setPreviewUrl(cached.url);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // Verify the object actually exists (R2 or legacy Supabase Storage)

      // BEFORE requesting any URL. Signed URLs are generated even for missing
      // objects, so skipping this check surfaces raw 404s to PDF.js/iframes.
      const exists = await r2PublicExists(bucket, resource.file_path);
      if (!exists) throw new Error("Resource file not found");
      const url = await getR2OrSignedUrl(bucket, resource.file_path, 3600);
      if (!url) throw new Error("Resource file is missing");

      signedUrlCache.set(`${bucket}/${resource.file_path}`, {
        url,
        expiresAt: Date.now() + SIGNED_URL_TTL_MS,
      });
      setPreviewUrl(url);
    } catch (err) {
      console.error("Preview loading error:", err);
      setError(
        String((err as any)?.message || "").toLowerCase().includes("not found")
          ? "This file could not be found. It may have been moved or deleted."
          : "Failed to load preview. Please retry.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Robust file-type detection — works for both raw extensions ("pdf") and MIME types ("application/pdf"),
  // and falls back to the file_path extension when file_type is missing or wrong.
  const detectKind = (): "pdf" | "image" | "doc" | "ppt" | "text" | "unknown" => {
    const ft = (resource.file_type || "").toLowerCase();
    const path = (resource.file_path || "").toLowerCase();
    const ext = path.includes(".") ? path.split(".").pop() || "" : "";
    const has = (...needles: string[]) => needles.some(n => ft.includes(n) || ext === n);
    if (has("pdf")) return "pdf";
    if (ft.startsWith("image/") || ["jpg","jpeg","png","gif","webp","svg","bmp"].includes(ext)) return "image";
    if (has("word", "doc", "docx", "officedocument.wordprocessingml")) return "doc";
    if (has("powerpoint", "presentation", "ppt", "pptx", "officedocument.presentationml")) return "ppt";
    if (ft.startsWith("text/") || ["txt","md","csv","json","xml","log"].includes(ext)) return "text";
    return "unknown";
  };
  const fileKind = detectKind();
  const isPdf = fileKind === "pdf";

  const formatFileSize = (bytes: number) => {
    if (!bytes) return "";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Book navigation: page 1 = cover (single), then spreads (2-3, 4-5, ...)
  const twoPage = !isMobile && pageMode === "spread" && currentPage >= 2;
  const isLastView = twoPage
    ? currentPage + 1 >= totalPages
    : currentPage >= totalPages;

  const startFlip = useCallback((dir: "next" | "prev") => {
    if (flipping) return;
    if (dir === "next" && isLastView) return;
    if (dir === "prev" && currentPage <= 1) return;
    if (soundEnabled) playFlipSound();
    setFlipDirection(dir);
    setFlipping(true);
  }, [flipping, isLastView, currentPage, soundEnabled, playFlipSound]);

  const onFlipComplete = useCallback(() => {
    setCurrentPage((p) => {
      if (flipDirection) return nextPdfPage(p, totalPages, !isMobile && pageMode === "spread", flipDirection);
      return p;
    });
    setFlipping(false);
    setFlipDirection(null);
  }, [flipDirection, isMobile, pageMode, totalPages]);

  const handlePrev = () => startFlip("prev");
  const handleNext = () => startFlip("next");

  const showPager = isPdf && totalPages > 1;
  const pageLabel = twoPage && currentPage + 1 <= totalPages
    ? `${currentPage}–${currentPage + 1} / ${totalPages}`
    : `${currentPage} / ${totalPages}`;

  const renderContent = () => {
    if (loading && !previewUrl) {
      return (
        <div className="w-full h-full flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      );
    }

    if (error || !previewUrl) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-4">
          <FileText className="h-14 w-14 text-muted-foreground" />
          <p className="text-muted-foreground text-sm">{error || "Could not load this resource"}</p>
          <Button onClick={loadPreview} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" /> Retry
          </Button>
        </div>
      );
    }

    if (fileKind === "image") {
      return (
        <div className="w-full h-full flex items-center justify-center overflow-hidden bg-background">
          <img
            src={previewUrl}
            alt={resource.title}
            className="max-w-full max-h-full object-contain"
            onError={() => setError("Failed to load image")}
          />
        </div>
      );
    }

    if (fileKind === "pdf") {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[hsl(var(--reader-background))]">
          <PdfBookViewer
            url={previewUrl}
            page={currentPage}
            twoPage={twoPage}
            zoom={zoom}
            onZoomChange={setActualZoom}
            zoomRevision={zoomRevision}
            onPageCount={(n) => setTotalPages(n)}
            onError={(message) => {
              setError(message);
              setPreviewUrl(null);
              signedUrlCache.delete(`${bucket}/${resource.file_path}`);
            }}
            flipDirection={flipDirection}
            flipping={flipping}
            onFlipComplete={onFlipComplete}
          />
        </div>
      );
    }

    if (fileKind === "doc") {
      return <DocxViewer url={previewUrl} height="100%" zoom={1} />;
    }

    if (fileKind === "text") {
      return <TextFileViewer url={previewUrl} />;
    }

    if (fileKind === "ppt") {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-4">
          <FileText className="h-14 w-14 text-muted-foreground" />
          <p className="text-muted-foreground text-sm">PowerPoint preview is not supported in-app yet.</p>
          {downloadAllowed && <Button onClick={onDownload} variant="outline" size="sm">Download File</Button>}
        </div>
      );
    }

    const ext = (resource.file_path || "").split(".").pop()?.toUpperCase() || "FILE";
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-4">
        <FileText className="h-14 w-14 text-muted-foreground" />
        <p className="text-muted-foreground text-sm">
          Preview is not available for .{ext} files.
        </p>
        {downloadAllowed && <Button onClick={onDownload} variant="outline" size="sm">Download File</Button>}
      </div>
    );
  };

  const shareInline = (
    <div className="hidden lg:flex items-center gap-1">
      {shareTargets.map((t) => (
        <Button
          key={t.name}
          variant="ghost"
          size="icon"
          onClick={() => openShare(t.href)}
          className={`h-8 w-8 ${t.color}`}
          title={`Share on ${t.name}`}
        >
          {t.icon}
        </Button>
      ))}
      <Button
        variant="ghost"
        size="icon"
        onClick={copyLink}
        className="h-8 w-8"
        title="Copy link"
      >
        {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );

  const shareDropdown = (
    <Popover open={shareOpen} onOpenChange={setShareOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 lg:hidden" title="Share">
          <Share2 className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-56 p-2 z-[70]">
        <div className="flex flex-col">
          {shareTargets.map((t) => (
            <Button
              key={t.name}
              variant="ghost"
              size="sm"
              onClick={() => openShare(t.href)}
              className={`justify-start gap-3 ${t.color}`}
            >
              {t.icon}
              <span className="text-sm">{t.name}</span>
            </Button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={copyLink}
            className="justify-start gap-3"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            <span className="text-sm">{copied ? "Copied!" : "Copy link"}</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );

  const preview = (
    <div ref={previewRef} className={`fixed inset-0 z-[60] bg-background flex flex-col overflow-hidden ${expanded ? "h-dvh overscroll-none" : "lg:left-[var(--resource-preview-left,0px)]"}`}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/50 bg-card/80 backdrop-blur shrink-0">
        <div className="flex-1 min-w-0">
          <h2 className={`${isMobile ? "text-sm" : "text-base"} font-semibold truncate`}>{resource.title}</h2>
          {!isMobile && (
            <p className="text-xs text-muted-foreground truncate">
              {resource.class_level?.replace(/_/g, " ")} • {resource.resource_type?.replace(/_/g, " ")}
              {resource.subject && ` • ${resource.subject}`}
              {resource.source_name && ` • Source: ${resource.source_name}`}
            </p>
          )}
          {isMobile && resource.source_name && (
            <p className="text-[11px] text-muted-foreground truncate">Source: {resource.source_name}</p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Badge variant="secondary" className="text-[11px] tabular-nums">
            {resourcePriceLabel(resource)}
          </Badge>
          <Badge variant="outline" className="text-xs hidden sm:inline-flex">
            {resource.file_type?.toUpperCase() || "FILE"}{resource.file_size ? ` • ${formatFileSize(resource.file_size)}` : ""}
          </Badge>
          {shareInline}
          {shareDropdown}
          <Button variant="ghost" size="icon" onClick={() => setPanelOpen(true)} className="h-8 w-8 lg:hidden" title="AI Assistant & resources">
            <PanelRightOpen className="h-4 w-4" />
          </Button>
          {downloadAllowed ? (
            <Button variant="ghost" size="icon" onClick={onDownload} className="h-8 w-8" title="Download">
              <Download className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="ghost" size="icon" disabled className="h-8 w-8" title="Paid resources cannot be downloaded" aria-label="Download unavailable for paid resource">
              <Lock className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8" title="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {isPdf && (
        <div className="shrink-0 flex items-center justify-center gap-1 border-b border-border bg-card px-2 py-1" role="toolbar" aria-label="Document display">
          <div className="hidden md:flex items-center gap-1 border-r border-border pr-2 mr-1">
            <Button variant={pageMode === "single" ? "secondary" : "ghost"} size="icon" className="h-8 w-8 rounded-md" title="Single page" aria-label="Single page" aria-pressed={pageMode === "single"} onClick={() => { setPageMode("single"); changeZoom(1); }}><File className="h-4 w-4" /></Button>
            <Button variant={pageMode === "spread" ? "secondary" : "ghost"} size="icon" className="h-8 w-8 rounded-md" title="Two pages" aria-label="Two pages" aria-pressed={pageMode === "spread"} onClick={() => { setPageMode("spread"); setCurrentPage((page) => page > 1 && page % 2 !== 0 ? page - 1 : page); changeZoom(1); }}><BookOpen className="h-4 w-4" /></Button>
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8" title="Zoom out" aria-label="Zoom out" disabled={actualZoom <= 0.5} onClick={() => changeZoom(actualZoom - 0.25)}><ZoomOut className="h-4 w-4" /></Button>
          <span className="w-12 text-center text-xs tabular-nums">{Math.round(actualZoom * 100)}%</span>
          <Button variant="ghost" size="icon" className="h-8 w-8" title="Zoom in" aria-label="Zoom in" disabled={actualZoom >= 3} onClick={() => changeZoom(actualZoom + 0.25)}><ZoomIn className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" title="Fit page" aria-label="Fit page" onClick={() => changeZoom(1)}><Scan className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" title={expanded ? "Exit fullscreen" : "Fullscreen document"} aria-label={expanded ? "Exit fullscreen" : "Fullscreen document"} onClick={toggleFullscreen}>{expanded ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}</Button>
        </div>
      )}

      {/* Workspace: document (left) + context panel (right) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
      <div
        className="relative flex-1 min-w-0 min-h-0 overflow-hidden bg-[hsl(var(--reader-background))] p-1.5"
        onTouchStart={(e) => {
          if (!isMobile || !showPager || actualZoom > 1) return;
          const t = e.touches[0];
          (e.currentTarget as any).__swipe = { x: t.clientX, y: t.clientY, t: Date.now() };
        }}
        onTouchEnd={(e) => {
          if (!isMobile || !showPager || actualZoom > 1) return;
          const start = (e.currentTarget as any).__swipe;
          if (!start) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          const dt = Date.now() - start.t;
          (e.currentTarget as any).__swipe = null;
          if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) || dt > 800) return;
          if (dx < 0) handleNext();
          else handlePrev();
        }}
      >
        <CaptureGuard active={protectCapture} className="h-full w-full">
          {renderContent()}
        </CaptureGuard>

        {showPager && (
          <>
            <Button
              size="icon"
              onClick={handlePrev}
              disabled={currentPage <= 1 || flipping}
              aria-label="Previous page"
              className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-[hsl(var(--reader-navigation)/0.6)] text-[hsl(var(--reader-foreground))] hover:bg-[hsl(var(--reader-navigation)/0.8)] border border-border/40 backdrop-blur-sm transition disabled:opacity-40 disabled:cursor-not-allowed z-10"
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <Button
              size="icon"
              onClick={handleNext}
              disabled={isLastView || flipping}
              aria-label="Next page"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-[hsl(var(--reader-navigation)/0.6)] text-[hsl(var(--reader-foreground))] hover:bg-[hsl(var(--reader-navigation)/0.8)] border border-border/40 backdrop-blur-sm transition disabled:opacity-40 disabled:cursor-not-allowed z-10"
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
            <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1 rounded-full bg-[hsl(var(--reader-background))] text-[hsl(var(--reader-foreground))] text-xs shadow-lg z-10">
              <Button variant="ghost" size="icon"
                onClick={() => setSoundEnabled((s) => !s)}
                className="h-6 w-6 rounded-full flex items-center justify-center"
                title={soundEnabled ? "Mute page flip" : "Enable sound"}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </Button>
              <span className="font-medium tabular-nums">{pageLabel}</span>
            </div>
          </>
        )}
      </div>

        <aside className={`${expanded ? "hidden" : "hidden lg:flex"} lg:w-[32%] lg:min-w-[280px] lg:max-w-[420px] shrink-0 border-l border-border/60 min-h-0`}>
          <div className="w-full h-full">
            <ResourceSidePanel
              resource={resource as any}
              currentPage={currentPage}
              onSelectRelated={onSelectRelated}
              onDownloadRelated={onDownloadRelated}
              attachmentsLocked={!downloadAllowed}
            />
          </div>
        </aside>
      </div>

      {/* Mobile / tablet slide-over panel */}
      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent side="bottom" className="lg:hidden p-0 h-[80vh] z-[70]">
          <ResourceSidePanel
            resource={resource as any}
            currentPage={currentPage}
            onSelectRelated={(id) => { setPanelOpen(false); onSelectRelated?.(id); }}
            onDownloadRelated={onDownloadRelated}
            attachmentsLocked={!downloadAllowed}
          />
        </SheetContent>
      </Sheet>

    </div>
  );
  return expanded ? createPortal(preview, document.body) : preview;
};

const TextFileViewer = ({ url }: { url: string }) => {
  const [content, setContent] = useState<string | null>(null);
  useEffect(() => {
    fetch(url).then((r) => r.text()).then(setContent).catch(() => setContent("Failed to load text file."));
  }, [url]);
  return (
    <div className="w-full h-full overflow-hidden p-4 font-mono text-sm whitespace-pre-wrap">
      {content ?? "Loading..."}
    </div>
  );
};

export default ResourcePreview;
