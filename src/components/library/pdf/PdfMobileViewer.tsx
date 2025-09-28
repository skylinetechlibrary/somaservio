import React, { useEffect, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument, PDFDocumentProxy } from "pdfjs-dist";
// Use the bundled ESM worker from pdfjs-dist via Vite asset URL (v5+)
// @ts-ignore - Vite will transform this to a URL string
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerSrc as any;

interface PdfMobileViewerProps {
  url: string;
  page: number;
  onPageCount?: (count: number) => void;
}

const PdfMobileViewer: React.FC<PdfMobileViewerProps> = ({ url, page, onPageCount }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<any>(null);
  const [loading, setLoading] = useState(true);

  // Load the PDF document when URL changes
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        setLoading(true);
        const loadingTask = getDocument({ url });
        const pdf = await loadingTask.promise;
        if (cancelled) return;
        pdfRef.current = pdf;
        onPageCount?.(pdf.numPages);
        await renderPage();
      } catch (err) {
        console.error("PDF load error", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
      try { renderTaskRef.current?.cancel?.(); } catch {}
      try { pdfRef.current?.destroy(); } catch {}
      renderTaskRef.current = null;
      pdfRef.current = null;
    };
  }, [url]);

  // Render when page changes or on resize
  useEffect(() => {
    renderPage();
    const onResize = () => renderPage();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const renderPage = async () => {
    if (!pdfRef.current || !canvasRef.current || !containerRef.current) return;
    try {
      const pdf = pdfRef.current;
      const p = Math.min(Math.max(page, 1), pdf.numPages);
      const pdfPage = await pdf.getPage(p);

      const containerWidth = containerRef.current.clientWidth || window.innerWidth;
      const containerHeight = containerRef.current.clientHeight || window.innerHeight;

      const baseViewport = pdfPage.getViewport({ scale: 1 });
      const fitWidthScale = containerWidth / baseViewport.width;
      const scaledViewport = pdfPage.getViewport({ scale: fitWidthScale });

      const canvas = canvasRef.current;
      const context = canvas.getContext("2d");
      if (!context) return;

      // Ensure we don't exceed container height to avoid overflow on small screens
      const targetHeight = Math.min(scaledViewport.height, containerHeight);
      const heightScale = targetHeight / scaledViewport.height;
      const finalViewport = pdfPage.getViewport({ scale: fitWidthScale * heightScale });

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssWidth = Math.floor(finalViewport.width);
      const cssHeight = Math.floor(finalViewport.height);

      // Set canvas size (CSS and internal pixel size)
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
      canvas.width = Math.floor(cssWidth * dpr);
      canvas.height = Math.floor(cssHeight * dpr);

      // Reset and paint white background
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      // Apply device pixel ratio transform
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Cancel any in-flight render before starting a new one
      try { renderTaskRef.current?.cancel?.(); } catch {}
      renderTaskRef.current = (pdfPage as any).render({ canvasContext: context, viewport: finalViewport } as any);
      await (renderTaskRef.current as any).promise;
    } catch (err) {
      console.error("PDF render error", err);
    }
  };

  return (
    <div ref={containerRef} className="w-full h-full overflow-hidden flex items-center justify-center bg-background">
      {loading ? (
        <div className="flex items-center justify-center w-full h-full">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      ) : (
        <canvas ref={canvasRef} className="block max-w-full max-h-full" />
      )}
    </div>
  );
};

export default PdfMobileViewer;
