import { siteUrl } from "@/lib/site-url";
import type { ShareContentType } from "./types";

/** Absolute canonical SOMA KONNECT URL for an app path. */
export const canonicalUrl = (path: string): string => siteUrl(path);

/**
 * Crawler-facing preview URL. Social networks fetch this, read real Open Graph
 * tags for the specific content, and human visitors are redirected straight to
 * the canonical SOMA KONNECT page.
 */
export const sharePreviewUrl = (type: ShareContentType, id: string): string => {
  const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, "");
  if (!base) return canonicalUrl(`s/${type}/${id}`);
  return `${base}/functions/v1/share-preview/${type}/${encodeURIComponent(id)}`;
};

/** In-app fallback route for share links: /s/:type/:id */
export const shortShareUrl = (type: ShareContentType, id: string): string =>
  canonicalUrl(`s/${type}/${encodeURIComponent(id)}`);
