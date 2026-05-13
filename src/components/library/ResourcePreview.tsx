import { useState, useEffect, useRef } from "react";
import { X, FileText, RefreshCw, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useIsMobile } from "@/hooks/use-mobile";
import PdfMobileViewer from "@/components/library/pdf/PdfMobileViewer";
import DocxViewer from "@/components/library/viewer/DocxViewer";

interface Resource {
  id: string;
  title: string;
  class_level: string;
  resource_type: string;
  subject: string;
  source_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  created_at: string;
  download_count: number;
}

interface ResourcePreviewProps {
  resource: Resource;
  onClose: () => void;
  onDownload: () => void;
}

const ResourcePreview = ({ resource, onClose, onDownload }: ResourcePreviewProps) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const signedUrlCache = useRef<Map<string, string>>(new Map());
  const isMobile = useIsMobile();

  useEffect(() => {
    setCurrentPage(1);
    setTotalPages(1);
    loadPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource.file_path]);

  const loadPreview = async () => {
    const cachedUrl = signedUrlCache.current.get(resource.file_path);
    if (cachedUrl) {
      setPreviewUrl(cachedUrl);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: downloadError } = await supabase.storage
        .from("library-resources")
        .createSignedUrl(resource.file_path, 3600);
      if (downloadError) throw downloadError;
      signedUrlCache.current.set(resource.file_path, data.signedUrl);
      setPreviewUrl(data.signedUrl);
    } catch (err) {
      console.error("Preview loading error:", err);
      setError("Failed to load preview. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  const isImageFile = (ft: string) => ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(ft?.toLowerCase() || "");
  const isPdfFile = (ft: string) => ft?.toLowerCase() === "pdf";
  const isTextFile = (ft: string) => ["txt", "md", "csv", "json", "xml"].includes(ft?.toLowerCase() || "");
  const isDocFile = (ft: string) => ["doc", "docx"].includes(ft?.toLowerCase() || "");
  const isPptFile = (ft: string) => ["ppt", "pptx"].includes(ft?.toLowerCase() || "");

  const formatFileSize = (bytes: number) => {
    if (!bytes) return "";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const handlePrev = () => setCurrentPage((p) => Math.max(1, p - 1));
  const handleNext = () => setCurrentPage((p) => Math.min(totalPages, p + 1));

  const showPager = isPdfFile(resource.file_type) && totalPages > 1;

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

    if (isImageFile(resource.file_type)) {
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

    if (isPdfFile(resource.file_type)) {
      return (
        <PdfMobileViewer
          url={previewUrl}
          page={currentPage}
          onPageCount={(n) => setTotalPages(n)}
        />
      );
    }

    if (isDocFile(resource.file_type)) {
      return <DocxViewer url={previewUrl} height="100%" zoom={1} />;
    }

    if (isTextFile(resource.file_type)) {
      return <TextFileViewer url={previewUrl} />;
    }

    if (isPptFile(resource.file_type)) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-4">
          <FileText className="h-14 w-14 text-muted-foreground" />
          <p className="text-muted-foreground text-sm">PowerPoint preview is not supported in-app yet.</p>
          <Button onClick={onDownload} variant="outline" size="sm">Download File</Button>
        </div>
      );
    }

    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-4">
        <FileText className="h-14 w-14 text-muted-foreground" />
        <p className="text-muted-foreground text-sm">
          Preview is not available for .{resource.file_type?.toUpperCase()} files.
        </p>
        <Button onClick={onDownload} variant="outline" size="sm">Download File</Button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[60] bg-background flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/50 bg-card/80 backdrop-blur shrink-0">
        <div className="flex-1 min-w-0">
          <h2 className={`${isMobile ? "text-sm" : "text-base"} font-semibold truncate`}>{resource.title}</h2>
          {!isMobile && (
            <p className="text-xs text-muted-foreground truncate">
              {resource.class_level?.replace(/_/g, " ")} • {resource.resource_type?.replace(/_/g, " ")}
              {resource.subject && ` • ${resource.subject}`}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="outline" className="text-xs hidden sm:inline-flex">
            {resource.file_type?.toUpperCase() || "FILE"}{resource.file_size ? ` • ${formatFileSize(resource.file_size)}` : ""}
          </Badge>
          <Button variant="ghost" size="icon" onClick={onDownload} className="h-8 w-8" title="Download">
            <Download className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8" title="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Single non-scrollable page area */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        {renderContent()}

        {showPager && (
          <>
            <button
              onClick={handlePrev}
              disabled={currentPage <= 1}
              aria-label="Previous page"
              className="absolute left-2 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-foreground/10 hover:bg-foreground/20 backdrop-blur-sm text-foreground flex items-center justify-center transition disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              onClick={handleNext}
              disabled={currentPage >= totalPages}
              aria-label="Next page"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-foreground/10 hover:bg-foreground/20 backdrop-blur-sm text-foreground flex items-center justify-center transition disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-foreground/10 backdrop-blur-sm text-xs text-foreground">
              {currentPage} / {totalPages}
            </div>
          </>
        )}
      </div>
    </div>
  );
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
