import React, { useEffect, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument, PDFDocumentProxy } from "pdfjs-dist";
// Use the bundled ESM worker from pdfjs-dist via Vite asset URL (v5+)
// @ts-ignore - Vite will transform this to a URL string
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import {
  fitPdfPages, pdfRenderPlan, MAX_PDF_CANVAS_PIXELS, MAX_TOUCH_PDF_CANVAS_PIXELS,
} from "@/lib/pdf-preview-layout";
import { useDevicePixelRatio, isCoarsePointer } from "@/hooks/useDevicePixelRatio";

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
  const dpr = useDevicePixelRatio();
  useEffect(() => {
    renderPage();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => { clearTimeout(timer); timer = setTimeout(() => renderPage(), 120); };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    if (containerRef.current) ro?.observe(containerRef.current);
    window.addEventListener("orientationchange", onResize);
    return () => { clearTimeout(timer); ro?.disconnect(); window.removeEventListener("orientationchange", onResize); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, dpr, loading]);

  const renderPage = async () => {
    if (!pdfRef.current || !canvasRef.current || !containerRef.current) return;
    try {
      const pdf = pdfRef.current;
      const p = Math.min(Math.max(page, 1), pdf.numPages);
      const pdfPage = await pdf.getPage(p);

      const containerWidth = containerRef.current.clientWidth || window.innerWidth;
      const containerHeight = containerRef.current.clientHeight || window.innerHeight;

      // Fit the whole page inside the screen, keeping its real proportions.
      const baseViewport = pdfPage.getViewport({ scale: 1 });
      const fit = fitPdfPages(containerWidth, containerHeight, [baseViewport.width / baseViewport.height], 0);
      const cssWidth = Math.max(1, Math.floor(fit.widths[0]));
      const cssHeight = Math.max(1, Math.floor(fit.height));

      // Draw at the screen's real pixel density (3× on many phones).
      const plan = pdfRenderPlan({
        cssWidth,
        pageWidth: baseViewport.width,
        pageHeight: baseViewport.height,
        devicePixelRatio: window.devicePixelRatio || 1,
        maxPixels: isCoarsePointer() ? MAX_TOUCH_PDF_CANVAS_PIXELS : MAX_PDF_CANVAS_PIXELS,
      });
      const viewport = pdfPage.getViewport({ scale: plan.scale });

      const canvas = canvasRef.current;
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) return;

      try { renderTaskRef.current?.cancel?.(); } catch {}
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
      canvas.width = plan.width;
      canvas.height = plan.height;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";

      renderTaskRef.current = (pdfPage as any).render({ canvasContext: context, viewport, canvas } as any);
      await (renderTaskRef.current as any).promise;
    } catch (err: any) {
      if (err?.name === "RenderingCancelledException") return;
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
        <canvas ref={canvasRef} className="block" />
      )}
    </div>
  );
};

export default PdfMobileViewer;
