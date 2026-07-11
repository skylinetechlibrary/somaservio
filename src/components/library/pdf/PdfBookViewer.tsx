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
}

const PageCanvas: React.FC<PageCanvasProps> = ({ pdf, pageNumber, targetWidth }) => {
  const lowCanvasRef = useRef<HTMLCanvasElement>(null);
  const highCanvasRef = useRef<HTMLCanvasElement>(null);
  const [aspect, setAspect] = useState(0.707); // A4 portrait fallback
  const [highReady, setHighReady] = useState(false);
  const lastPageRef = useRef<number | null>(null);

  useEffect(() => {
    if (!pdf || !pageNumber || pageNumber < 1 || pageNumber > pdf.numPages) return;
    let cancelled = false;
    let lowTask: any = null;
    let highTask: any = null;
    if (lastPageRef.current !== pageNumber) setHighReady(false);
    lastPageRef.current = pageNumber;

    (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        setAspect(baseViewport.height / baseViewport.width);

        // ---- Low-res instant paint ----
        const lowCanvas = lowCanvasRef.current;
        if (lowCanvas) {
          const lowScale = (Math.min(targetWidth, 480) / baseViewport.width);
          const lowVp = page.getViewport({ scale: lowScale });
          lowCanvas.width = Math.floor(lowVp.width);
          lowCanvas.height = Math.floor(lowVp.height);
          const lctx = lowCanvas.getContext("2d", { alpha: false });
          if (lctx) {
            lctx.fillStyle = "#ffffff";
            lctx.fillRect(0, 0, lowCanvas.width, lowCanvas.height);
            lowTask = (page as any).render({ canvasContext: lctx, viewport: lowVp, canvas: lowCanvas } as any);
            await lowTask.promise;
          }
        }
        if (cancelled) return;

        // ---- High-DPI upgrade ----
        const highCanvas = highCanvasRef.current;
        if (!highCanvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (targetWidth / baseViewport.width) * dpr;
        const viewport = page.getViewport({ scale });
        highCanvas.width = Math.floor(viewport.width);
        highCanvas.height = Math.floor(viewport.height);
        const hctx = highCanvas.getContext("2d", { alpha: false });
        if (!hctx) return;
        hctx.fillStyle = "#ffffff";
        hctx.fillRect(0, 0, highCanvas.width, highCanvas.height);
        highTask = (page as any).render({ canvasContext: hctx, viewport, canvas: highCanvas } as any);
        await highTask.promise;
        if (!cancelled) setHighReady(true);
      } catch (e: any) {
        if (e?.name === "RenderingCancelledException") return;
        if (e?.message?.includes("Worker was destroyed")) return;
      }
    })();

    return () => {
      cancelled = true;
      try { lowTask?.cancel?.(); } catch {}
      try { highTask?.cancel?.(); } catch {}
    };
  }, [pdf, pageNumber, targetWidth]);

  return (
    <div
      className="bg-white rounded overflow-hidden relative"
      style={{
        width: "100%",
        aspectRatio: String(1 / aspect),
        boxShadow:
          "0 10px 30px hsl(0 0% 0% / 0.22), 0 2px 6px hsl(0 0% 0% / 0.08), inset 0 0 0 1px hsl(0 0% 0% / 0.05)",
        backgroundImage:
          "linear-gradient(135deg, hsl(0 0% 100%) 0%, hsl(40 20% 98%) 60%, hsl(40 20% 96%) 100%)",
      }}
    >
      {/* Low-res instant layer */}
      <canvas
        ref={lowCanvasRef}
        className="block absolute inset-0"
        style={{ width: "100%", height: "100%", filter: highReady ? "none" : "blur(0.4px)" }}
      />
      {/* High-DPI upgrade layer */}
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
      {/* Subtle paper texture + inner page-curl shadow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 80% at 50% 0%, transparent 60%, hsl(30 20% 80% / 0.18) 100%)",
        }}
      />
    </div>
  );
};

const PdfBookViewer: React.FC<PdfBookViewerProps> = ({
  url, page, twoPage, zoom, onPageCount, onError,
  flipDirection, flipping, onFlipComplete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const onPageCountRef = useRef(onPageCount);
  const onErrorRef = useRef(onError);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [containerWidth, setContainerWidth] = useState(800);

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
        const nextWidth = Math.floor(containerRef.current?.getBoundingClientRect().width || 800);
        setContainerWidth((current) => Math.abs(current - nextWidth) < 24 ? current : nextWidth);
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

  const pageWidth = useMemo(() => {
    const base = twoPage ? Math.floor((containerWidth - 24) / 2) : containerWidth;
    return Math.max(320, Math.floor(base * zoom));
  }, [containerWidth, twoPage, zoom]);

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
    <div ref={containerRef} className="w-full h-full overflow-auto py-4 px-2 flex justify-center bg-transparent">
      <div
        className={`flex gap-3 items-start ${twoPage ? "flex-row" : "flex-col"}`}
        style={{ perspective: "2200px" }}
      >
        {twoPage ? (
          <>
            <div
              style={{
                width: pageWidth,
                transformStyle: "preserve-3d",
                transformOrigin: "right center",
                transform:
                  flipping && flipDirection === "prev"
                    ? `translateZ(${lift}px) rotateY(${flipAngle}deg)`
                    : undefined,
                filter:
                  flipping && flipDirection === "prev"
                    ? `brightness(${1 - flipPhase * 0.15})`
                    : undefined,
                willChange: "transform",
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
                  transform:
                    flipping && flipDirection === "next"
                      ? `translateZ(${lift}px) rotateY(-${flipAngle}deg)`
                      : undefined,
                  filter:
                    flipping && flipDirection === "next"
                      ? `brightness(${1 - flipPhase * 0.15})`
                      : undefined,
                  willChange: "transform",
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
                ? `translateZ(${lift}px) rotateY(${flipDirection === "next" ? "-" : ""}${flipAngle}deg)`
                : undefined,
              filter: flipping ? `brightness(${1 - flipPhase * 0.15})` : undefined,
              willChange: "transform",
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
