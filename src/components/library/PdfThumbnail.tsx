import React, { useEffect, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
// @ts-ignore
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerSrc as any;

interface PdfThumbnailProps {
  url: string;
  className?: string;
}

/**
 * Module-level cache of rendered first-page thumbnails (as data URLs), keyed by PDF URL.
 * This survives component unmount/remount within a session, so scrolling or re-rendering
 * a list of resources does NOT re-download the same PDF.
 */
const thumbCache = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();

const renderThumbnail = async (url: string): Promise<string | null> => {
  if (thumbCache.has(url)) return thumbCache.get(url)!;
  if (inFlight.has(url)) return inFlight.get(url)!;

  const task = (async () => {
    try {
      // disableAutoFetch + enable range requests: only fetch the bytes needed
      // for page 1 instead of downloading the entire PDF. Supabase Storage
      // supports HTTP Range so this dramatically reduces egress.
      const loadingTask = getDocument({
        url,
        disableAutoFetch: true,
        disableStream: false,
        rangeChunkSize: 65536,
      } as any);
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);

      const baseViewport = page.getViewport({ scale: 1 });
      const scale = 320 / baseViewport.width;
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) { pdf.destroy(); return null; }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await (page as any).render({ canvasContext: ctx, viewport, canvas } as any).promise;

      const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
      pdf.destroy();
      thumbCache.set(url, dataUrl);
      return dataUrl;
    } catch {
      return null;
    } finally {
      inFlight.delete(url);
    }
  })();

  inFlight.set(url, task);
  return task;
};

const PdfThumbnail: React.FC<PdfThumbnailProps> = ({ url, className }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(() => thumbCache.get(url) || null);
  const [visible, setVisible] = useState<boolean>(() => thumbCache.has(url));

  // IntersectionObserver gate — do not download anything until the card is
  // actually scrolled into view.
  useEffect(() => {
    if (visible) return;
    const el = wrapperRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || src) return;
    let cancelled = false;
    renderThumbnail(url).then((result) => {
      if (!cancelled && result) setSrc(result);
    });
    return () => { cancelled = true; };
  }, [visible, url, src]);

  return (
    <div ref={wrapperRef} className={className} style={{ width: "100%", height: "100%" }}>
      {src && (
        <img
          src={src}
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
          loading="lazy"
          decoding="async"
        />
      )}
    </div>
  );
};

export default React.memo(PdfThumbnail);
