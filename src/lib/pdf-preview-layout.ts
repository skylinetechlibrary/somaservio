export function fitPdfPages(width: number, height: number, aspects: number[], gap = 12) {
  const availableWidth = Math.max(1, width - gap * Math.max(0, aspects.length - 1));
  const pageHeight = Math.max(1, Math.min(height, availableWidth / aspects.reduce((sum, aspect) => sum + aspect, 0)));
  return { height: pageHeight, widths: aspects.map((aspect) => pageHeight * aspect) };
}

export function nextPdfPage(page: number, total: number, spread: boolean, direction: "next" | "prev") {
  if (direction === "next") return Math.min(total, page === 1 && spread ? 2 : page + (spread ? 2 : 1));
  return Math.max(1, page - (spread ? 2 : 1));
}