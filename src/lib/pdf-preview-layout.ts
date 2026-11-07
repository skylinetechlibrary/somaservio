export function fitPdfPages(width: number, height: number, aspects: number[], gap = 12) {
  const availableWidth = Math.max(1, width - gap * Math.max(0, aspects.length - 1));
  const pageHeight = Math.max(1, Math.min(height, availableWidth / aspects.reduce((sum, aspect) => sum + aspect, 0)));
  return { height: pageHeight, widths: aspects.map((aspect) => pageHeight * aspect) };
}

export function nextPdfPage(page: number, total: number, spread: boolean, direction: "next" | "prev") {
  if (direction === "next") return Math.min(total, page === 1 && spread ? 2 : page + (spread ? 2 : 1));
  return Math.max(1, page - (spread ? 2 : 1));
}
/** Largest canvas Safari on iPhone/iPad will draw (width × height). */
export const MAX_PDF_CANVAS_PIXELS = 16_777_216;
/** Lower ceiling for touch devices so zoomed pages stay within mobile memory. */
export const MAX_TOUCH_PDF_CANVAS_PIXELS = 10_000_000;
const MAX_CANVAS_SIDE = 16_384;

/**
 * Bitmap size for one PDF page drawn `cssWidth` CSS pixels wide.
 * The bitmap matches the screen's real pixels (device pixel ratio × zoom),
 * so text is never stretched from a smaller image, while staying within
 * the browser's canvas limits.
 */
export function pdfRenderPlan(options: {
  cssWidth: number;
  pageWidth: number;
  pageHeight: number;
  devicePixelRatio: number;
  zoom?: number;
  maxPixels?: number;
}) {
  const cssWidth = Math.max(1, options.cssWidth);
  const cssScale = cssWidth / Math.max(1, options.pageWidth);
  const cssHeight = Math.max(1, options.pageHeight * cssScale);
  const dpr = Number.isFinite(options.devicePixelRatio) && options.devicePixelRatio > 0 ? options.devicePixelRatio : 1;
  const zoom = Number.isFinite(options.zoom) && (options.zoom as number) > 1 ? (options.zoom as number) : 1;
  let outputScale = dpr * zoom;
  const maxPixels = options.maxPixels ?? MAX_PDF_CANVAS_PIXELS;
  const area = cssWidth * cssHeight * outputScale * outputScale;
  if (area > maxPixels) outputScale = Math.sqrt(maxPixels / (cssWidth * cssHeight));
  outputScale = Math.min(outputScale, MAX_CANVAS_SIDE / Math.max(cssWidth, cssHeight));
  const width = Math.max(1, Math.floor(cssWidth * outputScale));
  const height = Math.max(1, Math.floor(cssHeight * outputScale));
  return { scale: width / Math.max(1, options.pageWidth), outputScale, width, height };
}

/** Rounds a live zoom level to the nearest quarter so pages re-render only when it matters. */
export function pdfRenderZoom(scale: number) {
  if (!Number.isFinite(scale) || scale <= 1) return 1;
  return Math.min(3, Math.ceil(scale * 4) / 4);
}
