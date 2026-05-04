const SUPABASE_URL = "https://ektkqvtsneldsgwuoapm.supabase.co";

/**
 * Convert a Supabase Storage public URL to use the image rendering endpoint
 * with optional width/height/quality params for on-the-fly optimization.
 */
export const getOptimizedImageUrl = (
  url: string | null | undefined,
  _options?: { width?: number; height?: number; quality?: number }
): string | undefined => {
  if (!url) return undefined;
  // Image transformation is not enabled on this Supabase tenant.
  // Return the original URL to avoid 403 FeatureNotEnabled errors.
  return url;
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
