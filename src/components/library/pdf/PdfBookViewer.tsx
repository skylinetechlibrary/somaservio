import React, { useEffect, useMemo, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument, PDFDocumentProxy } from "pdfjs-dist";
// @ts-ignore - Vite asset URL
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { TransformWrapper, TransformComponent, ReactZoomPanPinchRef } from "react-zoom-pan-pinch";
import {
  fitPdfPages, pdfRenderPlan, pdfRenderZoom, MAX_PDF_CANVAS_PIXELS, MAX_TOUCH_PDF_CANVAS_PIXELS,
} from "@/lib/pdf-preview-layout";
import { useDevicePixelRatio, isCoarsePointer } from "@/hooks/useDevicePixelRatio";

GlobalWorkerOptions.workerSrc = workerSrc as any;

interface PdfBookViewerProps {
  url: string;
  page: number;
  twoPage: boolean;
  zoom: number;
  rotation?: number;
  onZoomChange?: (scale: number) => void;
  zoomRevision?: number;
  onPageCount?: (n: number) => void;
  onError?: (message: string) => void;
  flipDirection?: "next" | "prev" | null;
  flipping?: boolean;
  onFlipComplete?: () => void;
}

/**
 * Premium book-style PDF renderer:
 * - Renders requested page instantly at low quality, then upgrades to high-DPI
 * - Preloads previous and next pages in the background for zero-delay flips
 * - Realistic page-curl flip animation with paper shadow + lighting
 */

interface PageCanvasProps {
  pdf: PDFDocumentProxy | null;
  pageNumber: number;
  targetWidth: number;
  rotation: number;
  /** Current zoom level, used to raise the drawing resolution when zoomed in. */
  renderZoom?: number;
}

const PageCanvas: React.FC<PageCanvasProps> = ({ pdf, pageNumber, targetWidth, rotation, renderZoom = 1 }) => {
  const lowCanvasRef = useRef<HTMLCanvasElement>(null);
  const highCanvasRef = useRef<HTMLCanvasElement>(null);
  const [aspect, setAspect] = useState(Math.SQRT2);
  const [highReady, setHighReady] = useState(false);
  const lastPageRef = useRef<string | null>(null);
  const dpr = useDevicePixelRatio();

  useEffect(() => {
    if (!pdf || !pageNumber || pageNumber < 1 || pageNumber > pdf.numPages || targetWidth < 2) return;
    let cancelled = false;
    let lowTask: any = null;
    let highTask: any = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pageKey = `${pageNumber}:${rotation}`;
    const isNewPage = lastPageRef.current !== pageKey;
    if (isNewPage) setHighReady(false);
    lastPageRef.current = pageKey;

    const run = async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const pageRotation = (page.rotate + rotation) % 360;
        const baseViewport = page.getViewport({ scale: 1, rotation: pageRotation });
        setAspect(baseViewport.height / baseViewport.width);

        // ---- Quick first paint for a newly opened page only ----
        const lowCanvas = lowCanvasRef.current;
        if (isNewPage && lowCanvas) {
          const lowVp = page.getViewport({ scale: Math.min(targetWidth, 480) / baseViewport.width, rotation: pageRotation });
          lowCanvas.width = Math.max(1, Math.floor(lowVp.width));
          lowCanvas.height = Math.max(1, Math.floor(lowVp.height));
          const lctx = lowCanvas.getContext("2d", { alpha: false });
          if (lctx) {
            lctx.fillStyle = "#ffffff";
            lctx.fillRect(0, 0, lowCanvas.width, lowCanvas.height);
            lowTask = (page as any).render({ canvasContext: lctx, viewport: lowVp, canvas: lowCanvas } as any);
            await lowTask.promise;
          }
        }
        if (cancelled) return;

        // ---- Sharp layer at the screen's real pixel density × zoom ----
        // Drawn off-screen first so the visible page never blanks while
        // resizing, zooming or entering fullscreen.
        const plan = pdfRenderPlan({
          cssWidth: targetWidth,
          pageWidth: baseViewport.width,
          pageHeight: baseViewport.height,
          devicePixelRatio: dpr,
          zoom: renderZoom,
          maxPixels: isCoarsePointer() ? MAX_TOUCH_PDF_CANVAS_PIXELS : MAX_PDF_CANVAS_PIXELS,
        });
        const viewport = page.getViewport({ scale: plan.scale, rotation: pageRotation });
        const offscreen = document.createElement("canvas");
        offscreen.width = plan.width;
        offscreen.height = plan.height;
        const octx = offscreen.getContext("2d", { alpha: false });
        if (!octx) return;
        octx.fillStyle = "#ffffff";
        octx.fillRect(0, 0, offscreen.width, offscreen.height);
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = "high";
        highTask = (page as any).render({ canvasContext: octx, viewport, canvas: offscreen } as any);
        await highTask.promise;
        const highCanvas = highCanvasRef.current;
        if (cancelled || !highCanvas) { offscreen.width = 0; return; }
        highCanvas.width = offscreen.width;
        highCanvas.height = offscreen.height;
        highCanvas.getContext("2d", { alpha: false })?.drawImage(offscreen, 0, 0);
        offscreen.width = 0;
        offscreen.height = 0;
        setHighReady(true);
      } catch (e: any) {
        if (e?.name === "RenderingCancelledException") return;
        if (e?.message?.includes("Worker was destroyed")) return;
      }
    };

    // New pages paint at once; resize/zoom re-renders wait until movement settles.
    if (isNewPage) void run();
    else timer = setTimeout(() => void run(), 160);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      try { lowTask?.cancel?.(); } catch {}
      try { highTask?.cancel?.(); } catch {}
    };
  }, [pdf, pageNumber, targetWidth, rotation, renderZoom, dpr]);

  return (
    <div
      className="rounded overflow-hidden relative bg-[hsl(var(--reader-paper))] shadow-[var(--shadow-reader-paper)]"
      style={{
        width: "100%",
        aspectRatio: String(1 / aspect),
      }}
    >
      {/* Quick first-paint layer, hidden once the sharp layer is ready */}
      <canvas
        ref={lowCanvasRef}
        className="block absolute inset-0"
        style={{ width: "100%", height: "100%", visibility: highReady ? "hidden" : "visible" }}
        aria-hidden="true"
      />
      {/* Sharp layer */}
      <canvas
        ref={highCanvasRef}
        className="block absolute inset-0"
        style={{
          width: "100%",
          height: "100%",
          opacity: highReady ? 1 : 0,
          transition: "opacity 120ms ease-out",
        }}
      />
    </div>
  );
};

const PdfBookViewer: React.FC<PdfBookViewerProps> = ({
  url, page, twoPage, zoom, onPageCount, onError,
  flipDirection, flipping, onFlipComplete,
  rotation = 0, onZoomChange, zoomRevision = 0,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const onPageCountRef = useRef(onPageCount);
  const onErrorRef = useRef(onError);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [containerSize, setContainerSize] = useState({ width: 1, height: 1 });
  const [aspects, setAspects] = useState<number[]>([1 / Math.SQRT2]);
  const transformRef = useRef<ReactZoomPanPinchRef>(null);

  useEffect(() => {
    onPageCountRef.current = onPageCount;
  }, [onPageCount]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  // Load document
  useEffect(() => {
    let cancelled = false;
    let loadingTask: any = null;
    setPdf(null);
    setNumPages(0);

    (async () => {
      try {
        loadingTask = getDocument({ url, disableAutoFetch: false, disableStream: false });
        const doc = await loadingTask.promise;
        if (cancelled) { try { doc.destroy(); } catch {} return; }
        setPdf(doc);
        setNumPages(doc.numPages);
        onPageCountRef.current?.(doc.numPages);
      } catch (e) {
        const message = String((e as any)?.message || "");
        if (!message.includes("Worker was destroyed")) {
          console.error("PDF load error", e);
          if (!cancelled) {
            onErrorRef.current?.(
              message.includes("404") || message.toLowerCase().includes("not found")
                ? "This PDF file could not be found. It may have been moved or deleted."
                : "This PDF could not be opened. Please try downloading it instead.",
            );
          }
        }
      }
    })();

    return () => {
      cancelled = true;
      try { loadingTask?.destroy?.(); } catch {}
    };
  }, [url]);

  // Track container width
  useEffect(() => {
    let raf = 0;
    const update = () => {
      if (!containerRef.current) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) setContainerSize({ width: rect.width, height: rect.height });
      });
    };
    update();
    const ro = new ResizeObserver(update);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const hasSpread = twoPage && page + 1 <= numPages;
  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    Promise.all((hasSpread ? [page, page + 1] : [page]).map(async (number) => {
      const sheet = await pdf.getPage(number);
      const viewport = sheet.getViewport({ scale: 1, rotation: (sheet.rotate + rotation) % 360 });
      return viewport.width / viewport.height;
    })).then((values) => { if (!cancelled) setAspects(values); }).catch(() => {});
    return () => { cancelled = true; };
  }, [pdf, page, hasSpread, rotation]);
  const fit = useMemo(() => fitPdfPages(
    Math.max(1, containerSize.width - 8), Math.max(1, containerSize.height - 24), aspects,
  ), [containerSize, aspects]);
  const pageWidth = Math.floor(fit.widths[0]);
  const secondWidth = Math.floor(fit.widths[1] ?? fit.widths[0]);
  // Re-render pages at higher resolution once a zoom gesture settles.
  const [renderZoom, setRenderZoom] = useState(() => pdfRenderZoom(zoom));
  const zoomTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const handleTransform = (scale: number) => {
    onZoomChange?.(scale);
    clearTimeout(zoomTimerRef.current);
    zoomTimerRef.current = setTimeout(() => setRenderZoom(pdfRenderZoom(scale)), 200);
  };
  useEffect(() => () => clearTimeout(zoomTimerRef.current), []);
  useEffect(() => { transformRef.current?.centerView(zoom, 0); }, [zoom, zoomRevision, page, rotation, fit]);

  // ---- Background preload of adjacent pages (no rendering, just decode) ----
  useEffect(() => {
    if (!pdf) return;
    const step = twoPage ? 2 : 1;
    const targets = [page - step, page + step, page + step * 2].filter(
      (n) => n >= 1 && n <= pdf.numPages
    );
    let cancelled = false;
    (async () => {
      for (const n of targets) {
        if (cancelled) return;
        try { await pdf.getPage(n); } catch {}
      }
    })();
    return () => { cancelled = true; };
  }, [pdf, page, twoPage]);

  // ---- Flip animation ----
  const [flipPhase, setFlipPhase] = useState(0);
  const flipRafRef = useRef<number | null>(null);
  useEffect(() => {
    if (!flipping || !flipDirection) {
      setFlipPhase(0);
      return;
    }
    const start = performance.now();
    const duration = 420;
    // ease-in-out cubic for natural feel
    const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setFlipPhase(easeInOut(t));
      if (t < 1) {
        flipRafRef.current = requestAnimationFrame(step);
      } else {
        onFlipComplete?.();
      }
    };
    flipRafRef.current = requestAnimationFrame(step);
    return () => {
      if (flipRafRef.current) cancelAnimationFrame(flipRafRef.current);
    };
  }, [flipping, flipDirection, onFlipComplete]);

  const leftPage = page;
  const rightPage = twoPage ? page + 1 : null;
  const flipAngle = flipping ? flipPhase * 180 : 0;
  // Lift effect: page rises slightly during the flip
  const lift = flipping ? Math.sin(flipPhase * Math.PI) * 14 : 0;

  return (
    <div ref={containerRef} className="w-full h-full overflow-hidden bg-transparent" aria-label="Document pages">
      <TransformWrapper ref={transformRef} minScale={0.5} maxScale={3} initialScale={zoom}
        centerOnInit centerZoomedOut limitToBounds onTransform={(ref) => handleTransform(ref.state.scale)}
        wheel={{ disabled: true }} doubleClick={{ disabled: true }}>
      <TransformComponent wrapperStyle={{ width: "100%", height: "100%" }} contentStyle={{ width: "max-content" }}>
      <div
        className="flex gap-3 items-center"
        style={{ perspective: flipping ? "2200px" : undefined }}
      >
        {hasSpread ? (
          <>
            <div
              style={{
                width: pageWidth,
                transformStyle: flipping ? "preserve-3d" : undefined,
                transformOrigin: "right center",
                transform:
                  flipping && flipDirection === "prev"
                    ? `translateZ(${lift}px) rotateY(${flipAngle}deg)`
                    : undefined,
                filter:
                  flipping && flipDirection === "prev"
                    ? `brightness(${1 - flipPhase * 0.15})`
                    : undefined,
                willChange: flipping ? "transform" : undefined,
              }}
            >
              <PageCanvas pdf={pdf} pageNumber={leftPage} targetWidth={pageWidth} rotation={rotation} renderZoom={renderZoom} />
            </div>
            {rightPage && rightPage <= numPages && (
              <div
                style={{
                  width: secondWidth,
                  transformStyle: flipping ? "preserve-3d" : undefined,
                  transformOrigin: "left center",
                  transform:
                    flipping && flipDirection === "next"
                      ? `translateZ(${lift}px) rotateY(-${flipAngle}deg)`
                      : undefined,
                  filter:
                    flipping && flipDirection === "next"
                      ? `brightness(${1 - flipPhase * 0.15})`
                      : undefined,
                  willChange: flipping ? "transform" : undefined,
                }}
              >
                <PageCanvas pdf={pdf} pageNumber={rightPage} targetWidth={secondWidth} rotation={rotation} renderZoom={renderZoom} />
              </div>
            )}
          </>
        ) : (
          <div
            style={{
              width: pageWidth,
              transformStyle: flipping ? "preserve-3d" : undefined,
              transformOrigin: flipDirection === "next" ? "left center" : "right center",
              transform: flipping
                ? `translateZ(${lift}px) rotateY(${flipDirection === "next" ? "-" : ""}${flipAngle}deg)`
                : undefined,
              filter: flipping ? `brightness(${1 - flipPhase * 0.15})` : undefined,
              willChange: flipping ? "transform" : undefined,
            }}
          >
            <PageCanvas pdf={pdf} pageNumber={leftPage} targetWidth={pageWidth} rotation={rotation} renderZoom={renderZoom} />
          </div>
        )}
      </div>
      </TransformComponent>
      </TransformWrapper>
    </div>
  );
};

export default PdfBookViewer;
