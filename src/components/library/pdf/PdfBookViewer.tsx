import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { GlobalWorkerOptions, getDocument, PDFDocumentProxy } from "pdfjs-dist";
// @ts-ignore - Vite asset URL
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerSrc as any;

interface PdfBookViewerProps {
  url: string;
  page: number;            // current "left" page (1-indexed). Single mode: the only page.
  twoPage: boolean;        // desktop two-page spread
  zoom: number;
  onPageCount?: (n: number) => void;
  flipDirection?: "next" | "prev" | null;
  flipping?: boolean;
  onFlipComplete?: () => void;
}

/**
 * Renders one PDF page into an offscreen canvas and returns a data URL.
 * Cached by (url, pageNumber, dpr) so revisits are instant.
 */
const renderCache = new Map<string, string>();

async function renderPageToImage(pdf: PDFDocumentProxy, pageNumber: number, targetWidth: number): Promise<string> {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cacheKey = `${pdf.fingerprints?.[0] || "doc"}::${pageNumber}::${Math.round(targetWidth)}::${dpr}`;
  const cached = renderCache.get(cacheKey);
  if (cached) return cached;

  const page = await pdf.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = targetWidth / baseViewport.width;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2d context");

  canvas.width = Math.floor(viewport.width * dpr);
  canvas.height = Math.floor(viewport.height * dpr);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  await page.render({ canvasContext: ctx, viewport } as any).promise;
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  renderCache.set(cacheKey, dataUrl);
  return dataUrl;
}

const PdfBookViewer: React.FC<PdfBookViewerProps> = ({
  url, page, twoPage, zoom, onPageCount,
  flipDirection, flipping, onFlipComplete,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [containerWidth, setContainerWidth] = useState(800);
  const [pageImages, setPageImages] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);

  // Load document
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPageImages({});
    (async () => {
      try {
        const pdf = await getDocument({ url }).promise;
        if (cancelled) return;
        pdfRef.current = pdf;
        setNumPages(pdf.numPages);
        onPageCount?.(pdf.numPages);
      } catch (e) {
        console.error("PDF load error", e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      try { pdfRef.current?.destroy(); } catch {}
      pdfRef.current = null;
    };
  }, [url, onPageCount]);

  // Track container width for responsive rendering
  useEffect(() => {
    const update = () => {
      if (containerRef.current) setContainerWidth(containerRef.current.clientWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // Per-page render width (account for two-page spread + zoom)
  const pageWidth = useMemo(() => {
    const base = twoPage ? Math.floor((containerWidth - 24) / 2) : containerWidth;
    return Math.max(320, Math.floor(base * zoom));
  }, [containerWidth, twoPage, zoom]);

  // Determine which pages to load (current + neighbors for preload)
  const visiblePages = useMemo(() => {
    if (!numPages) return [];
    const set = new Set<number>();
    const add = (p: number) => { if (p >= 1 && p <= numPages) set.add(p); };
    add(page);
    if (twoPage) add(page + 1);
    // preload neighbors
    add(page - 1);
    add(page - 2);
    add(page + (twoPage ? 2 : 1));
    add(page + (twoPage ? 3 : 2));
    return Array.from(set).sort((a, b) => a - b);
  }, [page, twoPage, numPages]);

  // Render pages on demand
  useEffect(() => {
    if (!pdfRef.current || !numPages) return;
    let cancelled = false;
    (async () => {
      for (const p of visiblePages) {
        if (cancelled) return;
        if (pageImages[p]) continue;
        try {
          const img = await renderPageToImage(pdfRef.current!, p, pageWidth);
          if (cancelled) return;
          setPageImages((prev) => (prev[p] ? prev : { ...prev, [p]: img }));
        } catch (e) {
          console.error("Render error", p, e);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [visiblePages, pageWidth, numPages, pageImages]);

  // Flip animation handling (3D rotateY for the leaving page)
  const [flipPhase, setFlipPhase] = useState(0); // 0..1
  const flipRafRef = useRef<number | null>(null);
  useEffect(() => {
    if (!flipping || !flipDirection) {
      setFlipPhase(0);
      return;
    }
    const start = performance.now();
    const duration = 450;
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

  if (loading) {
    return (
      <div ref={containerRef} className="w-full h-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const leftPage = page;
  const rightPage = twoPage ? page + 1 : null;

  const PageImg = ({ p }: { p: number }) => (
    <div
      className="bg-white rounded shadow-md overflow-hidden flex items-center justify-center"
      style={{
        boxShadow: "0 6px 20px hsl(0 0% 0% / 0.18), inset 0 0 0 1px hsl(0 0% 0% / 0.05)",
      }}
    >
      {pageImages[p] ? (
        <img src={pageImages[p]} alt={`Page ${p}`} className="block w-full h-auto select-none" draggable={false} />
      ) : (
        <div className="flex items-center justify-center w-full" style={{ aspectRatio: "0.707" }}>
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent" />
        </div>
      )}
    </div>
  );

  // Compute flip transforms
  const flipAngle = flipping ? flipPhase * 180 : 0;

  return (
    <div ref={containerRef} className="w-full h-full overflow-auto py-4 px-2 flex justify-center bg-transparent">
      <div
        className={`flex gap-3 items-start ${twoPage ? "flex-row" : "flex-col"}`}
        style={{ perspective: "1800px" }}
      >
        {twoPage ? (
          <>
            {/* Left page (with flip when going prev) */}
            <div
              style={{
                width: pageWidth,
                transformStyle: "preserve-3d",
                transformOrigin: "right center",
                transform: flipping && flipDirection === "prev" ? `rotateY(${flipAngle}deg)` : undefined,
                transition: "none",
              }}
            >
              <PageImg p={leftPage} />
            </div>
            {/* Right page (with flip when going next) */}
            {rightPage && rightPage <= numPages && (
              <div
                style={{
                  width: pageWidth,
                  transformStyle: "preserve-3d",
                  transformOrigin: "left center",
                  transform: flipping && flipDirection === "next" ? `rotateY(-${flipAngle}deg)` : undefined,
                  transition: "none",
                }}
              >
                <PageImg p={rightPage} />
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
            <PageImg p={leftPage} />
          </div>
        )}
      </div>
    </div>
  );
};

export default PdfBookViewer;
