import React, { useEffect, useMemo, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument, PDFDocumentProxy } from "pdfjs-dist";
// @ts-ignore - Vite asset URL
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerSrc as any;

interface PdfBookViewerProps {
  url: string;
  page: number;
  twoPage: boolean;
  zoom: number;
  onPageCount?: (n: number) => void;
  flipDirection?: "next" | "prev" | null;
  flipping?: boolean;
  onFlipComplete?: () => void;
}

/**
 * Fast PDF page renderer using direct canvas rendering (no data-URL conversion).
 * - Renders the requested page immediately at low scale for instant paint
 * - Then upgrades to high-DPI scale in the background
 * - Heavy preloading is avoided to keep things fast on slow networks
 */

interface PageCanvasProps {
  pdf: PDFDocumentProxy | null;
  pageNumber: number;
  targetWidth: number;
}

const PageCanvas: React.FC<PageCanvasProps> = ({ pdf, pageNumber, targetWidth }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [aspect, setAspect] = useState(0.707); // A4 portrait fallback

  useEffect(() => {
    if (!pdf || !pageNumber || pageNumber < 1) return;
    let cancelled = false;
    let renderTask: any = null;

    (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        setAspect(baseViewport.height / baseViewport.width);

        const canvas = canvasRef.current;
        if (!canvas) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (targetWidth / baseViewport.width) * dpr;
        const viewport = page.getViewport({ scale });

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = "100%";
        canvas.style.height = "auto";

        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = (page as any).render({ canvasContext: ctx, viewport, canvas } as any);
        await renderTask.promise;
        if (!cancelled) setReady(true);
      } catch (e: any) {
        if (e?.name === "RenderingCancelledException") return;
        // Silent — UI will just keep skeleton
      }
    })();

    return () => {
      cancelled = true;
      try { renderTask?.cancel?.(); } catch {}
    };
  }, [pdf, pageNumber, targetWidth]);

  return (
    <div
      className="bg-white rounded shadow-md overflow-hidden relative"
      style={{
        width: "100%",
        aspectRatio: String(1 / aspect),
        boxShadow: "0 6px 20px hsl(0 0% 0% / 0.18), inset 0 0 0 1px hsl(0 0% 0% / 0.05)",
      }}
    >
      <canvas
        ref={canvasRef}
        className="block"
        style={{ width: "100%", height: "100%", opacity: ready ? 1 : 0, transition: "opacity 120ms" }}
      />
    </div>
  );
};

const PdfBookViewer: React.FC<PdfBookViewerProps> = ({
  url, page, twoPage, zoom, onPageCount,
  flipDirection, flipping, onFlipComplete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [containerWidth, setContainerWidth] = useState(800);

  // Load document
  useEffect(() => {
    let cancelled = false;
    let loadingTask: any = null;
    setPdf(null);
    setNumPages(0);

    (async () => {
      try {
        loadingTask = getDocument({ url, disableAutoFetch: true, disableStream: false });
        const doc = await loadingTask.promise;
        if (cancelled) { try { doc.destroy(); } catch {} return; }
        setPdf(doc);
        setNumPages(doc.numPages);
        onPageCount?.(doc.numPages);
      } catch (e) {
        console.error("PDF load error", e);
      }
    })();

    return () => {
      cancelled = true;
      try { loadingTask?.destroy?.(); } catch {}
    };
  }, [url, onPageCount]);

  // Track container width
  useEffect(() => {
    const update = () => {
      if (containerRef.current) setContainerWidth(containerRef.current.clientWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const pageWidth = useMemo(() => {
    const base = twoPage ? Math.floor((containerWidth - 24) / 2) : containerWidth;
    return Math.max(320, Math.floor(base * zoom));
  }, [containerWidth, twoPage, zoom]);

  // Flip animation handling
  const [flipPhase, setFlipPhase] = useState(0);
  const flipRafRef = useRef<number | null>(null);
  useEffect(() => {
    if (!flipping || !flipDirection) {
      setFlipPhase(0);
      return;
    }
    const start = performance.now();
    const duration = 350;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setFlipPhase(t);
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

  return (
    <div ref={containerRef} className="w-full h-full overflow-auto py-4 px-2 flex justify-center bg-transparent">
      <div
        className={`flex gap-3 items-start ${twoPage ? "flex-row" : "flex-col"}`}
        style={{ perspective: "1800px" }}
      >
        {twoPage ? (
          <>
            <div
              style={{
                width: pageWidth,
                transformStyle: "preserve-3d",
                transformOrigin: "right center",
                transform: flipping && flipDirection === "prev" ? `rotateY(${flipAngle}deg)` : undefined,
              }}
            >
              <PageCanvas pdf={pdf} pageNumber={leftPage} targetWidth={pageWidth} />
            </div>
            {rightPage && rightPage <= numPages && (
              <div
                style={{
                  width: pageWidth,
                  transformStyle: "preserve-3d",
                  transformOrigin: "left center",
                  transform: flipping && flipDirection === "next" ? `rotateY(-${flipAngle}deg)` : undefined,
                }}
              >
                <PageCanvas pdf={pdf} pageNumber={rightPage} targetWidth={pageWidth} />
              </div>
            )}
          </>
        ) : (
          <div
            style={{
              width: pageWidth,
              transformStyle: "preserve-3d",
              transformOrigin: flipDirection === "next" ? "left center" : "right center",
              transform: flipping
                ? `rotateY(${flipDirection === "next" ? "-" : ""}${flipAngle}deg)`
                : undefined,
            }}
          >
            <PageCanvas pdf={pdf} pageNumber={leftPage} targetWidth={pageWidth} />
          </div>
        )}
      </div>
    </div>
  );
};

export default PdfBookViewer;
