import React, { useEffect, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
// @ts-ignore
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerSrc as any;

interface PdfThumbnailProps {
  url: string;
  className?: string;
}

const PdfThumbnail: React.FC<PdfThumbnailProps> = ({ url, className }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const render = async () => {
      try {
        const loadingTask = getDocument({ url });
        const pdf = await loadingTask.promise;
        if (cancelled) { pdf.destroy(); return; }

        const page = await pdf.getPage(1);
        if (cancelled) { pdf.destroy(); return; }

        const canvas = canvasRef.current;
        if (!canvas) { pdf.destroy(); return; }

        // Render at a width of ~400px for crisp thumbnail
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = 400 / baseViewport.width;
        const viewport = page.getViewport({ scale });

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        const ctx = canvas.getContext("2d");
        if (!ctx) { pdf.destroy(); return; }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await (page as any).render({ canvasContext: ctx, viewport, canvas } as any).promise;
        if (!cancelled) setLoaded(true);
        pdf.destroy();
      } catch {
        if (!cancelled) setError(true);
      }
    };

    render();
    return () => { cancelled = true; };
  }, [url]);

  if (error) return null;

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{
        display: loaded ? "block" : "none",
        width: "100%",
        height: "100%",
        objectFit: "cover",
      }}
    />
  );
};

export default React.memo(PdfThumbnail);
