import { useState, useEffect, useRef, useCallback } from "react";
import { X, FileText, RefreshCw, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import AIFileAssistant from "@/components/library/AIFileAssistant";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useIsMobile } from "@/hooks/use-mobile";
import PdfBookViewer from "@/components/library/pdf/PdfBookViewer";
import DocxViewer from "@/components/library/viewer/DocxViewer";
import ViewerControls from "@/components/library/viewer/ViewerControls";
import BookletOpening from "@/components/library/viewer/BookletOpening";
import { usePageFlipSound } from "@/components/library/viewer/usePageFlipSound";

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

// Extract text from PDF — every page, in order, with a "--- Page N ---" marker
// so downstream chunking can attribute each section to a page number.
async function extractPdfText(url: string): Promise<{ text: string; pageCount: number }> {
  try {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
    
    const pdf = await pdfjsLib.getDocument(url).promise;
    const pages: string[] = [];
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ');
      pages.push(`--- Page ${i} ---\n${pageText}`);
    }
    
    return { text: pages.join('\n\n'), pageCount: pdf.numPages };
  } catch (e) {
    console.error('PDF text extraction failed:', e);
    return { text: '', pageCount: 0 };
  }
}

// Best-effort plain-text extraction for DOCX without adding heavy parsers.
// We unzip the .docx in-browser via the URL fetch + DecompressionStream and
// strip XML tags — good enough to feed the indexer for retrieval.
async function extractDocxText(url: string): Promise<{ text: string; pageCount: number }> {
  try {
    const resp = await fetch(url);
    const buf = new Uint8Array(await resp.arrayBuffer());
    // Locate `word/document.xml` inside the ZIP container.
    const decoder = new TextDecoder('utf-8', { fatal: false });
    const haystack = decoder.decode(buf);
    const xmlIdx = haystack.indexOf('<w:document');
    const endIdx = haystack.indexOf('</w:document>');
    if (xmlIdx === -1 || endIdx === -1) return { text: '', pageCount: 0 };
    const xml = haystack.slice(xmlIdx, endIdx + '</w:document>'.length);
    const paragraphs = xml.match(/<w:p[\s\S]*?<\/w:p>/g) || [];
    const lines = paragraphs.map((p) => {
      const runs = p.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
      return runs
        .map((r) => r.replace(/<[^>]+>/g, ''))
        .join('')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .trim();
    }).filter(Boolean);
    if (lines.length === 0) return { text: '', pageCount: 0 };
    // Approximate ~25 paragraphs per page so chunk metadata has something useful.
    const pageCount = Math.max(1, Math.ceil(lines.length / 25));
    const grouped: string[] = [];
    for (let p = 0; p < pageCount; p++) {
      const slice = lines.slice(p * 25, (p + 1) * 25).join('\n');
      grouped.push(`--- Page ${p + 1} ---\n${slice}`);
    }
    return { text: grouped.join('\n\n'), pageCount };
  } catch (e) {
    console.error('DOCX text extraction failed:', e);
    return { text: '', pageCount: 0 };
  }
}

const ResourcePreview = ({ resource, onClose, onDownload }: ResourcePreviewProps) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showOpening, setShowOpening] = useState(false);
  const [viewerReady, setViewerReady] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [bookletMode, setBookletMode] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [darkReading, setDarkReading] = useState(false);
  const [flipDir, setFlipDir] = useState<"next" | "prev">("next");
  const [flipping, setFlipping] = useState(false);
  const [pendingPage, setPendingPage] = useState<number | null>(null);
  const [showAI, setShowAI] = useState(false);
  const [fileTextContent, setFileTextContent] = useState<string>("");
  const [extractedPageCount, setExtractedPageCount] = useState<number>(0);
  const [extractingText, setExtractingText] = useState(false);
  const signedUrlCache = useRef<Map<string, string>>(new Map());
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isMobile = useIsMobile();
  const playFlipSound = usePageFlipSound();

  useEffect(() => {
    // Reset to page 1 whenever a new resource is opened so the booklet always starts from the beginning.
    setCurrentPage(1);
    setTotalPages(1);
    loadPreview();
  }, [resource.file_path]);

  const handleOpeningComplete = useCallback(() => {
    setShowOpening(false);
    setViewerReady(true);
  }, []);

  const doFlip = useCallback((dir: "next" | "prev", targetPage: number) => {
    if (flipping) return;
    if (soundEnabled) playFlipSound();
    if (bookletMode) {
      setFlipDir(dir);
      setFlipping(true);
      setPendingPage(targetPage);
    } else {
      setCurrentPage(targetPage);
    }
  }, [flipping, soundEnabled, bookletMode, playFlipSound]);

  const handleFlipComplete = useCallback(() => {
    if (pendingPage !== null) setCurrentPage(pendingPage);
    setFlipping(false);
    setPendingPage(null);
  }, [pendingPage]);

  // Two-page spread on desktop when bookletMode is on. Each "flip" advances by 2.
  const useTwoPage = bookletMode && !isMobile;
  const pageStep = useTwoPage ? 2 : 1;

  const handleNextPage = () => {
    if (currentPage + pageStep <= totalPages) {
      doFlip("next", currentPage + pageStep);
    } else if (currentPage < totalPages) {
      // last odd page in two-page mode — just move to the final page
      doFlip("next", totalPages);
    }
  };
  const handlePrevPage = () => {
    if (currentPage > 1) {
      const target = Math.max(1, currentPage - pageStep);
      doFlip("prev", target);
    }
  };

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
      if (isPdfFile(resource.file_type)) setTotalPages(1);
    } catch (err) {
      console.error("Preview loading error:", err);
      setError("Failed to load preview. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  // Extract full text content for AI when AI panel is opened
  const loadTextForAI = useCallback(async () => {
    if (fileTextContent || extractingText || !previewUrl) return;
    setExtractingText(true);

    try {
      if (isPdfFile(resource.file_type)) {
        const { text, pageCount } = await extractPdfText(previewUrl);
        if (text) {
          setFileTextContent(text);
          setExtractedPageCount(pageCount);
        } else {
          setFileTextContent(`Document: ${resource.title}\nSubject: ${resource.subject}\nClass: ${resource.class_level}\nType: ${resource.resource_type}\n\n[PDF text extraction unavailable - AI will work with document metadata]`);
        }
      } else if (isTextFile(resource.file_type)) {
        const resp = await fetch(previewUrl);
        const text = await resp.text();
        setFileTextContent(text);
        setExtractedPageCount(1);
      } else if (isDocFile(resource.file_type)) {
        const { text, pageCount } = await extractDocxText(previewUrl);
        if (text) {
          setFileTextContent(text);
          setExtractedPageCount(pageCount);
        } else {
          setFileTextContent(`Document: ${resource.title}\nSubject: ${resource.subject}\nClass: ${resource.class_level}\nType: ${resource.resource_type}\n\n[DOCX text extraction unavailable - AI will work with document metadata]`);
        }
      } else {
        setFileTextContent(`Document: ${resource.title}\nSubject: ${resource.subject}\nClass: ${resource.class_level}\nType: ${resource.resource_type}`);
      }
    } catch (e) {
      console.error('Text extraction error:', e);
      setFileTextContent(`Document: ${resource.title}\nSubject: ${resource.subject}\nClass: ${resource.class_level}`);
    } finally {
      setExtractingText(false);
    }
  }, [fileTextContent, extractingText, previewUrl, resource]);

  // Allow citations / search results to jump to the cited page in the PDF viewer.
  const handleJumpToPage = useCallback((page: number) => {
    if (!totalPages) return;
    const safe = Math.max(1, Math.min(totalPages, page));
    if (safe === currentPage) return;
    doFlip(safe > currentPage ? "next" : "prev", safe);
  }, [totalPages, currentPage, doFlip]);

  const isImageFile = (ft: string) => ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(ft?.toLowerCase() || "");
  const isPdfFile = (ft: string) => ft?.toLowerCase() === "pdf";
  const isTextFile = (ft: string) => ["txt", "md", "csv", "json", "xml"].includes(ft?.toLowerCase() || "");
  const isDocFile = (ft: string) => ["doc", "docx"].includes(ft?.toLowerCase() || "");
  const isPptFile = (ft: string) => ["ppt", "pptx"].includes(ft?.toLowerCase() || "");
  const isSupportedForViewing = (ft: string) =>
    isPdfFile(ft) || isImageFile(ft) || isTextFile(ft) || isDocFile(ft) || isPptFile(ft);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const renderPreviewContent = () => {
    const previewHeight = isMobile ? "calc(100vh - 200px)" : "70vh";

    if (loading && !previewUrl) {
      return <InstantPaperFallback height={previewHeight} />;
    }

    if (error || !previewUrl) {
      return (
        <div className="flex flex-col items-center justify-center gap-4" style={{ height: previewHeight }}>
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
        <div className="flex justify-center overflow-auto" style={{ height: previewHeight }}>
          <img
            src={previewUrl}
            alt={resource.title}
            className="max-h-full object-contain rounded"
            style={{ transform: `scale(${zoom})`, transformOrigin: "center", transition: "transform 0.2s" }}
            onError={() => setError("Failed to load image")}
          />
        </div>
      );
    }

    if (isPdfFile(resource.file_type)) {
      return (
        <div
          className="relative overflow-hidden rounded-lg"
          style={{
            height: previewHeight,
            background: darkReading
              ? "linear-gradient(180deg, hsl(225 15% 9%), hsl(225 15% 12%))"
              : "linear-gradient(180deg, hsl(30 20% 94%), hsl(30 18% 89%))",
          }}
        >
          <PdfBookViewer
            url={previewUrl}
            page={currentPage}
            twoPage={useTwoPage}
            zoom={zoom}
            onPageCount={(n) => setTotalPages(n)}
            flipDirection={flipping ? flipDir : null}
            flipping={flipping}
            onFlipComplete={handleFlipComplete}
          />
        </div>
      );
    }

    if (isDocFile(resource.file_type)) {
      return <DocxViewer url={previewUrl} height={previewHeight} zoom={zoom} />;
    }

    if (isPptFile(resource.file_type)) {
      // PPT can't be reliably rendered in-app from a signed URL; offer download.
      return (
        <div className="flex flex-col items-center justify-center gap-4" style={{ height: previewHeight }}>
          <FileText className="h-14 w-14 text-muted-foreground" />
          <p className="text-muted-foreground text-sm">PowerPoint preview is not supported in-app yet.</p>
          <Button onClick={onDownload} variant="outline" size="sm">Download File</Button>
        </div>
      );
    }

    if (isTextFile(resource.file_type)) {
      return <TextFileViewer url={previewUrl} height={previewHeight} zoom={zoom} />;
    }

    return (
      <div className="flex flex-col items-center justify-center gap-4" style={{ height: previewHeight }}>
        <FileText className="h-14 w-14 text-muted-foreground" />
        <p className="text-muted-foreground text-sm">
          Preview is not available for .{resource.file_type?.toUpperCase()} files.
        </p>
        <Button onClick={onDownload} variant="outline" size="sm">
          Download File
        </Button>
      </div>
    );
  };

  return (
    <>
      {showOpening && <BookletOpening title={resource.title} onComplete={handleOpeningComplete} />}

      <div
        className={`fixed inset-0 z-[60] overflow-auto transition-opacity duration-300 ${viewerReady ? "opacity-100" : "opacity-0"}`}
        style={{
          background: darkReading
            ? "hsl(225 18% 7%)"
            : "hsl(var(--background))",
        }}
      >
        <div className={`min-h-screen ${isMobile ? "p-2 pb-24" : "p-4"}`}>
          <div className={isMobile ? "w-full" : "max-w-5xl mx-auto"}>
            {/* Header */}
            <Card className={`${isMobile ? "mb-2" : "mb-3"} border-border/50`}>
              <CardHeader className={`${isMobile ? "p-3" : "p-4"} flex flex-row items-center justify-between gap-2`}>
                <div className="flex-1 min-w-0">
                  <CardTitle className={`${isMobile ? "text-base" : "text-lg"} truncate`}>{resource.title}</CardTitle>
                  {!isMobile && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {resource.class_level?.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())} •{" "}
                      {resource.resource_type?.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                      {resource.subject && ` • ${resource.subject}`}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge variant="outline" className="text-xs">
                    {resource.file_type?.toUpperCase() || "FILE"} • {formatFileSize(resource.file_size || 0)}
                  </Badge>
                  <Button
                    variant={showAI ? "default" : "outline"}
                    size="icon"
                    onClick={() => {
                      setShowAI(!showAI);
                      if (!showAI) loadTextForAI();
                    }}
                    className="h-8 w-8"
                    title="AI Assistant"
                  >
                    <Bot className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
            </Card>

            {/* Content */}
            <Card className={`${isMobile ? "mb-2" : "mb-3"} border-border/50`}>
              <CardContent className={`${isMobile ? "p-2" : "p-4"}`}>
                <div
                  className="rounded-lg overflow-hidden"
                  style={{
                    background: darkReading ? "hsl(225 15% 11%)" : "hsl(var(--card))",
                    boxShadow: "inset 0 1px 4px hsl(var(--foreground) / 0.04)",
                  }}
                >
                  {renderPreviewContent()}
                </div>
              </CardContent>
            </Card>

            {/* Controls */}
            <Card className="border-border/50">
              <CardContent className={`${isMobile ? "p-3" : "p-4"}`}>
                <ViewerControls
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPrevPage={handlePrevPage}
                  onNextPage={handleNextPage}
                  soundEnabled={soundEnabled}
                  onToggleSound={() => setSoundEnabled(!soundEnabled)}
                  bookletMode={bookletMode}
                  onToggleMode={() => setBookletMode(!bookletMode)}
                  zoom={zoom}
                  onZoomIn={() => setZoom((z) => Math.min(z + 0.25, 3))}
                  onZoomOut={() => setZoom((z) => Math.max(z - 0.25, 0.5))}
                  darkReading={darkReading}
                  onToggleDarkReading={() => setDarkReading(!darkReading)}
                  onDownload={onDownload}
                  isPdf={isPdfFile(resource.file_type)}
                  twoPage={useTwoPage}
                />
              </CardContent>
            </Card>

            {/* AI Assistant Panel */}
            {showAI && (
              <div className={`${isMobile ? "mb-2" : "mb-3"} mt-3`}>
                {extractingText ? (
                  <Card className="border-border/50 p-6">
                    <InstantPaperFallback height="120px" />
                  </Card>
                ) : (
                  <AIFileAssistant
                    fileContent={fileTextContent}
                    title={resource.title}
                    subject={resource.subject}
                    classLevel={resource.class_level}
                    resourceId={resource.id}
                    pageCount={extractedPageCount || totalPages || 1}
                    onJumpToPage={handleJumpToPage}
                    onClose={() => setShowAI(false)}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

// Inline text file viewer
const TextFileViewer = ({ url, height, zoom }: { url: string; height: string; zoom: number }) => {
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(url)
      .then((r) => r.text())
      .then((t) => { setContent(t); setLoading(false); })
      .catch(() => { setContent("Failed to load text file."); setLoading(false); });
  }, [url]);

  if (loading) {
    return <InstantPaperFallback height={height} />;
  }

  return (
    <div className="overflow-auto p-4 font-mono text-sm whitespace-pre-wrap" style={{ height, transform: `scale(${zoom})`, transformOrigin: "top left" }}>
      {content}
    </div>
  );
};

const InstantPaperFallback = ({ height }: { height: string }) => (
  <div className="overflow-hidden bg-muted/30" style={{ height }}>
    <div className="flex justify-center py-4 px-3">
      <div
        className="rounded bg-card border border-border shadow-sm"
        style={{
          width: "min(100%, 760px)",
          height: "min(100%, 68vh)",
          minHeight: height === "120px" ? "88px" : "360px",
          backgroundImage:
            "linear-gradient(180deg, hsl(var(--card)) 0%, hsl(var(--muted)) 100%)",
        }}
      />
    </div>
  </div>
);

export default ResourcePreview;
