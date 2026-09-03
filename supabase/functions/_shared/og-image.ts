// Branded SOMA KONNECT fallback preview image (SVG).
//
// Used by /share-preview/og/:type/:id for in-app and browser previews. Social
// crawlers that reject SVG fall back to the static /og-image.png declared as
// og:image, so link previews always render something branded.

const escapeXml = (s: string) =>
  s.replace(/[<>&'"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c] as string),
  );

const wrap = (text: string, perLine: number, maxLines: number) => {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > perLine) {
      lines.push(line.trim());
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = `${line} ${w}`;
    }
  }
  if (lines.length < maxLines && line.trim()) lines.push(line.trim());
  return lines;
};

export function generateOgSvg(opts: { title: string; label: string; subtitle?: string }): string {
  const titleLines = wrap(opts.title || "SOMA KONNECT", 30, 3);
  const subtitle = opts.subtitle ? escapeXml(opts.subtitle.slice(0, 90)) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1e3a8a"/>
      <stop offset="100%" stop-color="#0e7490"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <text x="80" y="120" fill="#93c5fd" font-family="Inter,Arial,sans-serif" font-size="30" letter-spacing="6">${escapeXml(
    opts.label.toUpperCase(),
  )}</text>
  ${titleLines
    .map(
      (l, i) =>
        `<text x="80" y="${230 + i * 78}" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-size="66" font-weight="700">${escapeXml(
          l,
        )}</text>`,
    )
    .join("\n  ")}
  ${subtitle ? `<text x="80" y="${250 + titleLines.length * 78}" fill="#cbd5f5" font-family="Inter,Arial,sans-serif" font-size="34">${subtitle}</text>` : ""}
  <text x="80" y="560" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-size="38" font-weight="700">SOMA KONNECT</text>
  <text x="80" y="600" fill="#bfdbfe" font-family="Inter,Arial,sans-serif" font-size="26">somakonnect.com</text>
</svg>`;
}
