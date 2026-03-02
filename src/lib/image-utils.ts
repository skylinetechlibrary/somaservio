const SUPABASE_URL = "https://ektkqvtsneldsgwuoapm.supabase.co";

/**
 * Convert a Supabase Storage public URL to use the image rendering endpoint
 * with optional width/height/quality params for on-the-fly optimization.
 */
export const getOptimizedImageUrl = (
  url: string | null | undefined,
  options?: { width?: number; height?: number; quality?: number }
): string | undefined => {
  if (!url) return undefined;

  // Already an optimized render URL
  if (url.includes("/render/image")) return url;

  // Only transform Supabase storage URLs
  if (!url.includes(SUPABASE_URL) || !url.includes("/storage/v1/object/public/")) {
    return url;
  }

  // Replace /object/public/ with /render/image/public/
  let optimized = url.replace(
    "/storage/v1/object/public/",
    "/storage/v1/render/image/public/"
  );

  const params = new URLSearchParams();
  if (options?.width) params.set("width", String(options.width));
  if (options?.height) params.set("height", String(options.height));
  if (options?.quality) params.set("quality", String(options.quality));

  const qs = params.toString();
  if (qs) optimized += `?${qs}`;

  return optimized;
};

/**
 * Build a Supabase Storage public URL for a given bucket & path,
 * using the render/image endpoint.
 */
export const getStorageImageUrl = (
  bucket: string,
  path: string | null | undefined,
  options?: { width?: number; height?: number; quality?: number }
): string | undefined => {
  if (!path) return undefined;
  const baseUrl = `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
  return getOptimizedImageUrl(baseUrl, options);
};
