import { useEffect, useState } from "react";
import { getR2Url, getR2OrSignedUrl, type R2Bucket } from "@/lib/r2";

/**
 * Resolves an R2 object URL (with Supabase fallback) reactively.
 * Returns an empty string until the URL has been resolved.
 *
 * Use `private: true` for buckets that are not publicly readable.
 */
export function useR2Url(
  bucket: R2Bucket | undefined | null,
  path: string | undefined | null,
  opts: { expiresIn?: number; private?: boolean } = {},
): string {
  const [url, setUrl] = useState<string>("");
  useEffect(() => {
    let cancelled = false;
    if (!bucket || !path) {
      setUrl("");
      return;
    }
    const resolver = opts.private ? getR2OrSignedUrl : getR2Url;
    resolver(bucket, path, opts.expiresIn ?? 3600)
      .then((u) => { if (!cancelled) setUrl(u); })
      .catch(() => { if (!cancelled) setUrl(""); });
    return () => { cancelled = true; };
  }, [bucket, path, opts.expiresIn, opts.private]);
  return url;
}
