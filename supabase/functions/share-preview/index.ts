// SOMA KONNECT — crawler-facing share previews.
//
// GET /share-preview/:type/:id       -> HTML with real Open Graph/Twitter tags,
//                                        redirects human visitors to the canonical page.
// GET /share-preview/og/:type/:id    -> branded fallback preview image (SVG).
//
// Only publicly visible content is exposed: reads use the anon key, so RLS
// decides what a crawler may see. Missing/private content returns a generic
// "unavailable" preview instead of leaking anything.

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { SHARE_REGISTRY, SITE_NAME, SITE_URL } from "../_shared/share-registry.ts";
import { generateOgSvg, renderOgPng } from "../_shared/og-image.ts";
import { getPublishableKey } from "../_shared/supabase-keys.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = getPublishableKey();

const publicMedia = (bucket: string, path: string) =>
  `${SUPABASE_URL}/functions/v1/r2-public/${bucket}/${String(path)
    .replace(/^\/+/, "")
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;

const escapeHtml = (s: string) =>
  s.replace(/[<>&"']/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c] as string),
  );

const CRAWLER = /(bot|crawler|spider|facebookexternalhit|whatsapp|twitterbot|slackbot|telegrambot|linkedinbot|discordbot|embedly|pinterest|vkshare|skypeuripreview|preview)/i;

const isUuidish = (v: string) => /^[a-zA-Z0-9-_]{1,80}$/.test(v);

async function fetchRow(type: string, id: string) {
  const cfg = SHARE_REGISTRY[type];
  if (!cfg) return null;
  const url =
    `${SUPABASE_URL}/rest/v1/${cfg.table}?select=${encodeURIComponent(cfg.select)}` +
    `&id=eq.${encodeURIComponent(id)}&limit=1`;
  const res = await fetch(url, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
  });
  if (!res.ok) return null;
  const rows = await res.json().catch(() => []);
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

function renderHtml(opts: {
  title: string;
  description: string;
  image: string;
  canonical: string;
  ogUrl: string;
  label: string;
  redirect: boolean;
}) {
  const t = escapeHtml(opts.title);
  const d = escapeHtml(opts.description);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${t} — ${SITE_NAME}</title>
<meta name="description" content="${d}" />
<link rel="canonical" href="${opts.canonical}" />
<meta property="og:site_name" content="${SITE_NAME}" />
<meta property="og:type" content="article" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:image" content="${opts.image}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:url" content="${opts.ogUrl}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${t}" />
<meta name="twitter:description" content="${d}" />
<meta name="twitter:image" content="${opts.image}" />
${opts.redirect ? `<meta http-equiv="refresh" content="0; url=${opts.canonical}" />` : ""}
</head>
<body style="font-family:Inter,Arial,sans-serif;padding:32px">
<p><strong>${escapeHtml(opts.label)}</strong></p>
<h1>${t}</h1>
<p>${d}</p>
<p><a href="${opts.canonical}">Open on ${SITE_NAME}</a></p>
${opts.redirect ? `<script>location.replace(${JSON.stringify(opts.canonical)});</script>` : ""}
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const parts = url.pathname.split("/").filter(Boolean);
  const base = parts.indexOf("share-preview");
  const segments = base >= 0 ? parts.slice(base + 1) : parts;

  const wantsImage = segments[0] === "og";
  const type = (wantsImage ? segments[1] : segments[0]) ?? "";
  const id = (wantsImage ? segments[2] : segments[1]) ?? "";

  const cfg = SHARE_REGISTRY[type];
  if (!cfg || !id || !isUuidish(id)) {
    return new Response("Not found", { status: 404, headers: corsHeaders });
  }

  const row = await fetchRow(type, id);

  if (wantsImage) {
    const svg = generateOgSvg({
      label: cfg.label,
      title: row ? cfg.title(row) : "Content unavailable",
      subtitle: row ? cfg.description(row).slice(0, 80) : undefined,
    });
    const png = await renderOgPng(svg);
    if (png) {
      return new Response(png, {
        headers: {
          ...corsHeaders,
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }
    return new Response(svg, {
      headers: {
        ...corsHeaders,
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  const selfUrl = `${SUPABASE_URL}/functions/v1/share-preview/${type}/${encodeURIComponent(id)}`;
  const ua = req.headers.get("user-agent") ?? "";
  const isCrawler = CRAWLER.test(ua);

  if (!row) {
    // Humans are redirected straight to SOMA KONNECT without any HTML.
    if (!isCrawler) {
      return new Response(null, {
        status: 302,
        headers: { ...corsHeaders, Location: SITE_URL, "Cache-Control": "public, max-age=60" },
      });
    }
    const html = renderHtml({
      title: "Content unavailable",
      description: `This ${cfg.label.toLowerCase()} is private or no longer available on ${SITE_NAME}.`,
      image: `${SITE_URL}/og-image.png`,
      canonical: SITE_URL,
      ogUrl: selfUrl,
      label: cfg.label,
      redirect: false,
    });
    return new Response(html, {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const canonical = `${SITE_URL}${cfg.path(row)}`;
  const contentImage = cfg.image?.(row, publicMedia);
  const image = contentImage && /^https?:\/\//i.test(contentImage)
    ? contentImage
    : `${SUPABASE_URL}/functions/v1/share-preview/og/${type}/${encodeURIComponent(id)}`;

  // Humans are redirected straight to the canonical page (no preview HTML);
  // crawlers receive the real Open Graph tags for the shared card.
  if (!isCrawler) {
    return new Response(null, {
      status: 302,
      headers: { ...corsHeaders, Location: canonical, "Cache-Control": "public, max-age=60" },
    });
  }

  const html = renderHtml({
    title: cfg.title(row),
    description: cfg.description(row).slice(0, 200),
    image,
    canonical,
    ogUrl: selfUrl,
    label: cfg.label,
    redirect: false,
  });

  return new Response(html, {
    headers: {
      ...corsHeaders,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });
});
